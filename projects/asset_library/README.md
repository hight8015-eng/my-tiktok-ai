# Shared asset library (not tied to any series)
Free CC0 assets only; every asset has a licence record in `licences/<source>/` and a row in `manifest/assets.json`.
Tool: `.claude/skills/storybook-3d-selfdrawn-story/tools/asset_lib.py` (ambientcg / polyhaven / url / register / list / verify).
Recipes reference files relative to this folder (`models/polyhaven/Barrel_01/1k/Barrel_01_1k.gltf`, `{"pbr": "Asphalt033"}`, `world.hdri`).
`_quarantine/` = raw downloads, never imported from. Each project lists what it uses in its own `assets_used.json`.
Kenney / Quaternius / KayKit have no scripted free link (Kenney's site answers scripts with 403): download by hand, then `asset_lib.py register`.
