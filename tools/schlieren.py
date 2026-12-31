"""Export a flat city driving area from a local OpenStreetMap extract."""
from pathlib import Path
from hashlib import sha256
from math import cos, radians, hypot
import json
import subprocess
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parent
raw = root / 'raw' / 'schlieren.osm'
url = 'https://api.openstreetmap.org/api/0.6/map?bbox=8.433,47.388,8.462,47.404'
if not raw.exists():
    raw.parent.mkdir(exist_ok=True)
    subprocess.run(['curl', '-fsSL', '--retry', '3', url, '-o', str(raw)], check=True)
doc = ET.parse(raw).getroot()
lon, lat = 8.4475, 47.396
bounds = [1050, 850]
nodes = {}
trees, roads, rails, buildings, crossings = [], [], [], [], set()

def tags(item):
    return {tag.get('k'): tag.get('v') for tag in item.findall('tag')}

def inside(p, margin=0):
    return all(abs(coord) < extent + margin for coord, extent in zip(p, bounds))

def number(tag, default):
    try:
        return float(tag.removesuffix(' m'))
    except (AttributeError, ValueError):
        return default

for node in doc.findall('node'):
    p = [round((float(node.get('lon')) - lon) * 111320 * cos(radians(lat)), 2),
         round((lat - float(node.get('lat'))) * 111170, 2)]
    nodes[node.get('id')] = p
    t = tags(node)
    if t.get('natural') == 'tree' and inside(p):
        trees.append(p)
    if t.get('highway') == 'crossing' and t.get('crossing') != 'unmarked':
        crossings.add(node.get('id'))

classes = {'primary', 'secondary', 'tertiary', 'unclassified', 'living_street', 'residential'}
for way in doc.findall('way'):
    t = tags(way)
    refs = [nd.get('ref') for nd in way.findall('nd')]
    pts = [nodes[i] for i in refs]
    if len(pts) < 2 or not any(inside(p, 20) for p in pts):
        continue
    ident = int(way.get('id'))
    if t.get('building') not in (None, 'no', 'roof', 'construction') and len(pts) >= 4 and refs[0] == refs[-1]:
        if t.get('building:min_level') or number(t.get('min_height'), 0) > 2:
            continue
        # Keep the outline so that the collision walls match the rendered facade.
        area = abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts, pts[1:]))) / 2
        if area < 14:
            continue
        floors = number(t.get('building:levels'), (1 if area < 80 else 2 + ident % 3))
        height = round(max(3, min(85, number(t.get('height'), floors * 3.1 + 0.5))), 1)
        buildings.append([ident, height, pts[:-1]])
    elif t.get('railway') in ('tram', 'rail') and t.get('tunnel') != 'yes':
        rails.append(pts)
    elif t.get('highway', '').removesuffix('_link') in classes and t.get('access') not in ('no', 'private'):
        main = t['highway'].removesuffix('_link') in ('primary', 'secondary', 'tertiary')
        lanes = number(t.get('lanes'), 1 if t.get('oneway') == 'yes' else 2)
        width = round(min(15, max(5.2, number(t.get('width'), lanes * (3.55 if main else 3.05)))), 1)
        roads.append(dict(id=ident, name=t.get('name', ''), width=width, points=pts,
                          stripe=lanes >= 2 and main, crossings=[i for i,r in enumerate(refs) if r in crossings]))

city = dict(source=url, sha256=sha256(raw.read_bytes()).hexdigest(), license='© OpenStreetMap contributors, ODbL 1.0',
            origin=[lon,lat], bounds=bounds, roads=roads, buildings=buildings, trees=trees, rails=rails)
out = root.parent / 'public' / 'stage' / 'schlieren.json'
out.write_text(json.dumps(city, ensure_ascii=False, separators=(',',':'))+'\n', encoding='utf8')
print(len(roads), 'ways,', len(buildings), 'buildings,', len(trees), 'trees')
