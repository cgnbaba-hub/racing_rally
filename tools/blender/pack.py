"""Share identical vertex and index streams within each static fleet GLB."""
import json
import struct
import sys
from pathlib import Path


def chunk(kind, data, pad):
    data += pad * (-len(data) % 4)
    return struct.pack('<I4s', len(data), kind) + data


def pack(path):
    data = path.read_bytes()
    magic, version, size, length, tag = struct.unpack_from('<4sIII4s', data)
    assert (magic, version, size, tag) == (b'glTF', 2, len(data), b'JSON')
    doc = json.loads(data[20:20+length])
    assert len(doc['buffers']) == 1 and not any(doc.get(k) for k in ('animations','skins','images'))
    raw = data[28+length:]
    assert struct.unpack_from('<I4s', data, 20+length) == (len(raw), b'BIN\0')
    payload = bytearray()
    streams, views, accessors, remap = {}, [], [], {}
    for i, accessor in enumerate(doc['accessors']):
        assert 'sparse' not in accessor
        view = doc['bufferViews'][accessor['bufferView']].copy()
        offset = view.pop('byteOffset', 0)
        content = raw[offset:offset+view['byteLength']]
        assert len(content) == view['byteLength']
        key = (content, tuple(sorted(view.items())))
        if key not in streams:
            payload.extend(bytes(-len(payload) % 4))
            streams[key] = len(views)
            views.append(dict(view, byteOffset=len(payload)))
            payload.extend(content)
        accessor['bufferView'] = streams[key]
        if accessor not in accessors:
            accessors.append(accessor)
        remap[i] = accessors.index(accessor)
    for mesh in doc['meshes']:
        for primitive in mesh['primitives']:
            assert 'targets' not in primitive and 'extensions' not in primitive
            primitive['indices'] = remap[primitive['indices']]
            primitive['attributes'] = {k: remap[v] for k,v in primitive['attributes'].items()}
    doc.update(bufferViews=views, accessors=accessors)
    doc['buffers'][0]['byteLength'] = len(payload)
    body = chunk(b'JSON', json.dumps(doc, separators=(',', ':')).encode(), b' ')
    body += chunk(b'BIN\0', bytes(payload), b'\0')
    path.write_bytes(struct.pack('<4sII', magic, 2, len(body)+12) + body)


if __name__ == '__main__':
    for name in sys.argv[1:]:
        pack(Path(name))
