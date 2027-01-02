"""Bake short-range self-occlusion into the original Blender GLB primitives.
Run inside Blender in background mode. No topology, material slots or pivots
are changed. Re-running on a finished file will leave the previous bake intact.
"""
import json
import math
import struct
import sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SAMPLES = 32
RANGE = .305
# Cosine-weighted hemisphere, with a repeatable sunflower distribution.
rays = []
for i in range(SAMPLES):
    radius = math.sqrt((i + .5) / SAMPLES)
    angle = 2.399963229728653 * i
    rays.append((math.cos(angle)*radius, math.sin(angle)*radius, math.sqrt(1-radius*radius)))


def visibility(point, normal, tree):
    tangent = normal.orthogonal().normalized()
    bitangent = normal.cross(tangent)
    origin = point + normal * .004
    blocked = 0
    for x, y, z in rays:
        distance = tree.ray_cast(origin, tangent*x + bitangent*y + normal*z, RANGE)[3]
        if distance is not None:
            blocked += (1-distance/RANGE)**2
    return 1 - .81*blocked/SAMPLES


def bake(path):
    data = path.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+size])
    raw = bytearray(data[28+size:])
    views, accessors = doc['bufferViews'], doc['accessors']

    def read(index):
        acc = accessors[index]
        view = views[acc['bufferView']]
        assert 'byteStride' not in view
        fmt = {5126: '<fff', 5123: '<H', 5125: '<I'}[acc['componentType']]
        offset = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        end = offset + struct.calcsize(fmt)*acc['count']
        return struct.iter_unpack(fmt, raw[offset:end])

    vertices, faces, batches = [], [], []
    for node in doc['nodes']:
        assert 'rotation' not in node and 'scale' not in node and 'matrix' not in node
        shift = Vector(node.get('translation', [0, 0, 0]))
        for part in doc['meshes'][node['mesh']]['primitives']:
            attrs = part['attributes']
            if 'COLOR_0' in attrs:
                if doc['asset'].get('extras', {}).get('rallyCavity') == 1:
                    return
                raise ValueError('Do not replace authored colours')
            name = doc['materials'][part['material']]['name']
            if name in ('glass', 'crystal', 'lens', 'amber', 'red'):
                continue
            start = len(vertices)
            points = [Vector(p)+shift for p in read(attrs['POSITION'])]
            vertices.extend(points)
            indices = [n+start for n, in read(part['indices'])]
            faces.extend(zip(*[iter(indices)]*3))
            # Rotating wheels occlude the arches but must never carry fixed shadows.
            if node['name'] == 'Body' and name != 'gap':
                batches.append((attrs, points, indices, start))
    tree = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
    for attrs, points, indices, start in batches:
        values = [visibility(p, Vector(n).normalized(), tree)
                  for p, n in zip(points, read(attrs['NORMAL']))]
        # Suppress isolated dark samples near tiny panel intersections.
        total, count = [0.0]*len(points), [0]*len(points)
        for a, b, c in zip(*[iter(indices)]*3):
            for v, w in ((a, b), (b, c), (c, a)):
                if (vertices[v]-vertices[w]).length_squared < .013:
                    total[v-start] += values[w-start]
                    count[v-start] += 1
        offset = len(raw)
        for v, value in enumerate(values):
            if count[v]:
                value = value*.6 + .4*total[v]/count[v]
            grey = round(value*255)
            raw.extend((grey, grey, grey, 255))
        # RGBA8 keeps each vertex aligned on WebGPU and WebGL2.
        attrs['COLOR_0'] = len(accessors)
        accessors.append(dict(bufferView=len(views), componentType=5121, normalized=True,
                              count=len(points), type='VEC4'))
        views.append(dict(buffer=0, byteOffset=offset, byteLength=len(raw)-offset, target=34962))
    doc['asset'].setdefault('extras', {})['rallyCavity'] = 1
    doc['buffers'][0]['byteLength'] = len(raw)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' '*(-len(header) % 4)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(raw), len(header), b'JSON')
                     + header + struct.pack('<I4s', len(raw), b'BIN\0') + raw)
    print(path.name, len(raw)-len(data)+28+len(header), flush=True)


for filename in sys.argv[sys.argv.index('--')+1:]:
    bake(Path(filename))
