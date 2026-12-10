# pack — model data the game socket will read

One JSON file per model. Metres. Ground is **y = 0**. The model **faces −z** and its **right is +x** (Three.js, y-up, right-handed). A front view is a camera sitting on −z.

```json
{
  "name": "nana",
  "unit": "m",
  "forward": "-z",
  "right": "+x",
  "up": "+y",
  "ground": 0,
  "grids": [ { "id": "face", "w": 24, "h": 24, "palette": { "A": "#f9d3ae", ".": "#00000000" }, "rows": ["..."] } ],
  "parts": {
    "head": [
      { "size": [0.4, 0.36, 0.38], "at": [0, 1.05, 0], "rot": [0, 0, 0], "color": "#f9d3ae", "bevel": 0.012, "faces": { "front": "face" } }
    ]
  }
}
```

| field | meaning |
|---|---|
| `parts` | named groups. Each value is a list of boxes. Nana's names are fixed: `head`, `hairBuns`, `cap`, `torso`, `vest`, `armL`, `armR`, `legL`, `legR`, `bootL`, `bootR`, `whistle`. Animals use `body`, `head`, `legs`, `tail` (and `wings` on the hen). An item is a single part. |
| `size` | `[width, height, depth]` in metres, along +x, +y, +z, before rotation. |
| `at` | centre of the box, metres. |
| `rot` | optional Euler `[x, y, z]` in **radians**, Three.js order `XYZ`. Omitted means no rotation. |
| `color` | `#rrggbb` fill. Sampled from the reference sheets. |
| `bevel` | optional chamfer in metres. `0` or omitted is a sharp box (12 triangles). A chamfer is 68 triangles. |
| `faces` | optional. Keys `front` (−z), `back` (+z), `left` (−x), `right` (+x), `top` (+y), `bottom` (−y). The value is a grid id, or an atlas rect `{ "atlas": "nana.skin.png", "rect": [x, y, w, h], "flipX": true }`. `rect` is pixels in that PNG, origin top-left, y down. `flipX` mirrors the crop. The viewer samples it with `NearestFilter`, mipmaps off, and `LinearSRGBColorSpace` (same linear output as the rest of the viewer, so the painted bytes stay as painted). A transparent pixel in the atlas is cut out (`alphaTest`). |
| `grids` | pixel images. `rows[0]` is the top. `palette["."]` may be transparent; the viewer fills it with the most common opaque colour. Nana's `face-*` grids are the six expressions (happy, annoyed, sad, love, scared, sleepy). The socket swaps one onto `head.faces.front`. |

Colours and the face / badge / whistle / animal-face grids are downsamples of `ref/` (see `scripts/sample-pass3.mjs`, headless Chrome). Plank, brick and blanket grids are courses built from those sampled swatches so the boards stay readable.

The viewer merges every box of a model into **one** `MeshToonMaterial` (vertex colours × one atlas) so the game's toon bands still draw it in a single colour pass. A pack with `"shading": "unlit"` is the exception: the atlas is drawn unlit, so baked shading is not darkened again, and `material.color` is only a day/night tint.
