import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  TorusGeometry,
  WebGLRenderer,
} from 'three';

export function mountHeroScene(
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  reducedMotion: MediaQueryList
) {
  // Render the decorative scene behind the avatar on a transparent canvas.
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 20);
  camera.position.z = 5.4;

  const sculpture = new Group();
  sculpture.position.y = 0.2;
  scene.add(sculpture);

  const mint = new MeshBasicMaterial({
    color: 0x95efbd,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const faintMint = mint.clone();
  faintMint.opacity = 0.27;
  const amber = new MeshBasicMaterial({ color: 0xffd491 });
  const jewel = new OctahedronGeometry(0.055);
  const halo = new OctahedronGeometry(0.115);
  const haloMaterial = new MeshBasicMaterial({
    color: 0xffbc73,
    transparent: true,
    opacity: 0.2,
    blending: AdditiveBlending,
    depthWrite: false,
  });

  // Each orbit is tilted independently to reveal depth around the portrait.
  const orbitShapes = [
    { radius: 1.55, x: 0.55, y: 0.22, z: -0.4, angle: 0.36, speed: 0.84 },
    { radius: 1.68, x: -0.69, y: -0.3, z: 0.42, angle: 2.76, speed: -0.56 },
    { radius: 1.85, x: 0.21, y: 0.46, z: 0.12, angle: 5.22, speed: -0.33 },
  ];
  const orbits = orbitShapes.map(({ radius, x, y, z, angle, speed }, index) => {
    const orbit = new Group();
    orbit.rotation.set(x, y, z);
    sculpture.add(orbit);

    const ring = new TorusGeometry(radius, index ? 0.0045 : 0.007, 6, 96);
    orbit.add(new Mesh(ring, index ? faintMint : mint));
    const satellite = new Group();
    satellite.add(new Mesh(jewel, amber), new Mesh(halo, haloMaterial));
    orbit.add(satellite);
    return { ring, satellite, radius, angle, speed };
  });

  // Use a fixed distribution so the background stays stable between visits.
  const stars = new BufferGeometry();
  const positions = Array.from({ length: 28 }, (_, index) => {
    const angle = index * 2.39996;
    const radius = 1.35 + ((index * 7) % 11) * 0.06;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, ((index % 5) - 2) * 0.16];
  }).flat();
  stars.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const starMaterial = new PointsMaterial({
    color: 0xb8fada,
    size: 0.017,
    opacity: 0.52,
    transparent: true,
    depthWrite: false,
  });
  sculpture.add(new Points(stars, starMaterial));

  const events = new AbortController();
  const { signal } = events;
  const introSeconds = 2.8;
  let visible = true;
  let lost = false;
  let frame = 0;
  let lastFrame = 0;
  let elapsed = 0;
  let targetX = 0;
  let targetY = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
  }

  // Render only while visible and changing to avoid an idle GPU loop.
  function requestDraw() {
    if (!frame && visible && !lost && !document.hidden && !reducedMotion.matches) {
      frame = requestAnimationFrame(draw);
    }
  }

  function draw(now: number) {
    frame = 0;
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.045) : 1 / 60;
    lastFrame = now;
    elapsed = Math.min(elapsed + delta, introSeconds);
    const intro = 1 - (1 - elapsed / introSeconds) ** 3;
    const restingX = targetY * 0.33;
    const restingY = targetX * 0.42;
    sculpture.rotation.x = MathUtils.damp(sculpture.rotation.x, restingX, 7, delta);
    sculpture.rotation.y = MathUtils.damp(sculpture.rotation.y, restingY, 7, delta);
    sculpture.rotation.z = (1 - intro) * -0.4;

    for (const { satellite, radius, angle, speed } of orbits) {
      const position = angle + intro * speed;
      satellite.position.set(Math.cos(position) * radius, Math.sin(position) * radius, 0);
      satellite.rotation.y = intro * 1.6;
    }

    renderer.render(scene, camera);
    if (!stage.hasAttribute('data-scene-ready')) stage.setAttribute('data-scene-ready', '');

    if (
      elapsed < introSeconds ||
      Math.abs(sculpture.rotation.x - restingX) > 0.001 ||
      Math.abs(sculpture.rotation.y - restingY) > 0.001
    ) {
      requestDraw();
    } else {
      lastFrame = 0;
    }
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;

    camera.aspect = width / height;
    camera.zoom = Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(width, height, false);
    requestDraw();
  }

  function resetPointer() {
    targetX = 0;
    targetY = 0;
    requestDraw();
  }

  stage.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      const bounds = stage.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;

      targetX = MathUtils.clamp(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -1, 1);
      targetY = MathUtils.clamp(((event.clientY - bounds.top) / bounds.height) * 2 - 1, -1, 1);
      requestDraw();
    },
    { passive: true, signal }
  );
  stage.addEventListener('pointerleave', resetPointer, { signal });
  stage.addEventListener('pointercancel', resetPointer, { signal });

  // Keep the CSS fallback visible while a lost graphics context recovers.
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      lost = true;
      stage.removeAttribute('data-scene-ready');
      stop();
    },
    { signal }
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false;
      resize();
    },
    { signal }
  );
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestDraw();
    else stop();
  });
  visibility.observe(stage);

  const dimensions = new ResizeObserver(resize);
  dimensions.observe(canvas);
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stop();
      else requestDraw();
    },
    { signal }
  );
  reducedMotion.addEventListener(
    'change',
    () => {
      if (reducedMotion.matches) {
        stop();
        resetPointer();
        stage.removeAttribute('data-scene-ready');
      } else {
        requestDraw();
      }
    },
    { signal }
  );
  // Pause for the back-forward cache and dispose GPU resources on page unload.
  window.addEventListener('pageshow', requestDraw, { signal });
  window.addEventListener(
    'pagehide',
    (event) => {
      if (event.persisted) {
        stop();
        return;
      }

      stop();
      events.abort();
      visibility.disconnect();
      dimensions.disconnect();
      for (const { ring } of orbits) ring.dispose();
      for (const item of [mint, faintMint, amber, jewel, halo, haloMaterial, stars, starMaterial]) {
        item.dispose();
      }
      renderer.dispose();
    },
    { signal }
  );

  resize();
}
