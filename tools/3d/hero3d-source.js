/* BODRIN — hero 3D layer.
   A foreground pile of roasted beans, cropped by the bottom of the frame and
   thrown out of focus the way a product photograph would. The poster
   photograph is the first paint and the permanent fallback: this module only
   runs when the device can take it, the hero is on screen and the user has not
   asked for reduced motion. Nothing here blocks first paint. */

const HOST = document.getElementById('heroVisual');
const CANVAS = document.getElementById('hero3d');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = !!(navigator.connection && navigator.connection.saveData);
const lowMem = !!(navigator.deviceMemory && navigator.deviceMemory < 2);
const isPhone = window.matchMedia('(max-width: 900px)').matches;

if (HOST && CANVAS && !reduced && !saveData && !lowMem && 'IntersectionObserver' in window) {
  const kick = () => { boot().catch(() => { CANVAS.remove(); }); };
  const schedule = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(kick, { timeout: 2500 });
    else setTimeout(kick, 500);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
}

async function boot() {
  const THREE = await import('./vendor/three.module.min.js');

  const renderer = new THREE.WebGLRenderer({
    canvas: CANVAS,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearAlpha(0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  camera.position.set(0, 0.55, 5.2);
  camera.lookAt(0, -0.85, 0);

  /* image-based lighting: a small studio built in code and pre-filtered once */
  scene.environment = buildStudio(THREE, renderer);
  scene.environmentIntensity = 1.0;

  /* one narrow specular key, from the upper left, warm, like the photograph */
  const key = new THREE.DirectionalLight(0xffd0a0, 1.7);
  key.position.set(-3.2, 4.2, 2.6);
  scene.add(key);

  /* --- the bean: an ellipsoid with a crease cut into the vertices --- */
  const seg = isPhone ? [12, 9] : [16, 12];
  const geo = new THREE.SphereGeometry(0.5, seg[0], seg[1]);
  {
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const d = v.z;
      const groove = Math.exp(-(d * d) / 0.0022) * 0.30;
      const shoulder = Math.exp(-(d * d) / 0.055) * 0.07;
      const noise = Math.sin(v.x * 23.7) * Math.sin(v.y * 19.3) * Math.sin(v.z * 21.1) * 0.012;
      const k = 1 - groove - shoulder + noise;
      p.setXYZ(i, v.x * k, v.y * k * 0.985, v.z * (1 - groove * 2.2));
    }
    p.needsUpdate = true;
  }
  geo.scale(1.06, 0.6, 0.78);
  geo.computeVertexNormals();

  /* roasted beans are matte with a narrow highlight, not glossy */
  const material = new THREE.MeshStandardMaterial({
    color: 0x7a4a26,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 1.0,
  });

  const COUNT = isPhone ? 420 : 820;
  const mesh = new THREE.InstancedMesh(geo, material, COUNT);
  const group = new THREE.Group();
  /* small beans, many of them, mound cut off by the bottom of the frame */
  group.position.set(0, -1.28, 0.55);
  group.scale.setScalar(0.26);
  group.rotation.set(-0.22, 0, 0);
  group.add(mesh);
  scene.add(group);

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scl = new THREE.Vector3();
  const tone = new THREE.Color();

  for (let i = 0; i < COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.pow(Math.random(), 0.55) * 6.4;
    const mound = Math.max(0, 1.5 - r * 0.2) * (0.35 + Math.random() * 0.65);
    pos.set(
      Math.cos(a) * r * 1.5,
      mound - 0.4 + Math.random() * 0.22,
      Math.sin(a) * r * 0.7
    );
    euler.set((Math.random() - 0.5) * 1.1, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 1.1);
    quat.setFromEuler(euler);
    const s = 0.82 + Math.random() * 0.42;
    scl.set(s, s, s);
    m4.compose(pos, quat, scl);
    mesh.setMatrixAt(i, m4);

    /* roast spread: mostly dark, a few much lighter, a few near black */
    const dark = Math.random() < 0.24;
    const light = !dark && Math.random() < 0.14;
    const k = dark ? 0.42 + Math.random() * 0.22 : light ? 1.5 + Math.random() * 0.35 : 0.78 + Math.random() * 0.42;
    tone.setRGB(k, k * (0.92 + Math.random() * 0.1), k * (0.8 + Math.random() * 0.12));
    mesh.setColorAt(i, tone);
  }
  mesh.instanceMatrix.needsUpdate = true;
  /* instances spread far past the geometry's own bounds: culling by the base
     sphere would drop the whole pile the moment its origin leaves the frame */
  mesh.frustumCulled = false;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  /* soft contact shadow under the pile */
  const shadowTex = radialTexture(THREE);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 6),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -1.38, 0.55);
  scene.add(shadow);

  /* --- pixel ratio cap --- */
  /* The foreground renders at 0.55x and the browser upscales it: that upscale
     is the defocus, and it cuts the pixels a phone has to fill by about 70%. */
  const RENDER_SCALE = 0.55;
  const dpr = Math.min(window.devicePixelRatio || 1, isPhone ? 2 : 1.75) * RENDER_SCALE;
  const resize = () => {
    const rect = HOST.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(HOST);
  else window.addEventListener('resize', resize);

  function render(s, c) {
    renderer.render(s, c);
  }

  let active = false;
  let raf = null;
  let t0 = 0;
  let px = 0, py = 0, tx = 0, ty = 0;

  const tick = (now) => {
    raf = null;
    if (!active) return;
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;

    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    camera.position.x = px * 0.35 + Math.sin(t * 0.21) * 0.045;
    camera.position.y = 0.55 + py * 0.2 + Math.sin(t * 0.29) * 0.02;
    camera.lookAt(0, -0.85, 0);

    render(scene, camera);
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (active) return;
    active = true;
    if (!raf) raf = requestAnimationFrame(tick);
    CANVAS.classList.add('is-live');
    CANVAS.style.opacity = '1';
  };
  const stop = () => {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    CANVAS.classList.remove('is-live');
    CANVAS.style.opacity = '0';
  };

  window.addEventListener('pointermove', (e) => {
    if (!active || e.pointerType === 'touch') return;
    const r = HOST.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / r.width));
    ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / r.height));
  }, { passive: true });

  let awaySince = 0;
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { awaySince = 0; start(); }
      else { stop(); awaySince = performance.now(); }
    });
  }, { threshold: 0.04 }).observe(HOST);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (!awaySince) start();
  });

  const idle = setInterval(() => {
    if (!active && awaySince && performance.now() - awaySince > 20000) {
      clearInterval(idle);
      stop();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }, 5000);

  window.__hero3d = { renderer, scene, camera, group, mesh, count: COUNT, dpr };

  if (/[?&]fps=1/.test(location.search)) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset-block-start:8px;inset-inline-start:8px;z-index:9999;font:600 12px/1.4 ui-monospace,monospace;color:#ffd9a8;background:rgba(10,6,4,.82);padding:6px 9px;border-radius:8px;pointer-events:none';
    document.body.appendChild(box);
    let frames = 0, acc = 0, worst = 0, lastT = 0;
    const probe = (now) => {
      if (lastT) { const d = now - lastT; acc += d; frames++; worst = Math.max(worst, d); }
      lastT = now;
      if (frames >= 30) {
        box.textContent = (acc / frames).toFixed(1) + 'ms avg · ' + worst.toFixed(1) + 'ms worst · ' + renderer.info.render.calls + ' calls · ' + Math.round(renderer.info.render.triangles / 1000) + 'k tris';
        frames = 0; acc = 0; worst = 0;
      }
      requestAnimationFrame(probe);
    };
    requestAnimationFrame(probe);
  }
}

/* a studio in code: warm key softbox, cool rim panel, dim floor */
function buildStudio(THREE, renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(
    new THREE.BoxGeometry(12, 8, 12),
    new THREE.MeshBasicMaterial({ color: 0x090604, side: THREE.BackSide })
  ));

  const panel = (w, h, color, intensity, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, 0);
    env.add(m);
  };

  panel(7, 4.4, 0xfff0dc, 1.45, -1.2, 3.4, 1.4, -Math.PI / 2.35, 0);
  panel(4.2, 5.4, 0xffc78a, 0.65, 4.6, 0.6, 1.2, 0, -Math.PI / 2.2);
  panel(3.4, 4.4, 0x9fb6ff, 0.4, -4.8, 1.1, -1.6, 0, Math.PI / 2.4);
  panel(12, 12, 0x2a160c, 0.22, 0, -3.6, 0, Math.PI / 2, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return target.texture;
}

function radialTexture(THREE) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.7)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.36)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
