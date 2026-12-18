/* BODRIN — the roast bean.
   A real 3D object, loaded only when the roast section is close, so it costs
   nothing at first paint. Paused when off-screen or when the tab is hidden.
   Reduced motion and no-WebGL both get the still photograph, never a blank box. */
(function () {
  'use strict';

  var fig = document.getElementById('roast3d');
  if (!fig) return;

  var canvas = fig.querySelector('.roast-3d-canvas');
  var stageList = document.getElementById('roastStages');
  var stages = stageList ? Array.prototype.slice.call(stageList.children) : [];
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var THREE_URL = 'assets/vendor/three.min.js';
  var started = false, running = false, visible = false, raf = null;
  var THREE = null, renderer = null, scene = null, camera = null, bean = null, mat = null;
  var progress = 0, spin = 0, last = 0, frames = 0, total = 0;

  var STOPS = [
    { at: 0.00, color: 0x9aa86b, rough: 0.95 },
    { at: 0.34, color: 0xb07a3f, rough: 0.78 },
    { at: 0.66, color: 0x6d3c1d, rough: 0.6 },
    { at: 1.00, color: 0x33190d, rough: 0.46 }
  ];

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function stageColour(p) {
    for (var i = 1; i < STOPS.length; i++) {
      if (p <= STOPS[i].at) {
        var a = STOPS[i - 1], b = STOPS[i];
        var t = (p - a.at) / (b.at - a.at);
        var ca = a.color, cb = b.color;
        return {
          r: lerp((ca >> 16 & 255) / 255, (cb >> 16 & 255) / 255, t),
          g: lerp((ca >> 8 & 255) / 255, (cb >> 8 & 255) / 255, t),
          b: lerp((ca & 255) / 255, (cb & 255) / 255, t),
          rough: lerp(a.rough, b.rough, t)
        };
      }
    }
    var s = STOPS[STOPS.length - 1];
    return { r: (s.color >> 16 & 255) / 255, g: (s.color >> 8 & 255) / 255, b: (s.color & 255) / 255, rough: s.rough };
  }

  /* the bean: an ellipsoid with a crease down one face and a little lumpiness,
     so it does not read as a primitive */
  function beanGeometry(T) {
    var g = new T.SphereGeometry(1, 72, 48);
    var pos = g.attributes.position;
    var v = new T.Vector3();
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      var a = Math.atan2(v.x, v.z);
      var crease = Math.exp(-Math.pow(a / 0.30, 2));
      var lump = 1 + 0.018 * Math.sin(v.y * 5.1) * Math.sin(a * 4.0) + 0.012 * Math.sin(v.y * 9.3 + a * 2.0);
      var r = lump * (1 - 0.36 * crease);
      v.multiplyScalar(r);
      v.x *= 0.74;
      v.y *= 1.02;
      v.z *= 0.58;
      if (v.z > 0) v.z -= 0.05 * crease;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }

  function build() {
    var w = fig.clientWidth || 640;
    var h = fig.clientHeight || 420;
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (renderer.outputEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, w / h, 0.1, 60);
    camera.position.set(0, 0, 4.6);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xffe3c4, 0x120a06, 0.30));
    var key = new THREE.DirectionalLight(0xffd8a8, 1.25);
    key.position.set(2.6, 3.2, 3.6);
    scene.add(key);
    var fill = new THREE.DirectionalLight(0xffb066, 0.35);
    fill.position.set(-2.4, -1.2, 2.6);
    scene.add(fill);
    var rim = new THREE.DirectionalLight(0x8fa2e0, 0.45);
    rim.position.set(-3.4, 0.8, -3.8);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0x1b1109, 0.55));

    mat = new THREE.MeshStandardMaterial({ color: 0x9aa86b, roughness: 0.95, metalness: 0.02 });
    bean = new THREE.Mesh(beanGeometry(THREE), mat);
    bean.rotation.z = 0.12;
    scene.add(bean);

    paint();
  }

  function paint() {
    if (!renderer) return;
    var c = stageColour(progress);
    mat.color.setRGB(c.r, c.g, c.b).convertSRGBToLinear();
    mat.roughness = c.rough;
    bean.rotation.y = spin;
    bean.rotation.x = -0.12 + progress * 0.18;
    renderer.render(scene, camera);
    var idx = Math.min(stages.length - 1, Math.floor(progress * stages.length));
    stages.forEach(function (li, i) { li.classList.toggle('is-on', i === idx); });
    fig.setAttribute('data-progress', progress.toFixed(2));
  }

  function tick(now) {
    raf = null;
    if (!running) return;
    if (!last) last = now;
    var dt = Math.min(48, now - last);
    last = now;
    if (!reduced) spin += dt * 0.00035;
    paint();
    frames++; total += dt;
    if (frames === 90) {
      document.body.setAttribute('data-frametime', (total / frames).toFixed(2));
    }
    raf = requestAnimationFrame(tick);
  }

  function start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(tick); } }
  function stop() { running = false; if (raf) { cancelAnimationFrame(raf); raf = null; } }

  function updateProgress() {
    var r = fig.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    progress = clamp((vh - r.top) / (vh + r.height * 0.7), 0, 1);
    paint();
  }

  function load() {
    if (started) return;
    started = true;
    var s = document.createElement('script');
    s.src = THREE_URL;
    s.async = true;
    s.onload = function () {
      THREE = window.THREE;
      try {
        if (!THREE || !window.WebGLRenderingContext) throw new Error('no webgl');
        build();
        fig.classList.add('is-3d');
        updateProgress();
        if (visible) start();
        if (reduced) { stop(); paint(); }
      } catch (e) {
        fig.classList.add('no-3d');
      }
    };
    s.onerror = function () { fig.classList.add('no-3d'); };
    document.head.appendChild(s);
  }

  var near = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) load();
    });
  }, { rootMargin: '400px' });
  near.observe(fig);

  var onScreen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      visible = e.isIntersecting;
      if (visible && started && !reduced) start(); else stop();
    });
  }, { threshold: 0.05 });
  onScreen.observe(fig);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (visible && started && !reduced) start();
  });

  var scrollTick = false;
  window.addEventListener('scroll', function () {
    if (!started || reduced) return;
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(function () { scrollTick = false; updateProgress(); });
  }, { passive: true });

  window.addEventListener('resize', function () {
    if (!renderer) return;
    var w = fig.clientWidth, h = fig.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    paint();
  });
})();
