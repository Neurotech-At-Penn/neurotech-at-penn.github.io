/* =========================================================================
   Neurotech@Penn — the globe in the Global NeuroHack band
   Dots come from the schools on the 2026 poster; the signals all travel to
   San Francisco. Drag it to turn it. Usage: <canvas data-globe></canvas>
   ========================================================================= */
(function () {
  "use strict";
  const S = window.NTPSite; if (!S) return;
  const canvas = S.$("[data-globe]"); if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const INK = "#011f5b", RED = "#990000", PAPER = "#f0eee9";

  /* longitude, latitude, label, label offset */
  const SF = [-122.4, 37.78];
  const FROM = [
    [-75.19, 39.95, "Penn", 12, -7], [-76.62, 39.33, "Johns Hopkins", 11, 14], [-73.58, 45.5, "McGill", 10, -8],
    [-0.17, 51.5, "Imperial", 11, 4], [-122.26, 37.87], [-121.75, 38.54]
  ];
  /* very rough coastlines (longitude, latitude, …), only good enough for a globe made of dots */
  const LAND = [
    [-168,66,-162,67,-156,71,-141,70,-128,70,-115,68,-96,68,-94,72,-88,69,-82,69,-81,67,-87,64,-94,61,-94,58,-88,57,-82,55,-80,51,-79,54.5,-77,56,-78,59,-77,62,-72,62,-69,59,-65,60,-61,56,-56,53,-60,50,-66,50,-70,47,-65,48.5,-64,46,-61,46,-65,43.5,-67,45,-70,43.5,-70.5,42,-74,40.5,-75.5,38,-76,35,-81,31.5,-80,26,-82,27,-83,30,-89,30,-94,29.5,-97.5,26,-97,21.5,-94.5,18,-91,18.7,-90.5,21,-87,21.5,-88,16,-83.5,15,-83.5,11,-81,9,-77.5,9,-78,7.5,-83,8.5,-86,11.5,-88,13,-94,16,-97,16,-102,18,-105.5,20.5,-106,23,-109,26,-112.5,30.5,-114.5,31.5,-112,27,-110,23,-112,25,-115,28.5,-117,32.5,-120.5,34.5,-122.5,37.5,-124,40.5,-124,46,-123,49,-128,51,-130,55,-135,58.5,-140,60,-147,61,-152,59.5,-158,56.5,-164,54.6,-160,58.5,-165,61,-166,64,-161,64.5],
    [-73,78,-60,82,-35,83.5,-20,81.5,-18,77,-21,72,-25,69.5,-35,66,-42,61,-46,60,-51,64,-53.5,68,-51,70,-55,73,-60,76,-68,76],
    [-62,66,-68,63,-73,65,-78,70,-88,73,-80,74,-72,71.5], [-90,77,-80,76.5,-75,78.5,-62,82.5,-75,83,-90,81.5], [-117,70,-105,69,-102,71,-110,73,-117,73],
    [-59,47.7,-53,46.7,-53.5,49,-56,51.5], [-85,22,-80,23,-74.5,20,-78,20], [-74.4,18.5,-72,20,-68.5,18.5],
    [-77.5,8.5,-72,12,-62,10.7,-52,5,-50,0,-44,-2.5,-35,-6,-35,-9,-39,-15,-41,-22,-48,-26,-53,-33,-57,-36,-62,-39,-65,-45,-68,-50,-69,-54,-74,-52,-74,-42,-71,-30,-70,-18,-76,-14,-81,-6,-80,-1,-77.5,4],
    [-17,15,-16,20,-13,27.5,-9.7,30,-6,35.8,3,36.8,10,37.3,11,33.5,19.5,30.5,25,31.8,32,31,35,27.5,37,21,43,11.8,51,11.8,43,0,39,-7,40,-15,35,-20,35,-24,31,-29.5,26,-34,18.5,-34.4,14.5,-22.5,12,-16,13.5,-9,9,-1,9.5,4,4,6.3,-4,5.2,-8,4.4,-13,8.5],
    [-9,37,-9.2,43,-1.5,43.4,-1.3,46,-4.6,48.5,1.5,50.1,4.5,52.3,8.5,53.7,8.2,57,10.5,57.6,10.8,54.2,19,54.5,21.5,57.5,24,59,30,60,22,60.2,21.5,62.5,25.3,65.2,22,65.8,17.5,62,18.5,60,16.5,57,14.3,55.5,12.8,56,11,59,7,58,5,61.5,12,66,18,69.5,28,71,41,67.5,37,64,45,67.5,60,69,70,73,80,73,104,77.7,113,74,130,71.5,140,73,160,70,180,69,180,65,170,60,162,57,157,51,156,57,163,61.5,155,59.3,142,59,135,54.5,141,52.5,140,48,131,43,127.5,39.7,129.4,36,126.5,34.5,126,38,121.5,40.5,118,39,122,37,119.5,35,122,31,120,26.5,114,22.3,108.5,21.5,105.8,19,109,12,105,9,103,11,100.5,13.5,99.5,10,103.5,2,101,3,98.5,8,97.5,16.5,94.3,16,91.5,22.5,87,21.5,80.2,15.5,80,10.5,77.5,8,73,17,72.5,21,69,22.3,66.5,25.3,57,25.5,51.5,28,48.5,30,51,25,56,26,59.8,22.5,52,16,43.5,12.7,39,21,35,28,34.3,31.3,36,36.3,30,36.3,27,38,29,41,41,41.2,38,44.5,35,45,31,46.5,28.5,43.5,26,40.8,23,40.3,24,38,22.5,36.5,19.5,41,13.5,45.5,14,42.5,18.5,40,16,38,15.5,40,12.2,42,8.8,44.4,3,43,0,39,-2,36.8,-6,36.2],
    [-5.5,50,1.3,51.2,1.7,52.8,-0.2,54,-2,57.5,-5,58.6,-6,56.5,-3.2,54.8,-4.8,52.8,-3,51.4], [-10,52,-6.2,52.2,-6,54.5,-8,55.2,-10,54], [-24,65.5,-22,64,-18.5,63.4,-13.6,65,-16,66.5],
    [114,-22,122,-18,129,-15,136,-12,136,-16,141,-17,142.5,-11,146,-19,153,-26,151,-34,144,-38.5,138,-34,131,-31.5,124,-33,115,-34.5], [130.5,31.5,131,34,136,35.7,140,39.5,141,43,145,43.5,141.5,41,141,36,136,34], [44,-25,47,-25,50,-15.5,49,-12,44,-17]
  ];
  const rad = Math.PI / 180;
  const vec = (lon, lat) => [Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)];
  const inside = (lon, lat) => LAND.some((p) => {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > lat) !== (p[j + 1] > lat) && lon < ((p[j] - p[i]) * (lat - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
    return c;
  });

  // dots in rows of equal spacing
  const dots = [], gap = 2.35;
  for (let lat = -56; lat <= 84; lat += gap) { const n = Math.round((360 * Math.cos(lat * rad)) / gap); for (let k = 0; k < n; k++) { const lon = -180 + (360 * (k + ((Math.round(lat / gap) & 1) ? 0.5 : 0))) / n; if (inside(lon, lat)) dots.push(vec(lon, lat)); } }

  // great circles that lift off the surface, more for longer trips
  const end = vec(...SF);
  const routes = FROM.map(([lon, lat], i) => {
    const a = vec(lon, lat), cos = Math.min(1, a[0] * end[0] + a[1] * end[1] + a[2] * end[2]), w = Math.acos(cos) || 1e-4, lift = 0.03 + 0.2 * w;
    const at = (t) => { const p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w), h = 1 + lift * Math.sin(Math.PI * t); return [0, 1, 2].map((k) => (p * a[k] + q * end[k]) * h); };
    return { start: a, pts: Array.from({ length: 61 }, (_, k) => at(k / 60)), phase: i * 0.37, w };
  });

  let W = 0, R = 0, drag = 0, tilt = 0, held = null, t = 0;
  const project = ([x, y, z], l0, p0) => {
    const x1 = x * Math.cos(l0) - z * Math.sin(l0), z1 = x * Math.sin(l0) + z * Math.cos(l0);
    return [W / 2 + R * x1, W / 2 - R * (y * Math.cos(p0) - z1 * Math.sin(p0)), y * Math.sin(p0) + z1 * Math.cos(p0)];
  };
  const seen = ([x, y, z]) => z > 0 || Math.hypot(x - W / 2, y - W / 2) > R;

  function draw() {
    const l0 = (-82 + 17 * Math.sin(t * 0.16)) * rad + drag, p0 = 30 * rad + tilt;
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = "rgba(240,238,233,.34)"; ctx.beginPath(); ctx.arc(W / 2, W / 2, R, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    // land, in three shades so the rim fades
    const bins = [[], [], []];
    for (const d of dots) { const p = project(d, l0, p0); if (p[2] > 0.04) bins[p[2] > 0.62 ? 2 : p[2] > 0.3 ? 1 : 0].push(p); }
    bins.forEach((b, i) => {
      ctx.globalAlpha = [0.34, 0.6, 0.86][i]; ctx.fillStyle = INK; ctx.beginPath();
      const r = R * [0.0062, 0.0082, 0.0098][i]; for (const p of b) { ctx.moveTo(p[0] + r, p[1]); ctx.arc(p[0], p[1], r, 0, 6.2832); } ctx.fill();
    });
    ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.lineJoin = "round";
    const stroke = (pts, w, color) => { ctx.beginPath(); let on = false; for (const v of pts) { const p = project(v, l0, p0); if (!seen(p)) { on = false; continue; } on ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); on = true; } ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(); };
    let glow = 0;
    routes.forEach((r) => {
      stroke(r.pts, 1.6, "rgba(153,0,0,.55)");
      const u = S.reduceMotion ? 0.5 : ((t * 0.24 + r.phase) % 1) * 1.35;               // a signal on its way, then a pause
      if (u < 1.12) stroke(r.pts.slice(Math.max(0, Math.round((u - 0.12) * 60)), Math.min(61, Math.round(u * 60) + 1)), 4, RED);
      if (u > 1 && u < 1.3) glow = Math.max(glow, Math.sin(((u - 1) / 0.3) * Math.PI));
    });
    ctx.font = `500 ${Math.max(11.5, R * 0.048)}px "IBM Plex Sans", sans-serif`; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const label = (text, x, y) => { ctx.lineWidth = 4; ctx.strokeStyle = "rgba(182,222,222,.92)"; ctx.strokeText(text, x, y); ctx.fillStyle = INK; ctx.fillText(text, x, y); };
    FROM.forEach(([, , name, dx, dy], i) => {
      const p = project(routes[i].start, l0, p0); if (p[2] < 0.05) return;
      ctx.beginPath(); ctx.arc(p[0], p[1], R * 0.014 + 1.5, 0, 6.2832); ctx.fillStyle = PAPER; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      if (name) label(name, p[0] + dx, p[1] + dy);
    });
    const p = project(end, l0, p0);
    if (p[2] > 0.05) {
      if (glow) { ctx.beginPath(); ctx.arc(p[0], p[1], R * (0.03 + 0.05 * glow), 0, 6.2832); ctx.fillStyle = `rgba(153,0,0,${(0.28 * glow).toFixed(3)})`; ctx.fill(); }
      ctx.beginPath(); ctx.arc(p[0], p[1], R * 0.026, 0, 6.2832); ctx.fillStyle = RED; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = PAPER; ctx.stroke();
      ctx.font = `600 ${Math.max(13, R * 0.056)}px "IBM Plex Sans", sans-serif`; label("San Francisco", p[0] - R * 0.1, p[1] + R * 0.075);
    }
  }

  function resize() {
    const w = canvas.clientWidth, dpr = Math.min(2, devicePixelRatio || 1); if (!w) return;
    W = w; R = W * 0.455; canvas.width = canvas.height = Math.round(W * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
  }
  let last = 0, on = false;
  function loop(now) {
    if (!on) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    if (!held) { drag *= 1 - dt * 0.9; tilt *= 1 - dt * 0.9; }                          // drifts back after a drag
    draw(); requestAnimationFrame(loop);
  }
  canvas.addEventListener("pointerdown", (e) => { held = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (!held) return; drag -= (e.clientX - held[0]) / R; tilt = Math.max(-0.6, Math.min(0.6, tilt + (e.clientY - held[1]) / R)); held = [e.clientX, e.clientY]; if (S.reduceMotion) draw(); });
  ["pointerup", "pointercancel"].forEach((n) => canvas.addEventListener(n, () => { held = null; }));
  new ResizeObserver(resize).observe(canvas); resize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  if (!S.reduceMotion) new IntersectionObserver(([en]) => { const was = on; on = en.isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(loop); } }).observe(canvas);
})();
