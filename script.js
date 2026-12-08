(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  // Farsi pages (/fa/) set <html lang="fa">: translated strings, Persian digits, no letter-scramble effects
  const FA = root.lang === 'fa';
  const BASE = FA ? '../' : '';
  const NUM = FA ? 'fa-IR' : 'en-US';

  /* ---------- Starfield background on every page ----------
     You drift slowly through the stars; the mouse adds parallax.
     Click empty sky = shooting star. Press and hold = warp speed.
     On the home page this also animates the worlds orbiting the photo. */
  const space = (() => {
    const canvas = document.getElementById('space');
    if (!canvas || !canvas.getContext) return null;

    const ctx = canvas.getContext('2d');
    const orbit = document.getElementById('orbit-system');
    const bodies = orbit ? [...orbit.querySelectorAll('.body')] : [];
    const TAU = Math.PI * 2;
    const PHI = (-14 * Math.PI) / 180;            // tilt of the orbit plane
    const cosP = Math.cos(PHI), sinP = Math.sin(PHI);
    const TINTS = ['', '207, 174, 112', '255, 240, 214', '227, 201, 147'];
    // Pressing on these does nothing special (so text stays selectable and links clickable)
    const NOT_SKY = 'a, button, input, textarea, select, label, p, h1, h2, h3, h4, li, dt, dd, time, pre, code, .card, .pub, .info-card, .contact-card, .filters, .nav, .journey';

    let w = 0, h = 0, fov = 1, stars = [], comets = [];
    let rgb = '255, 255, 255';
    let warp = 0, warpTarget = 0;
    let timeScale = 1, hoverOrbit = false, orbitTime = 0, orbitScale = 1;
    const cam = { x: 0, y: 0, tx: 0, ty: 0 };      // parallax camera offset
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };     // orbit-system tilt in degrees
    let last = performance.now();

    const readColor = () => { rgb = getComputedStyle(root).getPropertyValue('--star').trim() || rgb; };

    const newStar = (z = Math.random()) => ({
      x: (Math.random() * 2 - 1) * 1.2,
      y: (Math.random() * 2 - 1) * 1.2,
      z: Math.max(0.05, z),
      tw: Math.random() * TAU,
      tint: Math.random() < 0.1 ? 1 : Math.random() < 0.12 ? 2 : Math.random() < 0.06 ? 3 : 0,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const widthChanged = Math.abs(canvas.clientWidth - w) > 1;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      fov = Math.max(w, h) * 0.55;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (widthChanged || !stars.length) {
        const count = Math.min(750, Math.round((w * h) / 2200));
        stars = Array.from({ length: count }, () => newStar());
      }
      if (orbit) orbitScale = orbit.clientWidth / 600;
    };

    const project = (s) => {
      const k = fov / s.z;
      return [w / 2 + (s.x - cam.x) * k, h / 2 + (s.y - cam.y) * k];
    };

    const drawStars = (dt, t) => {
      const speed = 0.035 + warp * 1.5;   // depth units per second
      const streak = 1 + warp * 7;
      for (const s of stars) {
        const [px, py] = project(s);
        s.z -= speed * dt;
        if (s.z < 0.04) { Object.assign(s, newStar(1)); continue; }
        const [sx, sy] = project(s);
        if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) { Object.assign(s, newStar(1)); continue; }

        const depth = 1 - s.z;
        const size = 0.5 + depth * 2.1;
        const alpha = Math.min(1, 0.2 + depth * 1.1) * (0.78 + 0.22 * Math.sin(t * 0.0018 + s.tw));
        const color = `rgba(${s.tint ? TINTS[s.tint] : rgb}, ${alpha.toFixed(3)})`;

        if (warp > 0.04) {
          ctx.strokeStyle = color;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(sx - (sx - px) * streak, sy - (sy - py) * streak);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(sx, sy, size * 0.6, 0, TAU);
          ctx.fill();
        }
      }
    };

    const drawComets = (dt) => {
      comets = comets.filter((c) => (c.life += dt) < c.max);
      for (const c of comets) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const fade = Math.sin((c.life / c.max) * Math.PI);
        const tx = c.x - c.vx * 0.16, ty = c.y - c.vy * 0.16;
        const g = ctx.createLinearGradient(tx, ty, c.x, c.y);
        g.addColorStop(0, `rgba(${rgb}, 0)`);
        g.addColorStop(1, `rgba(${rgb}, ${0.95 * fade})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
        ctx.fillStyle = `rgba(${TINTS[1]}, ${0.9 * fade})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 2.4, 0, TAU);
        ctx.fill();
      }
    };

    const placeBodies = () => {
      for (const b of bodies) {
        const th = TAU * (b._phase + orbitTime / b._period);
        const ex = b._a * Math.cos(th), ey = b._b * Math.sin(th);
        const x = (ex * cosP - ey * sinP) * orbitScale;
        const y = (ex * sinP + ey * cosP) * orbitScale;
        const front = Math.sin(th);                  // > 0 means in front of the planet
        const scale = 0.8 + 0.3 * ((front + 1) / 2);
        b.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
        b.style.zIndex = front > 0 ? '5' : '1';
        b.style.opacity = front > 0 ? '1' : (0.5 + 0.5 * (front + 1)).toFixed(3);
      }
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const ease = (rate) => 1 - Math.exp(-dt * rate);

      warp += (warpTarget - warp) * ease(warpTarget > warp ? 2.2 : 3.5);
      cam.x += (cam.tx - cam.x) * ease(3);
      cam.y += (cam.ty - cam.y) * ease(3);
      tilt.x += (tilt.tx - tilt.x) * ease(4);
      tilt.y += (tilt.ty - tilt.y) * ease(4);
      timeScale += ((hoverOrbit ? 0.15 : 1) * (1 + warp * 5) - timeScale) * ease(4);
      orbitTime += dt * timeScale;

      ctx.clearRect(0, 0, w, h);
      drawStars(dt, now);
      drawComets(dt);

      if (orbit) {
        orbit.style.transform = `perspective(1100px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`;
        placeBodies();
      }
      if (!reduceMotion) requestAnimationFrame(frame);
    };

    // Orbit rings: dashed full ellipse behind the planet, solid front half over it
    if (orbit) {
      const SVG_NS = 'http://www.w3.org/2000/svg';
      const back = document.getElementById('rings-back');
      const frontG = document.getElementById('rings-front');
      const deg = (PHI * 180) / Math.PI;
      for (const b of bodies) {
        b._a = parseFloat(b.dataset.a) || 200;
        b._b = parseFloat(b.dataset.b) || 60;
        b._period = parseFloat(b.dataset.period) || 15;
        b._phase = parseFloat(b.dataset.phase) || 0;
        const e = document.createElementNS(SVG_NS, 'ellipse');
        e.setAttribute('rx', b._a);
        e.setAttribute('ry', b._b);
        e.setAttribute('transform', `rotate(${deg})`);
        e.setAttribute('class', 'ring-back');
        back.appendChild(e);
        const p = document.createElementNS(SVG_NS, 'path');
        p.setAttribute('d', `M ${b._a} 0 A ${b._a} ${b._b} 0 0 1 ${-b._a} 0`);
        p.setAttribute('transform', `rotate(${deg})`);
        p.setAttribute('class', 'ring-front');
        frontG.appendChild(p);
      }
      orbit.addEventListener('pointerenter', () => { hoverOrbit = true; });
      orbit.addEventListener('pointerleave', () => { hoverOrbit = false; });
    }

    readColor();
    resize();

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { resize(); if (reduceMotion) frame(performance.now()); }, 120);
    });

    if (reduceMotion) {
      // Still picture: stars and orbits drawn once, no motion
      frame(performance.now());
      return { refreshColor() { readColor(); frame(performance.now()); } };
    }

    // Mouse: gentle parallax for the stars and a 3D tilt for the orbit system
    window.addEventListener('pointermove', (e) => {
      const mx = e.clientX / window.innerWidth - 0.5;
      const my = e.clientY / window.innerHeight - 0.5;
      cam.tx = mx * 0.12;
      cam.ty = my * 0.12;
      tilt.tx = -my * 14;
      tilt.ty = mx * 18;
    });
    root.addEventListener('pointerleave', () => { cam.tx = cam.ty = tilt.tx = tilt.ty = 0; });

    // Click empty sky = shooting star, press and hold = warp speed
    let pressAt = 0, holdTimer = null;
    const endPress = () => {
      pressAt = 0;
      clearTimeout(holdTimer);
      warpTarget = 0;
      root.classList.remove('warping');
    };
    document.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest(NOT_SKY)) return;
      if (e.pointerType === 'mouse') e.preventDefault();   // no text selection while holding
      pressAt = performance.now();
      holdTimer = setTimeout(() => { warpTarget = 1; root.classList.add('warping'); }, 180);
    });
    document.addEventListener('pointerup', (e) => {
      if (!pressAt) return;
      const quick = performance.now() - pressAt < 180;
      endPress();
      if (quick) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const angle = (12 + Math.random() * 22) * (Math.PI / 180);
        const v = 900 + Math.random() * 400;
        comets.push({ x: e.clientX, y: e.clientY, vx: Math.cos(angle) * v * dir, vy: Math.sin(angle) * v, life: 0, max: 0.9 });
      }
    });
    document.addEventListener('pointercancel', endPress);
    window.addEventListener('blur', endPress);

    requestAnimationFrame(frame);
    return { refreshColor: readColor };
  })();

  /* ---------- Astronaut: the gold visor lifts as you scroll, revealing the face ---------- */
  (() => {
    const astro = document.querySelector('.astronaut');
    const visor = document.getElementById('visor');
    if (!astro || !visor) return;

    const wrap = astro.closest('.orbit-wrap');
    const RAISE = 150;        // how far the visor slides up (in drawing units)
    const DISTANCE = 170;     // pixels of scrolling from closed to fully open

    let ticking = false;
    const update = () => {
      ticking = false;
      // Helmet centre measured from the top of the page (re-measured each time, so fonts and resizing can't throw it off)
      const r = astro.getBoundingClientRect();
      const helmetY = r.top + window.scrollY + r.height * 0.38;
      // Start opening from wherever the helmet first sits on screen (or once it scrolls into view)
      const start = Math.min(helmetY, window.innerHeight * 0.72);
      const p = clamp01((start - (helmetY - window.scrollY)) / DISTANCE);
      const eased = p * p * (3 - 2 * p);
      visor.setAttribute('transform', `translate(0 ${(-RAISE * eased).toFixed(1)})`);
      wrap?.classList.toggle('revealed', p > 0.97);
    };
    const requestUpdate = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('load', requestUpdate);
  })();

  /* ---------- Flight log: a paper plane flies Ahvaz → Tehran → Nashville over a 3D globe ----------
     Uses d3-geo + topojson (loaded from jsDelivr on the home page) and world-atlas country shapes. */
  (() => {
    const section = document.getElementById('flight');
    if (!section) return;

    const d3 = window.d3;
    const topo = window.topojson;
    const canvas = section.querySelector('.flight-canvas');
    const plane = section.querySelector('.flight-plane');
    const items = [...section.querySelectorAll('.mission-log li')];
    const flownEl = section.querySelector('[data-flown]');
    const nowEl = section.querySelector('[data-now]');
    if (!d3 || !d3.geoOrthographic || !topo || !canvas.getContext) {
      section.classList.add('no-globe');
      return;
    }

    // [longitude, latitude]. closeName/closeTag replace the label once the camera is zoomed right in.
    // logo: the university's logo, drawn as a small round badge next to the city.
    const CITIES = [
      { name: 'Ahvaz', coords: [48.6706, 31.3183], tag: 'B.S. · 2016–2021', logo: 'logos/chamran.png?v=2' },
      { name: 'Tehran', coords: [51.389, 35.6892], tag: 'M.S. · 2021–2024', logo: 'logos/sharif.png?v=2' },
      { name: 'Nashville', coords: [-86.8027, 36.1447], tag: 'Ph.D. · 2024–', logo: 'logos/vanderbilt.png?v=2',
        closeName: 'Vanderbilt University', closeTag: 'Nashville, TN · Ph.D. · 2024–' },
    ];
    if (FA) {
      Object.assign(CITIES[0], { name: 'اهواز', tag: 'کارشناسی · ۲۰۱۶–۲۰۲۱' });
      Object.assign(CITIES[1], { name: 'تهران', tag: 'کارشناسی ارشد · ۲۰۲۱–۲۰۲۴' });
      Object.assign(CITIES[2], { name: 'نشویل', tag: 'دکتری · ۲۰۲۴–', closeName: 'دانشگاه وندربیلت', closeTag: 'نشویل، تنسی · دکتری · ۲۰۲۴–' });
    }
    CITIES.forEach((c) => { c.logo = BASE + c.logo; });
    CITIES.forEach((c) => {
      c.img = new Image();
      c.img.onload = () => requestDraw();
      c.img.src = c.logo;
    });
    // When each flight happens, as a share of the scroll through this section (0 → 1)
    const LEGS = [
      { from: 0, to: 1, start: 0.08, end: 0.28 },
      { from: 1, to: 2, start: 0.40, end: 0.84 },
    ];
    // Camera zoom over the scroll: close over Iran for the first hop, all the way out for the
    // long flight, then down over Tennessee and finally right onto Vanderbilt.
    const ZOOM = [[0, 8], [0.30, 8], [0.45, 1.05], [0.76, 1.05], [0.88, 14], [0.91, 14], [0.98, 70], [1, 70]];
    // Map labels that appear once the camera is close
    const PLACES = [
      { text: 'IRAN', coords: [54.5, 32.6], minZoom: 4 },
      { text: 'IRAQ', coords: [43.8, 33.2], minZoom: 4 },
      { text: 'PERSIAN GULF', coords: [51.2, 27.6], minZoom: 4 },
      { text: 'CASPIAN SEA', coords: [51.0, 38.6], minZoom: 4 },
      { text: 'TENNESSEE', coords: [-85.4, 35.5], minZoom: 8 },
      { text: 'KENTUCKY', coords: [-85.9, 37.1], minZoom: 8 },
    ];
    if (FA) ['ایران', 'عراق', 'خلیج فارس', 'دریای خزر', 'تنسی', 'کنتاکی'].forEach((t, i) => { PLACES[i].text = t; });
    const EARTH_KM = 6371;
    const PLANE_HEADING = -17.2;   // the drawing's nose points this many degrees above horizontal
    const TAU = Math.PI * 2;

    const ctx = canvas.getContext('2d');
    const projection = d3.geoOrthographic().clipAngle(90).precision(0.3);
    const path = d3.geoPath(projection, ctx);
    const sphere = { type: 'Sphere' };
    const graticule = d3.geoGraticule10();
    const fineGraticule = d3.geoGraticule().step([1, 1])();

    // A university logo floating on the map (no backing shape), with a soft shadow so it
    // stands out against both ocean and land. rb is half the space it may take up.
    const drawBadge = (img, bx, by, rb) => {
      if (!img || !img.complete || !img.naturalWidth) return;
      const s = (rb * 2.2) / Math.max(img.naturalWidth, img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      ctx.drawImage(img, bx - w / 2, by - h / 2, w, h);
      ctx.restore();
    };
    const route = { type: 'LineString', coordinates: CITIES.map((c) => c.coords) };
    const legInterp = LEGS.map((l) => d3.geoInterpolate(CITIES[l.from].coords, CITIES[l.to].coords));
    const legKm = LEGS.map((l) => d3.geoDistance(CITIES[l.from].coords, CITIES[l.to].coords) * EARTH_KM);
    const smooth = (t) => t * t * (3 - 2 * t);

    let land = null, borders = null, states = null;
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then((r) => r.json())
      .then((world) => {
        land = topo.feature(world, world.objects.land);
        borders = topo.mesh(world, world.objects.countries, (a, b) => a !== b);
        requestDraw();
      })
      .catch(() => { /* globe still works without country shapes */ });
    // US state borders, for the dive into Tennessee
    fetch('https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json')
      .then((r) => r.json())
      .then((us) => {
        states = topo.mesh(us, us.objects.states, (a, b) => a !== b);
        requestDraw();
      })
      .catch(() => { /* optional detail */ });

    // Where the plane is at scroll progress p
    const stateAt = (p) => {
      let km = 0;
      for (let i = 0; i < LEGS.length; i++) {
        const L = LEGS[i];
        if (p < L.start) return { coords: CITIES[L.from].coords, leg: i, t: 0, km, city: L.from };
        if (p <= L.end) {
          const t = smooth((p - L.start) / (L.end - L.start));
          return { coords: legInterp[i](t), leg: i, t, km: km + legKm[i] * t, city: t >= 1 ? L.to : null };
        }
        km += legKm[i];
      }
      const last = LEGS[LEGS.length - 1];
      return { coords: CITIES[last.to].coords, leg: LEGS.length - 1, t: 1, km, city: last.to };
    };

    const zoomAt = (p) => {
      for (let i = 1; i < ZOOM.length; i++) {
        if (p <= ZOOM[i][0]) {
          const [p0, z0] = ZOOM[i - 1], [p1, z1] = ZOOM[i];
          return z0 + (z1 - z0) * smooth((p - p0) / (p1 - p0));
        }
      }
      return ZOOM[ZOOM.length - 1][1];
    };

    // Canvas size, globe centre/radius, and a fixed star field
    let W = 0, H = 0, cx = 0, cy = 0, R = 1, stars = [];
    const narrow = window.matchMedia('(max-width: 980px)');
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (narrow.matches) {
        cx = W / 2; cy = H * 0.68; R = Math.min(W, H * 0.6) * 0.44;
      } else {
        const sceneLeft = Math.max(0, (W - 1140) / 2) + 410;   // same column as the rocket scene
        cx = (sceneLeft + W) / 2; cy = 88 + (H - 88) / 2; R = Math.min(W - sceneLeft, H - 88) * 0.42;
        if (FA) cx = W - cx;   // right-to-left page: text column is on the right, globe on the left
      }
      projection.clipExtent([[-20, -20], [W + 20, H + 20]]);   // skip drawing off-screen map when zoomed in
      stars = Array.from({ length: Math.round((W * H) / 3200) }, () => ({
        x: Math.random() * W, y: Math.random() * H, r: Math.random() < 0.08 ? 1.6 : 0.9, a: 0.25 + Math.random() * 0.6,
      }));
    };

    let progress = 0, heading = PLANE_HEADING;
    const draw = (now = 0) => {
      const p = progress;
      const st = stateAt(p);
      const z = zoomAt(p);
      const r = R * z;
      projection.scale(r).translate([cx, cy]).rotate([-st.coords[0], -st.coords[1]]);

      ctx.clearRect(0, 0, W, H);
      for (const s of stars) {
        ctx.fillStyle = `rgba(255, 255, 255, ${s.a})`;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }

      // atmosphere glow + ocean
      const glow = ctx.createRadialGradient(cx, cy, r * 0.92, cx, cy, r * 1.2);
      glow.addColorStop(0, 'rgba(207, 174, 112, 0)');
      glow.addColorStop(0.35, 'rgba(207, 174, 112, 0.22)');
      glow.addColorStop(1, 'rgba(207, 174, 112, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.2, 0, TAU); ctx.fill();
      const ocean = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      ocean.addColorStop(0, '#16244d');
      ocean.addColorStop(1, '#060a1a');
      ctx.fillStyle = ocean;
      ctx.beginPath(); path(sphere); ctx.fill();

      // grid lines (a finer 1° grid fades in when zoomed in), land, borders
      ctx.strokeStyle = 'rgba(199, 210, 254, 0.08)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); path(graticule); ctx.stroke();
      if (z > 4) {
        ctx.strokeStyle = `rgba(199, 210, 254, ${Math.min(0.07, (z - 4) * 0.012)})`; ctx.lineWidth = 0.6;
        ctx.beginPath(); path(fineGraticule); ctx.stroke();
      }
      if (land) {
        ctx.fillStyle = 'rgba(207, 174, 112, 0.12)';
        ctx.strokeStyle = 'rgba(207, 174, 112, 0.6)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); path(land); ctx.fill(); ctx.stroke();
      }
      if (borders) {
        ctx.strokeStyle = `rgba(207, 174, 112, ${z > 3 ? 0.4 : 0.2})`; ctx.lineWidth = z > 3 ? 0.9 : 0.5;
        ctx.beginPath(); path(borders); ctx.stroke();
      }
      if (states && z > 1.5) {
        ctx.strokeStyle = `rgba(207, 174, 112, ${Math.min(0.35, (z - 1.5) * 0.06)})`; ctx.lineWidth = 0.8;
        ctx.beginPath(); path(states); ctx.stroke();
      }

      // country, sea and state names once the camera is close
      const view = st.coords;
      ctx.textAlign = 'center';
      ctx.font = (FA ? '500 12px Vazirmatn, sans-serif' : '500 11px "JetBrains Mono", monospace');
      for (const pl of PLACES) {
        if (z < pl.minZoom || d3.geoDistance(pl.coords, view) > 1.4) continue;
        const [x, y] = projection(pl.coords);
        ctx.fillStyle = `rgba(170, 179, 212, ${Math.min(0.6, (z - pl.minZoom) * 0.15)})`;
        ctx.fillText(pl.text.split('').join(' '), x, y);
      }
      ctx.textAlign = 'start';

      // whole route (dotted) and the part already flown (glowing pink)
      ctx.setLineDash([3, 7]); ctx.strokeStyle = 'rgba(234, 240, 255, 0.4)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); path(route); ctx.stroke(); ctx.setLineDash([]);
      const flown = [];
      for (let i = 0; i < st.leg; i++) flown.push([CITIES[LEGS[i].from].coords, CITIES[LEGS[i].to].coords]);
      if (st.t > 0) flown.push([CITIES[LEGS[st.leg].from].coords, st.coords]);
      if (flown.length) {
        ctx.save();
        ctx.shadowColor = 'rgba(207, 174, 112, 0.9)'; ctx.shadowBlur = 12;
        ctx.strokeStyle = '#e3c993'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); path({ type: 'MultiLineString', coordinates: flown }); ctx.stroke();
        ctx.restore();
      }

      // cities on the visible side of the globe
      const centre = st.coords;
      const onScreen = CITIES.map((c) => (d3.geoDistance(c.coords, centre) > Math.PI / 2 - 0.05 ? null : projection(c.coords)));
      CITIES.forEach((c, i) => {
        if (!onScreen[i]) return;
        const [x, y] = onScreen[i];
        const reached = p >= (i === 0 ? 0 : LEGS[i - 1].end);
        // when zoomed out, Ahvaz and Tehran are close together: the earlier city's label goes on its left,
        // the later city's label goes above its dot
        const near = (j) => onScreen[j] && Math.hypot(onScreen[j][0] - x, onScreen[j][1] - y) < 80;
        const crowded = CITIES.some((_, j) => j > i && near(j));
        const crowdedAbove = CITIES.some((_, j) => j < i && near(j));
        const pulse = reduceMotion ? 0.5 : (Math.sin(now / 500 + i) + 1) / 2;
        ctx.strokeStyle = reached ? `rgba(207, 174, 112, ${0.25 + 0.35 * pulse})` : 'rgba(234, 240, 255, 0.3)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 7 + pulse * 6, 0, TAU); ctx.stroke();
        ctx.fillStyle = reached ? '#cfae70' : '#eaf0ff';
        ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fill();
        // labels sit under the dot, so the plane (flying just above the route) never covers them
        const close = c.closeName && z > 25;             // zoomed right onto the campus
        const lx = crowded ? x - 16 : x;
        const ly = crowded ? y + 2 : crowdedAbove ? y - 34 : y + 28;
        ctx.textAlign = crowded ? 'right' : 'center';
        ctx.fillStyle = '#eaf0ff';
        ctx.font = (close ? '600 17px ' : '600 14px ') + (FA ? 'Vazirmatn, sans-serif' : 'Inter, sans-serif');
        ctx.fillText(close ? c.closeName : c.name, lx, ly + (close ? 4 : 0));
        ctx.fillStyle = 'rgba(170, 179, 212, 0.95)';
        ctx.font = (FA ? '500 12px Vazirmatn, sans-serif' : '500 11px "JetBrains Mono", monospace');
        ctx.fillText(close ? c.closeTag : c.tag, lx, ly + (close ? 24 : 16));

        // university logo badge: under the label normally, beside it when cities crowd together
        // (never to the right of the dot, where the parked plane would cover it)
        const rb = z < 1.5 ? 12 : close ? 26 : 18;
        let bx = x, by = ly + (close ? 24 : 16) + rb + 12;
        if (crowded) {
          ctx.font = '600 14px Inter, sans-serif';
          const textW = Math.max(ctx.measureText(c.name).width, (() => { ctx.font = (FA ? '500 12px Vazirmatn, sans-serif' : '500 11px "JetBrains Mono", monospace'); return ctx.measureText(c.tag).width; })());
          bx = lx - textW - rb - 10; by = ly + 4;
        } else if (crowdedAbove) {
          by = ly - 14 - rb - 6;
        }
        drawBadge(c.img, bx, by, rb);
        ctx.textAlign = 'start';
      });

      // the paper plane sits on its position, nose along the route
      const [px, py] = projection(st.coords);
      let target = null;
      if (st.city === null) target = legInterp[st.leg](Math.min(1, st.t + 0.02));
      else if (st.city < CITIES.length - 1) target = legInterp[st.city](0.02);   // waiting: face the next leg
      if (target) {
        const [tx, ty] = projection(target);
        if (Math.hypot(tx - px, ty - py) > 0.5) heading = (Math.atan2(ty - py, tx - px) * 180) / Math.PI;
      } else {
        // landed at the last stop: face the way it flew in (also right after a jump straight here)
        const [ax, ay] = projection(legInterp[LEGS.length - 1](0.995));
        if (Math.hypot(px - ax, py - ay) > 0.5) heading = (Math.atan2(py - ay, px - ax) * 180) / Math.PI;
      }
      // Face left or right (mirror the drawing), then bank toward the route by at most ±28°,
      // since the 3/4-view sketch looks odd when rotated steeply.
      const left = Math.cos((heading * Math.PI) / 180) < 0;
      const base = left ? 180 - PLANE_HEADING : PLANE_HEADING;
      let bank = ((heading - base + 540) % 360) - 180;
      bank = Math.max(-28, Math.min(28, bank));
      const bob = reduceMotion ? 0 : Math.sin(now / 650) * 3;
      const lift = plane.offsetHeight * 0.42;            // fly just above the route line
      const x = canvas.offsetLeft + px;
      const y = canvas.offsetTop + py - lift + bob;
      plane.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-60%, -36%) rotate(${bank.toFixed(2)}deg) scaleX(${left ? -1 : 1})`;

      // side panel
      let current = 0;
      items.forEach((li, i) => { if (p >= (parseFloat(li.dataset.at) || 0) - 0.0005) current = i; });
      items.forEach((li, i) => {
        li.classList.toggle('done', i < current);
        li.classList.toggle('active', i === current);
      });
      if (flownEl) flownEl.textContent = `${Math.round(st.km).toLocaleString(NUM)} ${FA ? 'کیلومتر' : 'km'}`;
      if (nowEl) nowEl.textContent = st.city === null ? `→ ${CITIES[LEGS[st.leg].to].name}` : CITIES[st.city].name;
      section.classList.toggle('launched', p > 0.02);
    };

    // Scroll position → progress; redraw continuously only while the section is on screen
    let visible = false, raf = null;
    const measure = () => {
      const total = section.offsetHeight - window.innerHeight;
      progress = clamp01(-section.getBoundingClientRect().top / Math.max(1, total));
    };
    const loop = (now) => {
      measure();
      draw(now);
      raf = visible && !reduceMotion ? requestAnimationFrame(loop) : null;
    };
    const requestDraw = () => { if (!raf) raf = requestAnimationFrame(loop); };

    resize();
    measure();
    draw();
    window.addEventListener('resize', () => { resize(); requestDraw(); });
    window.addEventListener('scroll', () => { if (reduceMotion || !visible) requestDraw(); }, { passive: true });
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) requestDraw();
    }).observe(section);
  })();

  /* ---------- Rocket journey: scroll moves the rocket from Earth to the Moon ---------- */
  (() => {
    const section = document.getElementById('journey');
    if (!section) return;

    const path = section.querySelector('#flight-path');
    const trail = section.querySelector('#flight-trail');
    const rocket = section.querySelector('#rocket');
    const markerGroup = section.querySelector('#markers');
    const stars = section.querySelector('.stars');
    const items = [...section.querySelectorAll('.mission-log li')];
    const distEl = section.querySelector('[data-distance]');
    const pctEl = section.querySelector('[data-progress]');
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const MOON_KM = 384400;
    const FLIP_START = 0.84;   // rocket starts turning around for a tail-first landing
    const FLIP_END = 0.97;
    const LANDED = 0.985;

    const len = path.getTotalLength();
    trail.style.strokeDasharray = `${len}`;
    trail.style.strokeDashoffset = `${len}`;

    // Each mission-log item says where along the flight (0 to 1) it happens
    const stops = items.map((li) => clamp01(parseFloat(li.dataset.at) || 0));

    // Numbered markers on the path for the in-between milestones
    const markers = stops.map((at, i) => {
      if (i === 0 || i === stops.length - 1) return null;
      const p = path.getPointAtLength(at * len);
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'marker');
      g.setAttribute('transform', `translate(${p.x} ${p.y})`);
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('r', '7');
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('x', '-38');
      t.setAttribute('y', '5');
      t.textContent = String(i).padStart(2, '0');
      g.append(c, t);
      markerGroup.appendChild(g);
      return g;
    });

    const angleAt = (l) => {
      const a = path.getPointAtLength(Math.max(0, l - 0.5));
      const b = path.getPointAtLength(Math.min(len, l + 0.5));
      return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    };
    const smooth = (t) => t * t * (3 - 2 * t);

    // Star field (redrawn only when the width changes)
    let starWidth = 0;
    const drawStars = () => {
      if (!stars) return;
      const w = stars.offsetWidth;
      const h = stars.offsetHeight;
      if (Math.abs(w - starWidth) < 2 && stars.width) return;
      starWidth = w;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      stars.width = Math.round(w * dpr);
      stars.height = Math.round(h * dpr);
      const ctx = stars.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((w * h) / 2400);
      for (let i = 0; i < count; i++) {
        const big = Math.random() < 0.07;
        ctx.globalAlpha = Math.random() * 0.6 + (big ? 0.4 : 0.2);
        ctx.fillStyle = Math.random() < 0.15 ? '#c7d2fe' : '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, big ? Math.random() * 1.1 + 1 : Math.random() * 0.8 + 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    let ticking = false;
    const update = () => {
      ticking = false;
      const total = section.offsetHeight - window.innerHeight;
      const p = clamp01(-section.getBoundingClientRect().top / Math.max(1, total));
      const l = p * len;
      const pt = path.getPointAtLength(l);

      // Point along the flight path, then flip to land tail-first (upright)
      let angle = angleAt(l);
      if (p > FLIP_START) {
        angle += (-90 - angle) * smooth(clamp01((p - FLIP_START) / (FLIP_END - FLIP_START)));
      }
      rocket.setAttribute('transform', `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) rotate(${(angle + 90).toFixed(2)})`);
      trail.style.strokeDashoffset = `${len - l}`;

      const landed = p >= LANDED;
      section.classList.toggle('launched', p > 0.004);
      section.classList.toggle('flying', p > 0.004 && !landed);
      section.classList.toggle('landed', landed);

      let current = 0;
      stops.forEach((at, i) => { if (p >= at - 0.0005) current = i; });
      items.forEach((li, i) => {
        li.classList.toggle('done', i < current);
        li.classList.toggle('active', i === current);
      });
      markers.forEach((m, i) => m && m.classList.toggle('passed', p >= stops[i]));

      if (distEl) distEl.textContent = `${Math.round(MOON_KM * (landed ? 0 : 1 - p)).toLocaleString(NUM)} ${FA ? 'کیلومتر' : 'km'}`;
      if (pctEl) pctEl.textContent = landed ? (FA ? 'فرود آمد' : 'Landed') : `${Math.round(p * 100).toLocaleString(NUM)}${FA ? '٪' : '%'}`;
      if (stars) stars.style.transform = `translate3d(0, ${(-p * 22).toFixed(2)}%, 0)`;
    };

    const requestUpdate = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    drawStars();
    update();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', () => { drawStars(); requestUpdate(); });
  })();

  /* ---------- Light / dark toggle ---------- */
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* private mode */ }
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', next === 'light' ? '#f5f6fb' : '#05060f');
    space?.refreshColor();
  });

  /* ---------- Mobile menu ---------- */
  const nav = document.querySelector('.nav');
  const menuBtn = document.getElementById('menu-toggle');
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    menuBtn?.setAttribute('aria-expanded', String(open));
  };
  menuBtn?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- Nav shadow once you scroll ---------- */
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 12);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Fade content in as it scrolls into view ---------- */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Headings decode letter by letter when they come into view ---------- */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>';
  const decode = (h) => {
    const nodes = [];
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.textContent.trim()) nodes.push([walk.currentNode, walk.currentNode.textContent]);
    const total = nodes.reduce((n, [, txt]) => n + txt.length, 0);
    if (!h.hasAttribute('aria-label')) h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    // Time-based, so it ends on schedule even when the browser slows timers (background tabs)
    const start = performance.now(), PER_CHAR = 70;
    const id = setInterval(() => {
      const elapsed = performance.now() - start;
      if (elapsed >= total * PER_CHAR) { clearInterval(id); nodes.forEach(([node, txt]) => { node.textContent = txt; }); return; }
      let done = elapsed / PER_CHAR;
      nodes.forEach(([node, txt]) => {
        node.textContent = [...txt].map((ch, i) =>
          /\s/.test(ch) || i < done ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
        done -= txt.length;
      });
    }, 32);
  };
  const heads = document.querySelectorAll('h1, h2');
  if ('IntersectionObserver' in window && !reduceMotion && !FA) {
    const ho = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { decode(entry.target); ho.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    heads.forEach((h) => ho.observe(h));
  }

  /* ---------- Departures board: split-flap letters + Nashville clock ---------- */
  const FLAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const flaps = document.querySelectorAll('.flap');
  if (!FA) flaps.forEach((el) => {
    el.innerHTML = [...el.dataset.text].map((ch) => (ch === ' ' ? '<span class="ch gap"> </span>' : `<span class="ch">${ch}</span>`)).join('');
  });
  const flip = (el) => {
    if (el.dataset.busy) return;
    el.dataset.busy = '1';
    const tiles = [...el.children], target = el.dataset.text;
    const start = performance.now();
    const id = setInterval(() => {
      const frame = (performance.now() - start) / 45;
      tiles.forEach((tile, i) => {
        tile.textContent = target[i] === ' ' || frame >= 6 + i * 2 ? target[i] : FLAPS[(Math.random() * FLAPS.length) | 0];
      });
      if (frame > 6 + tiles.length * 2) { clearInterval(id); delete el.dataset.busy; }
    }, 45);
  };
  const board = document.querySelector('.board');
  if (board && !reduceMotion && !FA) {
    if ('IntersectionObserver' in window) {
      const bo = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) { flaps.forEach(flip); bo.disconnect(); }
      }, { threshold: 0.4 });
      bo.observe(board);
    }
    board.querySelectorAll('.board-row').forEach((row) => {
      row.addEventListener('mouseenter', () => flip(row.querySelector('.flap')));
    });
  }
  const clock = document.getElementById('board-time');
  if (clock) {
    const fmt = new Intl.DateTimeFormat(FA ? 'fa-IR' : 'en-US', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Tagline: type out a rotating ending ---------- */
  const rot = document.querySelector('.rotator');
  if (rot && !reduceMotion) {
    const words = rot.dataset.words.split('|');
    let w = 0, txt = words[0], deleting = true;
    const step = () => {
      if (deleting) {
        txt = txt.slice(0, -1);
        rot.textContent = txt;
        if (!txt) { deleting = false; w = (w + 1) % words.length; }
        setTimeout(step, 35);
      } else {
        txt = words[w].slice(0, txt.length + 1);
        rot.textContent = txt;
        if (txt === words[w]) { deleting = true; setTimeout(step, 2600); } else setTimeout(step, 70);
      }
    };
    setTimeout(step, 3200);
  }

  /* ---------- World clocks (Nashville, Tehran, Ahvaz) ---------- */
  const wclocks = [...document.querySelectorAll('.wclock')].map((el) => ({
    el,
    time: el.querySelector('.wc-time'),
    sky: el.querySelector('.wc-sky'),
    fmt: new Intl.DateTimeFormat(FA ? 'fa-IR' : 'en-GB', { timeZone: el.dataset.tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
  }));
  if (wclocks.length) {
    const tickClocks = () => {
      const now = new Date();
      wclocks.forEach((c) => {
        const [hh, mm, ss] = c.fmt.format(now).split(':');
        c.time.innerHTML = `${hh}:${mm}<small>:${ss}</small>`;
        const hr = +hh.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
        c.sky.textContent = hr >= 6 && hr < 18 ? '☀' : '☾';
      });
    };
    tickClocks();
    setInterval(tickClocks, 1000);
  }

  /* ---------- Publication filters ---------- */
  const filterButtons = document.querySelectorAll('.filter');
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.filter;
      filterButtons.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      // Only papers carry a data-type; talks and posters stay visible
      document.querySelectorAll('.pub[data-type]').forEach((pub) => {
        pub.hidden = !(type === 'all' || pub.dataset.type.split(' ').includes(type));
      });
    });
  });

  /* ---------- Copy email button ---------- */
  const copyBtn = document.getElementById('copy-email');
  copyBtn?.addEventListener('click', async () => {
    const label = copyBtn.querySelector('span');
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.email);
      label.textContent = FA ? 'کپی شد!' : 'Copied!';
    } catch (e) {
      label.textContent = copyBtn.dataset.email;
    }
    setTimeout(() => { label.textContent = FA ? 'کپی ایمیل' : 'Copy email'; }, 2000);
  });
})();
