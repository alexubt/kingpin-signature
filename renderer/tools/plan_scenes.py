"""Plan the 40 random-signature scenes: balanced, constraint-respecting mix. Writes renderer/scenes.json.
Rules (Alex): 20 x 389, 20 x 579; no lumber, no reefer, no day cab; rain only with a covered load (tarp or conestoga);
flatbed dominant; machinery only on a stepdeck. Every option appears about equally and pairs (color x time, time x weather, ...) are spread out."""
import itertools, json, os, random
from collections import Counter

COLORS = {'nardo': '80858A', 'black': '2B2E33', 'red': 'C82127', 'white': 'E6E9EC'}
TODS, WXS = ['day', 'sunset', 'night'], ['clear', 'rain', 'snow']
TRAILERS = ['flatbed'] * 12 + ['stepdeck'] * 4 + ['conestoga'] * 4          # per model: 12 / 4 / 4
LOADS = ['tarp', 'coils', 'machinery']

def deal(items, n, rng):  # n items as evenly as possible, shuffled
    out = (items * (n // len(items) + 1))[:n]; rng.shuffle(out); return out

def plan(seed):
    rng = random.Random(seed); scenes = []
    for model in ('389', '579'):
        col, tod, wx, tr = deal(list(COLORS), 20, rng), deal(TODS, 20, rng), deal(WXS, 20, rng), TRAILERS[:]; rng.shuffle(tr)
        cab = deal(['b', 'c'], 20, rng)
        for i in range(20):
            s = dict(model=model, color=col[i], tod=tod[i], wx=wx[i], trailer=tr[i])
            if model == '389': s['cab'] = cab[i]
            scenes.append(s)
    open_ = [s for s in scenes if s['trailer'] != 'conestoga']
    rain = [s for s in open_ if s['wx'] == 'rain']; rest = [s for s in open_ if s['wx'] != 'rain']
    for s in rain: s['load'] = 'tarp'
    need = Counter({'tarp': 12, 'coils': 10, 'machinery': 10}); need['tarp'] -= len(rain)
    if need['tarp'] < 0: return None
    pool = [l for l, k in need.items() for _ in range(k)]; rng.shuffle(pool)
    for s, l in zip(rest, pool): s['load'] = l
    return scenes

def score(sc):
    keys = lambda s: (s['model'], s['color'], s['tod'], s['wx'], s['trailer'], s.get('load', '-'))
    if len({keys(s) for s in sc}) < len(sc): return -1e9
    pen = 0
    for a, b in itertools.combinations(['model', 'color', 'tod', 'wx', 'trailer'], 2):
        c = Counter((s[a], s[b]) for s in sc); pen += sum(v * v for v in c.values())
    c = Counter((s['color'], s.get('load', '-')) for s in sc); pen += sum(v * v for v in c.values())
    pen += 30 * sum(1 for s in sc if s['color'] == 'white' and s['wx'] == 'snow' and s['tod'] == 'day')   # white truck on white snow: low contrast
    return -pen

best = max((p for p in (plan(i) for i in range(4000)) if p), key=score)
best.sort(key=lambda s: (s['model'], s['tod'], s['wx']))
for i, s in enumerate(best, 1): s['id'] = f'{i:02d}'
# Alex: machinery only rides on a stepdeck. Move each flatbed+machinery scene onto a stepdeck by trading trailers with a stepdeck
# scene that carries coils (or a tarp) in the same model half, so the flatbed/stepdeck counts stay the same.
for model in ('389', '579'):
    half = [s for s in best if s['model'] == model]
    give = [s for s in half if s['trailer'] == 'stepdeck' and s.get('load') == 'coils'] + [s for s in half if s['trailer'] == 'stepdeck' and s.get('load') == 'tarp']
    for s in [s for s in half if s['trailer'] == 'flatbed' and s.get('load') == 'machinery']:
        if give: give.pop(0)['trailer'] = 'flatbed'
        s['trailer'] = 'stepdeck'
assert all(s['trailer'] == 'stepdeck' for s in best if s.get('load') == 'machinery')
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'scenes.json')
json.dump(best, open(out, 'w'), indent=1)
for k in ['model', 'color', 'tod', 'wx', 'trailer', 'load', 'cab']: print(k, dict(Counter(s.get(k, '-') for s in best)))
print()
for s in best: print(s['id'], s['model'] + (' cab ' + s['cab'] if 'cab' in s else '      '), f"{s['color']:6s} {s['tod']:7s} {s['wx']:6s} {s['trailer']:10s} {s.get('load', '')}")
