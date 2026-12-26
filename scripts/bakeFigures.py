"""Sculpts the people, their clothes and the gorillas from the owner's reference photos and videos.
Bodies are smooth solid shapes (signed distance fields, then marching cubes); cloth is a pleated surface laid over them.
Each limb is its own part, with its origin at the joint, so the site can make it dance.
Usage: python3 scripts/bakeFigures.py   (needs numpy, scikit image, fast simplification)"""
import json, os, struct
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from skimage.measure import marching_cubes
import fast_simplification
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models', 'figures.glb')
V = lambda *a: np.array(a, float)
def lin(h): c = np.array([int(h[i:i+2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
SKIN, SKIN2, PALM, LIP, HAIR = lin('#5f3a28'), lin('#744a34'), lin('#9a6b52'), lin('#6e3a30'), lin('#0f0b0a')
WHITE, BLACK, STRAW, GOLD = lin('#f1ece0'), lin('#0e0d0f'), lin('#ead9a6'), lin('#c99a3c')
RED, OCHRE, GREEN = lin('#a8261c'), lin('#d59a2c'), lin('#4c8a34')
FUR, SILVER, FACE, BARE = lin('#29262b'), lin('#a8a49e'), lin('#2b2729'), lin('#4a4446')

# Solid shapes -----------------------------------------------------------------------------------
def cone(a, b, r0, r1, c, k=.03, sq=(1, 1, 1), sub=False):   # round capsule with two radii, optionally squashed
    a, b, sq = np.array(a, float), np.array(b, float), np.array(sq, float)
    def f(p):
        q = p / sq; A = a / sq; d = b / sq - A
        h = np.clip(((q - A) @ d) / (d @ d + 1e-9), 0, 1)
        return (np.linalg.norm(q - A - h[..., None] * d, axis=-1) - (r0 + (r1 - r0) * h)) * sq.min()
    r = max(r0, r1) * sq.max(); return f, c, k, np.minimum(a, b) - r, np.maximum(a, b) + r, sub
def ball(p0, r, c, k=.03, sub=False):
    p0, r = np.array(p0, float), np.array(r if np.ndim(r) else (r, r, r), float)
    def f(p):
        q = (p - p0) / r; n = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / r, axis=-1) + 1e-9; return n * (n - 1) / g
    return f, c, k, p0 - r, p0 + r, sub
def both(fn): return [*fn(1), *fn(-1)]   # the same shape left and right
def field(prims, p):
    d = None
    for f, c, k, _a, _b, sub in prims:
        e = f(p)
        if d is None: d = e
        elif sub: h = np.clip(.5 - .5 * (d + e) / k, 0, 1); d = d + (-e - d) * h + k * h * (1 - h)
        else: h = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = d + (e - d) * h - k * h * (1 - h)
    return d
def sculpt(prims, cell, faces, paint=None):
    """Returns vertices, faces, normals, colour with a fourth channel (fur length)."""
    solid = [p for p in prims if not p[5]]
    lo = np.min([p[3] for p in solid], 0) - .04; hi = np.max([p[4] for p in solid], 0) + .04
    n = np.ceil((hi - lo) / cell).astype(int) + 1
    P = np.stack(np.meshgrid(*[lo[i] + cell * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).astype(np.float32)
    v, t, *_ = marching_cubes(field(prims, P), 0); v = v * cell + lo
    if len(t) > faces: v, t = fast_simplification.simplify(v.astype(np.float32), t.astype(np.int32), target_count=faces)
    v = v.astype(float); e = cell * .8
    nn = np.stack([field(prims, v + e * np.eye(3)[i]) - field(prims, v - e * np.eye(3)[i]) for i in range(3)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-9
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (fn * nn[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    ds = np.stack([p[0](v) for p in solid], -1); w = np.exp(-np.clip(ds - ds.min(-1, keepdims=True), 0, 1) * 220)
    col = (w @ np.array([p[1] for p in solid])) / w.sum(-1, keepdims=True)
    col = np.concatenate([col, np.zeros((len(v), 1))], 1)
    if paint: col = paint(v, col)
    return dict(v=v, f=t, n=nn, c=col, uv=None)
def band(c, mask, col): c = c.copy(); c[mask, :3] = col; return c
def join(*parts):
    o = 0; fs = []
    for p in parts: fs.append(p['f'] + o); o += len(p['v'])
    uv = np.concatenate([p['uv'] if p['uv'] is not None else np.zeros((len(p['v']), 2)) for p in parts]) if any(p['uv'] is not None for p in parts) else None
    return dict(v=np.concatenate([p['v'] for p in parts]), f=np.concatenate(fs), n=np.concatenate([p['n'] for p in parts]), c=np.concatenate([p['c'] for p in parts]), uv=uv)
def tint(n, c): return np.concatenate([np.broadcast_to(c, (n, 3)), np.zeros((n, 1))], 1)

# Surfaces ---------------------------------------------------------------------------------------
def sheet(P, colour, wrap=False, uv=None):   # P is (rows, columns, 3)
    R, C = P.shape[:2]
    du = np.roll(P, -1, 1) - np.roll(P, 1, 1) if wrap else np.gradient(P, axis=1)
    if wrap: du[:, 0] = P[:, 1] - P[:, -2]; du[:, -1] = du[:, 0]
    n = np.cross(du, np.gradient(P, axis=0)); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    i = np.arange(R - 1)[:, None] * C + np.arange(C - 1)[None]; i = i.ravel()
    f = np.concatenate([np.stack([i, i + 1, i + C], 1), np.stack([i + 1, i + C + 1, i + C], 1)])
    U, W = np.meshgrid(np.linspace(0, 1, C), np.linspace(1, 0, R)); q = np.stack([U, W], -1) if uv is None else uv
    fold = np.clip(1 - 9 * np.linalg.norm(np.gradient(n, axis=1), axis=-1) * 0, .5, 1).ravel()
    c = tint(R * C, colour); c[:, :3] *= fold[:, None]
    return dict(v=P.reshape(-1, 3), f=f, n=n.reshape(-1, 3), c=c, uv=q.reshape(-1, 2))
def orb(p, r, colour, a=10, b=7, sq=(1, 1, 1)):
    th, ph = np.meshgrid(np.linspace(0, 2 * np.pi, a), np.linspace(0, np.pi, b)); d = np.stack([np.sin(ph) * np.sin(th), np.cos(ph), np.sin(ph) * np.cos(th)], -1)
    s = sheet(np.array(p) + d * r * np.array(sq), colour, True); s['n'] = d.reshape(-1, 3); s['f'] = s['f'][:, ::-1]; s['uv'] = None
    fn = np.cross(s['v'][s['f'][:, 1]] - s['v'][s['f'][:, 0]], s['v'][s['f'][:, 2]] - s['v'][s['f'][:, 0]])
    if (fn * s['n'][s['f'][:, 0]]).sum() < 0: s['f'] = s['f'][:, ::-1]
    return s
def tube(pts, r, colour, sides=6, taper=1.0):
    pts = np.array(pts, float); d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=-1, keepdims=True) + 1e-9
    ref = np.where(np.abs(d[:, 1:2]) > .9, V(1, 0, 0), V(0, 1, 0)); s = np.cross(d, ref); s /= np.linalg.norm(s, axis=-1, keepdims=True) + 1e-9; q = np.cross(d, s)
    a = np.linspace(0, 2 * np.pi, sides + 1); rr = r * np.linspace(1, taper, len(pts))[:, None, None]
    o = s[:, None] * np.cos(a)[None, :, None] + q[:, None] * np.sin(a)[None, :, None]
    m = sheet(pts[:, None] + o * rr, colour, True); m['n'] = o.reshape(-1, 3); m['uv'] = None
    fn = np.cross(m['v'][m['f'][:, 1]] - m['v'][m['f'][:, 0]], m['v'][m['f'][:, 2]] - m['v'][m['f'][:, 0]])
    if (fn * m['n'][m['f'][:, 0]]).sum() < 0: m['f'] = m['f'][:, ::-1]
    return m
def strands(roots, dirs, length, width, colour, droop, seed, segs=5, keep=.18):
    """Long hair or grass: thin tapered strips that fall under their own weight and stay clear of the body."""
    r = np.random.default_rng(seed); vs, fs, cs, ns = [], [], [], []
    for o, d in zip(roots, dirs):
        d = d / np.linalg.norm(d); L = length * r.uniform(.72, 1.08); side = np.cross(d, V(0, 1, 0) + r.normal(0, .25, 3)); side /= np.linalg.norm(side) + 1e-9
        p = np.array(o, float); base = len(vs); vel = d.copy(); c = colour * r.uniform(.8, 1.1); out = V(d[0], .25, d[2]); out /= np.linalg.norm(out)
        for i in range(segs + 1):
            w = width * (1 - (i / segs) ** 3 * .8)
            vs += [p - side * w, p + side * w]; cs += [c * (.78 + .22 * (i / segs) ** .5)] * 2; ns += [out, out]
            vel = vel + V(0, -droop, 0) / segs; p = p + vel / np.linalg.norm(vel) * L / segs
            h = np.hypot(p[0], p[2] + .02)
            if p[1] < .02 and h < keep: k = keep / max(h, 1e-3); p[0] *= k; p[2] = (p[2] + .02) * k - .02
            if i < segs: a = base + 2 * i; fs += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
    c = np.clip(np.array(cs), 0, 1); return dict(v=np.array(vs), f=np.array(fs), n=np.array(ns), c=np.concatenate([c, np.zeros((len(c), 1))], 1), uv=None)

# People -----------------------------------------------------------------------------------------
def head_prims(s=1.0, soft=0):   # s narrows the jaw for women
    return [ball((0, .188, -.014), (.075, .087, .095), SKIN), ball((0, .118, .024), (.055 * s, .078, .06), SKIN, .035), ball((0, .094, .05), (.036 * s, .042, .04), SKIN, .03), ball((0, .046, .066), (.02 * s, .0155, .016), SKIN, .025),
        cone((0, -.07, -.014), (0, .06, -.012), .05 * s, .046 * s, SKIN, .03), *both(lambda q: [ball((q * .04 * s, .07, .018), (.0145, .017, .024), SKIN, .03), ball((q * .0395, .124, .06), (.017, .016, .017), SKIN, .02),
        ball((q * .0305, .152, .098), (.019, .0125, .0155), SKIN, .012, True), cone((q * .012, .1725, .0865), (q * .049, .1715, .068), .0085 - soft, .0062, SKIN, .012),
        cone((q * .0165, .1572, .0835), (q * .031, .1598, .0835), .0041, .0043, SKIN, .003), cone((q * .031, .1598, .0835), (q * .0455, .1548, .0735), .0043, .0038, SKIN, .003),
        cone((q * .0175, .1465, .081), (q * .031, .1435, .0805), .0034, .0036, SKIN, .004), cone((q * .031, .1435, .0805), (q * .0445, .148, .0725), .0036, .003, SKIN, .004),
        ball((q * .0145, .1195, .0965), (.0098, .0082, .0095), SKIN, .007), ball((q * .0078, .1132, .1085), (.0042, .0035, .006), SKIN, .003, True),
        ball((q * .0755, .14, -.012), (.0085, .029, .018), SKIN, .008), ball((q * .082, .142, -.006), (.005, .017, .01), SKIN, .005, True)]),
        cone((0, .162, .086), (0, .13, .1025), .0078, .0108, SKIN, .012), ball((0, .122, .1065), (.0118, .0098, .0108), SKIN, .008),
        cone((-.022, .0952, .083), (-.006, .0992, .0935), .0042, .0066, SKIN, .005), cone((.022, .0952, .083), (.006, .0992, .0935), .0042, .0066, SKIN, .005), cone((-.006, .0992, .0935), (.006, .0992, .0935), .0064, .0064, SKIN, .004),
        cone((-.018, .0835, .083), (.018, .0835, .083), .0058, .0058, SKIN, .006), ball((0, .0822, .0885), (.014, .0062, .0062), SKIN, .006),
        cone((-.0225, .0912, .091), (0, .0895, .101), .0024, .0034, SKIN, .002, (1, 1, 1), True), cone((.0225, .0912, .091), (0, .0895, .101), .0024, .0034, SKIN, .002, (1, 1, 1), True)]
def eyes():
    out = []
    for q in (1, -1):
        c = V(q * .0308, .1515, .0705); e = orb(c, .0131, lin('#c9beb1'), 26, 19); w = V(q * .03, -.03, 1); d = (e['v'] - c) / .0131; look = d @ (w / np.linalg.norm(w))
        e['c'] = band(band(e['c'], look > .885, lin('#24140c')), look > .97, BLACK * .3); out.append(e)
    return out
def teeth(): return tube([V(x, .0902 + 5 * x * x, .0868 - 9 * x * x) for x in np.linspace(-.016, .016, 7)], .0036, lin('#e2d9ca'))
# Hair, brows and lips are drawn by the site, crisp at any distance.
def head_man(): return join(sculpt(head_prims(), .0036, 6400), *eyes(), teeth())
def head_woman():
    # Hair gathered at the back, and the fine gold band of an umushagiriro dancer across the brow.
    m = sculpt([*head_prims(.92, .002), ball((0, .2, -.03), (.0805, .09, .096), HAIR, .006), ball((0, .235, -.115), (.052, .05, .045), HAIR, .02)], .0036, 6400)
    t = np.linspace(0, 2 * np.pi, 41); ring = lambda y, r, tilt=0: np.stack([.081 * r * np.sin(t), y + tilt * np.cos(t), -.012 + .1 * r * np.cos(t)], 1)
    parts = [tube(ring(.213, 1.0, .004), .0045, GOLD), *[orb(V(q * .08, .108, -.006), .007, GOLD) for q in (1, -1)]]
    for a in np.arange(-.9, .95, .3): parts.append(orb(V(.0835 * np.sin(a), .217, -.012 + .103 * np.cos(a)), .0052, WHITE, 7, 5))
    return join(m, *eyes(), teeth(), *parts)
def mane():
    # The umugara: a long pale mane from the crown down the back. Origin at the neck joint.
    r = np.random.default_rng(2); roots, dirs = [], []
    while len(roots) < 760:
        d = r.normal(0, 1, 3); d /= np.linalg.norm(d)
        if d[1] < -.05 or d[2] > .55: continue
        p = V(0, .19, -.014) + d * V(.079, .09, .098)
        if p[2] > .03 and p[1] < .245: continue
        roots.append(p); dirs.append(d * V(1.0, .35, .8) + V(0, -.05, -.45))
    return strands(roots, dirs, .8, .008, lin('#fff0cc'), 5.6, 3, 8, .135)
def brow_band():
    t = np.linspace(0, 2 * np.pi, 49); return join(*[tube(np.stack([.0815 * np.sin(t), y - .006 * (1 - np.cos(t)), -.013 + .1005 * np.cos(t)], 1), .0056, c) for y, c in ((.212, WHITE), (.2205, BLACK), (.229, WHITE))])
TORSO_M = [ball((0, 1.235, -.005), (.142, .19, .098), SKIN), ball((0, 1.06, .0), (.126, .15, .086), SKIN, .05), ball((0, .945, -.005), (.142, .1, .105), SKIN, .05), cone((0, 1.38, -.012), (0, 1.52, -.012), .056, .052, SKIN, .03),
    *both(lambda q: [ball((q * .074, 1.335, .043), (.08, .046, .036), SKIN, .05), ball((q * .165, 1.405, -.004), (.05, .048, .05), SKIN, .04), cone((q * .03, 1.5, -.025), (q * .15, 1.43, -.015), .034, .036, SKIN, .04),
        ball((q * .105, 1.24, -.03), (.052, .13, .062), SKIN, .04), cone((q * .02, 1.43, .034), (q * .12, 1.436, .018), .008, .008, SKIN, .035), ball((q * .075, 1.33, -.078), (.055, .07, .024), SKIN, .03),
        *[ball((q * .028, y, .074), (.025, .021, .014), SKIN, .012) for y in (1.055, 1.11, 1.165)]]),
    cone((0, 1.36, -.115), (0, 1.02, -.1), .012, .012, SKIN, .03, (1, 1, 1), True), cone((0, 1.33, .112), (0, 1.03, .103), .008, .006, SKIN, .02, (1, 1, 1), True)]
TORSO_F = [ball((0, 1.235, -.006), (.118, .18, .086), SKIN), ball((0, 1.075, 0), (.098, .15, .075), SKIN, .05), ball((0, .945, -.008), (.15, .1, .112), SKIN, .06), cone((0, 1.37, -.012), (0, 1.52, -.012), .047, .042, SKIN, .03),
    *both(lambda q: [ball((q * .055, 1.272, .066), (.056, .056, .05), SKIN, .02), ball((q * .145, 1.4, -.004), (.043, .043, .044), SKIN, .04), cone((q * .03, 1.485, -.02), (q * .13, 1.42, -.012), .027, .03, SKIN, .04), cone((q * .02, 1.42, .028), (q * .1, 1.426, .014), .007, .007, SKIN, .035)])]
def surface(prims, y, th, off):   # the point on a body at height y, looking out at angle th, lifted by off
    d = V(np.sin(th), 0, np.cos(th)); s = np.linspace(.02, .4, 160); f = field(prims, V(0, y, 0) + d * s[:, None]); i = np.nonzero(f < 0)[0]; return V(0, y, 0) + d * ((s[i[-1]] if len(i) else .05) + off)
def loop(prims, y, th, off, most):   # a string round the neck
    p = surface(prims, y, th, off); r = np.hypot(p[0], p[2]); k = min(1, most / r); return V(p[0] * k, y, p[2] * k)
def front(prims, x, y, off):   # the same, looking straight at the chest
    z = np.linspace(.3, -.05, 180); f = field(prims, np.stack([x + 0 * z, y + 0 * z, z], 1)); i = np.nonzero(f < 0)[0]; return V(x, y, (z[i[0]] if len(i) else .03) + off)
def torso_intore():
    # Bare chest, the beaded strap that crosses it, and the long white fringes at the neck.
    m = sculpt(TORSO_M, .008, 6000); r = np.random.default_rng(5); parts = [m]
    ahead = [front(TORSO_M, .085 - .215 * u, 1.455 - .43 * u, .007) for u in np.linspace(0, 1, 26)]
    behind = [V(1, 1, -1) * front([(lambda q, g=p[0]: g(q * V(1, 1, -1)), *p[1:]) for p in TORSO_M], .085 - .215 * u, 1.455 - .43 * u, .007) for u in np.linspace(0, 1, 26)]
    for s in (ahead, behind):
        parts.append(tube(np.array(s), .0085, WHITE, 6))
        for i in range(0, len(s), 2): parts.append(orb(s[i] + V(0, 0, .006 if s is ahead else -.006), .0075, BLACK if i % 4 else RED, 6, 5))
    t = np.linspace(0, 2 * np.pi, 33)
    for y, dip in ((1.484, .018), (1.472, .026)): parts.append(tube(np.array([loop(TORSO_M, y - dip * (np.cos(a) + 1) / 2, a, .005, .068) for a in t]), .0072, WHITE))
    for i in range(30):
        x = -.036 + .072 * (i / 29) + r.normal(0, .003); n = 8; L = r.uniform(.17, .25)
        parts.append(tube([front(TORSO_M, x * (1 + .5 * k / n), 1.452 - L * k / n, .008 + .003 * (i % 3)) for k in range(n + 1)], .0042, WHITE * r.uniform(.85, 1), 4))
    return join(*parts)
def fat(prims, by): return [(lambda q, g=p[0]: g(q) - by, *p[1:]) for p in prims if not p[5]]
# The shirt, the dancer's top, their necklines and woven bands are drawn by the site over these shapes.
def torso_shirt(): return sculpt([p for i, p in enumerate(fat(TORSO_M, .008))], .0085, 5200)
def torso_woman():
    m = sculpt(fat(TORSO_F, .003), .008, 5600); t = np.linspace(0, 2 * np.pi, 33)
    return join(m, tube(np.array([loop(TORSO_F, 1.468 - .014 * (np.cos(a) + 1), a, .006, .062) for a in t]), .0052, GOLD))
def upper_arm(sleeve=False):
    def f():
        p = [ball((0, -.012, 0), (.052, .06, .054), SKIN), cone((0, 0, 0), (0, -.28, 0), .042, .032, SKIN, .03), ball((0, -.125, .016), (.037, .075, .036), SKIN, .02), ball((.004, -.12, -.02), (.034, .08, .032), SKIN, .02), ball((0, -.28, -.006), (.031, .032, .033), SKIN, .02)]
        if not sleeve: return sculpt(p, .006, 1300)
        c = cone((0, .005, 0), (0, -.12, 0), .06, .058, WHITE, .004)
        return sculpt([*p, c], .006, 1800)
    return f
def fore_arm(grip=False):
    # Palm faces inward (toward x below zero) when the arm hangs; the thumb is in front.
    def f():
        p = [cone((0, 0, 0), (0, -.25, 0), .031, .02, SKIN, .03, (.95, 1, 1.05)), ball((.002, -.07, .004), (.034, .075, .037), SKIN, .02), ball((-.002, -.298, .002), (.0145, .046, .036), SKIN, .02)]
        for i, (z, L) in enumerate(((.027, .068), (.009, .078), (-.009, .072), (-.026, .056))):
            a = V(-.001, -.334 - .004 * (1.5 - abs(i - 1.5)), z)
            if grip: b = a + V(-.03, -.02, 0); c = b + V(-.022, .026, 0)
            else: b = a + V(-.004, -L * .55, z * .18); c = b + V(-.012, -L * .45, z * .1)
            p += [cone(a, b, .0088, .0078, SKIN, .006), cone(b, c, .0078, .0062, SKIN2, .004)]
        th = (V(-.012, -.275, .032), V(-.026, -.308, .05) if not grip else V(-.036, -.32, .034), V(-.03, -.34, .058) if not grip else V(-.045, -.345, .02))
        p += [cone(th[0], th[1], .0125, .0095, SKIN, .01), cone(th[1], th[2], .0092, .0072, SKIN2, .004)]
        return sculpt(p, .0042, 2600, lambda v, c: band(c, (v[:, 0] < -.0135) & (v[:, 1] < -.262) & (v[:, 1] > -.335), PALM))
    return f
def thigh(): return sculpt([cone((0, .02, 0), (0, -.42, .008), .084, .052, SKIN), ball((0, -.17, .02), (.074, .15, .072), SKIN, .04), ball((0, -.42, .016), (.048, .05, .05), SKIN, .03)], .009, 1100)
def shin_prims():
    return [cone((0, 0, .004), (0, -.42, 0), .048, .031, SKIN), ball((0, -.13, -.022), (.046, .1, .05), SKIN, .03), cone((0, -.05, .03), (0, -.34, .02), .02, .016, SKIN, .02), ball((0, -.462, -.026), (.031, .032, .036), SKIN, .02), *both(lambda q: [ball((q * .028, -.425, -.002), .012, SKIN, .012)]),
        cone((0, -.448, .012), (.004, -.474, .105), .034, .022, SKIN, .03, (1.12, .8, 1)), *[cone((.03 - .0155 * i, -.482, .112 - .006 * i), (.032 - .0165 * i, -.485, .15 - .008 * i), .0115 - .001 * i, .0095 - .0008 * i, SKIN2, .008) for i in range(5)]]
def shin(bells):
    # Amayugi: rows of iron bells tied round the shins, heard with every stamp.
    def f():
        m = sculpt(shin_prims(), .0065, 2200); r = np.random.default_rng(9); o = [m]
        if bells:
            for j, y in enumerate((-.24, -.283, -.326, -.369)):
                for i in range(9):
                    a = (i + .5 * (j % 2)) / 9 * 2 * np.pi; k = .061 - .02 * j / 3
                    o.append(orb(V(np.sin(a) * k, y + r.normal(0, .004), np.cos(a) * k - .004), .0205, lin(['#2b2320', '#4a3a2c', '#1b1716'][(i + j) % 3]), 7, 5, (1, .92, 1)))
        return join(*o)
    return f

# Clothes. A second channel, uv, places the woven pattern.
def skirt(top, bottom, rx0, rz0, rx1, rz1, folds, amp, colour, rows=26, cols=121, hem=None, flare=1.3, lift=0.0, gap=None, tight=.12):
    th = np.linspace(0, 2 * np.pi, cols) if gap is None else np.linspace(gap[0], gap[1], cols); u = np.linspace(0, 1, rows)[:, None]
    r = np.random.default_rng(int(folds * 7)); ph = r.uniform(0, 6.28, 4); yb = bottom + (hem(th) if hem else 0); y = top + (yb - top) * u
    k = u ** (1 / flare); a = amp * np.clip((u - tight * .2) / .9, 0, 1) ** .7
    wave = np.sin(folds * th + ph[0] + .5 * np.sin(2 * th + ph[1]) + .5 * u) + .45 * np.sin(np.round(folds * 1.9) * th + ph[2] - .7 * u) + .25 * np.sin(np.round(folds * .5) * th + ph[3])
    rx = rx0 + (rx1 - rx0) * k + a * wave + lift + .004 * np.sin(folds * 3 * th) * (1 - u); rz = rz0 + (rz1 - rz0) * k + a * wave + lift + .004 * np.sin(folds * 3 * th) * (1 - u)
    hip = np.clip(u / .16, 0, 1); hip = hip * hip * (3 - 2 * hip); rx = rx + .046 * hip * (1 - .6 * u); rz = rz + .026 * hip * (1 - .6 * u)
    P = np.stack([rx * np.sin(th), np.broadcast_to(y, rx.shape), rz * np.cos(th) - .004], -1)
    s = sheet(P, colour, gap is None); shade = np.clip(.86 + .2 * wave, .5, 1.1); s['c'][:, :3] *= shade.reshape(-1, 1) if amp > .004 else 1; return s
def puff(p, r, colour, seed=1):
    q = np.random.default_rng(seed); ds = q.normal(0, 1, (26, 3)) * V(.6, .5, .6) + V(0, -.6, 0); return strands([p] * 26, ds, r * 2.6, .005, colour, 1.6, seed, 3, 0)
def skirt_yellow(): return skirt(1.005, .33, .146, .112, .215, .2, 9, .02, WHITE, hem=lambda t: .06 * np.cos(t * 2 + .5) + .05 * np.sin(t))
def wrap_leopard(): return skirt(1.03, .75, .146, .113, .185, .16, 6, .007, WHITE, 14, 97, hem=lambda t: .05 * np.cos(2 * t) - .03 * np.sin(t), lift=.014)
def belt_intore():
    # Twisted black cords and tassels swinging over the cloth.
    r = np.random.default_rng(4); t = np.linspace(0, 2 * np.pi, 49); o = [tube(np.stack([.164 * np.sin(t), 1.022 + 0 * t, .13 * np.cos(t)], 1), .013, BLACK), tube(np.stack([.167 * np.sin(t), 1.0 + 0 * t, .134 * np.cos(t)], 1), .009, WHITE)]
    for i in range(16):
        a = i / 16 * 2 * np.pi + .1; b = a + r.uniform(-.5, .5); L = r.uniform(.3, .44); n = 8; u = np.linspace(0, 1, n)
        R = .17 + .034 * np.clip(u * 3, 0, 1) + .05 * u ** .8 + .016; ang = a + (b - a) * u; p = np.stack([R * np.sin(ang), 1.0 - L * u - .02 * np.sin(u * 3.1), R * .86 * np.cos(ang)], 1); o.append(tube(p, .0055, BLACK, 5))
        for q in (2, 4, 6): o.append(orb(p[q], .0095, WHITE if q == 4 else BLACK, 6, 5))
        o.append(puff(p[-1], .024, BLACK if i % 3 else GOLD, i))
    return join(*o)
def skirt_dots(): return skirt(1.01, .2, .15, .116, .235, .215, 8, .021, WHITE)
def apron():
    s = skirt(1.03, .62, .15, .116, .202, .176, 5, .006, WHITE, 16, 81, hem=lambda t: .1 * np.sin(t) + .05 * np.abs(t) - .02, lift=.017, gap=(-2.0, 2.0)); r = np.random.default_rng(8); t = np.linspace(0, 2 * np.pi, 41)
    o = [s, tube(np.stack([.167 * np.sin(t), 1.03 + 0 * t, .133 * np.cos(t)], 1), .009, BLACK)]
    for p in (V(-.06, .56, .235), V(.13, .72, .215), V(-.215, .5, .09)): o.append(puff(p, .045, WHITE, int(p[1] * 100)))
    for i in range(9):   # long braided side fringe
        a = -1.75 + i * .06; u = np.linspace(0, 1, 9); R = .174 + .034 * np.clip(u * 3, 0, 1) + .07 * u; o.append(tube(np.stack([R * np.sin(a - .1 * u), 1.0 - (.5 + .012 * i) * u, R * .88 * np.cos(a - .1 * u)], 1), .0052, WHITE if i % 2 else lin('#55545a'), 4))
    for p in o[1:]: p['uv'] = np.full((len(p['v']), 2), .02)
    return join(*o)
def skirt_blue(): return skirt(1.02, .1, .128, .1, .285, .26, 9, .026, WHITE, 34, 145, flare=1.15)
def sash():
    """The umushanana: a length of silk over the left shoulder, wound across the body and falling in deep folds."""
    A, B = V(.115, 1.452, 0), V(-.125, 1.0, 0); d = (A - B) / np.linalg.norm(A - B); n = V(d[1], -d[0], 0); C = (A + B) / 2 + V(-.008, -.02, -.006)
    phi = np.linspace(0, 2 * np.pi, 81); w = np.linspace(-1, 1, 23); s = np.linspace(.45, .0, 260); out = np.zeros((len(w), len(phi), 3))
    for i, a in enumerate(phi):
        q = d * np.sin(a) + V(0, 0, 1) * np.cos(a); half = .052 + .06 * np.abs(np.cos(a)) + .03 * (np.sin(a) < 0) * abs(np.sin(a))
        for j, ww in enumerate(w):
            o = C + n * ww * half; pts = o + q * s[:, None]; f = field(TORSO_F, pts) - .012; k = np.nonzero(f < 0)[0]; r = s[k[0]] if len(k) else .1
            out[j, i] = o + q * (r + .013 + .009 * np.sin(ww * 9.5 + 1.2 * np.sin(a)) + .005 * np.sin(ww * 17 + 2 * a))
    wound = sheet(out.transpose(1, 0, 2), WHITE); parts = [wound]
    # The loose cowl in front: it hangs from the shoulder and gathers at the opposite hip.
    t = np.linspace(0, 1, 40); k = np.linspace(0, 1, 26); P = np.zeros((26, 40, 3))
    for j, q in enumerate(k):
        a = V(.115 + .03 * q, 1.462 - .05 * q, .062 + .015 * q); b = V(-.15 - .01 * q, 1.03 - .07 * q, .06 + .035 * q); drop = .02 + .34 * q
        c = a + (b - a) * t[:, None]; sag = 4 * t * (1 - t) * (1 - .25 * (t - .5)); c[:, 1] -= drop * sag; c[:, 2] += (.07 + .075 * q) * np.sin(np.pi * t) ** .8 + .014 * np.sin(q * 20 + 2 * t) * np.sin(np.pi * t); P[j] = c
    parts.append(sheet(P, WHITE))
    # And the free end down the back.
    u = np.linspace(0, 1, 26)[:, None]; x = np.linspace(-1, 1, 21)[None]; Q = np.stack([.1 + x * (.05 + .07 * u) + .02 * u, 1.45 - .72 * u + 0 * x, -.075 - .09 * u ** .6 - .012 * np.sin(x * 9 + 2 * u) * (.4 + u)], -1); parts.append(sheet(Q, WHITE))
    m = join(*parts); m['c'][:, :3] *= np.clip(.95, 0, 1); return m
def beads():   # bracelets, at the wrist of a hanging forearm
    t = np.linspace(0, 2 * np.pi, 21); return join(*[tube(np.stack([.0265 * np.sin(t), y + 0 * t, .028 * np.cos(t)], 1), .0055, c) for y, c in ((-.205, GOLD), (-.217, WHITE), (-.229, GOLD))])
def cuff():   # the small patterned shield worn at the left wrist
    s = sheet(np.stack(np.broadcast_arrays(.024 + .012 * np.cos(np.linspace(-1.2, 1.2, 13))[None] * np.linspace(1, 1.1, 21)[:, None], np.linspace(-.17, -.42, 21)[:, None], np.linspace(-.055, .055, 13)[None] * (1 - .55 * (np.linspace(-1, 1, 21)[:, None]) ** 4)), -1), WHITE)
    x, y, z = s['v'].T; s['c'] = band(s['c'], np.abs(((y * 1.0 + np.abs(z) * 1.1) % .05) - .025) < .0085, BLACK); s['uv'] = None; return s
def spear():   # origin at the grip
    o = [tube([(0, y, 0) for y in np.linspace(-.62, .78, 8)], .0105, lin('#8a5a30'), 7)]; y = np.linspace(.76, 1.02, 12); w = .034 * np.sin(np.pi * ((y - .76) / .26) ** .7) + .002
    for q in (1, -1): o.append(sheet(np.stack([np.stack([-w, y, 0 * y], 1), np.stack([0 * w, y, 0 * y + q * .007], 1), np.stack([w, y, 0 * y], 1)], 1), lin('#b98a4e')))
    for p in o: p['uv'] = None
    return join(*o)

# Drummer of the hall, and the weavers -------------------------------------------------------------
def drum_robe():
    p = [cone((0, 1.33, 0), (0, .95, 0), .15, .15, WHITE, .04, (1.05, 1, .8)), cone((-.165, 1.4, 0), (.165, 1.4, 0), .062, .062, SKIN), cone((0, 1.4, 0), (0, 1.52, 0), .055, .05, SKIN),
         cone((0, .98, 0), (0, .16, 0), .15, .21, WHITE, .05, (1, 1, .85)), cone((-.17, 1.42, .0), (.15, 1.0, .06), .06, .08, RED, .02), ball((.09, .04, .09), (.045, .035, .1), SKIN), ball((-.09, .04, .09), (.045, .035, .1), SKIN)]
    def paint(v, c):
        x, y, z = v.T; c = band(c, (y < 1.0) & (y > .1) & (abs(((x * .8 + (1.36 - y)) % .24) - .12) < .012), RED); c = band(c, (y > .13) & (y < .2), RED); return band(c, (y > .98) & (y < 1.03), OCHRE)
    return sculpt(p, .0115, 4200, paint)
def weaver_body():
    c = lin('#c97f2a')
    p = [cone((0, .2, 0), (0, .55, .02), .17, .13, c, .05, (1.05, 1, .85)), cone((0, .55, .02), (0, .74, .03), .12, .125, c, .05, (1.05, 1, .8)), cone((-.13, .8, .03), (.13, .8, .03), .05, .05, SKIN), cone((0, .8, .03), (0, .94, .02), .048, .043, SKIN),
         *both(lambda q: [ball((q * .055, .69, .11), (.055, .055, .05), c, .02)]), cone((.1, .14, .08), (.36, .13, .42), .11, .08, c, .08), cone((-.1, .14, .08), (.12, .1, .52), .11, .075, c, .08),
         cone((.36, .11, .42), (.02, .07, .62), .07, .045, c, .05), cone((-.14, .82, .02), (.14, .4, .12), .06, .09, WHITE, .02), cone((0, .11, .56), (-.22, .05, .6), .045, .035, SKIN, .03)]
    return sculpt(p, .01, 5200, lambda v, q: band(q, (abs((v[:, 1] * 1.3 + v[:, 0]) % .16 - .08) < .008) & (v[:, 1] < .55), RED))
def arm_weave(s):
    def f():
        e, h = V(.07 * s, -.24, .04), V(-.09 * s, -.27, .27); d = (h - e) / np.linalg.norm(h - e)
        return sculpt([cone((0, 0, 0), e, .044, .033, SKIN), cone(e, h, .033, .021, SKIN), ball(h + d * .035, (.032, .018, .036), SKIN, .02), *[cone(h + d * .06 + V(o, 0, 0), h + d * .11 + V(o * 1.1, -.02, 0), .008, .0065, SKIN2, .006) for o in (-.02, -.007, .007, .02)]], .006, 1900)
    return f

# Gorillas ----------------------------------------------------------------------------------------
# Colour channel four is the length of the hair in tenths of a metre; zero is bare skin.
def coat(length, silver=None, bare=None, brown=0):
    def paint(v, c):
        L = length(v) if callable(length) else np.full(len(v), float(length)); c = c.copy(); n = .5 + .5 * np.sin(v[:, 0] * 31 + 3 * np.sin(v[:, 1] * 17)) * np.sin(v[:, 2] * 23)
        c[:, :3] *= (.85 + .3 * n)[:, None]
        if silver is not None: s = np.clip(silver(v), 0, 1)[:, None]; c[:, :3] += (SILVER * (.8 + .25 * n[:, None]) - c[:, :3]) * s; L = L * (1 - .55 * s[:, 0])
        if brown: k = np.clip((v[:, 1] - .24) * 9, 0, 1)[:, None] * brown; c[:, :3] += (lin('#3a2318') - c[:, :3]) * k
        if bare is not None: b = np.clip(bare(v), 0, 1); c[:, :3] += (BARE - c[:, :3]) * b[:, None] * .8; L = L * (1 - b)
        skin = np.abs(c[:, :3] - FACE).sum(1) < .004; c[:, 3] = np.where(skin & (bare is None), 0, L); return c
    return paint
def g_head():
    # High crest, heavy brow, deep eyes, broad heart shaped nostrils: a mountain gorilla.
    p = [ball((0, .165, -.005), (.122, .13, .15), FUR), ball((0, .275, -.05), (.06, .082, .125), FUR, .1), cone((0, .0, -.1), (0, .14, -.08), .16, .15, FUR, .1), *both(lambda q: [ball((q * .092, .1, .035), (.06, .1, .085), FUR, .05)]),
         ball((0, .068, .165), (.09, .083, .085), FACE, .04), cone((-.075, .19, .142), (0, .2, .172), .027, .031, FACE, .025), cone((.075, .19, .142), (0, .2, .172), .027, .031, FACE, .025),
         cone((0, .175, .178), (0, .118, .226), .026, .027, FACE, .025), *both(lambda q: [ball((q * .034, .104, .232), (.03, .027, .024), FACE, .016), ball((q * .025, .098, .258), (.0125, .0105, .017), BLACK * .5, .006, True),
         ball((q * .046, .155, .195), (.027, .019, .024), FACE, .014, True), cone((q * .026, .1735, .171), (q * .068, .167, .152), .0088, .007, FACE, .008), cone((q * .028, .139, .172), (q * .064, .141, .154), .0075, .006, FACE, .008),
         ball((q * .125, .15, -.012), (.013, .032, .022), FACE, .012), cone((q * .052, .128, .185), (q * .062, .066, .192), .015, .013, FACE, .02)]),
         ball((0, .06, .218), (.07, .032, .04), FACE, .025), ball((0, .012, .19), (.06, .03, .045), FACE, .025), cone((-.066, .03, .222), (0, .036, .268), .0048, .0048, FACE, .006, (1, 1, 1), True), cone((.066, .03, .222), (0, .036, .268), .0048, .0048, FACE, .006, (1, 1, 1), True)]
    def L(v):
        x, y, z = v.T; f = np.linalg.norm((v - V(0, .095, .235)) / V(.112, .118, .14), axis=1); ear = (abs(x) > .118) & (abs(y - .15) < .035) & (abs(z + .012) < .03); return np.where(ear, 0, np.clip((f - 1) * 1.6, 0, 1) * .38)
    def paint(v, c):
        q = coat(L, brown=.7)(v, c); q[:, 3] = L(v); return q
    m = sculpt(p, .0068, 7600, paint); o = [m]
    for q in (1, -1):
        c = V(q * .0465, .1545, .163); e = orb(c, .0155, lin('#2a1c14'), 16, 11); d = (e['v'] - c) / .0155 @ V(0, 0, 1); e['c'] = band(band(e['c'], d > .75, lin('#4a2912')), d > .93, BLACK * .2); o.append(e)
    return join(*o)
def g_walk():
    # Standing on four limbs: tall shoulders, a long back sloping to the hips, a deep belly.
    p = [ball((0, .92, .24), (.33, .33, .36), FUR), ball((0, .74, -.12), (.31, .3, .4), FUR, .16), ball((0, .74, -.46), (.26, .25, .22), FUR, .16), cone((-.25, 1.02, .34), (.25, 1.02, .34), .19, .19, FUR, .1), cone((0, 1.06, .36), (0, 1.13, .66), .24, .19, FUR, .12)]
    S = lambda v: (v[:, 1] - .73) * 5 * np.clip((.16 - v[:, 2]) * 6, 0, 1); return sculpt(p, .021, 3600, coat(lambda v: .68 - .1 * (v[:, 1] < .6), S))
def g_walk_black():
    m = g_walk(); s = m['c'][:, :3].mean(1) > .05; m['c'][s, :3] = FUR * 1.2; m['c'][:, 3] = .7; return m
def g_fore():
    p = [cone((0, .08, 0), (.07, -.42, -.05), .17, .12, FUR), ball((.03, -.18, .02), (.14, .2, .13), FUR, .06), cone((.07, -.42, -.05), (0, -.84, .05), .13, .072, FUR, .05), ball((.05, -.58, -.03), (.115, .17, .11), FUR, .06),
         ball((0, -.9, .075), (.075, .055, .07), FACE, .03), *[cone((-.052 + .035 * i, -.935, .1), (-.054 + .036 * i, -.955, .055), .024, .02, FACE, .012) for i in range(4)]]
    return sculpt(p, .014, 2600, coat(lambda v: .95 * np.clip((v[:, 1] + .88) * 7, 0, 1)))
def g_hind(silver):
    def f():
        p = [ball((0, -.06, .02), (.17, .23, .2), FUR), cone((0, -.05, .02), (.07, -.32, .16), .17, .115, FUR, .06), cone((.07, -.32, .16), (.04, -.6, -.03), .115, .07, FUR, .05), cone((.04, -.655, -.05), (.05, -.665, .15), .052, .042, FACE, .03, (1.2, .9, 1)), *[cone((.0 + .024 * i, -.67, .16), (.0 + .026 * i, -.678, .2 - .006 * i), .017, .014, FACE, .01) for i in range(5)]]
        return sculpt(p, .014, 2200, coat(lambda v: .66 * np.clip((v[:, 1] + .62) * 9, 0, 1), (lambda v: (v[:, 1] + .22) * 4 * (v[:, 2] < .16)) if silver else None))
    return f
def g_sit(silver):
    # Resting on his haunches with a full belly, one knee raised, the bare chest showing.
    def f():
        p = [ball((0, .42, .0), (.4, .42, .4), FUR), ball((0, .82, -.03), (.36, .36, .27), FUR, .12), *both(lambda q: [ball((q * .15, .95, .15), (.17, .12, .1), FUR, .05), ball((q * .32, 1.05, -.02), (.17, .16, .17), FUR, .08)]), cone((0, 1.1, -.04), (0, 1.32, .06), .23, .18, FUR, .1),
             cone((.24, .24, .08), (.44, .5, .42), .19, .135, FUR, .08), cone((.44, .5, .42), (.36, .12, .56), .125, .08, FUR, .05), cone((.36, .055, .52), (.37, .05, .72), .055, .045, FACE, .03, (1.2, .9, 1)), *[cone((.31 + .028 * i, .045, .73), (.31 + .03 * i, .04, .78), .018, .015, FACE, .01) for i in range(5)],
             cone((-.24, .22, .08), (-.52, .28, .42), .19, .13, FUR, .08), cone((-.52, .28, .42), (-.3, .1, .6), .12, .08, FUR, .05), cone((-.27, .085, .6), (-.18, .075, .76), .052, .042, FACE, .03, (1.1, 1, 1))]
        chest = lambda v: 2.2 * (1 - np.linalg.norm((v - V(0, .92, .22)) / V(.27, .17, .16), axis=1)); return sculpt(p, .019, 5600, lambda v, c: sit_paint(v, c, chest, silver))
    return f
def sit_paint(v, c, chest, silver):
    foot = np.abs(c[:, :3] - FACE).sum(1) < .004; q = coat(lambda v: .62 * np.ones(len(v)), (lambda v: (-v[:, 2] - .12) * 6 * ((v[:, 1] > .2) & (v[:, 1] < 1.02))) if silver else None, chest)(v, c); q[foot, 3] = 0; return q
def g_arm(rest):
    # rest: the long arm hangs over the knee. Otherwise it brings leaves to the mouth.
    def f():
        e, h = (V(.13, -.42, .1), V(.02, -.62, .47)) if rest else (V(.17, -.4, .16), V(-.12, -.24, .5)); d = (h - e) / np.linalg.norm(h - e); m = h + d * .05
        p = [cone((-.03, .02, 0), e, .145, .118, FUR), ball(e * .45, (.14, .18, .14), FUR, .06), cone(e, h, .125, .07, FUR, .05), ball(e + (h - e) * .4, .105, FUR, .05), ball(m, .062, FACE, .03), *[cone(m + V(-.045 + .03 * i, -.01, .04), m + V(-.045 + .03 * i, -.05, .06), .021, .018, FACE, .01) for i in range(4)]]
        a = sculpt(p, .015, 2600, coat(lambda v: .95 * np.clip((np.linalg.norm(v - h, axis=1) - .09) * 9, 0, 1)))
        if rest: return a
        o = [a]; r = np.random.default_rng(6)
        for i in range(5):
            q = m + V(-.02, .0, .05); b = q + V(r.uniform(-.2, .16), r.uniform(.06, .26), r.uniform(.0, .12)); o.append(tube([q + V(.12, -.12, 0), q, (q + b) / 2 + V(0, .02, 0), b], .005, GREEN * .7, 5))
            for k in range(4):
                c = q + (b - q) * (.35 + .2 * k); w = r.normal(0, 1, 3); w /= np.linalg.norm(w); s = np.cross(w, V(0, 0, 1)); s /= np.linalg.norm(s) + 1e-6; t = np.linspace(0, 1, 6); L = .1
                o.append(sheet(np.stack([c + w * L * t[:, None] + s * (g * .026 * np.sin(np.pi * t) ** .8)[:, None] for g in (-1, 0, 1)], 1), GREEN * r.uniform(.7, 1.3)))
        for x in o: x['uv'] = None
        return join(*o)
    return f

JOBS = dict(headMan=head_man, headWoman=head_woman, mane=mane, browBand=brow_band, torsoIntore=torso_intore, torsoShirt=torso_shirt, torsoWoman=torso_woman, upperArm=upper_arm(), sleeveArm=upper_arm(True), foreArm=fore_arm(), gripArm=fore_arm(True), thigh=thigh, shin=shin(False), shinBells=shin(True),
    skirtYellow=skirt_yellow, wrapLeopard=wrap_leopard, beltIntore=belt_intore, skirtDots=skirt_dots, apron=apron, skirtBlue=skirt_blue, sash=sash, beads=beads, cuff=cuff, spear=spear,
    drummerBodyA=drum_robe, weaverBody=weaver_body, weaverArmL=arm_weave(-1), weaverArmR=arm_weave(1),
    gorillaHead=g_head, gorillaWalk=g_walk, gorillaWalkBlack=g_walk_black, gorillaFore=g_fore, gorillaHind=g_hind(True), gorillaHindBlack=g_hind(False), gorillaSit=g_sit(True), gorillaSitBlack=g_sit(False), gorillaArm=g_arm(False), gorillaRest=g_arm(True))
def run(n): return n, JOBS[n]()

def write_glb(parts, path):
    blob = bytearray(); views, acc, meshes, nodes = [], [], [], []
    def put(a, comp, kind, norm=False, target=34962, stride=None):
        while len(blob) % 4: blob.append(0)
        d = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d), 'target': target, **({'byteStride': stride} if stride else {})}); blob.extend(d)
        acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind, **({'normalized': True} if norm else {})}); return len(acc) - 1
    for name, m in parts:
        v = m['v'].astype('<f4'); at = {'POSITION': put(v, 5126, 'VEC3')}; acc[-1]['min'] = v.min(0).tolist(); acc[-1]['max'] = v.max(0).tolist()
        n8 = np.zeros((len(v), 4), np.int8); n8[:, :3] = np.round(np.clip(m['n'], -1, 1) * 127); a = put(n8, 5120, 'VEC3', True, stride=4); at['NORMAL'] = a
        at['COLOR_0'] = put(np.round(np.clip(m['c'], 0, 1) ** V(.5, .5, .5, 1) * 255).astype(np.uint8), 5121, 'VEC4', True)
        if m['uv'] is not None: at['TEXCOORD_0'] = put(m['uv'].astype('<f4'), 5126, 'VEC2')
        f = m['f'].astype('<u4').ravel(); small = len(v) < 65536; idx = put(f.astype('<u2') if small else f, 5123 if small else 5125, 'SCALAR', target=34963)
        meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': idx}]}); nodes.append({'mesh': len(meshes) - 1, 'name': name})
    while len(blob) % 4: blob.append(0)
    j = json.dumps({'asset': {'version': '2.0', 'generator': 'bakeFigures'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex: parts = list(ex.map(run, JOBS))
    for n, m in parts: print(n, len(m['f']))
    write_glb(parts, OUT); print('triangles', sum(len(m['f']) for _, m in parts), 'KB', os.path.getsize(OUT) // 1024)
