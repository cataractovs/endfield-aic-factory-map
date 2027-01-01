"""下载本项目所需 Three.js 及后期辉光依赖到 vendor/ 目录（联网运行一次即可）"""
import urllib.request, os, re, concurrent.futures

BASE = "https://unpkg.com/three@0.160.0/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "vendor")

queue = [
    "build/three.module.js",
    "examples/jsm/controls/OrbitControls.js",
    "examples/jsm/postprocessing/EffectComposer.js",
    "examples/jsm/postprocessing/RenderPass.js",
    "examples/jsm/postprocessing/UnrealBloomPass.js",
    "examples/jsm/postprocessing/OutputPass.js",
]
seen = set()
while queue:
    batch = [p for p in queue if p not in seen]
    queue = []
    if not batch:
        break
    seen.update(batch)
    def get(rel):
        local = os.path.join(OUT, rel.replace("examples/jsm/", "addons/").replace("/", os.sep))
        os.makedirs(os.path.dirname(local), exist_ok=True)
        urllib.request.urlretrieve(BASE + rel, local)
        return rel, local
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        results = list(ex.map(get, batch))
    for rel, local in results:
        txt = open(local, encoding="utf-8").read()
        for m in re.findall(r"from\s+['\"]([^'\"]+)['\"]", txt):
            if m.startswith("."):
                dep = os.path.normpath(os.path.join(os.path.dirname(rel), m)).replace("\\", "/")
                if dep not in seen:
                    queue.append(dep)
print("Done! Vendor files:", len(seen), "->", OUT)
