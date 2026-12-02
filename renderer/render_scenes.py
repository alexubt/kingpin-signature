"""Render the planned signature scenes from scenes.json (made by tools/plan_scenes.py).
  python render_scenes.py --stills [--ids 01-20]   -> previews/scenes-sheet.png (hero still of each scene, numbered)
  python render_scenes.py --gifs   [--ids 01-20]   -> ../scenes/NN.gif (the 4-shot edit, 144 frames)
"""
import argparse, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
COLORS = {'nardo': '80858A', 'black': '2B2E33', 'red': 'C82127', 'white': 'E6E9EC'}
MODELS = {'389': '389pb', '579': '579pb'}
ap = argparse.ArgumentParser(); ap.add_argument('--stills', action='store_true'); ap.add_argument('--gifs', action='store_true')
ap.add_argument('--ids', default=''); ap.add_argument('--jobs', type=int, default=3)
ap.add_argument('--cpu', action='store_true', help='software WebGL (SwiftShader) instead of the GPU'); ap.add_argument('--redo', action='store_true', help='re-render GIFs that already exist')
a = ap.parse_args(); GPU = [] if a.cpu else ['--gpu']
scenes = json.load(open(os.path.join(HERE, 'scenes.json')))
if a.ids:
    lo, _, hi = a.ids.partition('-'); hi = hi or lo
    scenes = [s for s in scenes if lo <= s['id'] <= hi]

def query(s):
    q = f"cut=1&cutw=3&cutc=C82127&move=cuts&model={MODELS[s['model']]}&color={COLORS[s['color']]}&tod={s['tod']}&wx={s['wx']}&trailer={s['trailer']}"
    if s.get('load'): q += f"&load={s['load']}"
    if s.get('cab'): q += f"&cab={s['cab']}"
    return q

def run(cmd, tries=3):   # SwiftShader is slow when several pages load at once: retry on a page-load timeout
    for t in range(tries):
        r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
        if r.returncode == 0: return True
    print('FAILED', ' '.join(cmd[:6]), r.stderr[-400:], flush=True); return False

def still(s, i):
    out = os.path.join(HERE, 'frames', f"still_{s['id']}.png")
    if os.path.exists(out) and not os.environ.get('FRESH'): return out
    run([sys.executable, 'render.py', *GPU, '--port', str(9100 + i), '--t', '.3', '--u', '.9', '--q', query(s), '--out', out]); return out

def gif(s, i):
    name = f"scene_{s['id']}"; dst = os.path.join(HERE, '..', 'scenes', f"{s['id']}.gif"); os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.exists(dst) and not a.redo: print(s['id'], 'exists, skipped', flush=True); return
    ok = run([sys.executable, 'render.py', *GPU, '--port', str(9200 + i), '--mode', 'bg', '--n', '144', '--wl', '4', '--scale', '2', '--name', name, '--q', query(s)])
    ok = ok and run([sys.executable, 'make_scene_gif.py', os.path.join('frames', name), dst])
    print(s['id'], 'ok' if ok else 'FAILED', flush=True)

if a.stills:
    os.makedirs(os.path.join(HERE, 'frames'), exist_ok=True)
    with ThreadPoolExecutor(a.jobs) as ex: outs = list(ex.map(lambda p: still(*p), [(s, i % a.jobs) for i, s in enumerate(scenes)]))
    from PIL import Image, ImageDraw
    W, H, C = 334, 188, 5; rows = (len(outs) + C - 1) // C
    sheet = Image.new('RGB', (W * C, (H + 22) * rows), 'white'); d = ImageDraw.Draw(sheet)
    for k, (s, f) in enumerate(zip(scenes, outs)):
        x, y = (k % C) * W, (k // C) * (H + 22)
        if os.path.exists(f): sheet.paste(Image.open(f).convert('RGB').crop((532, 84, 1200, 460)).resize((W, H)), (x, y + 22))
        d.text((x + 4, y + 5), f"{s['id']}  {s['model']}{(' ' + s['cab']) if s.get('cab') else ''}  {s['color']}  {s['tod']}  {s['wx']}  {s['trailer']} {s.get('load', '')}", fill='black')
    out = os.path.join(HERE, 'previews', f"scenes-sheet-{scenes[0]['id']}-{scenes[-1]['id']}.png"); sheet.save(out); print(out)
if a.gifs:
    with ThreadPoolExecutor(min(a.jobs, 2)) as ex: list(ex.map(lambda p: gif(*p), [(s, i % 2) for i, s in enumerate(scenes)]))
