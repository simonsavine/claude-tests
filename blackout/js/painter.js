// Paints surfaces away from the main thread, so that a phone's other processor cores share the work. Paint in js/textures.js starts a few of these and hands each one surface after another.
importScripts('flat.js', 'textures.js');
Paint.away = true; Scan.on = true; postMessage({ up: true });
onmessage = ({ data: { name, scans } }) => {
  Object.assign(Scan.got, scans); let q; try { q = PAINTERS[name](); } catch (e) { return postMessage({ name, bad: String(e) }); }
  postMessage({ name, a: q.a, b: q.b }, [q.a.buffer, q.b.buffer]);
};
