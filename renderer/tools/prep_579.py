"""Turn Alex's assembled Peterbilt 579 (game-mod export, ~3.2M triangles, 400 MB OBJ) into a compact GLB for the renderer.
  python tools/prep_579.py <pete579_assembled.obj> models/pb579.glb
- drops what the scene never shows or replaces: the shadow-only volume (sombra), interior / steering wheel / radio,
  the 10 wheels (ours spin), the chrome mudflaps (behind the trailer)
- drops duplicate chassis variant pieces (identical copies stacked on each other)
- simplifies the heaviest hidden-ish parts (chassis, roof lights) with fast_simplification
- writes one GLB node per object, one primitive per material (POSITION, NORMAL, uint32 indices); material names kept
Output stays in models/ (gitignored): game-mod geometry must not go into the public repo.
"""
import sys, re, json, struct, collections
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
DROP_OBJ = re.compile(r'^(interior_|steering_w_|radio_|wheel_|mudflaps_)')
DROP_MAT = re.compile(r'sombra')                                   # shadow-only volume, invisible in the game
SIMPLIFY = [(re.compile(r'^peter\.579__chasis'), .7), (re.compile(r'^beacons_'), .6)]   # target reduction

V, N, groups = [], [], collections.OrderedDict()
cur, mat = None, None
with open(src, 'r', errors='replace') as f:
    for l in f:
        c = l[:2]
        if c == 'v ': V.append(l[2:].split()[:3])
        elif c == 'vn': N.append(l[3:].split()[:3])
        elif c == 'f ':
            if cur is None: continue
            idx = [int(p.split('/')[0]) - 1 for p in l[2:].split()]
            g = groups.setdefault((cur, mat), [])
            for i in range(1, len(idx) - 1): g.extend((idx[0], idx[i], idx[i + 1]))
        elif c == 'o ' or c == 'g ':
            name = l[2:].strip(); cur = None if DROP_OBJ.match(name) else name
        elif l.startswith('usemtl'): mat = l.split(None, 1)[1].strip()
V = np.array(V, dtype=np.float32); N = np.array(N, dtype=np.float32)
print('read', len(V), 'verts,', sum(len(g) for g in groups.values()) // 3, 'tris in', len(groups), 'object/material groups (after object drops)')

seen, prims, total = set(), [], 0
for (obj, m), tri in groups.items():
    if DROP_MAT.search(m or ''): continue
    t = np.array(tri, dtype=np.int64).reshape(-1, 3)
    used, inv = np.unique(t, return_inverse=True)
    pos, nrm, ind = V[used], N[used] if len(N) == len(V) else None, inv.reshape(-1, 3).astype(np.uint32)
    sig = (m, len(ind), tuple(np.round(pos.min(0), 3)), tuple(np.round(pos.max(0), 3)))
    if sig in seen: continue                                        # stacked duplicate variant piece
    seen.add(sig)
    for rx, red in SIMPLIFY:
        if rx.match(obj) and len(ind) > 2000:
            import fast_simplification
            p2, i2 = fast_simplification.simplify(pos, ind, target_reduction=red)
            pos, ind, nrm = p2.astype(np.float32), i2.astype(np.uint32), None   # normals recomputed in the browser
    prims.append((obj, m, pos, nrm, ind)); total += len(ind)
print('kept', total, 'tris in', len(prims), 'primitives')

# ---- GLB writer ----
bin_, views, accs, meshes, nodes, mats = bytearray(), [], [], [], [], {}
def add(arr, target, comp, typ, minmax=False):
    while len(bin_) % 4: bin_.append(0)
    off = len(bin_); b = arr.tobytes(); bin_.extend(b)
    views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), 'target': target})
    a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': int(arr.shape[0] if arr.ndim > 1 else arr.size), 'type': typ}
    if minmax: a['min'] = [float(v) for v in arr.min(0)]; a['max'] = [float(v) for v in arr.max(0)]
    accs.append(a); return len(accs) - 1
byobj = collections.OrderedDict()
for obj, m, pos, nrm, ind in prims: byobj.setdefault(obj, []).append((m, pos, nrm, ind))
for obj, ps in byobj.items():
    P = []
    for m, pos, nrm, ind in ps:
        attrs = {'POSITION': add(pos, 34962, 5126, 'VEC3', True)}
        if nrm is not None: attrs['NORMAL'] = add(nrm, 34962, 5126, 'VEC3')
        mi = mats.setdefault(m, len(mats))
        P.append({'attributes': attrs, 'indices': add(ind.reshape(-1), 34963, 5125, 'SCALAR'), 'material': mi})
    meshes.append({'name': obj, 'primitives': P}); nodes.append({'name': obj, 'mesh': len(meshes) - 1})
gltf = {'asset': {'version': '2.0', 'generator': 'prep_579.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes,
        'meshes': meshes, 'materials': [{'name': m or 'none'} for m in mats], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}]}
js = json.dumps(gltf).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
while len(bin_) % 4: bin_.append(0)
with open(dst, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(bin_), 0x004E4942)); f.write(bin_)
print('wrote', dst, round((12 + 16 + len(js) + len(bin_)) / 1e6, 1), 'MB,', len(mats), 'materials')
