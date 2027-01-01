"""Export one flat city map from Schlieren to central Zürich.

Usage: python3 tools/zuerich.py [download]
Caches OSM answers in tools/raw/zuerich/ and writes public/stage/zuerich.json.
Same projection and rules as tools/schlieren.py. Needs NumPy and shapely.
"""
import json, sys, time, urllib.error, urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import date
from math import cos, floor, hypot, radians
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'raw' / 'zuerich'
API = 'https://api.openstreetmap.org/api/0.6/'
LON, LAT = 8.4475, 47.396
AREA = (-1050, -850, 7900, 4000)
FETCH_MARGIN = 40
EAST = 111320 * cos(radians(LAT))
NORTH = 111170


def get(url, file):
    """Cached, polite GET. Returns False when the API refuses the box as too large."""
    if file.exists():
        return True
    for attempt in range(6):
        time.sleep(1)
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'map-export/1.0'})
            with urllib.request.urlopen(request, timeout=90) as reply:
                body = reply.read()
            if not body.rstrip().endswith(b'</osm>'):
                raise OSError('answer cut off')
            part = file.with_suffix('.part')
            part.write_bytes(body)
            part.replace(file)
            print('got', file.name, len(body), flush=True)
            return True
        except urllib.error.HTTPError as error:
            if error.code == 400:
                return False
            print('HTTP', error.code, file.name, flush=True)
            if attempt == 5:
                raise
            time.sleep(min(600, (60 if error.code in (429, 509) else 5) * 2 ** attempt))
        except OSError as error:
            print(error, file.name, flush=True)
            if attempt == 5:
                raise
            time.sleep(5 * 2 ** attempt)


def download():
    RAW.mkdir(parents=True, exist_ok=True)
    x0, z0, x1, z1 = AREA
    west, east = LON + (x0 - FETCH_MARGIN) / EAST, LON + (x1 + FETCH_MARGIN) / EAST
    south, north = LAT - (z1 + FETCH_MARGIN) / NORTH, LAT - (z0 - FETCH_MARGIN) / NORTH
    files = []

    def cell(l, b, r, t):
        box = f'{l:.6f},{b:.6f},{r:.6f},{t:.6f}'
        file = RAW / f'{box}.osm'
        marker = file.with_suffix('.split')
        if not marker.exists():
            if get(API + 'map?bbox=' + box, file):
                files.append(file)
                return
            marker.touch()
        mx, my = (l + r) / 2, (b + t) / 2
        for part in ((l, b, mx, my), (mx, b, r, my), (l, my, mx, t), (mx, my, r, t)):
            cell(*part)

    columns, rows = int((east - west) / 0.0125) + 1, int((north - south) / 0.008) + 1
    dx, dy = (east - west) / columns, (north - south) / rows
    for row in range(rows):
        for column in range(columns):
            cell(west + column * dx, south + row * dy, west + (column + 1) * dx, south + (row + 1) * dy)
    return files


def load(files):
    nodes, node_tags, ways, relations = {}, {}, {}, {}
    for file in files:
        for item in ET.parse(file).getroot():
            if item.tag not in ('node', 'way', 'relation'):
                continue
            ident = int(item.get('id'))
            tags = {tag.get('k'): tag.get('v') for tag in item.findall('tag')}
            if item.tag == 'node':
                nodes[ident] = ((float(item.get('lon')) - LON) * EAST, (LAT - float(item.get('lat'))) * NORTH)
                if tags:
                    node_tags[ident] = tags
            elif item.tag == 'way':
                ways[ident] = ([int(nd.get('ref')) for nd in item.findall('nd')], tags)
            else:
                relations[ident] = ([(m.get('type'), int(m.get('ref')), m.get('role')) for m in item.findall('member')], tags)
    return nodes, node_tags, ways, relations


if __name__ == '__main__' and sys.argv[1:] == ['download']:
    print(len(download()), 'boxes cached')
    sys.exit()


# ---------------------------------------------------------------- processing

CLASSES = {'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'living_street', 'residential', 'pedestrian'}
MAIN = {'trunk', 'primary', 'secondary', 'tertiary'}
CENTRE_X = 5500


def number(tag, default):
    try:
        return float(tag.removesuffix(' m'))
    except (AttributeError, ValueError):
        return default


def inside(p, margin=0):
    return AREA[0] - margin <= p[0] <= AREA[2] + margin and AREA[1] - margin <= p[1] <= AREA[3] + margin


def dm(p):
    return (int(round(p[0] * 10)), int(round(p[1] * 10)))


def pack(points):
    """Flat list, first point absolute, then differences."""
    flat, last = [], (0, 0)
    for p in points:
        flat += [p[0] - last[0], p[1] - last[1]]
        last = p
    return flat


def distance_to_segment(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)))
    return hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)


def simplify(points, tolerance, keep=()):
    """Douglas-Peucker on an open line, returns the indices that stay."""
    fixed = sorted({0, len(points) - 1, *keep})
    result, stack = set(fixed), list(zip(fixed, fixed[1:]))
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        worst = max(range(a + 1, b), key=lambda i: distance_to_segment(points[i], points[a], points[b]))
        if distance_to_segment(points[worst], points[a], points[b]) >= tolerance:
            result.add(worst)
            stack += [(a, worst), (worst, b)]
    return sorted(result)


def simplify_ring(ring, tolerance):
    far = max(range(len(ring)), key=lambda i: hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]))
    closed = ring + ring[:1]
    return [closed[i] for i in simplify(closed, tolerance, (far,))[:-1]]


def ring_area(pts):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))) / 2


def centroid(pts):
    ox, oz = pts[0]
    pairs = [((a[0] - ox, a[1] - oz), (b[0] - ox, b[1] - oz)) for a, b in zip(pts, pts[1:] + pts[:1])]
    twice = sum(a[0] * b[1] - b[0] * a[1] for a, b in pairs)
    if abs(twice) < 1:
        return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    return (ox + sum((a[0] + b[0]) * (a[0] * b[1] - b[0] * a[1]) for a, b in pairs) / (3 * twice),
            oz + sum((a[1] + b[1]) * (a[0] * b[1] - b[0] * a[1]) for a, b in pairs) / (3 * twice))


def in_ring(p, ring):
    hit = False
    for (ax, az), (bx, bz) in zip(ring, ring[1:] + ring[:1]):
        if (az > p[1]) != (bz > p[1]) and p[0] < ax + (p[1] - az) * (bx - ax) / (bz - az):
            hit = not hit
    return hit


def join(parts):
    """Join member ways (lists of node ids) into closed rings; returns (rings, open chains)."""
    parts = [list(p) for p in parts if len(p) > 1]
    rings, chains = [], []
    while parts:
        chain = parts.pop(0)
        first = [chain[0]]
        while chain[0] != chain[-1]:
            for i, other in enumerate(parts):
                if other[0] == chain[-1]:
                    chain += other[1:]
                elif other[-1] == chain[-1]:
                    chain += other[-2::-1]
                elif other[-1] == chain[0]:
                    chain = other[:-1] + chain
                elif other[0] == chain[0]:
                    chain = other[:0:-1] + chain
                else:
                    continue
                parts.pop(i)
                break
            else:
                break
        (rings if chain[0] == chain[-1] else chains).append(chain)
    return rings, chains


class Grid:
    def __init__(self, size):
        self.size, self.cells = size, defaultdict(list)

    def keys(self, x0, z0, x1, z1):
        for i in range(floor(x0 / self.size), floor(x1 / self.size) + 1):
            for j in range(floor(z0 / self.size), floor(z1 / self.size) + 1):
                yield i, j

    def add(self, box, item):
        for key in self.keys(*box):
            self.cells[key].append(item)

    def near(self, box):
        seen = {}
        for key in self.keys(*box):
            for item in self.cells.get(key, ()):
                seen[id(item)] = item
        return seen.values()


def bbox(pts, margin=0):
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs) - margin, min(zs) - margin, max(xs) + margin, max(zs) + margin


def road_allowed(t):
    kind = t.get('highway', '').removesuffix('_link')
    if kind not in CLASSES and not bus_street(t):
        return False
    return t.get('access') != 'private' and t.get('area') != 'yes'


def bus_street(t):
    # parts of Bahnhofstrasse and other city streets are tagged as service roads for buses and taxis
    return t.get('highway') == 'service' and bool(t.get('name')) \
        and any(t.get(k) in ('yes', 'designated') for k in ('psv', 'bus', 'taxi'))


def clip_line(points, margin=40):
    """Cut a polyline at the area border; yields lists of (point, original index or None)."""
    low, high = (AREA[0] - margin, AREA[1] - margin), (AREA[2] + margin, AREA[3] + margin)
    run = []
    for i, (a, b) in enumerate(zip(points, points[1:])):
        t0, t1 = 0.0, 1.0
        for axis in (0, 1):
            d = b[axis] - a[axis]
            if d == 0:
                if not low[axis] <= a[axis] <= high[axis]:
                    t1 = -1
                continue
            u, v = (low[axis] - a[axis]) / d, (high[axis] - a[axis]) / d
            t0, t1 = max(t0, min(u, v)), min(t1, max(u, v))
        if t0 <= t1:
            at = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            if not run:
                run.append((a, i) if t0 == 0 else (at(t0), None))
            run.append((b, i + 1) if t1 == 1 else (at(t1), None))
        if (t0 > t1 or t1 < 1) and run:
            yield run
            run = []
    if run:
        yield run


def make_roads(nodes, node_tags, ways):
    crossings = {i for i, t in node_tags.items() if t.get('highway') == 'crossing' and t.get('crossing') != 'unmarked'}
    chosen, tunnels = {}, {}
    for ident, (refs, t) in ways.items():
        refs = [r for r in refs if r in nodes]
        if len(refs) < 2 or not road_allowed(t) or not any(inside(nodes[r], 40) for r in refs):
            # a long segment may cross a corner without a node inside, which only matters outside the area
            continue
        if bus_street(t) and nodes[refs[0]][0] <= CENTRE_X:
            continue
        pedestrian = t['highway'] == 'pedestrian'
        if pedestrian and refs[0] == refs[-1]:
            continue
        if t.get('access') == 'no' and not pedestrian:
            allowed = any(t.get(k) in ('yes', 'designated') for k in ('psv', 'bus', 'taxi'))
            if not (allowed and nodes[refs[0]][0] > CENTRE_X):
                continue
        chosen[ident] = (refs, t)
        if t.get('tunnel') == 'yes':
            tunnels[ident] = sum(hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]) for a, b in zip(refs, refs[1:]))
    long_tunnels = {i for i, length in tunnels.items() if length > 60}
    for ident in long_tunnels:
        del chosen[ident]

    uses = defaultdict(int)
    for refs, _ in chosen.values():
        for r in refs:
            uses[r] += 1
    roads = []
    for ident, (refs, t) in chosen.items():
        kind = t['highway'].removesuffix('_link')
        main = kind in MAIN
        # a bus street closed to other traffic counts as a pedestrian street
        pedestrian = kind == 'pedestrian' or (kind == 'service' and 'no' in (t.get('access'), t.get('vehicle'), t.get('motor_vehicle')))
        oneway = t.get('oneway')
        lanes = number(t.get('lanes'), 1 if oneway == 'yes' else 2)
        default = 7 if pedestrian else lanes * (3.55 if main else 3.05)
        width = round(min(15, max(5.2, number(t.get('width'), default))), 1)
        reverse = oneway == '-1'
        flags = (1 if lanes >= 2 and main else 0) | (4 if pedestrian else 0)
        if reverse or oneway in ('yes', 'true', '1') or (t.get('junction') in ('roundabout', 'circular') and oneway != 'no'):
            flags |= 2
        if reverse:
            refs = refs[::-1]
        for run in clip_line([nodes[r] for r in refs]):
            points, marked, keep = [], set(), set()
            for p, i in run:
                q = dm(p)
                if not points or points[-1] != q:
                    points.append(q)
                if i is not None:
                    if refs[i] in crossings:
                        marked.add(len(points) - 1)
                    if uses[refs[i]] > 1:
                        keep.add(len(points) - 1)
            if len(points) < 2:
                continue
            stay = simplify(points, 1.5, keep | marked)
            roads.append(dict(id=ident, name=t.get('name', ''), width=width, flags=flags,
                              crossings=[n for n, i in enumerate(stay) if i in marked],
                              points=[points[i] for i in stay]))
    return roads, len(long_tunnels), sum(tunnels[i] for i in long_tunnels)


def length(road):
    return sum(hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(road['points'], road['points'][1:])) / 10


def connected(roads):
    parent = {}

    def find(p):
        while parent.setdefault(p, p) != p:
            parent[p] = parent[parent[p]]
            p = parent[p]
        return p

    for road in roads:
        for p in road['points'][1:]:
            parent[find(p)] = find(road['points'][0])
    groups = defaultdict(list)
    for road in roads:
        groups[find(road['points'][0])].append(road)
    ordered = sorted(groups.values(), key=lambda g: -sum(map(length, g)))
    dropped = [r for g in ordered[1:] for r in g]
    print(f'components {len(ordered)}: main {len(ordered[0])} roads {sum(map(length, ordered[0])) / 1000:.1f} km; '
          f'dropped {len(dropped)} roads {sum(map(length, dropped)) / 1000:.1f} km')
    for group in ordered[1:]:
        total = sum(map(length, group))
        if total >= 300:
            x, z = group[0]['points'][0]
            print(f'  dropped component {total:.0f} m at {x // 10},{z // 10}:', sorted({r["name"] for r in group})[:6])
    return ordered[0]


def outers(relation, ways):
    return [ways[ref][0] for kind, ref, role in relation[0] if kind == 'way' and ref in ways and role != 'inner']


def make_buildings(nodes, ways, relations):
    def usable(t):
        return t.get('building') not in (None, 'no', 'roof', 'construction') \
            and not t.get('building:min_level') and number(t.get('min_height'), 0) <= 2

    def entry(ident, refs, t):
        pts = [nodes[r] for r in refs[:-1]]
        if len(pts) < 3:
            return None
        area = ring_area(pts)
        if area < 14 or not inside(centroid(pts)):
            return None
        floors = number(t.get('building:levels'), (1 if area < 80 else 2 + ident % 3))
        height = max(3, min(85, number(t.get('height'), floors * 3.1 + 0.5)))
        ring = simplify_ring(pts, 0.25)
        outline = []
        for q in map(dm, ring):
            if not outline or outline[-1] != q:
                outline.append(q)
        if len(outline) > 1 and outline[0] == outline[-1]:
            outline.pop()
        return [ident, int(round(height * 10)), outline] if len(outline) >= 3 else None

    found, done, unclosed = [], set(), 0
    for ident, (refs, t) in ways.items():
        if len(refs) >= 4 and refs[0] == refs[-1] and usable(t) and all(r in nodes for r in refs):
            found.append(entry(ident, refs, t))
            done.add(ident)
    for members, t in relations.values():
        if t.get('type') != 'multipolygon' or not usable(t):
            continue
        refs_of = [(ref, ways.get(ref)) for kind, ref, role in members if kind == 'way' and role != 'inner']
        parts = [way[0] for ref, way in refs_of if way and ref not in done]
        rings, chains = join(parts)
        unclosed += len(chains)
        for ring in rings:
            ident = next(ref for ref, way in refs_of if way and set(way[0]) <= set(ring))
            if all(r in nodes for r in ring):
                found.append(entry(ident, ring, t))
    print('building relation chains that could not be closed:', unclosed)
    return [b for b in found if b]


def clear_roads(buildings, roads, reach=15):
    """Drop every building that a road, widened by 1.5 m on each side, would cut into."""
    grid = Grid(300)
    for road in roads:
        for a, b in zip(road['points'], road['points'][1:]):
            grid.add(bbox((a, b)), (a, b))

    def cross(a, b, c, d):
        side = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
        return side(a, b, c) * side(a, b, d) < 0 and side(c, d, a) * side(c, d, b) < 0

    def blocked(ring):
        box = bbox(ring, reach)
        for a, b in grid.near(box):
            if max(a[0], b[0]) < box[0] or min(a[0], b[0]) > box[2] or max(a[1], b[1]) < box[1] or min(a[1], b[1]) > box[3]:
                continue
            if in_ring(a, ring) or in_ring(b, ring):
                return True
            for c, d in zip(ring, ring[1:] + ring[:1]):
                if cross(a, b, c, d) or distance_to_segment(c, a, b) < reach \
                        or distance_to_segment(a, c, d) < reach or distance_to_segment(b, c, d) < reach:
                    return True
        return False

    return [b for b in buildings if not blocked(b[2])]


def make_trees(nodes, node_tags, roads, buildings):
    road_grid, house_grid = Grid(300), Grid(300)
    for road in roads:
        for a, b in zip(road['points'], road['points'][1:]):
            road_grid.add(bbox((a, b), road['width'] * 5 + 3), (a, b, road['width'] * 5 + 3))
    for building in buildings:
        house_grid.add(bbox(building[2]), building[2])
    trees, skipped = set(), 0
    for ident, t in node_tags.items():
        if t.get('natural') != 'tree' or not inside(nodes[ident]):
            continue
        p = dm(nodes[ident])
        box = (*p, *p)
        if any(distance_to_segment(p, a, b) < r for a, b, r in road_grid.near(box)) \
                or any(in_ring(p, ring) for ring in house_grid.near(box)):
            skipped += 1
            continue
        trees.add(p)
    print('trees skipped on roads or in buildings:', skipped)
    return sorted(trees, key=lambda p: (p[1] // 3200, p[0] // 3200, p[1], p[0]))


def make_areas(nodes, ways, relations, wanted, minimum, tolerance):
    """Polygons of all ways and multipolygon relations that match, clipped to the area + 40 m."""
    from shapely.geometry import Polygon, box
    from shapely.ops import unary_union
    frame = box(AREA[0] - 40, AREA[1] - 40, AREA[2] + 40, AREA[3] + 40)
    rings, used = [], set()
    for ident, (members, t) in relations.items():
        if t.get('type') != 'multipolygon' or not wanted(t):
            continue
        refs = [ref for kind, ref, role in members if kind == 'way' and role != 'inner']
        all_nodes, all_ways = nodes, ways
        if any(ref not in ways for ref in refs) or join([ways[r][0] for r in refs if r in ways])[1]:
            # Members outside the download (lake, forest): fetch the whole relation once.
            file = RAW / f'relation-{ident}.osm'
            get(API + f'relation/{ident}/full', file)
            more_nodes, _, more_ways, _ = load([file])
            all_nodes, all_ways = {**more_nodes, **nodes}, {**more_ways, **ways}
        closed, chains = join([all_ways[r][0] for r in refs if r in all_ways])
        if chains:
            print('  open ring in relation', ident, t.get('name', ''), len(chains))
        rings += [[all_nodes[r] for r in ring[:-1]] for ring in closed]
        used.update(refs)
    for ident, (refs, t) in ways.items():
        if ident not in used and len(refs) >= 4 and refs[0] == refs[-1] and wanted(t) and all(r in nodes for r in refs):
            rings.append([nodes[r] for r in refs[:-1]])
    shapes = []
    for ring in rings:
        if len(ring) < 3:
            continue
        shape = Polygon(ring).buffer(0).intersection(frame).simplify(tolerance)
        for part in getattr(shape, 'geoms', [shape]):
            if part.geom_type == 'Polygon' and part.area > minimum:
                shapes.append(part)
    result = []
    for part in shapes:
        outline = []
        for q in map(dm, part.exterior.coords):
            if not outline or outline[-1] != q:
                outline.append(q)
        if len(outline) > 1 and outline[0] == outline[-1]:
            outline.pop()
        if len(outline) >= 3:
            result.append(outline)
    return result


def dry(t):
    return t.get('tunnel') not in (None, 'no') or t.get('covered') not in (None, 'no') or t.get('location') == 'underground'


def is_water(t):
    return (t.get('natural') == 'water' or t.get('waterway') == 'riverbank'
            or t.get('landuse') in ('reservoir', 'basin')) and not dry(t)


def is_green(t):
    return t.get('landuse') in ('forest', 'grass', 'cemetery', 'allotments') or t.get('natural') == 'wood' \
        or t.get('leisure') == 'park' or t.get('amenity') == 'grave_yard'


def make_places(nodes, node_tags, ways, relations):
    found = []

    def classify(t, area):
        place, name = t.get('place'), t.get('name')
        if place in ('town', 'village', 'suburb', 'quarter', 'neighbourhood'):
            return 'area', dict(town=100, village=96, suburb=97, quarter=95, neighbourhood=70)[place]
        if place == 'square':
            return 'square', 80
        if t.get('railway') in ('station', 'halt'):
            return 'station', 120 if name == 'Zürich HB' else 98 if t['railway'] == 'station' else 88
        bonus = 8 if 'wikidata' in t else 0
        if t.get('tourism') in ('museum', 'attraction'):
            return 'sight', (68 if t['tourism'] == 'museum' else 55) + bonus
        if t.get('leisure') == 'park' and area > 3000:
            return 'park', 64 + bonus
        if t.get('leisure') == 'stadium':
            return 'other', 66 + bonus
        if t.get('amenity') in ('university', 'theatre', 'hospital', 'townhall'):
            return 'other', 60 + bonus
        if t.get('shop') == 'mall':
            return 'other', 58 + bonus
        if t.get('highway') == 'bus_stop' or t.get('railway') == 'tram_stop' \
                or t.get('public_transport') in ('station', 'stop_position', 'platform') \
                and any(t.get(k) == 'yes' for k in ('bus', 'tram', 'trolleybus')):
            return 'stop', 40
        return None

    def add(t, point, area=0):
        kind = t.get('name') and classify(t, area)
        if kind and inside(point):
            found.append((-kind[1], t['name'], kind[0], dm(point)))

    for ident, t in node_tags.items():
        add(t, nodes[ident])
    for refs, t in ways.values():
        if t.get('name') and len(refs) > 2 and all(r in nodes for r in refs):
            pts = [nodes[r] for r in refs]
            closed = refs[0] == refs[-1]
            add(t, centroid(pts[:-1]) if closed else pts[len(pts) // 2], ring_area(pts) if closed else 0)
    for members, t in relations.values():
        if t.get('name') and t.get('type') == 'multipolygon':
            rings = [[nodes[r] for r in ring[:-1] if r in nodes] for ring in join(outers((members, t), ways))[0]]
            rings = [r for r in rings if len(r) > 2]
            if rings:
                ring = max(rings, key=ring_area)
                add(t, centroid(ring), ring_area(ring))
    places, by_name = [], defaultdict(list)
    for _, name, kind, p in sorted(found):
        # one entry per stop name; anything else once within 150 m
        reach = 8000 if kind == 'stop' else 1500
        if any(hypot(p[0] - q[0], p[1] - q[1]) < reach for q in by_name[name]):
            continue
        by_name[name].append(p)
        places.append([name, kind, *p])
    return places[:700]


def export():
    files = download()
    nodes, node_tags, ways, relations = load(files)
    print(len(files), 'boxes,', len(nodes), 'nodes,', len(ways), 'ways,', len(relations), 'relations')

    roads, tunnel_count, tunnel_length = make_roads(nodes, node_tags, ways)
    print(f'tunnels left out: {tunnel_count} ways, {tunnel_length / 1000:.1f} km')
    roads = connected(roads)

    buildings = make_buildings(nodes, ways, relations)
    total = len(buildings)
    buildings = clear_roads(buildings, roads)
    print('buildings dropped because a road cuts through them:', total - len(buildings), 'of', total)
    trees = make_trees(nodes, node_tags, roads, buildings)

    rails = []
    for refs, t in ways.values():
        if t.get('railway') in ('tram', 'rail') and t.get('tunnel') not in ('yes', 'building_passage'):
            for run in clip_line([nodes[r] for r in refs if r in nodes]):
                points = []
                for q in (dm(p) for p, _ in run):
                    if not points or points[-1] != q:
                        points.append(q)
                if len(points) > 1:
                    rails.append([points[i] for i in simplify(points, 1.5)])

    water = make_areas(nodes, ways, relations, is_water, 200, 0.5)
    green = make_areas(nodes, ways, relations, is_green, 2000, 1.0)
    places = make_places(nodes, node_tags, ways, relations)

    names = [''] + sorted({r['name'] for r in roads} - {''})
    index = {name: i for i, name in enumerate(names)}
    stamp = date.fromtimestamp(max(f.stat().st_mtime for f in files)).isoformat()
    city = dict(
        source=API + 'map', fetched=stamp, license='© OpenStreetMap contributors, ODbL 1.0',
        origin=[LON, LAT], area=list(AREA), names=names,
        roads=[[r['id'], index[r['name']], int(round(r['width'] * 10)), r['flags'], r['crossings'], pack(r['points'])]
               for r in roads],
        buildings=[[i, h, pack(ring)] for i, h, ring in buildings],
        trees=pack(trees), rails=[pack(r) for r in rails], water=[pack(w) for w in water],
        green=[pack(g) for g in green], places=places)
    out = ROOT.parent / 'public' / 'stage' / 'zuerich.json'
    out.write_text(json.dumps(city, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8')
    print(f'{len(roads)} roads, {len(buildings)} buildings, {len(trees)} trees, {len(rails)} rails, '
          f'{len(water)} water, {len(green)} green, {len(places)} places, {out.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    export()
