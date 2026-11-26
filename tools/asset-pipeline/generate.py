"""
Step 2: concept image -> raw .glb, with TRELLIS or Hunyuan3D-2.

Run inside the generator's own Python env (CUDA GPU required):
  python generate.py --only lego-cottage           # one asset
  python generate.py --generator trellis           # every TRELLIS asset
Outputs go to ./out/raw/<name>.glb
"""
import argparse
import json
import os
from pathlib import Path

HERE = Path(__file__).parent
RAW = HERE / "out" / "raw"


def run_trellis(image_path: Path, out: Path, seed: int):
    # https://github.com/microsoft/TRELLIS  (image-to-3D, structured latents)
    os.environ.setdefault("SPCONV_ALGO", "native")
    from PIL import Image
    from trellis.pipelines import TrellisImageTo3DPipeline
    from trellis.utils import postprocessing_utils

    pipe = TrellisImageTo3DPipeline.from_pretrained("JeffreyXiang/TRELLIS-image-large")
    pipe.cuda()
    outputs = pipe.run(Image.open(image_path), seed=seed)
    glb = postprocessing_utils.to_glb(
        outputs["gaussian"][0],
        outputs["mesh"][0],
        simplify=0.95,  # first, coarse decimation; Blender does the exact budget
        texture_size=1024,
    )
    glb.export(str(out))


def run_hunyuan(image_path: Path, out: Path, seed: int):
    # https://github.com/Tencent-Hunyuan/Hunyuan3D-2  (shape: DiT, texture: Paint)
    import torch
    from PIL import Image
    from hy3dgen.rembg import BackgroundRemover
    from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
    from hy3dgen.texgen import Hunyuan3DPaintPipeline

    image = Image.open(image_path).convert("RGBA")
    if image.getextrema()[3][0] == 255:  # fully opaque = background still there
        image = BackgroundRemover()(image)
    shape = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained("tencent/Hunyuan3D-2")
    mesh = shape(image=image, generator=torch.manual_seed(seed))[0]
    paint = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2")
    mesh = paint(mesh, image=image)
    mesh.export(str(out))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="asset name from assets.json")
    ap.add_argument("--generator", choices=["trellis", "hunyuan"])
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args()

    assets = json.loads((HERE / "assets.json").read_text())["assets"]
    RAW.mkdir(parents=True, exist_ok=True)
    for a in assets:
        if args.only and a["name"] != args.only:
            continue
        if args.generator and a["generator"] != args.generator:
            continue
        concept = HERE / "concepts" / a["concept"]
        if not concept.exists():
            print(f"skip {a['name']}: missing concept image {concept}")
            continue
        out = RAW / f"{a['name']}.glb"
        print(f"{a['generator']}: {concept.name} -> {out}")
        (run_trellis if a["generator"] == "trellis" else run_hunyuan)(concept, out, args.seed)


if __name__ == "__main__":
    main()
