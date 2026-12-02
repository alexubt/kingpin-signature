"""Prepare the Kenworth W900 STL for the renderer.

The STL is one welded mesh, saved tilted and upside down.  This script levels it (wheels on the ground, nose toward +y,
Z up), reduces it to a renderable size, and sorts every triangle into a material group by position/normal
(body, glass, chrome, lens, dark, hide).  main.js then maps the groups onto the toon palette.

Usage:  python tools/w900_parts.py models/kenworth-w900.stl models/w900.obj
Needs:  numpy, fast-simplification
"""
import sys, numpy as np, fast_simplification as fs
src, out = sys.argv[1], sys.argv[2]
dt = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
tri = np.fromfile(src, dtype=dt, offset=84)['v'].reshape(-1, 3)
V, inv = np.unique(np.round(tri, 4), axis=0, return_inverse=True); F = inv.reshape(-1, 3)
V = V.astype(float)
RED = float(sys.argv[3]) if len(sys.argv) > 3 else 0.93
AGG = float(sys.argv[4]) if len(sys.argv) > 4 else 7
SMOOTH = int(sys.argv[5]) if len(sys.argv) > 5 else 0
CLUSTER = float(sys.argv[6]) if len(sys.argv) > 6 else 0  # vertex-clustering cell size (model units): drops features smaller than a cell      # Taubin smoothing passes: softens rivets/panel lines, keeps the big shapes

# ---- level: length axis by PCA in the y/z plane, flip upright, then refine on the wheel contact points
def rot(t): return np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]])
X = V - V.mean(0); w, vec = np.linalg.eigh(np.cov(X[:, 1:3].T)); d = vec[:, np.argmax(w)]
Y = X @ rot(-np.arctan2(d[1], d[0])).T; Y[:, 2] *= -1; Y[:, 0] *= -1
for _ in range(3):
    y = Y[:, 1]; L = np.ptp(y); a = Y[y < y.min() + .12 * L]; b = Y[y > y.max() - .25 * L]
    pa, pb = a[a[:, 2].argmin()], b[b[:, 2].argmin()]; Y = Y @ rot(-np.arctan2(pb[2] - pa[2], pb[1] - pa[1])).T
Y[:, 2] -= Y[:, 2].min()
V = Y

# ---- classify triangles (model units after levelling: wheel radius ~10.1, steer axle y=77.5, drives y=-41.2/-65.35)
if CLUSTER:
    key = np.round(V / CLUSTER).astype(np.int64); uk, lab = np.unique(key, axis=0, return_inverse=True); lab = lab.ravel()
    cnt = np.bincount(lab); Vc = np.stack([np.bincount(lab, weights=V[:, i]) / cnt for i in range(3)], 1)
    Fc = lab[F]; ok = (Fc[:, 0] != Fc[:, 1]) & (Fc[:, 1] != Fc[:, 2]) & (Fc[:, 0] != Fc[:, 2]); Fc = Fc[ok]
    Fc = np.unique(np.sort(Fc, 1), axis=0, return_index=True)[1]; Fc = lab[F][ok][np.sort(Fc)]
    print('clustered', CLUSTER, ':', len(F), '->', len(Fc), 'tris'); V, F = Vc, Fc; V[:, 2] -= V[:, 2].min()
if SMOOTH:
    from scipy.sparse import coo_matrix, diags
    nV = len(V); r = np.concatenate([F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]]); c2 = np.concatenate([F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])
    A = coo_matrix((np.ones(len(r)), (r, c2)), shape=(nV, nV)).tocsr(); A.data[:] = 1
    Wm = diags(1 / np.maximum(A.sum(1).A1, 1)) @ A
    for _ in range(SMOOTH):
        for lam in (.5, -.53): V = V + lam * (Wm @ V - V)
    V[:, 2] -= V[:, 2].min()
    print('smoothed', SMOOTH, 'passes')
# measure the axles on the levelled mesh (tyre contact bands) so wheel hiding and placement line up exactly
x, y, z = V.T
st = (z < 1.0) & (y > 40); STEER_Y = (y[st].min() + y[st].max()) / 2
# anchor the frame on the steer axle (y = 77.5) and the tyre centre line (x = 0); all thresholds below use this frame
V[:, 1] += 77.5 - STEER_Y; V[:, 0] -= (x[st].min() + x[st].max()) / 2; x, y, z = V.T
st = (z < 1.0) & (y > 40); STEER_Y = (y[st].min() + y[st].max()) / 2
dr = (z < 1.0) & (y < -20); yd = np.sort(y[dr]); gap = np.argmax(np.diff(yd))
DRIVES = ((yd[0] + yd[gap]) / 2, (yd[gap + 1] + yd[-1]) / 2)
top = (np.abs(y - STEER_Y) < .5) & (np.abs(x) > 16) & (np.abs(x) < 22); WRm = 10.1
ax_st = np.abs(x[st]); ax_dr = np.abs(x[dr])
print('META', dict(steer_y=round(STEER_Y, 2), drives=[round(d, 2) for d in DRIVES], steer_x=[round(ax_st.min(), 2), round(ax_st.max(), 2)], drive_x=[round(ax_dr.min(), 2), round(ax_dr.max(), 2)]))
P = V[F]; c = P.mean(1); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
cx, cy, cz = c.T; ax = np.abs(cx)
def near_axle(y0, r): return np.hypot(cy - y0, cz - 10.1) < r
mat = np.full(len(F), 'body', dtype=object)
# frame / chassis / underside
mat[(cy < -6) & (cz < 22.5)] = 'dark'
mat[(cz < 6) & (ax < 13)] = 'dark'
# chrome: stacks, air cleaners, fuel tanks, steps, bumper
for sgn in (1, -1):                                                               # stacks: vertical pipe + curved top
    mat[(np.hypot(cx - sgn * 23.4, cy - 30.6) < 2.6) & (cz > 12)] = 'chrome'
    mat[(((cz > 56) & (cy > 27)) | (cz > 63.5)) & (sgn * cx > 19.5) & (sgn * cx < 26.5) & (cy > 18) & (cy < 34)] = 'chrome'
mat[(cy > 53) & (cy < 65) & (cz > 17) & (cz < 35) & (ax > 15)] = 'chrome'         # air cleaners
mat[(cy > -7.5) & (cy < 28.5) & (cz < 18.8) & (ax > 13)] = 'chrome'               # fuel tanks + straps
mat[(cy > 33) & (cy < 54) & (cz < 16.8) & (ax > 14)] = 'chrome'                   # steps
mat[(cz < 7) & (cy > 58)] = 'dark'                                                # skid plate / underside at the front
mat[(cy > 84.5) & (cz < 16.5)] = 'chrome'                                         # bumper
# grille: front-most faces chrome (shell + bars), recessed faces dark
g = (cy > 86) & (cz > 14.5) & (cz < 40) & (ax < 11.2)
mat[g] = 'chrome';   # whole grille chrome: thin dark gaps break up into streaks at signature size mat[g & ((cz > 36) | (ax > 9.6))] = 'chrome'
# headlamps on the fender tops (front-facing lenses inside the chrome bezels)
hl = (cy > 84) & (cz > 17.5) & (cz < 23.5) & (ax > 12.5) & (ax < 22)
mat[hl] = 'chrome'; mat[hl & (n[:, 1] > .7) & (cz > 18.3) & (cz < 22.6)] = 'lens'
# glass: windshield (forward-facing, under the visor) and door windows (stepped lower edge)
mat[(cy > 48.5) & (cy < 58.5) & (cz > 38.5) & (cz < 46.5) & (ax < 13.8) & (n[:, 1] > .25)] = 'glass'
win = (cy > 37) & (cy < 51) & (cz > np.where(cy > 44, 33.8, 36.8)) & (cz < 45.8) & (np.abs(n[:, 0]) > .85)
if win.any():
    xs = np.percentile(ax[win], 97); print('door window plane |x| ~', round(xs, 2)); mat[win & (ax > xs - .9)] = 'glass'
# wheels: hidden (the renderer's own spinning wheels replace them)
mat[(near_axle(STEER_Y, 10.9) & (ax > 15.2)) | ((near_axle(DRIVES[0], 10.6) | near_axle(DRIVES[1], 10.6)) & (ax > 13.6))] = 'hide'

groups = {}
for m in ('body', 'glass', 'chrome', 'lens', 'dark'):
    sel = F[mat == m]
    if not len(sel): continue
    used, loc = np.unique(sel, return_inverse=True); v, f = V[used].astype(np.float32), loc.reshape(-1, 3).astype(np.int32)
    if len(f) > 4000: v, f = fs.simplify(v, f, target_reduction=RED, agg=AGG)
    groups[m] = (v, f); print(m, len(sel), '->', len(f))
with open(out, 'w') as o:
    base = 0
    for m, (v, f) in groups.items():
        o.write('o ' + m + chr(10)); np.savetxt(o, v, fmt='v %.3f %.3f %.3f'); np.savetxt(o, f + 1 + base, fmt='f %d %d %d'); base += len(v)
