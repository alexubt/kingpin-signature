"""Split a binary STL into its connected pieces and write them as named OBJ objects (p00, p01, ...).

STL has no part names, so main.js addresses pieces by index; the order (front of truck first, then left to right)
is deterministic for a given STL.  Usage:  python tools/stl_to_parts.py models/Long_Nose_Semi_Truck_v1.stl models/longnose.obj
"""
import struct, sys, collections
src, out = sys.argv[1], sys.argv[2]
f = open(src, 'rb'); f.read(80); n = struct.unpack('<I', f.read(4))[0]; data = f.read()
idx, V, T = {}, [], []
for i in range(n):
    r = struct.unpack_from('<12f', data, i * 50); t = []
    for k in range(3):
        v = tuple(round(c, 4) for c in r[3 + k * 3:6 + k * 3])
        if v not in idx: idx[v] = len(V); V.append(v)
        t.append(idx[v])
    T.append(t)
par = list(range(len(V)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for a, b, c in T: ra = find(a); par[find(b)] = ra; par[find(c)] = ra
groups = collections.defaultdict(list)
for t in T: groups[find(t[0])].append(t)
comps = []
for g in groups.values():
    P = [V[i] for i in {i for t in g for i in t}]
    mn = [min(p[j] for p in P) for j in range(3)]; mx = [max(p[j] for p in P) for j in range(3)]
    comps.append((-(mn[1] + mx[1]) / 2, (mn[0] + mx[0]) / 2, g))
comps.sort(key=lambda c: (c[0], c[1]))
vm, lv, lf = {}, [], []
for ci, (_, _, g) in enumerate(comps):
    lf.append(f'o p{ci:02d}')
    for t in g:
        for i in t:
            if i not in vm: vm[i] = len(vm) + 1; lv.append('v %g %g %g' % V[i])
        lf.append('f ' + ' '.join(str(vm[i]) for i in t))
open(out, 'w').write('\n'.join(lv + lf) + '\n')
print(len(comps), 'parts ->', out)
