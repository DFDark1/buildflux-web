# Textures

There are no image textures. Leather grain, brushed and blasted metal, foam and film are node
materials in [scripts/materials/library.py](../../scripts/materials/library.py), so they stay sharp at any distance.
Woven fabrics are real threads, not pictures of threads.

For the website these materials have to be baked into images. That is a task for Phase 02.

`assets/cache` holds the result of the leather simulation (two files, 1.5 MB each). It only saves
time: if it is missing, the next build calculates it again and gets the same result.
