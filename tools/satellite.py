"""Cuts SWISSIMAGE aerial pictures (© swisstopo) into small tiles for the maps of the game.

Usage: python3 tools/satellite.py [schlieren|frutt|zuerich] [jobs]
Writes public/map/<area>/<level>-<column>-<row>.webp and public/map/<area>.json.
"""
import io, json, shutil, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from math import ceil, cos, hypot, radians
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'public'
SERVICE = 'https://wms.geo.admin.ch/?'
SIZE = 512


def degrees(lon, lat):
    # The game works with metres around one point, so the cut runs along degrees.
    def box(x0, z0, x1, z1):
        east = lambda x: lon + x / (111320 * cos(radians(lat)))
        north = lambda z: lat - z / 111170
        return 'EPSG:4326', (north(z1), east(x0), north(z0), east(x1))

    return box


def schlieren():
    data = json.loads((ROOT / 'stage/schlieren.json').read_text())
    w, d = data['bounds']
    return dict(area=(-w, -d, w, d), box=degrees(*data['origin']), levels=(3, 0.6), near=lambda *_: True)


def zuerich():
    data = json.loads((ROOT / 'stage/zuerich.json').read_text())
    # The sharpest level only covers Schlieren. Both maps start in the same corner, so its tiles are copied.
    old = json.loads((ROOT / 'map/schlieren.json').read_text())
    copies = {f'2-{tile}': ROOT / f'map/schlieren/1-{tile}.webp' for tile in old['levels'][1]['tiles']}
    return dict(area=tuple(data['area']), box=degrees(*data['origin']), levels=(6, 1.25, 0.6),
                near=lambda *_: True, only={2: old['levels'][1]['tiles']}, copies=copies, quality={1: 60})


def frutt():
    data = json.loads((ROOT / 'stage/road.json').read_text())
    east, north = data['origin']
    route = [(x, z) for x, _, z, _ in data['points'][::10]]
    box = lambda x0, z0, x1, z1: ('EPSG:2056', (east + x0, north - z1, east + x1, north - z0))

    def near(x0, z0, x1, z1, reach=230):
        return any(hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1)) < reach for x, z in route)

    return dict(area=(-2100, -300, 2800, 15300), box=box, levels=(8, 1.25), near=near)


def fetch(box, file, quality=68):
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
    picture.save(file, 'WEBP', quality=quality, method=5)


def build(name, jobs):
    plan = dict(schlieren=schlieren, frutt=frutt, zuerich=zuerich)[name]()
    x0, z0, x1, z1 = plan['area']
    levels, work = [], []
    for index, scale in enumerate(plan['levels']):
        step = scale * SIZE
        tiles = []
        for row in range(ceil((z1 - z0) / step)):
            for column in range(ceil((x1 - x0) / step)):
                left, top = x0 + column * step, z0 + row * step
                area = left, top, left + step, top + step
                only = plan.get('only', {}).get(index)
                if (index and not plan['near'](*area)) or (only is not None and f'{column}-{row}' not in only):
                    continue
                tiles.append(f'{column}-{row}')
                file = ROOT / f'map/{name}/{index}-{column}-{row}.webp'
                copy = plan.get('copies', {}).get(f'{index}-{column}-{row}')
                if copy and not file.exists():
                    file.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(copy, file)
                elif not file.exists():
                    work.append((plan['box'](*area), file, plan.get('quality', {}).get(index, 68)))
        levels.append(dict(scale=scale, tiles=tiles))
    print(name, [len(level['tiles']) for level in levels], 'missing', len(work), flush=True)
    with ThreadPoolExecutor(jobs) as pool:
        list(pool.map(lambda item: fetch(*item), work))
    (ROOT / f'map/{name}.json').write_text(json.dumps(dict(
        source='SWISSIMAGE, © swisstopo, ' + SERVICE, left=x0, top=z0, right=x1, bottom=z1, size=SIZE, levels=levels), separators=(',', ':')))


if __name__ == '__main__':
    build(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4)
