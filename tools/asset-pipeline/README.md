# Asset pipeline: TRELLIS + Hunyuan3D-2

Offline tools that turn concept art into web-ready `.glb` files. They are **not** runtime dependencies: the site ships with procedural placeholders and only uses a model once you list it in `public/models/models.json`.

| Generator | Repo | Use it for |
|---|---|---|
| TRELLIS | https://github.com/microsoft/TRELLIS | Hard-surface, blocky props: the nook, lamp and especially the **LEGO buildings** (brownstone, walk-up, bookshop) |
| Hunyuan3D-2 | https://github.com/Tencent-Hunyuan/Hunyuan3D-2 | Detailed textured hero pieces: embossed hero books, stylised hands, decor (plant) |

Books on the shelf stay **procedural** (`src/scene/Book.tsx`). There are hundreds of them, each needs its own spine text, and the open/page-turn rig needs separate cover, hinge and page meshes. A generated hero book is for close-ups or marketing renders, not the shelf.

## Budgets

- Whole scene < 300k triangles
- All models together < 15 MB
- Each LEGO house < 15k triangles

`assets.json` holds the per-asset triangle budget and pivot. `process.sh` enforces them.

## Setup

1. A CUDA GPU with 16 GB+ VRAM (TRELLIS-image-large and Hunyuan3D-2 Paint both need it).
2. Clone and install each generator into **its own** conda env, following its README:
   ```bash
   git clone --recurse-submodules https://github.com/microsoft/TRELLIS && cd TRELLIS && . ./setup.sh --new-env --basic --xformers --flash-attn --diffoctreerast --spconv --mipgaussian --kaolin --nvdiffrast
   git clone https://github.com/Tencent-Hunyuan/Hunyuan3D-2 && cd Hunyuan3D-2 && pip install -r requirements.txt && pip install -e . && (cd hy3dgen/texgen/custom_rasterizer && python setup.py install) && (cd hy3dgen/texgen/differentiable_renderer && python setup.py install)
   ```
3. Blender 4.x on `PATH` (for `blender -b`).
4. Node 18+ (for `npx @gltf-transform/cli`). For KTX2 textures, also install `toktx` from KTX-Software.

## Steps

### 1. Concept images → `concepts/<name>.png`
One image per asset in `assets.json`. Each `prompt` field is written for an image model; any tool works. Rules that help both generators:
- even, flat lighting, **no** baked cast shadows (the scene lights them)
- front or 3/4 view, the whole object in frame, plain white or transparent background
- 1024×1024 PNG
- LEGO: show the studs clearly and keep brick colours flat. TRELLIS keeps blocky silhouettes well.

### 2. Generate → `out/raw/<name>.glb`
```bash
conda activate trellis   && python generate.py --generator trellis
conda activate hunyuan3d && python generate.py --generator hunyuan
python generate.py --only lego-brownstone --seed 7   # re-roll one asset
```
TRELLIS: image → structured latent → mesh + gaussian, baked to a textured GLB (`postprocessing_utils.to_glb`).
Hunyuan3D-2: background removal → shape (Hunyuan3D-DiT) → texture (Hunyuan3D-Paint).

### 3–5. Clean, simplify materials, optimise → `public/models/<name>.glb`
```bash
./process.sh           # meshopt geometry + WebP textures
KTX2=1 ./process.sh    # meshopt + KTX2 (ETC1S) textures, needs toktx
```
For each raw file this runs:
- `blender_cleanup.py`: join, merge doubles, fix normals, decimate to budget, set the pivot (`base`, `center`, `floor-front`, or `spine-left` for the book hinge), **strip PBR** (no metal/roughness/normal maps, only the base-colour texture or a flat colour), merge duplicate materials.
- `gltf-transform optimize`: meshopt compression, texture resize/compress.

At runtime models keep their PBR materials (base colour + roughness) and get the scene's soft shadows and reflections. The clean-up step still drops normal/ORM maps and metalness to save bytes; remove that part of `blender_cleanup.py` if a model needs them.

> KTX2: the runtime loader (`useGLTF`) handles meshopt and Draco out of the box. For KTX2 textures, register a `KTX2Loader` in `src/scene/ModelSlot.tsx` (the fourth argument of `useGLTF`) and copy `three/examples/jsm/libs/basis/` into `public/basis/`. Use WebP until then.

### 6. Register
Edit `public/models/models.json` and set `file` for the slot:
```json
{ "name": "lego-brownstone", "file": "lego-brownstone.glb", "scale": 0.45, "purpose": "..." }
```
`scale` converts the model's units to metres (see sizes in each `purpose`). Reload the page. If the file is missing or fails to load, the slot falls back to the procedural model.

## Fallback
If a generated asset doesn't work out (melted bricks, wrong proportions), leave `file: null`. Every slot has a procedural version in code: `LegoHouses.tsx` builds the houses brick by brick with instanced studs, `Bookshelf.tsx` builds the frame, plant and bookends.
