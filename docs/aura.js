(() => {
  "use strict";

  const hero = document.querySelector(".hero");
  const canvas = hero?.querySelector("canvas.aura");
  const art = hero?.querySelector(".hero-art img");
  const g = canvas?.getContext("2d");
  if (!art || !g || !window.Path2D) return;

  // Work in the coordinates of each painting. The two helmets, sunbeams
  // and engraved ellipses were drawn separately for these crops.
  const landscape = {
    width: 1672, height: 941, sun: [323, -6, 978, 430],
    dial: [1149, 474, .932, 282, 237],
    facets: [[957, 548], [1136, 365], [1508, 182], [1143, 805], [1360, 670],
      [1145, 424], [1047, 688], [1451, 772], [1011, 371], [1233, 375], [1229, 411]],
    edge: 'M955 550 Q968 522 966 486 C965 391 1043 307 1147 289 ' +
      'C1265 260 1387 298 1512 178 Q1478 236 1351 317 Q1296 351 1311 395 ' +
      'L1335 445 L1330 456 L1330 499 L1348 531 L1345 539 Q1358 558 1377 570 ' +
      'Q1408 538 1456 520 Q1477 493 1517 478 Q1552 370 1672 333 ' +
      'V941 H827 L869 919 Q907 816 1026 761 L1080 715 Q1096 691 1118 678 ' +
      'L1106 654 L1070 668 L1047 694 Q1035 614 955 550 Z'
  };
  const portrait = {
    width: 941, height: 1672, sun: [-19, 115, 374, 433],
    dial: [556, 476, .953, 301, 255],
    facets: [[351, 559], [537, 370], [910, 186], [531, 854], [750, 717],
      [545, 429], [441, 704], [839, 819], [417, 369], [639, 382], [631, 416]],
    edge: 'M349 561 Q364 535 361 493 C360 392 447 302 566 285 ' +
      'C667 262 810 300 914 182 Q879 246 762 325 Q710 357 717 397 ' +
      'L743 449 L738 461 L739 507 L757 541 L754 549 Q766 570 785 584 ' +
      'L782 592 L789 600 Q829 568 860 560 L941 511 V1672 H0 V1180 ' +
      'L258 973 Q314 849 421 800 L471 760 Q490 728 520 712 L506 687 ' +
      'L501 670 L466 687 L440 710 Q432 633 349 561 Z'
  };

  const turn = 2 * Math.PI;
  const clamp = x => Math.max(0, Math.min(1, x));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const contrast = matchMedia("(forced-colors: active)");
  let scene, silhouette, field, frame, scale, left, top;
  let time = 0, phase = 0, last = null, flash = -10, entered = false;
  let paused = false, visible = false, painted = false, resizePending = false;
  const pointer = {x: 0, y: 0, tx: 0, ty: 0, level: 0, active: false};

  function surface(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d");
  }

  // Shared optical falloff profiles. No per-particle shadows or filters.
  function sprite(stops, size = 128) {
    const c = surface(size, size);
    const half = size / 2;
    const gradient = c.createRadialGradient(half, half, 0, half, half, half);
    for (const [stop, color] of stops) gradient.addColorStop(stop, color);
    c.fillStyle = gradient;
    c.fillRect(0, 0, size, size);
    return c.canvas;
  }
  const bloom = sprite([[0, "#fffbdc"], [.08, "#ffeeb4bb"], [.23, "#ffc46366"],
    [.52, "#ff9e3221"], [1, "#ff921500"]]);
  const dust = sprite([[0, "#fffde5"], [.14, "#ffdf9d"], [.26, "#ffc8605c"],
    [.5, "#ffa23b25"], [1, "#ff9a2700"]], 16);
  const haze = sprite([[0, "#ffdfa4"], [.48, "#ffc57288"], [.85, "#ffbd5220"], [1, "#ffb54700"]], 24);

  function light(x, y, r, alpha, texture = bloom) {
    if (alpha < .008) return;
    g.globalAlpha = clamp(alpha);
    g.drawImage(texture, x - r, y - r, 2 * r, 2 * r);
  }

  // A fine four-point flare, aligned with the tilt of the metalwork.
  function glint(x, y, strength, size) {
    if (strength < .025) return;
    light(x, y, size * 1.75, strength * .83);
    light(x, y, 8, strength);
    g.save();
    g.translate(x, y);
    g.rotate(-.18);
    const r = size * Math.sqrt(strength);
    g.globalAlpha = clamp(strength);
    g.drawImage(bloom, -r * 1.8, -2, r * 3.6, 4);
    g.drawImage(bloom, -1.5, -r, 3, 2 * r);
    g.fillStyle = "#ffffea";
    g.beginPath();
    g.moveTo(0, -.62 * r);
    for (const s of [1, -1]) {
      g.bezierCurveTo(s, -1.1 * s, 1.5 * s, -s, s * r, 0);
      g.bezierCurveTo(1.5 * s, s, s, 1.1 * s, 0, s * .62 * r);
    }
    g.fill();
    g.restore();
  }

  // Outer instrument and finer counter-rotating scale sit in the two
  // blank channels between the painted rings. Construct each die once.
  function die(radius, n, outer) {
    const rule = new Path2D(), indices = new Path2D();
    const notch = outer ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const a = i * turn / n;
      rule.moveTo(radius * Math.cos(a + .038), radius * Math.sin(a + .038));
      rule.arc(0, 0, radius, a + .038, a + turn / n - .038);
      const x = Math.cos(a), y = Math.sin(a);
      indices.moveTo((radius - notch) * x, (radius - notch) * y);
      indices.lineTo(radius * x + notch * .58 * y, radius * y - notch * .58 * x);
      indices.lineTo((radius + notch) * x, (radius + notch) * y);
      indices.lineTo(radius * x - notch * .58 * y, radius * y + notch * .58 * x);
      indices.closePath();
      for (let k = 1; k < 6; k++) {
        const b = a + turn / n * k / 6, u = Math.cos(b), v = Math.sin(b);
        rule.moveTo(radius * u, radius * v);
        const tip = radius + (outer ? 1 : -1) * (k === 3 ? 5 : 2);
        rule.lineTo(tip * u, tip * v);
      }
    }
    return {radius, rule, indices, n, outer};
  }
  let wheels;
  function wheel({radius, rule, indices, n, outer}, angle, energy) {
    g.save();
    g.rotate(angle);
    g.strokeStyle = "#ffc778";
    g.lineWidth = Math.max(.86, .63 / scale);
    g.globalAlpha = (outer ? .29 : .19) + energy * .2;
    g.stroke(rule);
    g.globalAlpha = (outer ? .64 : .44) + energy * .26;
    g.stroke(indices);
    for (let i = 0; i < n; i += 2) {
      const a = i * turn / n;
      const x = radius * Math.cos(a), y = radius * Math.sin(a);
      const shine = .43 + .19 * Math.cos(phase * 1.8 + i) + .34 * energy;
      light(x, y, 14, shine * .48);
      light(x, y, 4.5, shine + .26, dust);
    }
    g.restore();
  }

  function makeField() {
    // Stable across resizes. Depth controls drift, focus and parallax.
    let seed = 34917;
    function rand() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const [x0, y0, x1, y1] = scene.sun;
    const mobile = scene === portrait;
    return Array.from({length: mobile ? 200 : 304}, (_, i) => {
      const inSun = i % 2 === 0;
      const z = rand() ** 1.6;
      const u = rand();
      const x = inSun ? x0 + (x1 - x0) * u : mobile ? u * 1000 : 510 + u * 1100;
      const y = inSun ? y0 + (y1 - y0) * u + (rand() - rand()) * (90 + u * 93)
        : 65 + rand() * 868;
      return {x, y, z, inSun, start: rand(), period: (9 + rand() * 12) / (1 + z),
        size: (1.6 + 3.8 * z) * (.75 + rand() * .8), f: rand() * turn};
    });
  }

  function flecks(energy) {
    const [x0, y0, x1, y1] = scene.sun;
    const mobile = scene === portrait;
    const p = pointer;
    const dx = p.level * (p.x - scene.dial[0]) * .026;
    const dy = p.level * (p.y - scene.dial[1]) * .026;
    for (const m of field) {
      const age = (m.start + time / m.period) % 1;
      const drift = (age - .5) * (68 + m.z * 120);
      const sway = m.f + time * .6;
      let x = m.x + drift * .38 + (6 + m.z * 12) * Math.sin(sway) + dx * m.z;
      let y = m.y - drift + 5 * Math.cos(sway) + dy * m.z;
      let close = 0;
      if (p.level > .01) {
        const u = x - p.x, v = y - p.y;
        close = clamp(1 - (u*u + v*v) / 22400) ** 2 * p.level;
        x -= v * close * .44;
        y += u * close * .44;
      }
      const ray = Math.abs((y - y0) - (x - x0) * (y1 - y0) / (x1 - x0));
      const sun = clamp(1 - ray / 99);
      const fade = mobile ? clamp((y - 95) / 82) * clamp((885 - y) / 188)
        : clamp((x - (m.inSun ? 359 : 506)) / 208) * clamp((917 - y) / 130);
      let a = Math.sin(age * Math.PI) * fade * (.79 + .21 * Math.cos(time * 2 + m.f));
      a *= (m.inSun ? .11 : .48) + sun * (.93 + energy * .5) + close * .52;
      if (m.z > .89) light(x, y, m.size * 1.24, a * .33, haze);
      else light(x, y, Math.max(1.65 / scale, m.size), a, dust);
    }
  }

  function ray(t) {
    const [x, y, endX, endY] = scene.sun;
    const length = Math.hypot(endX - x, endY - y);
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(endY - y, endX - x));
    g.globalAlpha = .19 + .08 * Math.cos(time * .92);
    g.drawImage(bloom, -length * .48, -88, length * 1.53, 176);
    if (t < .92) {
      const k = t / .92;
      const offset = length * (k * 1.15 - .11);
      g.globalAlpha = Math.sin(k * Math.PI) * .62;
      g.drawImage(bloom, offset - 300, -43, 600, 86);
      g.drawImage(bloom, offset - 280, -12, 560, 24);
    }
    g.restore();
  }

  // Use the real, painted highlights as the reflecting surface. The narrow
  // gradient gates a copy of the original. Only needed during a pulse.
  let foil;
  function sweep(t) {
    if (t <= 0 || t >= 1) return;
    const [x, y] = scene.facets[0];
    const u = x - 130 + 875 * t;
    const x0 = Math.floor(u - 242);
    const c = foil ||= surface(536, 780);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, 536, 780);
    const ramp = c.createLinearGradient(114, y - 160, 370, y - 238);
    ramp.addColorStop(0, "#fff0");
    ramp.addColorStop(.28, "#fff3");
    ramp.addColorStop(.5, "#fffb");
    ramp.addColorStop(.72, "#fff2");
    ramp.addColorStop(1, "#fff0");
    c.fillStyle = ramp;
    c.fillRect(0, 0, 536, 780);
    c.globalCompositeOperation = "source-in";
    c.drawImage(art, -x0, -160, scene.width, scene.height);
    g.save();
    g.clip(silhouette);
    g.globalAlpha = Math.min(1, 5 * t, 5 - 5 * t) * .93;
    g.drawImage(c.canvas, x0, 160);
    g.restore();
  }

  function reflections(t, energy) {
    const p = pointer;
    const facets = scene.facets;
    const [, , x, y] = scene.sun;
    light(x, y, 121, .13 + .055 * Math.sin(time * 1.5) + .46 * energy);
    if (t < 1.4) glint(x, y, clamp(1 - Math.abs(t - .85) * 2.25), 53);
    const index = Math.floor(time / 3.8);
    const beat = (time % 3.8) - .78;
    const sparkle = Math.exp(-beat * beat * 8) + .14 * Math.exp(-((beat - .42) ** 2) * 86);
    for (let i = 0; i < facets.length; i++) {
      const [fx, fy] = facets[i];
      const near = clamp(1 - ((p.x - fx) ** 2 + (p.y - fy) ** 2) / 5000) * p.level;
      const pass = 1 + (fx - facets[0][0] + (500 - fy) * .305 + 130) / 875 * 1.75;
      const catchLight = i < 5 ? clamp(1 - Math.abs(t - pass) * 4) ** 2 : 0;
      const idle = index % 8 === i && t > 3.3 ? sparkle * .77 : 0;
      glint(fx, fy, Math.max(catchLight, idle, near * near * .9), i < 5 ? 32 : 20);
    }
  }

  function paint(dt) {
    const t = time - flash;
    const energy = t < 2.5 ? Math.sin(t * Math.PI / 2.5) ** 2 : 0;
    const p = pointer;
    const ease = 1 - Math.exp(-dt * 6);
    p.level += (+p.active - p.level) * ease;
    p.x += (p.tx - p.x) * ease;
    p.y += (p.ty - p.y) * ease;
    phase += (.035 + energy * .14) * dt;

    g.save();
    g.resetTransform();
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.restore();
    g.save();
    ray(t);
    const [cx, cy, ratio] = scene.dial;
    g.save();
    g.translate(cx, cy);
    g.scale(1, ratio);
    const drift = p.level * (p.x - cx) * .000034;
    wheel(wheels[0], phase + drift - .26, energy);
    wheel(wheels[1], -phase * 1.35 - drift + .34, energy);
    g.restore();
    flecks(energy);
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = 1;
    g.fill(silhouette);
    g.restore();
    sweep((t - 1) / 1.75);
    reflections(t, energy);
    painted = true;
  }

  function tick(stamp) {
    frame = requestAnimationFrame(tick);
    const dt = last === null ? 0 : Math.min((stamp - last) * .001, .08);
    last = stamp;
    time += dt;
    paint(dt);
  }

  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    if (!scene || !visible || document.hidden || contrast.matches) return;
    if (!paused && !reduced.matches) frame = requestAnimationFrame(tick);
    else if (!painted) paint(0);
  }

  function measure() {
    // The cut temporarily locks the hero and can change its layout.
    if (hero.inert) {
      resizePending = true;
      return;
    }
    resizePending = false;
    if (!art.naturalWidth) return;
    const rect = canvas.getBoundingClientRect();
    const box = art.getBoundingClientRect();
    if (!rect.width || !rect.height || !box.width || !box.height) return;
    const image = art.naturalWidth > art.naturalHeight ? landscape : portrait;
    if (scene !== image) {
      scene = image;
      silhouette = new Path2D(scene.edge);
      wheels = [die(scene.dial[3], 12, true), die(scene.dial[4], 8, false)];
      field = makeField();
    }

    // cover positions the overflow in the image's box, which is itself
    // overscanned or centered by the site's responsive art direction.
    const [x, y] = getComputedStyle(art).objectPosition.split(" ").map(v =>
      v === "center" ? .5 : v === "right" || v === "bottom" ? 1 : parseFloat(v) / 100 || 0);
    scale = Math.max(box.width / scene.width, box.height / scene.height);
    left = box.left - rect.left + (box.width - scene.width * scale) * x;
    top = box.top - rect.top + (box.height - scene.height * scale) * y;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2200000 / (rect.width * rect.height)));
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    painted = false;
    const rx = canvas.width / rect.width, ry = canvas.height / rect.height;
    g.setTransform(rx * scale, 0, 0, ry * scale, rx * left, ry * top);
    // Apply the same clipping as object-fit, also when the crop is letterboxed.
    g.beginPath();
    g.rect((box.left - rect.left - left) / scale, (box.top - rect.top - top) / scale,
      box.width / scale, box.height / scale);
    g.clip();
    sync();
  }

  function pulse() {
    if (paused || reduced.matches || contrast.matches || time - flash < 2.8) return;
    entered = true;
    flash = time;
  }
  function point(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.tx = (event.clientX - rect.left - left) / scale;
    pointer.ty = (event.clientY - rect.top - top) / scale;
    if (!pointer.active) {
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
    }
    pointer.active = true;
    if (!entered) pulse();
  }
  hero.addEventListener("pointermove", event => {
    if (scene && frame && event.pointerType !== "touch") point(event);
  }, {passive: true});
  hero.addEventListener("pointerleave", () => { pointer.active = false; });
  hero.addEventListener("click", event => {
    if (!scene || !frame || event.target.closest("a, button")) return;
    point(event);
    g.save();
    g.resetTransform();
    if (g.isPointInPath(silhouette, pointer.tx, pointer.ty)) pulse();
    g.restore();
    pointer.active = false;
  });

  window.heroAura = {
    pulse,
    get paused() { return paused; },
    setPaused(value) {
      paused = Boolean(value);
      if (resizePending && !hero.inert) measure();
      else sync();
    }
  };
  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(hero);
  } else visible = true;
  if (window.ResizeObserver) {
    const resize = new ResizeObserver(measure);
    resize.observe(hero);
    resize.observe(art);
  }
  art.addEventListener("load", measure);
  window.addEventListener("resize", measure);
  window.addEventListener("pageshow", measure);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  contrast.addEventListener("change", measure);
  measure();
})();
