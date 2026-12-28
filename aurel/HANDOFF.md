# AUREL H1: where things stand

28 December 2026. **Phase 01 is complete.** Nothing is running.

| | |
|---|---|
| Model, interior, materials, movement, light and cameras | finished, all checks passed |
| Seven photographs in 4K | finished: [renders/final](renders/final), [overview](renders/previews/00_Overview_all_seven.png) |
| Technical sheets (clay views, mechanical positions) | finished: [renders/technical](renders/technical) |
| Graphite and Pearl | prepared and tried once in the hero light, not designed |
| Website and film | not started; both belong to later phases |

What is still imperfect: [documentation/known_issues.md](documentation/known_issues.md).
Suggestions for Phase 02 are at the end of [documentation/build_notes.md](documentation/build_notes.md).

## Rendering again

From the project folder in PowerShell (`AUREL-H1` on this PC, `aurel` on GitHub). The command
renders only what is missing or no longer matches the model, and can be stopped at any time; a finished photograph is
never lost.
**Not while playing:** the game and the render share one graphics card, and the game dropped to 2 frames per second.

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup blender/scenes/AUREL_H1_master.blend -P scripts/rendering/render.py -- --final
```

Add `--shots 05` at the end to render a single picture, or `--dry-run` to see whether anything is open.

## On GitHub and in the cloud

The project is in the folder `aurel` of the public repository `DFDark1/buildflux-web`, next to `VANTA-K75`.

Two files are only on this PC: the master `blender/scenes/AUREL_H1_master.blend` and its identical copy in
`blender/checkpoints`. They have 200 MB each and GitHub refuses files over 100 MB. After downloading the project, build
the master first (about a minute, no graphics card needed):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P scripts/assembly/build_master.py
```

| Good in the cloud | Better on this PC |
|---|---|
| website, real-time version, texts, scripts, planning of Phase 02 | all rendering, including the film |

The reason is the graphics card. Without one the render script switches to the processor, which is many times slower.
Blender 5.3 would also have to be installed there first. Neither has been tested.
