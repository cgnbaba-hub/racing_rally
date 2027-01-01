"""Cuts SWISSIMAGE aerial pictures (© swisstopo) into small tiles for the maps of the game.

Usage: python3 tools/satellite.py [schlieren|frutt] [jobs]
Writes public/map/<area>/<level>-<column>-<row>.webp and public/map/<area>.json.
"""
import io, json, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from math import ceil, cos, hypot, radians
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'public'
SERVICE = 'https://wms.geo.admin.ch/?'
SIZE = 512


def schlieren():
    data = json.loads((ROOT / 'stage/schlieren.json').read_text())
    (lon, lat), (w, d) = data['origin'], data['bounds']

    def box(x0, z0, x1, z1):
        # The game works with metres around one point, so the cut runs along degrees.
        east = lambda x: lon + x / (111320 * cos(radians(lat)))
        north = lambda z: lat - z / 111170
        return 'EPSG:4326', (north(z1), east(x0), north(z0), east(x1))

    return dict(area=(-w, -d, w, d), box=box, levels=(3, 0.6), near=lambda *_: True)


def frutt():
    data = json.loads((ROOT / 'stage/road.json').read_text())
    east, north = data['origin']
    route = [(x, z) for x, _, z, _ in data['points'][::10]]
    box = lambda x0, z0, x1, z1: ('EPSG:2056', (east + x0, north - z1, east + x1, north - z0))

    def near(x0, z0, x1, z1, reach=230):
        return any(hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1)) < reach for x, z in route)

    return dict(area=(-2100, -300, 2800, 15300), box=box, levels=(8, 1.25), near=near)


def fetch(box, file):
    crs, values = box
    query = dict(SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap', LAYERS='ch.swisstopo.swissimage', STYLES='',
                 CRS=crs, BBOX=','.join(f'{v:.8f}' for v in values), WIDTH=SIZE, HEIGHT=SIZE, FORMAT='image/jpeg')
    for attempt in range(4):
        try:
            with urllib.request.urlopen(SERVICE + urllib.parse.urlencode(query), timeout=25) as reply:
                picture = Image.open(io.BytesIO(reply.read())).convert('RGB')
            break
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)
    file.parent.mkdir(parents=True, exist_ok=True)
    picture.save(file, 'WEBP', quality=68, method=5)


def build(name, jobs):
    plan = dict(schlieren=schlieren, frutt=frutt)[name]()
    x0, z0, x1, z1 = plan['area']
    levels, work = [], []
    for index, scale in enumerate(plan['levels']):
        step = scale * SIZE
        tiles = []
        for row in range(ceil((z1 - z0) / step)):
            for column in range(ceil((x1 - x0) / step)):
                left, top = x0 + column * step, z0 + row * step
                area = left, top, left + step, top + step
                if index and not plan['near'](*area):
                    continue
                tiles.append(f'{column}-{row}')
                file = ROOT / f'map/{name}/{index}-{column}-{row}.webp'
                if not file.exists():
                    work.append((plan['box'](*area), file))
        levels.append(dict(scale=scale, tiles=tiles))
    print(name, [len(level['tiles']) for level in levels], 'missing', len(work), flush=True)
    with ThreadPoolExecutor(jobs) as pool:
        list(pool.map(lambda item: fetch(*item), work))
    (ROOT / f'map/{name}.json').write_text(json.dumps(dict(
        source='SWISSIMAGE, © swisstopo, ' + SERVICE, left=x0, top=z0, right=x1, bottom=z1, size=SIZE, levels=levels), separators=(',', ':')))


if __name__ == '__main__':
    build(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4)
