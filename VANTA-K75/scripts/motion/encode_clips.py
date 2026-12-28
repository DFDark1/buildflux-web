"""Join the recorded pictures to preview clips: the whole film and one clip per scene.

    blender -b --factory-startup -P scripts/motion/encode_clips.py -- picture_folder [output_folder]
"""
import os
import sys
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from motion import timeline as T

args = sys.argv[sys.argv.index('--') + 1:]
src = os.path.abspath(args[0]); out = os.path.abspath(args[1]) if len(args) > 1 else os.path.join(ROOT, 'renders', 'motion')
os.makedirs(out, exist_ok=True)
FPS = 30
names = sorted(f for f in os.listdir(src) if f.startswith('clip_'))
starts = [s[2] for s in T.SCENES] + [T.END]
clips = [('00_complete_film', 0.0, T.END)] + [(f'{i + 1:02d}_{s[1].lower().replace(" ", "_")}', starts[i], starts[i + 1]) for i, s in enumerate(T.SCENES)]
for name, a, b in clips:
    part = names[int(round(a * FPS)):int(round(b * FPS)) + 1]
    sc = bpy.data.scenes.new(name); se = sc.sequence_editor_create()
    st = se.strips.new_image(name='film', filepath=os.path.join(src, part[0]), channel=1, frame_start=1)
    for f in part[1:]:
        st.elements.append(f)
    st.frame_final_duration = len(part)
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps = 1280, 720, 100, FPS
    sc.frame_start, sc.frame_end = 1, len(part)
    sc.view_settings.view_transform = 'Standard'
    r.image_settings.media_type = 'VIDEO'; r.image_settings.file_format = 'FFMPEG'
    ff = r.ffmpeg; ff.format, ff.codec, ff.constant_rate_factor, ff.ffmpeg_preset, ff.gopsize = 'MPEG4', 'H264', 'HIGH', 'GOOD', 15
    r.use_stamp = False; r.use_file_extension = False; r.filepath = os.path.join(out, name + '.mp4')
    bpy.ops.render.render(animation=True, scene=name)
    print(f'CLIP {name}.mp4  {len(part) / FPS:.1f} s  {os.path.getsize(r.filepath) / 1e6:.1f} MB')
