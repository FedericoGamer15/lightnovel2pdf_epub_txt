import os
import time
import threading
from concurrent.futures import ThreadPoolExecutor
from typing import List

import modal

app = modal.App("novel-scraper-cloud")


def _preinstall_default_models():
    import argostranslate.package

    argostranslate.package.update_package_index()
    available = argostranslate.package.get_available_packages()
    # Pre-bake EN -> ES into the container image for instant (~2s) cold starts
    for src, dst in [("en", "es")]:
        pkg = next((p for p in available if p.from_code == src and p.to_code == dst), None)
        if pkg:
            argostranslate.package.install_from_path(pkg.download())


image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install("fastapi[standard]", "argostranslate")
    .run_function(_preinstall_default_models)
)


@app.function(
    image=image,
    cpu=4.0,
    memory=2048,
    scaledown_window=20,
    max_containers=20,
)
@modal.concurrent(max_inputs=4)
@modal.asgi_app()
def api():
    import argostranslate.package
    import argostranslate.translate
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from pydantic import BaseModel, Field

    os.environ.setdefault("ARGOS_DEVICE_TYPE", "cpu")
    workers = 4
    executor = ThreadPoolExecutor(max_workers=workers)
    install_lock = threading.Lock()
    index_updated = False
    installed_pairs = set()

    def ensure_pair(src: str, dst: str):
        nonlocal index_updated
        pair = (src, dst)
        if pair in installed_pairs:
            return
        with install_lock:
            if pair in installed_pairs:
                return
            installed = argostranslate.translate.get_installed_languages()
            src_lang = next((l for l in installed if l.code == src), None)
            dst_lang = next((l for l in installed if l.code == dst), None)
            if src_lang and dst_lang and src_lang.get_translation(dst_lang):
                installed_pairs.add(pair)
                return

            if not index_updated:
                argostranslate.package.update_package_index()
                index_updated = True

            available = argostranslate.package.get_available_packages()
            pkg = next((p for p in available if p.from_code == src and p.to_code == dst), None)
            if not pkg:
                raise ValueError(f"Unsupported language pair: {src} -> {dst}")

            argostranslate.package.install_from_path(pkg.download())
            installed_pairs.add(pair)

    def get_translator(src: str, dst: str):
        ensure_pair(src, dst)
        installed = argostranslate.translate.get_installed_languages()
        src_lang = next((l for l in installed if l.code == src), None)
        dst_lang = next((l for l in installed if l.code == dst), None)
        tr = src_lang.get_translation(dst_lang) if (src_lang and dst_lang) else None
        if not tr:
            raise ValueError(f"Translation not available: {src} -> {dst}")
        return tr

    class TranslateRequest(BaseModel):
        src: str = Field(..., alias="from")
        dst: str = Field(..., alias="to")
        texts: List[str] = Field(default_factory=list)

    web_app = FastAPI(title="Novel Scraper Pro — Modal Cloud Translator")
    web_app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @web_app.get("/health")
    def health():
        return {
            "ok": True,
            "service": "novel-scraper-pro-modal-cloud",
            "engine": "argos-ctranslate2-cpp",
            "workers": 20,
            "status": "ready",
        }

    @web_app.post("/translate")
    def translate_batch(req: TranslateRequest):
        t0 = time.time()
        src = req.src.strip().lower()
        dst = req.dst.strip().lower()
        if not src or not dst:
            raise HTTPException(status_code=400, detail="Missing 'from' or 'to' language.")
        if not req.texts:
            return {"translations": [], "count": 0, "elapsedMs": 0}
        try:
            tr = get_translator(src, dst)
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))

        def _one(text: str) -> str:
            clean = (text or "").strip()
            if not clean:
                return ""
            return tr.translate(clean).strip()

        translations = list(executor.map(_one, req.texts))
        return {
            "translations": translations,
            "count": len(translations),
            "elapsedMs": int((time.time() - t0) * 1000),
        }

    return web_app
