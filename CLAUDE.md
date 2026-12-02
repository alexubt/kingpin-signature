# Kingpin Trucking email signature: project brief

Alex Popovici is the fleet manager at Kingpin Trucking Inc. (Des Plaines, IL). This repo holds his email
signature: a two-part layout with real text on the left and an animated cartoon truck GIF on the right,
plus the 3D renderer that produces the GIFs.

## What is live right now (don't break it)

- `kingpin-signature-day.html` / `-night.html` now load the scene from the random-scene Worker
  `https://kingpin-scene.gata.workers.dev/scene.gif` (334x188; deployed 2026-12-02, serves tag `scenes-v1`).
  Signatures installed before that still load the old static GIF, so keep it:
- Older installed signatures load their images straight from this repo:
  - `https://raw.githubusercontent.com/alexubt/kingpin-signature/main/kingpin-scene-day.gif`
  - `https://raw.githubusercontent.com/alexubt/kingpin-signature/main/kingpin-scene-night.gif`
  - `https://raw.githubusercontent.com/alexubt/kingpin-signature/main/kingpin-gmark-email.png`
- **Never rename or move those three files.** Signatures already installed point at them. To update the art,
  overwrite the file under the same name and push.
- The repo is public (it has to be, so the images load for recipients). Don't commit anything private,
  and don't commit third-party photos such as Peterbilt press images.

## Design decisions Alex has made (keep them)

Signature layout (fixed 600px table, `width="600"`):
- Left, 266px of real text that inherits the inbox's text color, so it flips between black and white in light and dark mode:
  "Alex Popovici" (20px bold, **normal case, not all caps**), "Fleet Manager" in red, a short red rule,
  PHONE (224) 624-3323 and FAX (224) 777-7007 (small gray uppercase labels in one column, numbers bold
  11px, styled identically; US numbers as (xxx) xxx-xxxx), fleet@kingpintrucking.com (red), then the
  44x46 red G mark beside "Kingpin Trucking Inc." (bold) and three quiet gray lines USDOT 3317746 /
  MC 1055069 / SCAC KTIR (no city, no red, no bold: Alex found red/bold IDs too busy), then a one-line
  confidentiality notice. Red is kept to the title, the rule, the email, the G and the scene edge.
  The same layout is the "Kingpin Trucking" template in the LoadBoardMailer extension
  (alexubt/loadboard, src/lib/signature/signatureTemplates.ts); change both together.
- Right: the 334x230 scene GIF, cut along a **slanted left edge outlined in Kingpin red**; left of the edge is transparent.
- **Same layout on phone and desktop.** Phone mail apps shrink the fixed 600px table to fit. Alex rejected a
  responsive version that stacked the scene under the text.
- Font: **Verdana**. Brand red `#C82127`, gray `#8A9099`, black `#221F1F`, outline gray `#A8A9AD`.
- Email-client workarounds already in the HTML, keep them:
  - The scene `<img>` uses `width:100%;max-width:334px;height:auto` so the Gmail app scales it without squashing.
  - The email link has an inner `<span style="color:#C82127">` so Gmail doesn't recolor it blue.
  - Fax, USDOT and MC digits are broken up with `&zwnj;` so Outlook doesn't turn them into blue phone links.
  - The footer is three short lines so nothing wraps.
- Alex said load speed and file size are fine; recipients read on desktop.

Scene / art direction:
- Cartoon (cel-shaded, `MeshToonMaterial` with a 3-step gradient) with dark outlines (`OutlineEffect`).
- Low front three-quarter camera, truck filling the right side, red slanted edge on the left.
- Night-highway style world: road, concrete barrier, streetlights, distant Chicago skyline.
  The world scrolls past and the wheels turn; 36-frame seamless loop at 70ms per frame.
- **Branding on the trucks:** official Kingpin G mark on both cab doors, the white KINGPIN TRUCKING logo on tarps
  and conestogas, and a red stripe on the cab.
  **On the red truck the G and the stripe are black** (`brand/gmark-black.png`).
- **No Peterbilt badges, ovals or nameplates** anywhere (trademark).
- Default truck color is **Nardo Gray** (`80858A`). The color set is Nardo, black `2B2E33`, red `C82127`, white `E6E9EC`.
- **Kingpin has no reefers.** Trailers are flatbed (dominant), stepdeck and conestoga only.
  The reefer code is still in `main.js`; don't use it.

## The renderer (`renderer/`)

Three.js 0.170 scene rendered in headless Chrome by Playwright, one frame per screenshot. `render.py --gpu` runs WebGL on the
RTX 3080 Ti (ANGLE/D3D11), about 4-5x faster per frame than the default SwiftShader (CPU) and visually identical
(about 0.15% of pixels differ, on anti-aliased edges). `render_scenes.py` uses the GPU by default (`--cpu` to opt out).

```
cd renderer
npm install                      # three + gifsicle
pip install playwright pillow && playwright install chromium
python render.py --mode still --t 0.3 --q "noshade=1&tod=day&model=389&color=80858A&trailer=flatbed&load=tarp" --out still.png
python render.py --mode bg --n 36 --scale 2 --name day --q "cut=1&cutw=3&cutc=C82127&tod=day"
python make_scene_gif.py frames/day kingpin-scene-day.gif
```

Scene URL parameters (`main.js`):
| param | values |
|---|---|
| `model` | `389pb` (**default**: Peterbilt 389 from the game-mod export, `&cab=b` or `c`, parts on truck.pmg locators; model files gitignored) / `389` (W900 kit truck) / `579` (aero, **work in progress**) |
| `tod` | `day`, `sunset`, `night` |
| `wx` | `clear`, `rain`, `snow` (rain and snow are animated screen-space overlays) |
| `color` | hex without `#` |
| `trailer` | `flatbed`, `stepdeck`, `conestoga` (`reefer` exists, but don't use it) |
| `load` | flatbed/stepdeck only: `tarp`, `lumber`, `coils`, `machinery` |
| `cut=1&cutw=3&cutc=C82127` | draws only the red slanted edge line; `make_scene_gif.py` masks out everything left of it |
| `noshade=1` | full frame, no edge or panel (for reviewing the model) |
| `cx cy cz lx ly lz fov` | camera override (defaults are the approved framing) |

`make_scene_gif.py` expects frames rendered at `--scale 2`. It crops from x=266 css px, masks along the
edge (x = 300 - 32*y/230), builds one shared 255-color palette, and encodes with gifsicle `-O3 --lossy=20`.
It also trims the top 42 css px (`--top`, default 42): output is 668x376 px, displayed at **334x188 (about 16:9)**, chosen by Alex on 2026-12-02 (trim the top only). The broadside and grille shots of `move=cuts` shift their picture down (`setViewOffset`) so the logo and the G plate stay in frame. The live `kingpin-scene-day/night.gif` are still 334x230 until the signature switches to the random link.

`variants.txt` holds the 10 combinations Alex reviewed (`previews/variations-sheet.png`).

## Open work, in order

1. **Make the aero 579 accurate.** Alex says the hand-built version (`model=579` in `main.js`, see
   `previews/aero-579-preview.png`) "doesn't look right". Reference photo he chose (view it, don't commit it):
   https://www.peterbilt.com/static-assets/images/truck/579_UL_Shot_6.webp
   Key traits: narrow center hood with big separate rounded fenders; a tall chrome grille shield with a rounded top,
   V-shaped bottom and four vertical bars over mesh; long swept headlights on the fender corners; a body-colored
   bumper with LED fog bars, a black center intake and a chin spoiler; a big raked windshield under a roof brow with amber lights; high roof.
   **Preferred route:** Alex may buy royalty-free (not "editorial use only") models, e.g. on CGTrader
   ("Peterbilt 579 truck" $79 FBX, "Peterbilt 389 truck" $109). If he provides FBX/OBJ/GLB files: load them
   with three's loaders, scale to the scene (the wheels sit on y=0, steer axle at x=0, facing +x), replace all
   materials with the toon palette (body color param, chrome, glass, tires), strip the badges, add the G decals,
   and keep the existing trailer, loads and world. Get Alex's approval on stills before animating.
2. **Render 36 scenes**, each a random but balanced mix of model (about half 389, half 579), color, time of day,
   weather, trailer and load. Each option should appear roughly equally; flatbed should dominate. Alex agreed on 36;
   don't go overboard. Show a contact sheet of stills first.
3. **Random image link (Cloudflare Worker + jsDelivr, chosen 2026-12-02).** `scene-worker/` holds a Worker that answers
   `/scene.gif` with a `no-store` 302 to a random `scenes/NN.gif` (01..40) served by jsDelivr from this public repo
   (`cdn.jsdelivr.net/gh/alexubt/kingpin-signature@<REF>/scenes/NN.gif`). Vercel was dropped (its free plan is non-commercial
   only; a function also can't return files over 4.5 MB). **Done 2026-12-02:** deployed as
   `https://kingpin-scene.gata.workers.dev/scene.gif` and both signature HTML files point at it. Keep `kingpin-scene-day.gif` as the static fallback.
   Gmail and Apple Mail proxy images, so they fix one scene per email; Outlook re-fetches on each open.

## Ideas Alex declined or that were ruled out

- Layered compositing on the server (more variety than he needs); 648 combinations (too many).
- Switching the scene image for dark mode: only Apple Mail supports it, so it's not worth it.
- An HTML overlay to hide the jagged GIF edge: email clients strip positioning. It was fixed in the GIF instead
  (2x render, cut through the middle of the outline).
- Transparent truck-only GIF with speed lines (he called it a downgrade); a plain rectangle image (lost the character);
  all-caps name; a stacked mobile layout; heavy decoration (DOT tape panel, drop shadows, tags).
