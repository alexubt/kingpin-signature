"""Split the assembled kit truck (Truck.stl) into its parts and write them as named OBJ objects.

Truck.stl is the printable kit assembled: every part is its own shell, so connected components = parts.
Each shell is named by matching its triangle count against the kit's part files (models/truck_parts/).
Usage:  python tools/kit_parts.py models/Truck.stl models/kit.obj
"""
import sys, numpy as np, fast_simplification as fs
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
src, out = sys.argv[1], sys.argv[2]
dt = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
tri = np.fromfile(src, dtype=dt, offset=84)['v'].reshape(-1, 3)
V, inv = np.unique(np.round(tri, 4), axis=0, return_inverse=True); F = inv.reshape(-1, 3)
r = np.concatenate([F[:, 0], F[:, 1]]); c = np.concatenate([F[:, 1], F[:, 2]])
nc, lab = connected_components(coo_matrix((np.ones(len(r), np.int8), (r, c)), shape=(len(V), len(V))), directed=False)
fl = lab[F[:, 0]]; cnt = np.bincount(fl, minlength=nc)
NAMES = {137918: 'cab', 56354: 'front_wheel', 50578: 'fifth_wheel', 45550: 'hood', 45038: 'tire', 30062: 'rear_axle', 28472: 'rear_wheel',
         25592: 'front_axle', 20076: 'rear_bumper', 18624: 'fender', 18444: 'rail_exhaust', 18080: 'rail_exhaust', 14796: 'air_filter',
         12540: 'fuel_tank', 8024: 'mirror', 8020: 'mirror', 7976: 'front_bumper', 5256: 'cross_member', 3530: 'sunvisor', 770: 'footstep'}
LIGHTEN = {'tire': .85, 'front_wheel': .8, 'rear_wheel': .8, 'fifth_wheel': .85, 'front_axle': .8, 'rear_axle': .8, 'cab': .6, 'hood': .5, 'air_filter': .7, 'fuel_tank': .6}
seen = {}; total = 0
with open(out, 'w') as o:
    base = 0
    for ci in np.argsort(-cnt):
        name = NAMES.get(int(cnt[ci]), 'small')
        seen[name] = seen.get(name, 0) + 1
        sel = F[fl == ci]; used, loc = np.unique(sel, return_inverse=True); v, f = V[used].astype(np.float32), loc.reshape(-1, 3).astype(np.int32)
        if name in LIGHTEN: v, f = fs.simplify(v, f, target_reduction=LIGHTEN[name])
        o.write(f'o {name}_{seen[name]:02d}' + chr(10)); np.savetxt(o, v, fmt='v %.3f %.3f %.3f'); np.savetxt(o, f + 1 + base, fmt='f %d %d %d'); base += len(v); total += len(f)
print('triangles written', total)
print({k: v for k, v in seen.items()})
