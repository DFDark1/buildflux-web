"""Solve the backdrop lamp of every set so that the paper hits its target tone.

    blender -b master.blend -P scripts/lighting/balance_backdrop.py

Renders each set twice at a tenth of its size, with the wash lamp off and on, and prints
the radiance to enter in lighting/shots.py. Run it again after changing any light.
"""
import bpy, sys, os, numpy as np
import tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from lighting import studio, shots
OUT = tempfile.gettempdir()
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='HIP'; p.get_devices()
for d in p.devices: d.use=d.type=='HIP'
# target sRGB value of the paper and the patch to measure (x0,x1,y0,y1 from the bottom left)
TG={'01_Hero':(.915,(.05,.35,.35,.9)),'02_FrontSilhouette':(.905,(.03,.2,.2,.9)),'03_SideProfile':(.90,(.03,.2,.3,.95)),'04_LeatherMacro':(.90,None),'05_MechanicalMacro':(.90,None),'06_TravelPosition':(.88,(.02,.18,.3,.95)),'07_ExplodedAssembly':(.905,(.1,.9,.8,.97))}
prod=bpy.data.collections['AUREL_H1']; lin=lambda v: ((v+.055)/1.055)**2.4; srgb=lambda v: 1.055*max(v,1e-6)**(1/2.4)-.055
for n,(tg,box) in TG.items():
    s=shots.SHOTS[n](prod); sc=s.sc; bpy.context.window.scene=sc; studio.apply_pose(sc)
    for o in bpy.data.objects['AUREL_H1_ROOT'].children_recursive: 
        if box is None and o.type in('MESH','CURVES'): o.hide_render=True
    bpy.context.view_layer.update(); r=sc.render; r.resolution_x//=10; r.resolution_y//=10; sc.cycles.samples=48; sc.cycles.adaptive_threshold=.05; sc.cycles.use_denoising=False
    r.image_settings.file_format='OPEN_EXR'; r.image_settings.color_mode='RGB'; r.image_settings.color_depth='32'
    w=bpy.data.objects['Wash_'+s.tag].data; E=w.energy; L=E/(np.pi*w.size*w.size_y); m=[]
    for k in (0.,1.):
        w.energy=E*k; f=os.path.join(OUT,'tune.exr'); r.filepath=f; bpy.ops.render.render(scene=n,write_still=True)
        im=bpy.data.images.load(f,check_existing=False); W_,H_=im.size; a=np.array(im.pixels[:]).reshape(H_,W_,-1)[...,:3]; bpy.data.images.remove(im)
        x0,x1,y0,y1=box or (.05,.95,.05,.95); m.append(a[int(y0*H_):int(y1*H_),int(x0*W_):int(x1*W_)].mean((0,1)))
    need=(lin(tg)-m[0].max())/(m[1].max()-m[0].max())*L
    print('TUNE %-22s off %.3f  L=%.2f -> %.3f   use L=%.2f'%(n,srgb(m[0].max()),L,srgb(m[1].max()),need))
