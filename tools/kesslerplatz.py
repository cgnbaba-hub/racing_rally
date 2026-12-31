"""Extract local roof triangles and orthophoto in the unmodified game frame."""
from pathlib import Path
import hashlib
import json
import math
import re
import subprocess
import zipfile
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'tools' / 'raw'
OUT = ROOT / 'public' / 'stage'
SOURCES = {
    '1091-13.zip': ('ch.swisstopo.swissbuildings3d_3_0/swissbuildings3d_3_0_2025_1091-13/swissbuildings3d_3_0_2025_1091-13_2056_5728.citygml.zip',
                    '92b7254a73f564a79e48adbb94d33f68a0924a3c5903b7da7fa9cd5838858422'),
    '1249.tif': ('ch.swisstopo.swissimage-dop10/swissimage-dop10_2025_2675-1249/swissimage-dop10_2025_2675-1249_0.1_2056.tif',
                 '3b8b651fe0fe6b198f75355311f9a58805b48659664e92193aa3954674c527de'),
    '1250.tif': ('ch.swisstopo.swissimage-dop10/swissimage-dop10_2025_2675-1250/swissimage-dop10_2025_2675-1250_0.1_2056.tif',
                 'f8b9b010199497b8bbf2a74bbb8b1bc07bf85cbc8a82ab079cabb34922ffbb3c'),
}
SPAWN = (-704, -56)
RADIUS = 250
LON, LAT = 8.4475, 47.396
EAST = 111320 * math.cos(math.radians(LAT))
SOUTH = 111170


def fetch():
    RAW.mkdir(exist_ok=True, parents=True)
    for file, (url, digest) in SOURCES.items():
        path = RAW / file
        if not path.exists():
            subprocess.run(['curl', '-fsSL', '--retry', '2', 'https://data.geo.admin.ch/' + url, '-o', str(path)], check=True)
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Check source revision for {file}')


def ortho():
    vrt = RAW / 'platz.vrt'
    subprocess.run(['gdalbuildvrt', '-q', str(vrt), str(RAW / '1249.tif'), str(RAW / '1250.tif')], check=True)
    subprocess.run(['gdalwarp', '-overwrite', '-q', '-s_srs','EPSG:2056', '-t_srs', 'EPSG:4326',
                    '-te', str(LON-1030/EAST), str(LAT-270/SOUTH), str(LON-378/EAST), str(LAT+382/SOUTH),
                    '-ts','2048','2048','-r','average','-of','JPEG','-co','QUALITY=88',
                    str(vrt), str(OUT / 'kesslerplatz.jpg')], check=True)
    (OUT / 'kesslerplatz.jpg.aux.xml').unlink(missing_ok=True)


def buildings():
    # Stream bounded CityGML 2.0 building records from this pinned 498 MB tile.
    with zipfile.ZipFile(RAW/'1091-13.zip') as archive, archive.open(archive.namelist()[0]) as src:
        rest = b''
        while block := src.read(1 << 20):
            records = (rest+block).split(b'</bldg:Building>')
            rest = records.pop()
            for record in records:
                ground = re.search(rb'name="GELAENDEPUNKT">\s*<gen:value>([.\d]+)', record)
                if not ground:
                    continue
                first = re.search(rb'<gml:posList>([.\d]+) ([.\d]+)', record)
                if not first or math.hypot(float(first[1])-2675460, float(first[2])-1250000)>370:
                    continue
                polygons = []
                for roof in re.findall(rb'<bldg:RoofSurface .*?</bldg:RoofSurface>', record, re.S):
                    for ring in re.findall(rb'<gml:posList>([^<]+)', roof):
                        coords = list(map(float,ring.split()))
                        if len(coords)==12:
                            polygons.append([tuple(coords[i:i+3]) for i in (0,3,6)])
                if polygons:
                    yield float(ground[1]), polygons


def localize():
    roofs = list(buildings())
    coords = list(dict.fromkeys(p for _,faces in roofs for tri in faces for p in tri))
    points = ''.join(f'{x} {y}\n' for x,y,_ in coords)
    result = subprocess.run(['gdaltransform','-s_srs','EPSG:2056','-t_srs','EPSG:4326'],
                            input=points,text=True,capture_output=True,check=True)
    xy={}
    for p,line in zip(coords,result.stdout.splitlines(),strict=True):
        lon,lat,_=map(float,line.split())
        xy[p]=((lon-LON)*EAST,(LAT-lat)*SOUTH)
    for g,faces in roofs:
        yield [[(*xy[p],p[2]-g) for p in tri] for tri in faces]


def inside(x,z,poly):
    test=False
    for (a,b),(c,d) in zip(poly,poly[1:]+poly[:1]):
        if (b>z)!=(d>z) and x < a+(z-b)*(c-a)/(d-b):
            test=not test
    return test


def extract():
    data=json.loads((OUT/'schlieren.json').read_text())
    grid=defaultdict(list)
    for ident,_,poly in data['buildings']:
        if min(math.dist(p,SPAWN) for p in poly)>RADIUS:
            continue
        xs,zs=zip(*poly)
        for i in range(math.floor(min(xs)/32),math.floor(max(xs)/32)+1):
            for j in range(math.floor(min(zs)/32),math.floor(max(zs)/32)+1):
                grid[i,j].append((ident,poly))
    areas=defaultdict(list)
    for faces in localize():
        scores=defaultdict(float)
        total=0
        for a,b,c in faces:
            x,z,_=[(u+v+w)/3 for u,v,w in zip(a,b,c)]
            area=abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
            total+=area
            for ident,poly in grid[math.floor(x/32),math.floor(z/32)]:
                if inside(x,z,poly):
                    scores[ident]+=area
        if scores and max(scores.values())>max(12,total*.62):
            areas[max(scores,key=scores.get)].extend(faces)
    return areas


def pack(areas):
    # Use an area-weighted low roof edge as eaves. Avoid tall penthouses,
    # projecting low garages and survey fragments changing a whole block.
    result = {}
    for ident, faces in areas.items():
        samples = []
        for a, b, c in faces:
            area = abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
            if area > 0.01 and max(a[2], b[2], c[2]) > 2.5:
                samples.append((min(a[2], b[2], c[2]), area))
        if not samples:
            continue
        left = sum(w for _, w in samples)*.3
        for h, weight in sorted(samples):
            left -= weight
            if left <= 0:
                break
        eave = round(max(2.6, h-.14), 2)
        indices = []
        positions = {}
        for tri in faces:
            if max(p[2] for p in tri) < eave:
                continue
            for x, z, y in tri:
                pt = (round(x, 2), round(max(y, eave+.08), 2), round(z, 2))
                indices.append(positions.setdefault(pt, len(positions)))
        if indices:
            result[str(ident)] = [eave, list(positions), indices]
    path = OUT/'kesslerplatz.json'
    path.write_text(json.dumps(result, separators=(',', ':'))+'\n')
    print(f'{len(result)} footprints, {sum(len(r[2]) for r in result.values())//3} roof triangles')


if __name__ == '__main__':
    fetch()
    ortho()
    pack(extract())
