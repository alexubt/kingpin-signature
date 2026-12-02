# Kingpin Trucking email signature

Alex Popovici's animated email signature for Kingpin Trucking Inc.

- `kingpin-signature-day.html`: the signature (open it in a browser, copy, and paste into your mail app's signature settings)
- `kingpin-scene-day.gif` / `kingpin-scene-night.gif`: animated scene (loaded live by the signature; don't rename)
- `kingpin-gmark-email.png`: Kingpin G mark
- `renderer/`: the Three.js renderer that produces the scene GIFs
- `scenes/`: the 40 random scenes (`01.gif` … `40.gif`)
- `scene-worker/`: Cloudflare Worker behind the random-scene link (see below)
- `CLAUDE.md`: full project brief and open work

## Random scene link

`scene-worker/worker.js` answers `https://<worker>/scene.gif` with a redirect to a random `scenes/NN.gif`, served by
jsDelivr from this repo. The redirect is sent with `Cache-Control: no-store`, so each fetch can pick a new scene.

Deploy (free Cloudflare account, one time):

```
cd scene-worker
npx wrangler login      # opens the browser
npx wrangler deploy     # prints the URL, e.g. https://kingpin-scene.<account>.workers.dev
```

Settings are in `wrangler.toml`: `REPO`, `REF` (git ref jsDelivr serves; a tag such as `scenes-v1` updates every
signature at once, while `main` can be served up to 12 h stale) and `SCENE_COUNT`.
