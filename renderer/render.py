"""Render frames (or a still) of the truck scene with headless Chrome.

Examples
  python render.py --mode still --t 0.3 --q "noshade=1&tod=day&model=389" --out still.png
  python render.py --mode bg --n 36 --scale 2 --q "cut=1&cutw=3&cutc=C82127&tod=day"   # -> frames/<name>/000.png...
Env: CHROME=/path/to/chrome (optional; defaults to Playwright's bundled Chromium)
"""
import sys, os, subprocess, time, argparse
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--mode', default='still', choices=['still', 'bg'])
ap.add_argument('--n', type=int, default=36); ap.add_argument('--scale', type=float, default=2)
ap.add_argument('--q', default=''); ap.add_argument('--out', default='still.png'); ap.add_argument('--t', type=float, default=0)
ap.add_argument('--name', default='scene'); ap.add_argument('--wl', type=int, default=1); ap.add_argument('--u', type=float, default=0); ap.add_argument('--port', type=int, default=8765); ap.add_argument('--gpu', action='store_true', help='WebGL on the graphics card (ANGLE/D3D11) instead of SwiftShader on the CPU')
a = ap.parse_args()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(a.port), '--bind', '127.0.0.1'], cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.8)
try:
    with sync_playwright() as p:
        kw = dict(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] if a.gpu else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        if a.gpu: kw['channel'] = os.environ.get('PW_CHANNEL', 'chromium')   # full Chromium (new headless) so the GPU process is used
        if os.environ.get('CHROME'): kw['executable_path'] = os.environ['CHROME']
        b = p.chromium.launch(**kw)
        pg = b.new_page(device_scale_factor=a.scale); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{a.port}/index.html?pr={a.scale}&wl={a.wl}&{a.q}'); pg.wait_for_function('window.ready===true', timeout=60000)
        if os.environ.get('SHOW_GL'): print('GL:', pg.evaluate("(()=>{const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()"))
        if a.mode == 'still':
            pg.evaluate(f'draw({a.t}, {a.u})'); pg.locator('#card').screenshot(path=a.out)
        else:
            d = os.path.join(HERE, 'frames', a.name); os.makedirs(d, exist_ok=True)
            for i in range(a.n):
                pg.evaluate(f'draw({(i * a.wl / a.n) % 1}, {i / a.n})'); pg.locator('#card').screenshot(path=f'{d}/{i:03d}.png')
        if errs: print('PAGE ERRORS:', errs[:5])
        b.close()
finally:
    srv.kill()
