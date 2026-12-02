"""Assemble the small printable truck (models/peterbilt_small/P1..P8) into models/pbsmall.obj.

The kit has no assembled file: parts are laid out for printing.  Placements below come from measuring P1 (body,
frame, tanks, fenders and fifth wheel in one piece; hood toward -x, Z up, centre line y=28.2, axle stubs at x=12.4 /
159.7 / 191.4, z=2).  P1 is one fused piece, so its triangles are sorted into material groups by region.
The rear wheels (P8) are printed smaller than the front (25.6 vs 30.8) and would float; they are scaled up to match.
Usage:  python tools/pbsmall_assemble.py models/peterbilt_small models/pbsmall.obj
"""
import sys, os, re, numpy as np
src, out = sys.argv[1], sys.argv[2]
dt = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
def load(name):
    raw = open(os.path.join(src, name + '.stl'), 'rb').read()
    if raw[:5] == b'solid' and b'facet' in raw[:3000]:
        return np.array(re.findall(rb'vertex\s+(\S+)\s+(\S+)\s+(\S+)', raw), float).reshape(-1, 3, 3)
    return np.frombuffer(raw[84:], dtype=dt)['v'].astype(float).reshape(-1, 3, 3)
CY, AXZ, R = 28.2, 2.0, 15.4
AXLES = (12.4, 159.7, 191.4)
groups = {}
def put(name, T): groups.setdefault(name, []).append(T)
def rotx(T, deg):
    t = np.radians(deg); M = np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]]); return T @ M.T

# ---- P1: body + chassis, sorted by region
T = load('P1'); c = T.mean(1); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
x, y, z = c.T; d = np.abs(y - CY)
mat = np.full(len(T), 'body', object)
mat[(x > 79.5) & (z < 11)] = 'dark'                                   # frame behind the cab
mat[(z < 1.5)] = 'dark'                                               # underside
mat[(x > 84) & (x < 127) & (d > 13) & (z < 17)] = 'chrome'            # round fuel tanks
mat[(x > 158) & (x < 197) & (z > 9) & (d < 20)] = 'dark'              # fifth wheel
mat[(x > 135) & (x < 205) & (d > 21) & (z > 1)] = 'chrome'            # rear fenders
mat[((x < -2.5) & (z < 10.8)) | ((x < 0.5) & (z > 9.8) & (z < 11.4) & (n[:, 2] > .8) & (d < 28.5))] = 'chrome'   # bumper face + top edge
mat[(x < 1.5) & (z >= 12.5) & (z < 39) & (d < 13.5)] = 'chrome'       # grille
mat[(x > 47) & (x < 56) & (z > 41) & (z < 55.5) & (n[:, 0] < -.4) & (d < 19)] = 'glass'          # windshield
mat[(x > 56) & (x < 76) & (z > 40) & (z < 54.5) & (np.abs(n[:, 1]) > .9) & (d > 18.5) & (d < 20.1)] = 'glass'   # door windows
hl = (x < 6.5) & (d > 16) & (d < 29) & (z > 11.5) & (z < 19.5)                  # headlamp pods on the fender fronts
lens = hl & (n[:, 0] < -.7) & (x < 9) & (z > 15) & (z < 19.4) & (d < 25.6)
mat[hl & ~lens & (mat == 'chrome')] = 'body'                                       # fender front around the lamps stays body colour
mat[lens] = 'lens'
for k, v in zip(*np.unique(mat, return_counts=True)): print('P1', k, v)
for m in np.unique(mat): put(m, T[mat == m])

# ---- wheels: P7 front (outer face up in print), P8 rear (scaled to the front size); split tyre / rim by radius
def wheel(name, T, axle_x, side, lateral, scale=1.0):
    ctr = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2; T = (T - ctr) * scale
    T = rotx(T, -90 if side > 0 else 90)                               # print +z (outer face) -> outward
    T = T + np.array([axle_x, CY + side * lateral, AXZ])
    r = np.hypot(T.mean(1)[:, 0] - axle_x, T.mean(1)[:, 2] - AXZ)
    put(f'{name}_tire', T[r > .64 * R]); put(f'{name}_rim', T[r <= .64 * R])
P7 = load('P7'); P8 = load('P8')
for i, s in enumerate((1, -1)): wheel(f'w0_{i}', P7, AXLES[0], s, 23.0)
for a in (1, 2):
    for i, s in enumerate((1, -1)): wheel(f'w{a}_{i}', P8, AXLES[a], s, 24.5, 30.8 / 25.6)

# ---- air cleaners (P5 +y, P6 -y): bracket flat against the hood side, just ahead of the cab
P5, P6 = load('P5'), load('P6')
lo5, lo6 = P5.reshape(-1, 3).min(0), P6.reshape(-1, 3).max(0)
put('chrome', P5 + np.array([42 - (582.5 + 592) / 2, CY + 15.6 - 194.1, 20 - 138.6]))
put('chrome', P6 + np.array([42 - (582.5 + 592) / 2, CY - 15.6 - 168.3, 20 - 138.6]))

# ---- stacks (P3 +y, P4 -y; bottom legs already point inward): behind the cab, or behind the sleeper
P3, P4 = load('P3'), load('P4')
def stacks(group, x0, lat):
    put(group, P3 + np.array([x0 - 616.85, CY + lat - 205.7, 3 - 121.8]))
    put(group, P4 + np.array([x0 - 616.85, CY - lat - 156.6, 3 - 121.8]))
stacks('stacks_daycab', 82.5, 18.0); stacks('stacks_sleeper', 123.0, 24.0)

# ---- sleeper (P2): already oriented along the truck; behind the cab, roof flush with the cab roof (z 57.6)
P2 = load('P2'); put('sleeper', P2 + np.array([78.8 - 209.5, CY - 27.7, 57.6 - 45.4]))

with open(out, 'w') as o:
    base = 1
    for name, parts in groups.items():
        Tg = np.concatenate(parts); o.write('o ' + name + chr(10))
        np.savetxt(o, Tg.reshape(-1, 3), fmt='v %.3f %.3f %.3f'); np.savetxt(o, np.arange(base, base + len(Tg) * 3).reshape(-1, 3), fmt='f %d %d %d'); base += len(Tg) * 3
print('groups:', {k: sum(len(p) for p in v) for k, v in groups.items()})
