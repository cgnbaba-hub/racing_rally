"""Rebuild the private stage data with system Python, GDAL and NumPy."""
import json
import hashlib
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from osgeo import osr, gdal
import numpy as np

gdal.UseExceptions()
RAW = Path(__file__).resolve().parent / 'raw'
OUT = RAW.parent.parent / 'public' / 'stage'
RAW.mkdir(exist_ok=True)
OUT.mkdir(exist_ok=True, parents=True)
BOXES = {
    'kerns': '8.275,46.889,8.31,46.908',
    'north': '8.268,46.860,8.317,46.890',
    'middle': '8.26,46.810,8.327,46.862',
    'south': '8.25,46.760,8.313,46.812',
}
LAYERS = ['swissalti3d', 'swissimage-dop10']


def fetch(url, file, digest=None):
    if not file.exists():
        temp = file.with_suffix('.partial')
        subprocess.run(['curl', '-fsSL', '--retry', '3', '-A',
                        'racing_rally/0.1 (private offline simulation)', url, '-o', str(temp)], check=True)
        temp.replace(file)
    sha = hashlib.sha256(file.read_bytes()).hexdigest()
    if digest and digest.lower() != sha:
        raise ValueError(f'Checksum mismatch: {file}')
    return dict(file=file.name, url=url, sha256=sha)


def tags(w):
    return {e.get('k'): e.get('v') for e in w.findall('tag')}


def project(points):
    a, b = osr.SpatialReference(), osr.SpatialReference()
    a.ImportFromEPSG(4326)
    a.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    b.ImportFromEPSG(2056)
    return np.array(osr.CoordinateTransformation(a,b).TransformPoints(points))[:, :2]


def read_osm():
    files, nodes, ways = [], {}, {}
    for name, box in BOXES.items():
        file = RAW / (name+'.osm')
        files.append(fetch('https://api.openstreetmap.org/api/0.6/map?bbox='+box, file))
        root = ET.parse(file)
        files[-1]['timestamp'] = root.find('meta').get('osm_base') if root.find('meta') is not None else None
        for n in root.findall('node'):
            nodes[int(n.get('id'))] = (float(n.get('lon')),float(n.get('lat')))
        for w in root.findall('way'):
            ways[int(w.get('id'))] = ([int(n.get('ref')) for n in w.findall('nd')],tags(w))
    xy = dict(zip(nodes,project(list(nodes.values()))))
    return files, xy, ways


def route(xy, ways):
    # Use the connected, named alignment, excluding adjacent service drives.
    graph = {}
    for wid,(ids,t) in ways.items():
        if t.get('name') not in ['Melchtalerstrasse','Fruttstrasse','Tannalpstrasse'] or t.get('highway') not in ['secondary','tertiary','residential','unclassified']:
            continue
        for a,b in zip(ids,ids[1:]):
            graph.setdefault(a,[]).append((b,wid))
            graph.setdefault(b,[]).append((a,wid))
    start, end = 338911646, 10155595803
    seen = {start:None}
    queue = [start]
    for a in queue:
        for b,wid in graph[a]:
            if b not in seen:
                seen[b] = a,wid
                queue.append(b)
    ids, edges = [end], []
    while ids[-1] != start:
        a,wid = seen[ids[-1]]
        ids.append(a)
        edges.append(wid)
    ids.reverse()
    edges.reverse()
    assert all(i in ids for i in [250155574,3428582425,1953042728,666273778,942948586])
    return ids, edges, np.array([xy[i] for i in ids])


def catalog(layer):
    url = f'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.{layer}/items?bbox=8.23,46.755,8.33,46.92&limit=100'
    files = {}
    page = 0
    while url:
        path = RAW / f'{layer}-{page}.json'
        fetch(url,path)
        data = json.loads(path.read_bytes())
        for feature in data['features']:
            _,year,tile = feature['id'].split('_')
            for name,asset in feature['assets'].items():
                if '_2_2056' in name and name.endswith('.tif') and year > files.get(tile,('',))[0]:
                    files[tile] = (year,asset)
        url = next((link['href'] for link in data['links'] if link['rel']=='next'),None)
        page += 1
    return files


def rasters(points):
    # A 400 m buffer keeps the road away from the edge of the source mosaic.
    tiles = set()
    for x,y in points:
        for i in range(int((x-400)//1000),int((x+400)//1000)+1):
            for j in range(int((y-400)//1000),int((y+400)//1000)+1):
                tiles.add(f'{i}-{j}')
    for layer in LAYERS:
        entries = catalog(layer)
        print(layer,len(tiles),'tiles',flush=True)
        def download(tile):
            year,a = entries[tile]
            file = RAW / a['href'].split('/')[-1]
            return fetch(a['href'],file,a['checksum:multihash'][4:])
        with ThreadPoolExecutor(4) as pool:
            assets = list(pool.map(download,sorted(tiles)))
        yield assets


if __name__ == '__main__':
    files,xy,ways = read_osm()
    ids,edges,points = route(xy,ways)
    print(len(ids),np.min(points,axis=0),np.max(points,axis=0),flush=True)
    print([(wid,ways[wid][1].get('width')) for wid in set(edges) if 'width' in ways[wid][1]])
    alti,photo = rasters(points)
    (OUT/'sources.json').write_text(json.dumps(dict(osm=files,alti=alti,photo=photo),indent=2)+'\n')
