import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AnatomyFocusKey } from '../lib/doctorAssets';

interface ClinicAnatomy3DProps {
  activeFocus: AnatomyFocusKey;
  onSelectFocus?: (focus: AnatomyFocusKey) => void;
  heightClassName?: string;
  showFocusTabs?: boolean;
  compact?: boolean;
}

interface FocusMeta {
  key: AnatomyFocusKey;
  shortLabel: string;
  regionName: string;
  doctorLabel: string;
  targetYaw: number;
  targetCameraY: number;
  targetZoom: number;
}

const FOCUS_CONFIG: Record<AnatomyFocusKey, FocusMeta> = {
  overview: {
    key: 'overview',
    shortLabel: 'Full Model',
    regionName: 'Full Clinical Hologram',
    doctorLabel: 'ShifaCare Integrated Care',
    targetYaw: 0.24,
    targetCameraY: 0.38,
    targetZoom: 4.55,
  },
  'nadia-rehman': {
    key: 'nadia-rehman',
    shortLabel: 'General · Dr. Nadia',
    regionName: 'Thoracic & Cardiac Core',
    doctorLabel: 'Dr. Nadia Rehman · Mon–Fri 10:00–13:00',
    targetYaw: -0.22,
    targetCameraY: 0.14,
    targetZoom: 4.15,
  },
  'kashif-mir': {
    key: 'kashif-mir',
    shortLabel: 'Dental · Dr. Kashif',
    regionName: 'Cranial & Dental Jaw Arch',
    doctorLabel: 'Dr. Kashif Mir · Mon/Wed/Fri 15:00–18:00',
    targetYaw: 0.34,
    targetCameraY: 0.92,
    targetZoom: 3.85,
  },
  'amna-farooq': {
    key: 'amna-farooq',
    shortLabel: 'Paediatrics · Dr. Amna',
    regionName: 'Respiratory & Vitality Core',
    doctorLabel: 'Dr. Amna Farooq · Tue/Thu 11:00–14:00',
    targetYaw: 0.08,
    targetCameraY: 0.3,
    targetZoom: 4.25,
  },
};

function createBaseDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Subtle concentric clinical rings
    ctx.strokeStyle = 'rgba(47, 165, 255, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15, 122, 229, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 178, 0, Math.PI * 2);
    ctx.stroke();

    // Calibrated radial ticks
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      const r1 = major ? 196 : 206;
      const r2 = 220;
      ctx.strokeStyle = major
        ? 'rgba(47, 165, 255, 0.78)'
        : 'rgba(100, 145, 195, 0.36)';
      ctx.lineWidth = major ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export const ClinicAnatomy3D: React.FC<ClinicAnatomy3DProps> = ({
  activeFocus,
  onSelectFocus,
  heightClassName = 'h-[360px] sm:h-[430px]',
  showFocusTabs = true,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const focusRef = useRef<AnatomyFocusKey>(activeFocus);
  const zoomOffsetRef = useRef(0);
  const yawOffsetRef = useRef(0);
  const resetNonceRef = useRef(0);

  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    focusRef.current = activeFocus;
    yawOffsetRef.current = 0;
  }, [activeFocus]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    // Probe renderer capability before constructing full pipeline
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!probeGl) {
        setWebglFailed(true);
        return;
      }
      const debugExt = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = debugExt
        ? String(probeGl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL))
        : '';
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        rendererName,
      );
    } catch {
      setWebglFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';

    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.35, 4.55);

    // Environment lighting (RoomEnvironment + PMREMGenerator)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Three-point clinical studio lighting
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0xc7dff7, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(3.2, 4.4, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x2fa5ff, 1.2);
    rimLight.position.set(-3.6, 2.4, -2.5);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x8cd3ff, 1.1, 10, 2);
    fillLight.position.set(0, 0.5, 2.2);
    scene.add(fillLight);

    // Disposable tracking lists
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Master clinical model group
    const rootGroup = new THREE.Group();
    rootGroup.position.set(0, -0.15, 0);
    scene.add(rootGroup);

    const bodyGroup = new THREE.Group();
    rootGroup.add(bodyGroup);

    // 1. Translucent frosted sky-blue torso + shoulders + neck + head shell
    const torsoProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, -1.05),
      new THREE.Vector2(0.56, -1.05),
      new THREE.Vector2(0.52, -0.78),
      new THREE.Vector2(0.49, -0.45),
      new THREE.Vector2(0.57, -0.05),
      new THREE.Vector2(0.76, 0.34),
      new THREE.Vector2(0.72, 0.52),
      new THREE.Vector2(0.32, 0.62),
      new THREE.Vector2(0.21, 0.74),
      new THREE.Vector2(0.2, 0.9),
      new THREE.Vector2(0.34, 1.04),
      new THREE.Vector2(0.39, 1.24),
      new THREE.Vector2(0.35, 1.44),
      new THREE.Vector2(0.22, 1.56),
      new THREE.Vector2(0.01, 1.6),
    ];

    const bodyShellGeo = trackGeo(
      new THREE.LatheGeometry(torsoProfile, isSoftwareGl ? 32 : 48),
    );
    // Flatten slightly front-to-back for anatomically natural shoulder/torso proportion
    bodyShellGeo.scale(1.06, 1.0, 0.74);

    const bodyShellMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#4FB2FF'),
        emissive: new THREE.Color('#0A58CA'),
        emissiveIntensity: 0.22,
        roughness: 0.2,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        transparent: true,
        opacity: isSoftwareGl ? 0.43 : 0.46,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const bodyShellMesh = new THREE.Mesh(bodyShellGeo, bodyShellMat);
    bodyGroup.add(bodyShellMesh);

    // Subtle wireframe meridian contour overlay around torso
    const wireShellMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38BDF8'),
        wireframe: true,
        transparent: true,
        opacity: 0.08,
      }),
    );
    const wireShell = new THREE.Mesh(bodyShellGeo, wireShellMat);
    wireShell.scale.setScalar(1.005);
    bodyGroup.add(wireShell);

    // 2. Sculpted arm shoulder caps for anatomical completeness
    const shoulderMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#86D0FF'),
        roughness: 0.28,
        metalness: 0.05,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    for (const side of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.64, 0.43, -0.02),
        new THREE.Vector3(side * 0.84, 0.16, 0.01),
        new THREE.Vector3(side * 0.9, -0.35, 0.06),
        new THREE.Vector3(side * 0.88, -0.82, 0.1),
      ]);
      const armGeo = trackGeo(new THREE.TubeGeometry(armCurve, 18, 0.16, 14, false));
      const armMesh = new THREE.Mesh(armGeo, shoulderMat);
      bodyGroup.add(armMesh);
    }

    // 3. Articulated Spine Column + Thoracic Ribcage + Clavicles
    const boneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#D6EEFF'),
        emissive: new THREE.Color('#2FA5FF'),
        emissiveIntensity: 0.32,
        roughness: 0.28,
        metalness: 0.18,
        transparent: true,
        opacity: 0.86,
      }),
    );

    // Spine vertebrae stack
    const vertebraGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.055, 14));
    for (let i = 0; i < 14; i++) {
      const v = new THREE.Mesh(vertebraGeo, boneMat);
      const y = -0.82 + i * 0.115;
      const zCurve = Math.sin((i / 13) * Math.PI) * -0.09 - 0.09;
      v.position.set(0, y, zCurve);
      v.rotation.x = 0.08 * Math.cos((i / 13) * Math.PI);
      bodyGroup.add(v);
    }

    // Sternum column
    const sternumGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.56, 0.04));
    const sternumMesh = new THREE.Mesh(sternumGeo, boneMat);
    sternumMesh.position.set(0, 0.15, 0.34);
    bodyGroup.add(sternumMesh);

    // 6 paired ribcage arcs
    for (let r = 0; r < 6; r++) {
      const y = 0.37 - r * 0.11;
      const spreadX = 0.33 + Math.sin((r / 5) * Math.PI * 0.85) * 0.15;
      const depthZ = 0.27 + Math.sin((r / 5) * Math.PI * 0.8) * 0.08;
      for (const side of [-1, 1]) {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.04, y + 0.03, -0.14),
          new THREE.Vector3(side * (spreadX * 0.65), y + 0.02, -0.18),
          new THREE.Vector3(side * spreadX, y - 0.02, 0.05),
          new THREE.Vector3(side * (spreadX * 0.6), y - 0.05, depthZ),
          new THREE.Vector3(side * 0.04, y - 0.06, 0.32),
        ]);
        const ribGeo = trackGeo(new THREE.TubeGeometry(ribCurve, 22, 0.019, 8, false));
        bodyGroup.add(new THREE.Mesh(ribGeo, boneMat));
      }
    }

    // Collarbones (clavicles)
    for (const side of [-1, 1]) {
      const clavCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.04, 0.49, 0.26),
        new THREE.Vector3(side * 0.32, 0.52, 0.18),
        new THREE.Vector3(side * 0.6, 0.47, 0.02),
      ]);
      const clavGeo = trackGeo(new THREE.TubeGeometry(clavCurve, 16, 0.024, 8, false));
      bodyGroup.add(new THREE.Mesh(clavGeo, boneMat));
    }

    // 4. Anatomical Focus Systems (each glows cleanly when its doctor/focus is active)

    // System A: Thoracic Cardiac & Pulmonary Core (Dr. Nadia Rehman)
    const thoracicGroup = new THREE.Group();
    bodyGroup.add(thoracicGroup);

    const lungMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#60A5FA'),
        emissive: new THREE.Color('#1D4ED8'),
        emissiveIntensity: 0.28,
        roughness: 0.35,
        transparent: true,
        opacity: 0.68,
      }),
    );
    const lungGeo = trackGeo(new THREE.SphereGeometry(0.16, 20, 16));
    lungGeo.scale(0.85, 1.38, 0.72);
    for (const side of [-1, 1]) {
      const lung = new THREE.Mesh(lungGeo, lungMat);
      lung.position.set(side * 0.19, 0.16, 0.04);
      lung.rotation.z = side * -0.14;
      thoracicGroup.add(lung);
    }

    const heartMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#F59E0B'),
        emissive: new THREE.Color('#F97316'),
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.1,
      }),
    );
    const heartGeo = trackGeo(new THREE.SphereGeometry(0.115, 22, 18));
    heartGeo.scale(0.92, 1.15, 0.86);
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0.055, 0.12, 0.12);
    heartMesh.rotation.z = -0.25;
    thoracicGroup.add(heartMesh);

    const vesselMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FBBF24'),
        emissive: new THREE.Color('#EA580C'),
        emissiveIntensity: 0.65,
        roughness: 0.3,
      }),
    );
    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.18, 0.11),
      new THREE.Vector3(0.01, 0.36, 0.08),
      new THREE.Vector3(-0.04, 0.31, -0.02),
      new THREE.Vector3(-0.03, -0.12, -0.04),
    ]);
    thoracicGroup.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(aortaCurve, 20, 0.022, 8, false)),
        vesselMat,
      ),
    );

    // System B: Cranial Neural & Dental Jaw Arch (Dr. Kashif Mir)
    const cranialGroup = new THREE.Group();
    bodyGroup.add(cranialGroup);

    const neuralMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#38BDF8'),
        emissive: new THREE.Color('#0284C7'),
        emissiveIntensity: 0.55,
        roughness: 0.32,
        transparent: true,
        opacity: 0.78,
      }),
    );
    const brainGeo = trackGeo(new THREE.SphereGeometry(0.145, 20, 16));
    brainGeo.scale(0.84, 0.92, 1.18);
    for (const side of [-1, 1]) {
      const lobe = new THREE.Mesh(brainGeo, neuralMat);
      lobe.position.set(side * 0.105, 1.29, -0.01);
      cranialGroup.add(lobe);
    }

    const dentalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#E0F2FE'),
        emissive: new THREE.Color('#2FA5FF'),
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.2,
      }),
    );
    // Upper & lower dental jaw arcs inside lower cranium
    for (const jawOffset of [0, -0.065]) {
      const jawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.15, 1.07 + jawOffset, -0.04),
        new THREE.Vector3(-0.13, 1.04 + jawOffset, 0.14),
        new THREE.Vector3(0, 1.03 + jawOffset, 0.23),
        new THREE.Vector3(0.13, 1.04 + jawOffset, 0.14),
        new THREE.Vector3(0.15, 1.07 + jawOffset, -0.04),
      ]);
      cranialGroup.add(
        new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(jawCurve, 20, 0.022, 10, false)),
          dentalMat,
        ),
      );
    }

    // System C: Paediatric Respiratory & Vitality Ring (Dr. Amna Farooq)
    const vitalityGroup = new THREE.Group();
    bodyGroup.add(vitalityGroup);

    const airwayMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4ADE80'),
        emissive: new THREE.Color('#16A34A'),
        emissiveIntensity: 0.65,
        roughness: 0.28,
      }),
    );
    const tracheaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.85, 0.06),
      new THREE.Vector3(0, 0.45, 0.06),
      new THREE.Vector3(0, 0.28, 0.04),
    ]);
    vitalityGroup.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(tracheaCurve, 12, 0.024, 10, false)),
        airwayMat,
      ),
    );
    for (const side of [-1, 1]) {
      const branch = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.3, 0.04),
        new THREE.Vector3(side * 0.12, 0.21, 0.04),
        new THREE.Vector3(side * 0.22, 0.11, 0.05),
      ]);
      vitalityGroup.add(
        new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(branch, 10, 0.016, 8, false)),
          airwayMat,
        ),
      );
    }

    const haloRingGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.012, 12, 64));
    const haloRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#2FA5FF'),
        transparent: true,
        opacity: 0.42,
      }),
    );
    const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.set(0, 0.18, 0);
    vitalityGroup.add(haloRing);

    // 5. Calibrated Circular Clinical Base Plinth
    const plinthGroup = new THREE.Group();
    plinthGroup.position.set(0, -1.11, 0);
    rootGroup.add(plinthGroup);

    const plinthMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#E8F1FC'),
        roughness: 0.28,
        metalness: 0.38,
      }),
    );
    const plinthDisk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.95, 1.02, 0.09, 48)),
      plinthMat,
    );
    plinthGroup.add(plinthDisk);

    const dialTex = createBaseDialTexture(renderer.capabilities.getMaxAnisotropy());
    textures.push(dialTex);

    const dialPlane = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(1.16, 48)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: dialTex,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      ),
    );
    dialPlane.rotation.x = -Math.PI / 2;
    dialPlane.position.y = 0.048;
    plinthGroup.add(dialPlane);

    // Pointer interaction (drag to orbit horizontally)
    let isDragging = false;
    let lastPointerX = 0;

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastPointerX = e.clientX;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      yawOffsetRef.current += dx * 0.0085;
    };

    const handlePointerUp = (e: PointerEvent) => {
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);

    // ResizeObserver for crisp responsiveness
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // Animation loop with software WebGL pacing
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let currentYaw = FOCUS_CONFIG[focusRef.current].targetYaw;
    let currentCamY = FOCUS_CONFIG[focusRef.current].targetCameraY;
    let currentCamZ = FOCUS_CONFIG[focusRef.current].targetZoom;
    let prevReset = resetNonceRef.current;

    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;
    const lookTarget = new THREE.Vector3(0, 0.25, 0);

    const glCtx = isSoftwareGl ? renderer.getContext() : null;
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' &&
      glCtx instanceof WebGL2RenderingContext;

    const afterDraw = (nextTick: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(nextTick);
        return;
      }
      if (isWebGL2 && glCtx) {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          glCtx.flush();
          glCtx.deleteSync(sync);
        }
      }
      timerId = window.setTimeout(() => {
        if (!disposed) rafId = requestAnimationFrame(nextTick);
      }, 75);
    };

    const renderFrame = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevTimeMs) / 1000, 0.08);
      prevTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      const focusKey = focusRef.current;
      const cfg = FOCUS_CONFIG[focusKey];

      if (resetNonceRef.current !== prevReset) {
        prevReset = resetNonceRef.current;
        yawOffsetRef.current = 0;
        zoomOffsetRef.current = 0;
      }

      const gentleDrift = isDragging ? 0 : Math.sin(elapsed * 0.45) * 0.14;
      const desiredYaw = cfg.targetYaw + yawOffsetRef.current + gentleDrift;
      const desiredZ = THREE.MathUtils.clamp(
        cfg.targetZoom + zoomOffsetRef.current,
        2.8,
        5.8,
      );

      currentYaw = THREE.MathUtils.damp(currentYaw, desiredYaw, 6, dt);
      currentCamY = THREE.MathUtils.damp(currentCamY, cfg.targetCameraY, 5, dt);
      currentCamZ = THREE.MathUtils.damp(currentCamZ, desiredZ, 6, dt);

      bodyGroup.rotation.y = currentYaw;
      dialPlane.rotation.z = elapsed * 0.18;

      // Subtle physiological heart & breathing pulse
      const beat = 1 + Math.sin(elapsed * 3.1) * 0.055;
      heartMesh.scale.setScalar(beat);
      haloRing.scale.setScalar(1 + Math.sin(elapsed * 1.8) * 0.03);

      // Highlight intensity per active doctor focus
      const isGeneral = focusKey === 'nadia-rehman' || focusKey === 'overview';
      const isDental = focusKey === 'kashif-mir';
      const isPaeds = focusKey === 'amna-farooq';

      heartMat.emissiveIntensity = isGeneral ? 1.15 : 0.45;
      lungMat.emissiveIntensity = isGeneral ? 0.55 : 0.2;
      dentalMat.emissiveIntensity = isDental ? 1.35 : 0.45;
      neuralMat.emissiveIntensity = isDental ? 0.95 : 0.3;
      airwayMat.emissiveIntensity = isPaeds ? 1.25 : 0.45;
      haloRingMat.opacity = isPaeds ? 0.72 : 0.32;
      haloRingMat.color.set(isPaeds ? '#16A34A' : '#2FA5FF');

      camera.position.set(0, currentCamY, currentCamZ);
      lookTarget.set(0, isDental ? 0.85 : 0.22, 0);
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
      afterDraw(renderFrame);
    };

    renderFrame();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      container.replaceChildren();
    };
  }, []);

  const meta = FOCUS_CONFIG[activeFocus];

  const handleZoomIn = () => {
    zoomOffsetRef.current = Math.max(-1.1, zoomOffsetRef.current - 0.35);
  };

  const handleZoomOut = () => {
    zoomOffsetRef.current = Math.min(1.1, zoomOffsetRef.current + 0.35);
  };

  const handleResetView = () => {
    resetNonceRef.current += 1;
    onSelectFocus?.('overview');
  };

  return (
    <div
      className={`care-stage care-grid-backdrop relative w-full overflow-hidden rounded-[24px] ${heightClassName}`}
    >
      {/* Isolated WebGL mount node (must remain empty of React children) */}
      <div
        ref={mountRef}
        aria-label="Interactive 3D anatomical clinical care model"
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {webglFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <div className="h-36 w-36 rounded-full bg-[#2FA5FF]/15 border border-[#2FA5FF]/35 flex items-center justify-center mb-3">
            <span className="font-display text-lg font-bold text-[#073B6B]">
              Tabib 3D
            </span>
          </div>
          <p className="text-xs font-medium text-[#4E5D73]">
            {meta.regionName} · {meta.doctorLabel}
          </p>
        </div>
      )}

      {/* Top clinical focus indicator (solid crisp card, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-2xl border border-[#DCE5F0] bg-white/95 px-3.5 py-2 shadow-sm">
          <p className="font-display text-xs font-bold text-[#0B0F17] leading-tight">
            {meta.regionName}
          </p>
          <p className="text-[11px] text-[#4E5D73] leading-tight mt-0.5">
            {meta.doctorLabel}
          </p>
        </div>

        {!compact && (
          <span className="rounded-full border border-[#DCE5F0] bg-white/95 px-3 py-1 text-[11px] font-medium text-[#4E5D73] shadow-sm whitespace-nowrap">
            Drag to rotate
          </span>
        )}
      </div>

      {/* Bottom focus tabs + Carelink "- ⟲ +" control pill */}
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2.5">
        {showFocusTabs ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-white/95 p-1 shadow-sm">
            {(
              ['nadia-rehman', 'kashif-mir', 'amna-farooq'] as AnatomyFocusKey[]
            ).map((key) => {
              const active = activeFocus === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectFocus?.(active ? 'overview' : key)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0B0F17] text-white'
                      : 'text-[#4E5D73] hover:bg-[#EEF3F9] hover:text-[#0B0F17]'
                  }`}
                >
                  {FOCUS_CONFIG[key].shortLabel}
                </button>
              );
            })}
          </div>
        ) : (
          <div />
        )}

        <div
          className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#DCE5F0] bg-white/95 p-1 shadow-sm"
          role="group"
          aria-label="3D model zoom and reset controls"
        >
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out 3D model"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#0B0F17] hover:bg-[#EEF3F9] transition-colors"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset 3D model view"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#2FA5FF] hover:bg-[#E0F2FE] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in 3D model"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#0B0F17] hover:bg-[#EEF3F9] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
