"""The seven photographs of AUREL H1, Phase 01."""
from .studio import Set, WARM, SOFT, DAY

FLAG = '1E1611'


def hero(p):
    """01: hovering three-quarter portrait from behind the right ear, room for typography on the left."""
    s = Set('01_Hero', p, far=.5, world=(.40, SOFT), pose=dict(rotation=(-2, 5, 0), tilt_L=5, tilt_R=3.5, swivel_L=-9, swivel_R=-4))
    s.camera((0, 0, 82), -142, 11, 1150, 85, fstop=20, focus=(-60, 40, 60), shift=(-.17, .002))
    s.cyc(560, -46, radius=460, color='EDE9E2')
    s.wash(5.0, az=-50, el=28)
    s.box('Key', -34, 50, 820, (400, 400), 12.5, WARM)
    s.box('Fill', 64, 26, 900, (700, 700), 1.2, SOFT)
    s.box('Face', 98, 10, 640, (300, 620), 2.3, SOFT, soft=(.5, .4))
    s.box('Top', 172, 66, 700, (800, 320), 4.6, SOFT, avoid=[s.sweep])
    s.box('Rim', 150, 12, 480, (50, 600), 5.0, DAY, avoid=[s.sweep])
    s.card('FlagL', -92, 0, 420, (190, 700), FLAG)
    s.card('FlagR', 40, -12, 420, (90, 600), FLAG)
    return s


def front(p):
    """02: frontal silhouette, long lens, even ground."""
    s = Set('02_FrontSilhouette', p, far=.6, world=(.46, SOFT))
    s.camera((0, 0, 97), 0, 0, 1880, 150, fstop=45)
    s.cyc(700, -260, radius=420, color='EDE9E2')
    s.wash(10.1, az=0, el=40)
    s.box('KeyL', -50, 36, 900, (300, 620), 6.6, SOFT)
    s.box('KeyR', 50, 36, 900, (300, 620), 6.0, SOFT)
    s.box('Top', 180, 74, 640, (900, 340), 4.0, SOFT, avoid=[s.sweep])
    s.box('StripL', -122, 4, 520, (60, 640), 5.0, DAY, avoid=[s.sweep])
    s.box('StripR', 122, 4, 520, (60, 640), 5.0, DAY, avoid=[s.sweep])
    s.card('FlagL', -84, 0, 420, (190, 640), FLAG)
    s.card('FlagR', 84, 0, 420, (190, 640), FLAG)
    return s


def side(p):
    """03: right-hand profile, shot from 8 m with a very long lens: both sides line up and the
    crescent between yoke and cup stays pure negative space."""
    s = Set('03_SideProfile', p, far=.4, res=(3240, 4050), world=(.46, SOFT))
    s.camera((-85, 0, 104), -90, 0, 8000, 1200, fstop=64, focus=(-85, 0, 60), shift=(0, -.025))
    s.cyc(600, -330, radius=420, color='EDE9E2')
    s.wash(13.4, az=-30, el=36)
    s.box('Face', -20, 24, 900, (560, 460), 7.6, SOFT, soft=(.4, .4), about=(-85, 0, 52))
    s.box('Top', 178, 72, 640, (620, 360), 1.9, SOFT, avoid=[s.sweep])
    s.box('StripL', -84, 6, 520, (90, 620), 6.0, SOFT, avoid=[s.sweep])
    s.box('StripR', 88, 10, 520, (60, 620), 7.0, DAY, avoid=[s.sweep])
    s.card('FlagL', -50, 0, 520, (150, 640), FLAG)
    s.card('FlagR', 52, -6, 520, (190, 640), FLAG)
    return s


def leather(p):
    """04: leather, stitch, cloth and metal in one frame. Low raking key, like late window light."""
    s = Set('04_LeatherMacro', p, far=0, world=(.24, SOFT), pose=dict(tilt_L=2))
    s.camera((43, -27, 82), -45, 36, 262, 120, fstop=45, focus=(39, -36, 82), roll=-40)
    s.cyc(420, -330, radius=300, color='EDE9E2')
    s.wash(6.6, az=-30, el=36, dist=1000)
    s.box('Rake', 92, 20, 420, (100, 180), 34.0, WARM, tilt=20)
    s.box('Back', 168, 40, 460, (320, 180), 5.0, SOFT)
    s.box('Fill', -70, 40, 460, (260, 260), 1.0, SOFT)
    return s


def crown(p):
    """05: volume crown, pivot, seams."""
    s = Set('05_MechanicalMacro', p, far=0, world=(.32, SOFT), pose=dict(crown=17))
    s.camera((-72.5, 42, 59.5), -133, 19, 268, 120, fstop=36, focus=(-69, 47, 57), roll=9)
    s.cyc(420, -330, radius=300, color='EDE9E2')
    s.wash(2.8, az=-30, el=36, dist=1000)
    s.box('Key', -58, 40, 420, (170, 260), 7.0, WARM)
    s.box('Edge', 78, 16, 380, (60, 380), 8.0, DAY)
    s.box('Top', 170, 58, 420, (420, 160), 5.2, SOFT)
    s.box('Front', 14, 56, 460, (240, 130), 3.8, SOFT)
    s.card('Flag', -96, -4, 300, (120, 420), FLAG)
    return s


def travel(p):
    """06: folded flat on a warm surface, sharp from the cups to the headband."""
    s = Set('06_TravelPosition', p, far=.5, world=(.34, SOFT),
            pose=dict(rotation=(90, 0, 0), location=(0, 0, 35.6), swivel_L=90, swivel_R=90, tilt_L=4.5, tilt_R=4.5, extend_L=0, extend_R=0))
    s.camera((2, -80, 18), 160, 36, 1010, 85, fstop=80, focus=(0, -60, 40), shift=(0, .01))
    s.cyc(1100, 0, radius=500, color='EDE9E2')
    s.wash(3.6, az=-60, el=50)
    s.box('Window', -72, 30, 1100, (280, 400), 21.0, WARM)
    s.box('Over', 178, 56, 760, (820, 420), 2.8, SOFT, ramp=(.12, 1.0))
    s.box('Fill', 60, 30, 900, (600, 600), .9, SOFT)
    return s


def exploded(p):
    """07: right cup taken apart along its axis."""
    s = Set('07_ExplodedAssembly', p, far=.4, world=(.42, SOFT), pose=dict(only='R', explode_R=1))
    s.camera((-76, 0, 47), -151, 13, 1230, 100, fstop=36, focus=(-76, 20, 50))
    s.cyc(560, -120, radius=440, color='EDE9E2')
    s.wash(2.7, az=-30, el=36)
    s.box('Key', -40, 48, 900, (520, 420), 8.0, WARM)
    s.box('Top', 175, 66, 720, (1100, 340), 4.6, SOFT, avoid=[s.sweep])
    s.box('Front', 20, 20, 1000, (500, 300), 2.0, SOFT)
    s.box('Side', 96, 6, 760, (420, 700), 1.6, SOFT, ramp=(.2, 1))
    s.box('Rim', -128, 14, 640, (80, 640), 4.0, DAY, avoid=[s.sweep])
    return s


SHOTS = {'01_Hero': hero, '02_FrontSilhouette': front, '03_SideProfile': side, '04_LeatherMacro': leather,
         '05_MechanicalMacro': crown, '06_TravelPosition': travel, '07_ExplodedAssembly': exploded}
