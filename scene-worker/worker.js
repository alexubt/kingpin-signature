// Kingpin signature: one image URL that shows a random scene.
// GET /scene.gif -> 302 redirect to a random scenes/NN.gif served by jsDelivr from the public GitHub repo.
// The redirect itself is never cached (no-store), so every fetch can land on a different scene.
// The GIFs are not cached here either: jsDelivr serves the bytes, the Worker only picks.

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname !== '/scene.gif' && pathname !== '/') return new Response('Not found', { status: 404 });

    const count = Math.max(1, parseInt(env.SCENE_COUNT || '40', 10));
    const n = 1 + Math.floor(Math.random() * count);
    const target = `https://cdn.jsdelivr.net/gh/${env.REPO}@${env.REF}/scenes/${String(n).padStart(2, '0')}.gif`;

    return new Response(null, {
      status: 302,
      headers: {
        Location: target,
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        Pragma: 'no-cache',
        Expires: '0',
      },
    });
  },
};
