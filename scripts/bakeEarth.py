"""Bakes the real Earth data used by the 3D world.
Satellite colour: Sentinel 2 cloudless 2016 by EOX (CC BY 4.0). Elevation: Terrain Tiles on AWS.
Clouds: NASA GIBS, VIIRS true colour. Moon: NASA SVS CGI Moon Kit.
Usage: python3 scripts/bakeEarth.py [cacheFolder]"""
import io, json, math, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
Image.MAX_IMAGE_PIXELS = None
cache = sys.argv[1] if len(sys.argv) > 1 else '/tmp/earthCache'
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'earth')
os.makedirs(cache, exist_ok=True); os.makedirs(out, exist_ok=True)

def usable(p):
    try: Image.open(p).verify(); return True
    except Exception: return False

def fetch(url, name):
    p = os.path.join(cache, name)
    if not usable(p):
        for k in range(5):
            try:
                d = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'journeyBake/1.0'}), timeout=90).read()
                Image.open(io.BytesIO(d)).verify()   # servers sometimes answer with an error page
                open(p, 'wb').write(d); break
            except Exception as e:
                time.sleep(2 + 3 * k)
        else: raise SystemExit('failed ' + url)
    return p

def satellite(w, s, e, n, px, name):
    """Fetched as 1024 px tiles, so the server never refuses the size."""
    k = max(1, px // 1024); im = Image.new('RGB', (px, px)); t = px // k
    def one(a):
        i, j = a
        x0, x1 = w + (e - w) * i / k, w + (e - w) * (i + 1) / k
        y1, y0 = n - (n - s) * j / k, n - (n - s) * (j + 1) / k
        u = f'https://tiles.maps.eox.at/wms?service=wms&request=getmap&version=1.1.1&layers=s2cloudless&srs=EPSG:4326&bbox={x0},{y0},{x1},{y1}&width={t}&height={t}&format=image/jpeg'
        return i, j, Image.open(fetch(u, f'sat_{name}_{px}_{i}_{j}.jpg')).convert('RGB')
    with ThreadPoolExecutor(4) as ex:
        for i, j, a in ex.map(one, [(i, j) for i in range(k) for j in range(k)]): im.paste(a, (i * t, j * t))
    im.save(os.path.join(out, f'{name}Colour.webp'), quality=82, method=6)

def merc(lat): return (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2
def elevation(w, s, e, n, px, z, name):
    N = 2 ** z
    tx0, tx1 = int((w + 180) / 360 * N), int((e + 180) / 360 * N)
    ty0, ty1 = int(merc(n) * N), int(merc(s) * N)
    big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    def one(a):
        x, y = a
        im = np.asarray(Image.open(fetch(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', f'dem_{z}_{x}_{y}.png')).convert('RGB')).astype(np.float32)
        return x, y, im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
    jobs = [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]
    with ThreadPoolExecutor(8) as ex:
        for x, y, h in ex.map(one, jobs): big[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = h
    lon = np.linspace(w, e, px); lat = np.linspace(n, s, px)
    c = (lon + 180) / 360 * N * 256 - tx0 * 256 - .5
    r = np.array([merc(a) for a in lat]) * N * 256 - ty0 * 256 - .5
    R, C = np.meshgrid(r, c, indexing='ij')
    h = map_coordinates(big, [R, C], order=1, mode='nearest')
    h = gaussian_filter(h, .7)
    v = np.clip(h * 8, 0, 65535).astype(np.uint16)   # eighths of a metre
    rgb = np.zeros((px, px, 3), np.uint8); rgb[..., 0] = v >> 8; rgb[..., 1] = v & 255
    Image.fromarray(rgb).save(os.path.join(out, f'{name}Height.webp'), lossless=True, quality=100, method=6, exact=True)
    print(name, 'height', h.min(), h.max(), len(jobs), 'tiles')
    return h

part = sys.argv[2] if len(sys.argv) > 2 else 'all'
boxes = {}
def box(name, lat, lon, half, px, hpx=0, z=0):
    b = [lon - half, lat - half, lon + half, lat + half]
    boxes[name] = b
    if part == 'sky': return
    satellite(*b, px, name)
    if hpx: elevation(*b, hpx, z, name)

box('africa', -2.35, 29.74, 13, 2048)
box('lakes', -2.35, 29.74, 3, 2048)
box('rwanda', -1.95, 29.75, .78, 3072, 1024, 11)
box('nyanza', -2.352, 29.741, .10, 2048, 1024, 13)
box('kigali', -1.951, 30.095, .085, 2048, 768, 13)
box('virunga', -1.47, 29.50, .16, 2048, 1024, 12)
json.dump(boxes, open(os.path.join(out, 'boxes.json'), 'w'))

# Clouds: how much whiter one real day is than the cloud free Blue Marble.
def gibs(layer, t, name):
    im = Image.new('RGB', (4096, 2048))
    def one(a):
            i, j = a
            u = f'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS={layer}&SRS=EPSG:4326&BBOX={-180+i*90},{0-j*90},{-90+i*90},{90-j*90}&WIDTH=1024&HEIGHT=1024&FORMAT=image/jpeg' + (f'&TIME={t}' if t else '')
            return i, j, Image.open(fetch(u, f'{name}_{i}_{j}.jpg')).convert('RGB')
    with ThreadPoolExecutor(4) as ex:
        for i, j, t_ in ex.map(one, [(i, j) for i in range(4) for j in range(2)]): im.paste(t_, (i * 1024, j * 1024))
    return np.asarray(im).astype(np.float32) / 255
days = [gibs('VIIRS_SNPP_CorrectedReflectance_TrueColor', d, 'viirs' + d.replace('-', '')) for d in ('2019-09-21', '2019-09-22')]
base = gibs('BlueMarble_NextGeneration', '', 'bmng')
def cloud(a):
    lum = a.mean(2); sat = a.max(2) - a.min(2)
    c = np.clip((lum - .28 - base.mean(2) * .45) / .5, 0, 1) * np.clip(1 - sat * 2.6, 0, 1)
    return np.where(lum < .02, -1, c)
a, b = map(cloud, days)
c = np.where(a < 0, np.maximum(b, 0), a)
lat = np.linspace(90, -90, 2048)[:, None]
c *= np.clip((74 - abs(lat)) / 12, 0, 1)
c = np.maximum(c, 0) ** .85
Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(os.path.join(out, 'clouds.webp'), quality=72, method=6)
m = Image.open(fetch('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_2k.tif', 'moon.tif')).convert('RGB').resize((1024, 512))
m.save(os.path.join(out, 'moon.webp'), quality=80)
