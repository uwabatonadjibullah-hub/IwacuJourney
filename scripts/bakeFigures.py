"""Sculpts the people and gorillas as smooth solid meshes (signed distance shapes, then marching cubes).
Each limb is its own part, with its origin at the joint, so the site can animate it.
Stand ins until the owner supplies final models. Usage: python3 scripts/bakeFigures.py"""
import os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from skimage.measure import marching_cubes
import trimesh, fast_simplification
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models', 'figures.glb')
V = lambda *a: np.array(a, float)
def lin(h): c = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
SKIN, SKIN2, HAIR = lin('#6b4230'), lin('#7d4f3a'), lin('#15100e')
RED, WHITE, BLACK, STRAW, WOOD = lin('#a8261c'), lin('#efe6d2'), lin('#17120f'), lin('#e2cd98'), lin('#6d4526')
OCHRE, GREEN, BLUE = lin('#d59a2c'), lin('#2f7a4c'), lin('#2a5d8a')
FUR, SILVER, FACE = lin('#211e1f'), lin('#8b8883'), lin('#171314')

def cone(a, b, r0, r1, c, k=.03, sq=(1, 1, 1)):   # round capsule with two radii, optionally squashed
    a, b, sq = np.array(a, float), np.array(b, float), np.array(sq, float)
    def f(p):
        q = p / sq; A = a / sq; d = b / sq - A
        h = np.clip(((q - A) @ d) / (d @ d + 1e-9), 0, 1)
        return (np.linalg.norm(q - A - h[..., None] * d, axis=-1) - (r0 + (r1 - r0) * h)) * sq.min()
    r = max(r0, r1) * sq.max(); return f, c, k, np.minimum(a, b) - r, np.maximum(a, b) + r
def ball(p0, r, c, k=.03):
    p0, r = np.array(p0, float), np.array(r if np.ndim(r) else (r, r, r), float)
    def f(p):
        q = (p - p0) / r; n = np.linalg.norm(q, axis=-1); return (n - 1) * r.min()
    return f, c, k, p0 - r, p0 + r

def sculpt(prims, cell, faces, paint=None):
    lo = np.min([p[3] for p in prims], 0) - .05; hi = np.max([p[4] for p in prims], 0) + .05
    n = np.ceil((hi - lo) / cell).astype(int) + 1
    P = np.stack(np.meshgrid(*[lo[i] + cell * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).astype(np.float32)
    d = None
    for f, c, k, *_ in prims:
        e = f(P)
        if d is None: d = e
        else:
            h = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = d + (e - d) * h - k * h * (1 - h)
    v, t, *_ = marching_cubes(d, 0); v = v * cell + lo; t = t[:, ::-1]
    if len(t) > faces: v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=faces)
    ds = np.stack([p[0](v) for p in prims], -1); w = np.exp(-np.clip(ds - ds.min(-1, keepdims=True), 0, 1) * 160)
    col = (w @ np.array([p[1] for p in prims])) / w.sum(-1, keepdims=True)
    if paint: col = paint(v, col)
    m = trimesh.Trimesh(v, t, process=False)
    if m.volume < 0: m.invert()
    return m, col
def band(col, mask, c): col = col.copy(); col[mask] = c; return col

# Blades for hair manes and grass, as thin tapered strips
def strands(roots, dirs, length, width, colour, droop, seed, segs=4):
    r = np.random.default_rng(seed); vs, fs, cs = [], [], []
    for o, d in zip(roots, dirs):
        d = d / np.linalg.norm(d); L = length * r.uniform(.75, 1.1); side = np.cross(d, V(0, 1, 0) + r.normal(0, .3, 3)); side /= np.linalg.norm(side) + 1e-9
        p = np.array(o, float); base = len(vs); vel = d.copy(); c = colour * r.uniform(.7, 1.1)
        for i in range(segs + 1):
            w = width * (1 - i / segs) ** .6
            vs += [p - side * w, p + side * w]; cs += [c * (.55 + .45 * i / segs)] * 2
            vel = vel + V(0, -droop, 0) / segs; p = p + vel / np.linalg.norm(vel) * L / segs
            if i < segs: a = base + 2 * i; fs += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
    return trimesh.Trimesh(np.array(vs), np.array(fs), process=False), np.clip(np.array(cs), 0, 1)
def join(*parts):
    m = trimesh.util.concatenate([p[0] for p in parts]); return m, np.concatenate([p[1] for p in parts])

HP = V(0, 1.52, 0)   # neck joint
def head(extra=(), hair=True, paint=None):
    p = [cone((0, -.06, -.005), (0, .06, .01), .05, .048, SKIN), ball((0, .15, .012), (.077, .108, .094), SKIN), ball((0, .098, .045), (.055, .05, .052), SKIN, .03),
         ball((0, .135, .108), (.016, .024, .018), SKIN2, .02), ball((0, .172, .088), (.05, .012, .018), SKIN, .02), ball((0, .096, .096), (.026, .011, .01), lin('#6a3a30'), .012),
         ball((.078, .14, 0), (.012, .028, .02), SKIN, .015), ball((-.078, .14, 0), (.012, .028, .02), SKIN, .015),
         ball((.03, .155, .094), (.012, .007, .006), BLACK, .004), ball((-.03, .155, .094), (.012, .007, .006), BLACK, .004)]
    if hair: p.append(ball((0, .185, -.012), (.082, .09, .094), HAIR, .008))
    return sculpt(p + list(extra), .0075, 2600, paint)
def arm(L1, elbow, hand, c=SKIN, prop=()):
    e = V(*elbow); h = V(*hand)
    return [cone((0, 0, 0), e, .05, .038, c), cone(e, h, .038, .027, c), ball(h + (h - e) / np.linalg.norm(h - e) * .04, .036, c, .03), *prop]

def dancer_body():
    p = [ball((0, .96, 0), (.155, .13, .115), RED), cone((0, 1.02, 0), (0, 1.33, .005), .118, .15, SKIN, sq=(1.05, 1, .8)),
         cone((-.165, 1.41, 0), (.165, 1.41, 0), .06, .06, SKIN), cone((0, 1.4, 0), (0, 1.52, 0), .055, .05, SKIN),
         ball((.07, 1.31, .075), (.075, .055, .04), SKIN), ball((-.07, 1.31, .075), (.075, .055, .04), SKIN),
         cone((0, .97, 0), (0, .62, 0), .15, .235, RED, .03, (1, 1, .85))]
    def paint(v, c):
        x, y, z = v.T
        a = abs(x - (y - 1.2) * .75); b = abs(x + (y - 1.2) * .75); t = (y > 1.04) & (y < 1.42)
        for q in (a, b):
            c = band(c, t & (q < .03), WHITE); c = band(c, t & (q < .012), RED)
        c = band(c, (y > 1.0) & (y < 1.05), WHITE)
        an = np.arctan2(z, x); k = y < .97
        c = band(c, k & (np.sin(an * 9) > .1), WHITE); c = band(c, k & (y < .6), OCHRE)
        return c
    return sculpt(p, .011, 5200, paint)
def dancer_head():
    r = np.random.default_rng(2); roots, dirs = [], []
    for i in range(300):
        a = r.uniform(-2.5, 2.5) + np.pi; el = r.uniform(.25, 1.15); d = V(np.sin(a) * np.cos(el), np.sin(el), np.cos(a) * np.cos(el))
        roots.append(V(0, .17, -.005) + d * V(.075, .09, .085)); dirs.append(d * V(1, 1.1, 1) + V(0, .15, -.35))
    mane = strands(roots, dirs, .62, .011, STRAW, 1.75, 3, 5)
    hb = lambda v, c: band(band(c, (v[:, 1] > .185) & (v[:, 1] < .222), WHITE), (v[:, 1] > .197) & (v[:, 1] < .21), RED)
    return join(head(paint=hb), mane)
def leg():
    p = [cone((0, .02, 0), (0, -.4, .02), .078, .052, SKIN), cone((0, -.4, .02), (0, -.8, -.01), .053, .034, SKIN), ball((0, -.52, -.02), (.045, .1, .045), SKIN),
         ball((0, -.845, .05), (.042, .03, .105), SKIN), *[ball((np.cos(a) * .045, -.74, np.sin(a) * .045 - .005), .02, OCHRE, .006) for a in np.arange(0, 6.2, .7)]]
    return sculpt(p, .0085, 1700)
def drum_robe(cA, cB):
    def f():
        p = [cone((0, 1.33, 0), (0, .95, 0), .15, .15, cA, .04, (1.05, 1, .8)), cone((-.165, 1.4, 0), (.165, 1.4, 0), .062, .062, SKIN), cone((0, 1.4, 0), (0, 1.52, 0), .055, .05, SKIN),
             cone((0, .98, 0), (0, .16, 0), .15, .21, cA, .05, (1, 1, .85)), cone((-.17, 1.42, .0), (.15, 1.0, .06), .06, .08, cB, .02),
             ball((.09, .04, .09), (.045, .035, .1), SKIN), ball((-.09, .04, .09), (.045, .035, .1), SKIN)]
        def paint(v, c):
            x, y, z = v.T; an = np.arctan2(z, x)
            c = band(c, (y < 1.36) & (y > .1) & (abs(((x * .8 + (1.36 - y)) % .24) - .12) < .012) & (y < 1.0), cB)
            c = band(c, (y > .13) & (y < .2), cB); c = band(c, (y > .98) & (y < 1.03), OCHRE); return c
        return sculpt(p, .0115, 4200, paint)
    return f
def weaver_body():
    c = lin('#c97f2a')
    p = [cone((0, .2, 0), (0, .55, .02), .17, .13, c, .05, (1.05, 1, .85)), cone((0, .55, .02), (0, .74, .03), .12, .125, c, .05, (1.05, 1, .8)), cone((-.14, .8, .03), (.14, .8, .03), .055, .055, SKIN),
         cone((0, .8, .03), (0, .92, .03), .05, .045, SKIN), cone((.1, .14, .08), (.36, .13, .42), .11, .08, c, .08), cone((-.1, .14, .08), (.12, .1, .52), .11, .075, c, .08),
         cone((.36, .11, .42), (.02, .07, .62), .07, .045, c, .05), cone((-.14, .82, .02), (.14, .4, .12), .06, .09, WHITE, .02),
         cone((0, .11, .56), (-.22, .05, .6), .045, .035, SKIN, .03)]
    return sculpt(p, .012, 4200, lambda v, q: band(q, (abs((v[:, 1] * 1.3 + v[:, 0]) % .16 - .08) < .008) & (v[:, 1] < .55), RED))
def weaver_head():
    ur = lambda v, c: band(c, (v[:, 1] > .195) & (v[:, 1] < .222), STRAW)
    return head([ball((0, .23, -.03), (.09, .075, .09), HAIR, .03)], paint=ur)
def stick(a, b, r, c): return cone(a, b, r, r * .8, c, .004)
def arm_spear():
    return sculpt(arm(0, (.16, -.2, .05), (.2, -.02, .24), prop=[stick((.22, -.75, .28), (.22, 1.05, .28), .011, WOOD), cone((.22, 1.05, .28), (.22, 1.3, .28), .028, .003, lin('#b9b7b0'), .005, (1, 1, .4)),
        *[ball((.09 + np.cos(a) * .042, -.115, .028 + np.sin(a) * .042), .014, WHITE, .004) for a in np.arange(0, 6.2, .8)]]), .0085, 2400)
def arm_shield():
    def paint(v, c):
        x, y, z = v.T; m = z > .3; u = y + .1
        return band(band(c, m & (abs(abs(x + .1) - abs(u) * .5) < .022), BLACK), m & (abs(x + .1) < .012), RED)
    return sculpt(arm(0, (-.14, -.22, .06), (-.1, -.1, .28), prop=[ball((-.1, -.1, .35), (.15, .29, .022), WHITE, .004)]), .0085, 2400, paint)
def arm_drum(): return sculpt(arm(0, (.02, -.27, .05), (0, -.2, .29), prop=[stick((0, -.24, .27), (0, -.06, .66), .014, WOOD)]), .0085, 1700)
def arm_weave(s): return lambda: sculpt(arm(0, (.07 * s, -.24, .04), (-.09 * s, -.27, .27)), .0085, 1300)

def fur(v, c, silver=None):
    n = np.sin(v[:, 0] * 61 + 2 * np.sin(v[:, 1] * 33)) * np.sin(v[:, 1] * 47 + v[:, 2] * 53); c = c * (1 + .25 * n[:, None])
    if silver is not None: c = c + (SILVER - c) * (np.clip(silver(v), 0, 1) * (.75 + .25 * n))[:, None]
    return c
def furry(mc, n, length, seed, silver=None, keep=None):
    # Coarse hair combed downward over the body.
    m, c = mc; r = np.random.default_rng(seed); p, fi = trimesh.sample.sample_surface(m, n, seed=seed); nn = m.face_normals[fi]
    if keep is not None: k = keep(p); p, nn = p[k], nn[k]
    parts = []
    s = np.clip(silver(p), 0, 1) if silver else np.zeros(len(p))
    vs, cs, fs = [], [], []
    for q, d, a in zip(p, nn, s):
        g = V(0, -1, 0) - d * (-d[1]); L = length * r.uniform(.6, 1.2); side = np.cross(d, g + r.normal(0, .25, 3)); side /= np.linalg.norm(side) + 1e-9
        t = q + d * .022 + (g + d * .32 + r.normal(0, .2, 3)) * L; b = len(vs); col = (FUR + (SILVER - FUR) * a) * r.uniform(.6, 1.7)
        vs += [q - side * .013, q + side * .013, t]; cs += [col * .6, col * .6, col * 1.3]; fs.append([b, b + 1, b + 2])
    return join((m, c), (trimesh.Trimesh(np.array(vs), np.array(fs), process=False), np.clip(np.array(cs), 0, 1)))
def gorilla_sit():
    p = [ball((0, .45, -.05), (.44, .46, .42), FUR), ball((0, .85, 0), (.45, .42, .34), FUR, .12), cone((-.36, 1.12, .02), (.36, 1.12, .02), .2, .2, FUR, .12), cone((0, 1.15, .02), (0, 1.38, .1), .22, .17, FUR, .1),
         cone((.24, .28, .1), (.52, .42, .5), .2, .14, FUR, .1), cone((.52, .42, .5), (.4, .08, .72), .13, .085, FUR, .06), ball((.4, .06, .82), (.08, .06, .15), FACE, .05),
         cone((-.24, .28, .1), (-.52, .4, .48), .2, .14, FUR, .1), cone((-.52, .4, .48), (-.42, .08, .74), .13, .085, FUR, .06), ball((-.42, .06, .84), (.08, .06, .15), FACE, .05),
         cone((-.46, 1.08, .04), (-.6, .66, .26), .155, .12, FUR, .08), cone((-.6, .66, .26), (-.42, .5, .58), .125, .08, FUR, .05), ball((-.38, .47, .65), (.075, .06, .085), FACE, .04)]
    return furry(sculpt(p, .024, 6500, lambda v, c: fur(v, c, lambda v: (-v[:, 2] - .1) * 5 * ((v[:, 1] > .3) & (v[:, 1] < 1.12)))), 3400, .11, 1, lambda v: (-v[:, 2] - .1) * 5 * ((v[:, 1] > .3) & (v[:, 1] < 1.12)), lambda v: ~((v[:, 1] < .16) | ((v[:, 2] > .56) & (v[:, 1] < .56))))
def gorilla_arm():
    p = [cone((0, 0, 0), (.16, -.4, .2), .15, .12, FUR), cone((.16, -.4, .2), (.02, -.28, .56), .125, .08, FUR, .05), ball((-.02, -.24, .63), (.07, .065, .08), FACE, .04),
         stick((-.18, -.3, .66), (.22, -.08, .66), .012, GREEN), *[ball((-.18 + .07 * i, -.28 + .035 * i, .66), (.055, .02, .035), GREEN * (.7 + .1 * i), .004) for i in range(-1, 7)]]
    return furry(sculpt(p, .02, 2400), 700, .09, 2, keep=lambda v: v[:, 2] < .48)
def gorilla_head():
    p = [ball((0, .16, .04), (.165, .19, .19), FUR), ball((0, .33, -.03), (.09, .14, .14), FUR, .09), ball((0, .065, .19), (.112, .092, .115), FACE, .04), cone((-.1, .212, .195), (.1, .212, .195), .04, .04, FACE, .02),
         ball((.034, .118, .282), (.026, .02, .018), FACE, .02), ball((-.034, .118, .282), (.026, .02, .018), FACE, .02), ball((0, .15, .2), (.075, .06, .04), FACE, .03),
         ball((.052, .172, .222), .014, lin('#5a3413'), .003), ball((-.052, .172, .222), .014, lin('#5a3413'), .003), ball((.16, .17, .02), (.02, .035, .025), FACE, .02), ball((-.16, .17, .02), (.02, .035, .025), FACE, .02),
         cone((-.055, .03, .29), (.055, .03, .29), .008, .008, lin('#2a2020'), .01)]
    return furry(sculpt(p, .012, 4200), 1100, .06, 4, keep=lambda v: (v[:, 2] < .1) | (v[:, 1] > .27))
def gorilla_walk():
    p = [ball((0, .92, .32), (.36, .34, .4), FUR), ball((0, .74, -.3), (.32, .32, .4), FUR, .2), cone((0, 1.05, .45), (0, 1.12, .72), .24, .18, FUR, .1), cone((-.26, 1.0, .4), (.26, 1.0, .4), .19, .19, FUR, .1)]
    return furry(sculpt(p, .024, 5200, lambda v, c: fur(v, c, lambda v: (v[:, 1] - .72) * 4 * ((v[:, 2] < .25) & (v[:, 2] > -.6)))), 2400, .11, 3, lambda v: (v[:, 1] - .72) * 4 * ((v[:, 2] < .25) & (v[:, 2] > -.6)))
def gorilla_fore():
    return sculpt([cone((0, .05, 0), (.05, -.42, .03), .165, .115, FUR), cone((.05, -.42, .03), (0, -.82, .06), .12, .08, FUR, .05), ball((0, -.9, .09), (.085, .06, .1), FACE, .05)], .02, 1800, fur)
def gorilla_hind():
    return sculpt([cone((0, .05, 0), (.05, -.26, .12), .19, .13, FUR), cone((.05, -.26, .12), (.02, -.58, -.02), .12, .08, FUR, .05), ball((.02, -.65, .06), (.08, .05, .14), FACE, .05)], .02, 1800, fur)

JOBS = dict(dancerBody=dancer_body, dancerHead=dancer_head, dancerLeg=leg, armSpear=arm_spear, armShield=arm_shield, drummerBodyA=drum_robe(WHITE, RED), drummerHead=head, drummerArm=arm_drum,
    weaverBody=weaver_body, weaverHead=weaver_head, weaverArmL=arm_weave(-1), weaverArmR=arm_weave(1), gorillaSit=gorilla_sit, gorillaArm=gorilla_arm, gorillaHead=gorilla_head, gorillaWalk=gorilla_walk, gorillaFore=gorilla_fore, gorillaHind=gorilla_hind)
def run(n):
    m, c = JOBS[n](); return n, np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.uint32), np.asarray(m.vertex_normals, np.float32), np.clip(c, 0, 1)
if __name__ == '__main__':
    scene = trimesh.Scene(); total = 0
    with ProcessPoolExecutor(4) as ex:
        for n, v, f, nn, c in ex.map(run, JOBS):
            total += len(f); rgba = np.concatenate([(c * 255).astype(np.uint8), np.full((len(c), 1), 255, np.uint8)], 1)
            scene.add_geometry(trimesh.Trimesh(v, f, vertex_normals=nn, vertex_colors=rgba, process=False), node_name=n, geom_name=n); print(n, len(f))
    scene.export(OUT); print('triangles', total, 'KB', os.path.getsize(OUT) // 1024)
