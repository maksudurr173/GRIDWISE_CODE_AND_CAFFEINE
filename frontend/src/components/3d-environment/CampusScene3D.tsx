"use client";

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { BatteryCharging, Building2, Coins, Sun, TrendingDown, Zap } from "lucide-react";
import { ResolvedQualityTier } from "@/hooks/useQualityTier";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { CampusFallback2D } from "./CampusFallback2D";
import { CameraControllerHandle, CampusNodeId, CampusTelemetrySnapshot } from "./types";

interface Props {
  telemetry: CampusTelemetrySnapshot | null;
  selectedNode: CampusNodeId | null;
  onSelectNode: (node: CampusNodeId | null) => void;
  quality: ResolvedQualityTier;
}

interface ProjectedTag {
  id: CampusNodeId;
  x: number;
  y: number;
  visible: boolean;
}

const NODE_META: Record<
  CampusNodeId,
  {
    title: string;
    anchor: [number, number, number];
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  campus: { title: "Campus Load", anchor: [-1.4, 5.1, -1.2], icon: Building2 },
  solar: { title: "Solar Array", anchor: [2.6, 2.3, 1.4], icon: Sun },
  battery: { title: "Battery Storage", anchor: [-1.8, 2.6, 3.2], icon: BatteryCharging },
  grid: { title: "Utility Grid & Cost", anchor: [3.2, 3.2, -3.0], icon: Zap },
};

const CAMERA_PRESETS: Record<
  CampusNodeId | "overview",
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [14.5, 11.8, 14.5], target: [0.2, 0.9, 0.2] },
  campus: { pos: [8.8, 9.6, 8.8], target: [-1.2, 2.2, -1.0] },
  solar: { pos: [10.4, 8.4, 9.6], target: [2.4, 1.0, 1.3] },
  battery: { pos: [7.8, 8.2, 11.4], target: [-1.6, 1.1, 2.9] },
  grid: { pos: [11.6, 9.0, 6.2], target: [3.0, 1.5, -2.6] },
};

function createSolarCellTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0b2e2d";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(92, 255, 224, 0.42)";
    ctx.lineWidth = 2;
    const step = 32;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createGlowTexture(colorHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, colorHex);
    grad.addColorStop(0.45, "rgba(32, 230, 207, 0.16)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const CampusScene3D = forwardRef<CameraControllerHandle, Props>(function CampusScene3D(
  { telemetry, selectedNode, onSelectNode, quality },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  const [webglFailed, setWebglFailed] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<CampusNodeId | null>(null);
  const [tagPos, setTagPos] = useState<ProjectedTag | null>(null);

  const telemetryRef = useRef<CampusTelemetrySnapshot | null>(telemetry);
  const selectedRef = useRef<CampusNodeId | null>(selectedNode);
  const hoveredRef = useRef<CampusNodeId | null>(hoveredNode);
  const reducedRef = useRef<boolean>(reducedMotion);
  const onSelectRef = useRef(onSelectNode);

  telemetryRef.current = telemetry;
  selectedRef.current = selectedNode;
  hoveredRef.current = hoveredNode;
  reducedRef.current = reducedMotion;
  onSelectRef.current = onSelectNode;

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const targetDistanceRef = useRef<number | null>(null);
  const flyPosRef = useRef<THREE.Vector3 | null>(null);
  const flyTargetRef = useRef<THREE.Vector3 | null>(null);

  useImperativeHandle(ref, () => ({
    zoomIn: () => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const dist = cam.position.distanceTo(ctrl.target);
      targetDistanceRef.current = Math.max(ctrl.minDistance, dist * 0.82);
    },
    zoomOut: () => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const dist = cam.position.distanceTo(ctrl.target);
      targetDistanceRef.current = Math.min(ctrl.maxDistance, dist * 1.22);
    },
    resetView: () => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      targetDistanceRef.current = null;
      const ov = CAMERA_PRESETS.overview;
      if (reducedRef.current) {
        flyPosRef.current = null;
        flyTargetRef.current = null;
        cam.position.set(...ov.pos);
        ctrl.target.set(...ov.target);
        ctrl.update();
      } else {
        flyPosRef.current = new THREE.Vector3(...ov.pos);
        flyTargetRef.current = new THREE.Vector3(...ov.target);
      }
    },
  }));

  // Camera Director: smoothly fly to selected 3D subsystem node
  useEffect(() => {
    if (!selectedNode) return;
    const preset = CAMERA_PRESETS[selectedNode];
    if (!preset) return;
    targetDistanceRef.current = null;
    if (reducedRef.current && cameraRef.current && controlsRef.current) {
      flyPosRef.current = null;
      flyTargetRef.current = null;
      cameraRef.current.position.set(...preset.pos);
      controlsRef.current.target.set(...preset.target);
      controlsRef.current.update();
    } else {
      flyPosRef.current = new THREE.Vector3(...preset.pos);
      flyTargetRef.current = new THREE.Vector3(...preset.target);
    }
  }, [selectedNode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const testCanvas = document.createElement("canvas");
    const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
    if (!gl) {
      setWebglFailed("WebGL unavailable");
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality !== "low",
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed("WebGL context creation failed");
      return;
    }

    const dprCap = quality === "high" ? 2 : quality === "medium" ? 1.5 : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = quality !== "low";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05080a, 0.023);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.5, 120);
    if (reducedRef.current) {
      camera.position.set(14.5, 11.8, 14.5);
    } else {
      camera.position.set(20.5, 17.8, 20.5);
      flyPosRef.current = new THREE.Vector3(...CAMERA_PRESETS.overview.pos);
      flyTargetRef.current = new THREE.Vector3(...CAMERA_PRESETS.overview.target);
    }
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.2, 0.9, 0.2);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minDistance = 10;
    controls.maxDistance = 30;
    controls.panSpeed = 0.55;
    controls.rotateSpeed = 0.55;
    controls.update();
    controlsRef.current = controls;

    let userInteracted = false;
    const onControlStart = () => {
      userInteracted = true;
      targetDistanceRef.current = null;
      flyPosRef.current = null;
      flyTargetRef.current = null;
    };
    controls.addEventListener("start", onControlStart);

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

    // --- LIGHTING ---
    scene.add(new THREE.AmbientLight(0x1b3338, 0.95));
    scene.add(new THREE.HemisphereLight(0x20e6cf, 0x05080a, 0.45));

    const keyLight = new THREE.DirectionalLight(0xaef7ef, 1.35);
    keyLight.position.set(12, 19, 10);
    if (quality !== "low") {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(quality === "high" ? 2048 : 1024, quality === "high" ? 2048 : 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      const d = 12;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x20e6cf, 0.55);
    rimLight.position.set(-14, 8, -12);
    scene.add(rimLight);

    const solarPointLight = new THREE.PointLight(0x20e6cf, 2.2, 11, 1.8);
    solarPointLight.position.set(2.6, 2.2, 1.4);
    scene.add(solarPointLight);

    // --- SHARED MATERIALS ---
    const groundMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x070c0f, roughness: 0.92, metalness: 0.08 })
    );
    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0d1418, roughness: 0.88, metalness: 0.1 })
    );
    const buildingDarkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1a2429, roughness: 0.78, metalness: 0.18 })
    );
    const buildingMidMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x243137, roughness: 0.72, metalness: 0.22 })
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x33444b, roughness: 0.65, metalness: 0.28 })
    );
    const poleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a383f, roughness: 0.7, metalness: 0.35 })
    );

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);
    const solarCellTex = createSolarCellTexture(maxAniso);
    textures.push(solarCellTex);

    const solarPanelMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e3836,
        map: solarCellTex,
        emissive: new THREE.Color(0x20e6cf),
        emissiveMap: solarCellTex,
        emissiveIntensity: 1.35,
        roughness: 0.24,
        metalness: 0.42,
      })
    );

    const windowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b2628,
        emissive: new THREE.Color(0x20e6cf),
        emissiveIntensity: 0.85,
        roughness: 0.3,
        metalness: 0.1,
      })
    );

    const batteryLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x102b2a,
        emissive: new THREE.Color(0x20e6cf),
        emissiveIntensity: 1.3,
        roughness: 0.2,
        metalness: 0.2,
      })
    );

    const gridAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x142b33,
        emissive: new THREE.Color(0x20e6cf),
        emissiveIntensity: 0.9,
        roughness: 0.3,
        metalness: 0.4,
      })
    );

    const costPillarMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x182b2e,
        emissive: new THREE.Color(0xf5a623),
        emissiveIntensity: 1.15,
        roughness: 0.2,
        metalness: 0.3,
        transparent: true,
        opacity: 0.88,
      })
    );

    // --- GROUND & ROADS ---
    const ground = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(75, 75)), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const gridHelper = new THREE.GridHelper(36, 24, 0x152c30, 0x0b161a);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    const roadH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22, 0.03, 1.5)), roadMat);
    roadH.position.set(0, 0.015, -0.3);
    roadH.receiveShadow = true;
    scene.add(roadH);

    const roadV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.03, 22)), roadMat);
    roadV.position.set(0.55, 0.015, 0);
    roadV.receiveShadow = true;
    scene.add(roadV);

    const dashGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.02, 0.06));
    const dashMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x2e4a4e }));
    const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, 22);
    const dummy = new THREE.Object3D();
    let dIdx = 0;
    for (let i = -9; i <= 9; i += 1.8) {
      if (Math.abs(i - 0.55) < 1.2) continue;
      dummy.position.set(i, 0.035, -0.3);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dashMesh.setMatrixAt(dIdx++, dummy.matrix);
    }
    for (let j = -9; j <= 9; j += 1.8) {
      if (Math.abs(j + 0.3) < 1.2) continue;
      dummy.position.set(0.55, 0.035, j);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      if (dIdx < 22) dashMesh.setMatrixAt(dIdx++, dummy.matrix);
    }
    dashMesh.count = dIdx;
    dashMesh.instanceMatrix.needsUpdate = true;
    scene.add(dashMesh);

    const glowTex = createGlowTexture("rgba(32, 230, 207, 0.55)");
    textures.push(glowTex);
    const glowDecalMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const addGlowDecal = (x: number, z: number, scale: number) => {
      const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(scale, scale)), glowDecalMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, 0.025, z);
      scene.add(plane);
      return plane;
    };
    const solarGlowDecal = addGlowDecal(2.7, 1.8, 6.2);
    addGlowDecal(-1.6, -1.6, 5.2);
    addGlowDecal(-1.8, 3.2, 4.4);

    const interactiveMeshes: THREE.Object3D[] = [];
    const registerInteractive = (obj: THREE.Object3D, nodeId: CampusNodeId) => {
      obj.userData.nodeId = nodeId;
      interactiveMeshes.push(obj);
    };

    // 1. CAMPUS LOAD BUILDINGS
    const campusGroup = new THREE.Group();
    scene.add(campusGroup);

    const towerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 3.8, 2.2)), buildingDarkMat);
    towerBase.position.set(-1.6, 1.9, -2.0);
    towerBase.castShadow = quality !== "low";
    towerBase.receiveShadow = true;
    campusGroup.add(towerBase);
    registerInteractive(towerBase, "campus");

    const towerWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 2.9, 1.6)), buildingMidMat);
    towerWing.position.set(-3.2, 1.45, -1.7);
    towerWing.castShadow = quality !== "low";
    towerWing.receiveShadow = true;
    campusGroup.add(towerWing);
    registerInteractive(towerWing, "campus");

    const towerCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.16, 2.4)), trimMat);
    towerCap.position.set(-1.6, 3.88, -2.0);
    campusGroup.add(towerCap);

    const houseBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 1.35, 1.6)), buildingMidMat);
    houseBody.position.set(-4.7, 0.675, 1.4);
    houseBody.castShadow = quality !== "low";
    houseBody.receiveShadow = true;
    campusGroup.add(houseBody);
    registerInteractive(houseBody, "campus");

    const houseRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.55, 0.95, 4)), buildingDarkMat);
    houseRoof.position.set(-4.7, 1.82, 1.4);
    houseRoof.rotation.y = Math.PI / 4;
    campusGroup.add(houseRoof);

    const winGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.05));
    const winMesh = new THREE.InstancedMesh(winGeo, windowMat, 72);
    let wIdx = 0;
    for (let floor = 0; floor < 6; floor++) {
      for (let col = 0; col < 4; col++) {
        dummy.position.set(-2.35 + col * 0.5, 0.6 + floor * 0.55, -0.89);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        winMesh.setMatrixAt(wIdx++, dummy.matrix);
      }
    }
    for (let floor = 0; floor < 6; floor++) {
      for (let col = 0; col < 3; col++) {
        dummy.position.set(-0.29, 0.6 + floor * 0.55, -2.6 + col * 0.6);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.updateMatrix();
        winMesh.setMatrixAt(wIdx++, dummy.matrix);
      }
    }
    for (let floor = 0; floor < 4; floor++) {
      for (let col = 0; col < 2; col++) {
        dummy.position.set(-3.45 + col * 0.52, 0.6 + floor * 0.58, -0.89);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        winMesh.setMatrixAt(wIdx++, dummy.matrix);
      }
    }
    for (let col = 0; col < 3; col++) {
      dummy.position.set(-5.25 + col * 0.55, 0.72, 2.21);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      if (wIdx < 72) winMesh.setMatrixAt(wIdx++, dummy.matrix);
    }
    winMesh.count = wIdx;
    winMesh.instanceMatrix.needsUpdate = true;
    scene.add(winMesh);

    // 2. SOLAR ARRAY & ROOFTOP PANELS
    const solarGroup = new THREE.Group();
    scene.add(solarGroup);

    const canopyHitbox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.8, 1.5, 2.6)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    canopyHitbox.position.set(2.9, 0.9, 1.9);
    solarGroup.add(canopyHitbox);
    registerInteractive(canopyHitbox, "solar");

    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 8));
    [
      [1.4, 0.62, 0.9],
      [4.2, 0.62, 0.9],
      [1.4, 0.62, 2.9],
      [4.2, 0.62, 2.9],
    ].forEach(([px, py, pz]) => {
      const p = new THREE.Mesh(pillarGeo, poleMat);
      p.position.set(px, py, pz);
      solarGroup.add(p);
    });

    const panelGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.06, 0.52));
    const panelMesh = new THREE.InstancedMesh(panelGeo, solarPanelMat, 36);
    let pIdx = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        dummy.position.set(1.6 + c * 0.84, 1.32 + r * 0.06, 1.05 + r * 0.58);
        dummy.rotation.set(0.14, 0, 0);
        dummy.updateMatrix();
        panelMesh.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        dummy.position.set(-2.35 + c * 0.78, 4.08, -2.35 + r * 0.68);
        dummy.rotation.set(0.22, 0, 0);
        dummy.updateMatrix();
        panelMesh.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
    for (let c = 0; c < 3; c++) {
      dummy.position.set(5.4 + c * 0.84, 0.85, 0.75);
      dummy.rotation.set(0.28, 0, 0);
      dummy.updateMatrix();
      panelMesh.setMatrixAt(pIdx++, dummy.matrix);
    }
    for (let c = 0; c < 2; c++) {
      dummy.position.set(-4.95 + c * 0.58, 1.78, 1.72);
      dummy.rotation.set(0.45, 0, 0);
      dummy.updateMatrix();
      panelMesh.setMatrixAt(pIdx++, dummy.matrix);
    }
    panelMesh.count = pIdx;
    panelMesh.instanceMatrix.needsUpdate = true;
    scene.add(panelMesh);

    // 3. BATTERY STORAGE UNIT
    const batteryGroup = new THREE.Group();
    scene.add(batteryGroup);

    const battBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.85, 1.8)), buildingDarkMat);
    battBlock.position.set(-1.8, 0.925, 3.2);
    battBlock.castShadow = quality !== "low";
    battBlock.receiveShadow = true;
    batteryGroup.add(battBlock);
    registerInteractive(battBlock, "battery");

    const battRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.32, 1.1)), buildingMidMat);
    battRoof.position.set(-1.8, 2.0, 3.2);
    batteryGroup.add(battRoof);

    const socBarMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 1.2, 0.08)), batteryLedMat);
    socBarMesh.position.set(-1.8, 0.9, 4.12);
    batteryGroup.add(socBarMesh);

    const socSideBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.2, 1.2)), batteryLedMat);
    socSideBar.position.set(-0.68, 0.9, 3.2);
    batteryGroup.add(socSideBar);

    // 4. UTILITY GRID SUBSTATION + 3D HOURLY COST PILLAR BEACON
    const gridGroup = new THREE.Group();
    scene.add(gridGroup);

    const subStation = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.6, 2.0)), buildingMidMat);
    subStation.position.set(3.2, 0.8, -3.0);
    subStation.castShadow = quality !== "low";
    subStation.receiveShadow = true;
    gridGroup.add(subStation);
    registerInteractive(subStation, "grid");

    const subGlowStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 0.12, 2.05)), gridAccentMat);
    subGlowStrip.position.set(3.2, 1.48, -3.0);
    gridGroup.add(subGlowStrip);

    // 3D Volumetric Hourly Money Cost Pillar rising from Substation roof
    const costPillarGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.48, 2.6, 16));
    costPillarGeo.translate(0, 1.3, 0);
    const costPillar = new THREE.Mesh(costPillarGeo, costPillarMat);
    costPillar.position.set(3.2, 1.62, -3.0);
    gridGroup.add(costPillar);
    registerInteractive(costPillar, "grid");

    // Instanced utility poles
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 2.6, 6));
    const poleCoords: [number, number][] = [
      [1.7, -3.0],
      [4.7, -2.2],
      [-4.2, -1.0],
      [-5.6, 0.4],
    ];
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCoords.length);
    poleCoords.forEach(([x, z], idx) => {
      dummy.position.set(x, 1.3, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    scene.add(poleInst);

    const cableMat = trackMat(
      new THREE.LineBasicMaterial({ color: 0x20e6cf, transparent: true, opacity: 0.35 })
    );
    const addCable = (a: THREE.Vector3, b: THREE.Vector3) => {
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 0.42;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const pts = curve.getPoints(16);
      const geo = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      scene.add(new THREE.Line(geo, cableMat));
    };
    addCable(new THREE.Vector3(1.7, 2.5, -3.0), new THREE.Vector3(4.7, 2.5, -2.2));
    addCable(new THREE.Vector3(-4.2, 2.5, -1.0), new THREE.Vector3(-5.6, 2.5, 0.4));

    // 5. DATA-DRIVEN ENERGY FLOW CONDUITS & PARTICLES
    const solarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.4, 0.4, 1.6),
      new THREE.Vector3(0.55, 0.35, 0.2),
      new THREE.Vector3(-1.3, 0.6, -1.6),
    ]);
    const gridCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.6, 0.5, -2.6),
      new THREE.Vector3(0.7, 0.4, -2.2),
      new THREE.Vector3(-0.8, 0.6, -2.0),
    ]);
    const batteryCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.8, 0.45, 2.6),
      new THREE.Vector3(-1.6, 0.35, 0.6),
      new THREE.Vector3(-1.6, 0.6, -1.2),
    ]);

    const makeConduit = (curve: THREE.CatmullRomCurve3, color: number) => {
      const geo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.045, 6, false));
      const mat = trackMat(
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28 })
      );
      scene.add(new THREE.Mesh(geo, mat));
      return mat;
    };

    const solarConduitMat = makeConduit(solarCurve, 0x20e6cf);
    const gridConduitMat = makeConduit(gridCurve, 0x7c8cff);
    const battConduitMat = makeConduit(batteryCurve, 0x20e6cf);

    const particleGeo = trackGeo(new THREE.SphereGeometry(0.1, 8, 8));
    const solarPartMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x5cffe0 }));
    const gridPartMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x7c8cff }));
    const battPartMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x20e6cf }));

    const PARTICLES_PER_PATH = 5;
    const solarParticles = new THREE.InstancedMesh(particleGeo, solarPartMat, PARTICLES_PER_PATH);
    const gridParticles = new THREE.InstancedMesh(particleGeo, gridPartMat, PARTICLES_PER_PATH);
    const battParticles = new THREE.InstancedMesh(particleGeo, battPartMat, PARTICLES_PER_PATH);
    scene.add(solarParticles, gridParticles, battParticles);

    // Pulsing ground selection ring under focused node
    const ringGeo = trackGeo(new THREE.RingGeometry(1.15, 1.38, 40));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x20e6cf,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const selectionRing = new THREE.Mesh(ringGeo, ringMat);
    selectionRing.position.set(3.0, 0.04, -2.8);
    scene.add(selectionRing);

    let composer: EffectComposer | null = null;
    if (quality === "high") {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.34, 0.58, 0.68);
      composer.addPass(bloom);
      const smaa = new SMAAPass();
      composer.addPass(smaa);
      composer.addPass(new OutputPass());
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const getHitNode = (clientX: number, clientY: number): CampusNodeId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.nodeId as CampusNodeId) || null;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hit = getHitNode(e.clientX, e.clientY);
      setHoveredNode(hit);
      renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;
      const hit = getHitNode(e.clientX, e.clientY);
      onSelectRef.current(hit);
    };

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let rafId = 0;
    let isHidden = document.hidden;
    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();
    const tmpOffset = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);
    let currentDpr = Math.min(window.devicePixelRatio || 1, dprCap);
    let lowFpsAccum = 0;
    const tmpDir = new THREE.Vector3();
    let elapsed = 0;

    const onVisibility = () => {
      isHidden = document.hidden;
      if (!isHidden) {
        clock.getDelta();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const updateParticles = (
      mesh: THREE.InstancedMesh,
      curve: THREE.CatmullRomCurve3,
      active: boolean,
      speed: number,
      reverse: boolean
    ) => {
      mesh.visible = active && !reducedRef.current;
      if (!mesh.visible) return;
      for (let i = 0; i < PARTICLES_PER_PATH; i++) {
        let t = (elapsed * speed + i / PARTICLES_PER_PATH) % 1;
        if (reverse) t = 1 - t;
        curve.getPointAt(t, tmpVec);
        dummy.position.copy(tmpVec);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    const animate = () => {
      if (isHidden) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      if (targetDistanceRef.current !== null) {
        const currentDist = camera.position.distanceTo(controls.target);
        const nextDist = THREE.MathUtils.lerp(currentDist, targetDistanceRef.current, 0.14);
        tmpDir.subVectors(camera.position, controls.target).normalize().multiplyScalar(nextDist);
        camera.position.copy(controls.target).add(tmpDir);
        if (Math.abs(nextDist - targetDistanceRef.current) < 0.05) {
          targetDistanceRef.current = null;
        }
      }

      if (!userInteracted && !reducedRef.current) {
        const angle = dt * 0.035;
        const offset = camera.position.clone().sub(controls.target);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        camera.position.copy(controls.target).add(offset);
      }

      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -4, 4);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 3.2);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -4, 4);
      controls.update();

      const tel = telemetryRef.current;
      const focusNode = hoveredRef.current || selectedRef.current;
      const breath = reducedRef.current ? 1 : 0.94 + Math.sin(elapsed * 1.6) * 0.06;

      if (tel) {
        const solarRatio = tel.maxSolarKwh > 0 ? tel.solarUsedKwh / tel.maxSolarKwh : 0;
        const demandRatio = tel.maxDemandKwh > 0 ? tel.demandKwh / tel.maxDemandKwh : 0.5;
        const gridRatio = tel.peakGridKwh > 0 ? tel.gridImportKwh / tel.peakGridKwh : 0;
        const costRatio = THREE.MathUtils.clamp(
          tel.gridCostBdt / Math.max(1, tel.maxHourlyCostBdt),
          0.08,
          1
        );
        const socRatio = THREE.MathUtils.clamp(
          tel.batterySocKwh / Math.max(1, tel.batteryCapacityKwh),
          0.08,
          1
        );

        solarPanelMat.emissiveIntensity =
          (0.18 + solarRatio * 1.45) * breath * (focusNode === "solar" ? 1.35 : 1);
        solarPointLight.intensity = 0.4 + solarRatio * 2.4;
        glowDecalMat.opacity = 0.28 + solarRatio * 0.5;
        solarGlowDecal.scale.setScalar(0.85 + solarRatio * 0.25);

        windowMat.emissiveIntensity =
          (0.35 + demandRatio * 0.95) * (focusNode === "campus" ? 1.35 : 1);

        gridAccentMat.emissiveIntensity =
          (0.25 + gridRatio * 1.2) * (focusNode === "grid" ? 1.4 : 1);

        // 3D Cost Pillar scales smoothly with real hourly BDT spend & shifts color by cost tier
        costPillar.scale.y = THREE.MathUtils.lerp(costPillar.scale.y, costRatio, 0.14);
        if (costRatio >= 0.78) {
          costPillarMat.emissive.setHex(0xff5c6c);
        } else if (costRatio >= 0.45) {
          costPillarMat.emissive.setHex(0xf5a623);
        } else {
          costPillarMat.emissive.setHex(0x20e6cf);
        }
        costPillarMat.emissiveIntensity = (0.7 + costRatio * 0.9) * breath;

        socBarMesh.scale.y = socRatio;
        socSideBar.scale.y = socRatio;
        if (tel.batteryAction === "discharge") {
          batteryLedMat.emissive.setHex(0xf5a623);
          battConduitMat.color.setHex(0xf5a623);
          battPartMat.color.setHex(0xf5a623);
        } else {
          batteryLedMat.emissive.setHex(0x20e6cf);
          battConduitMat.color.setHex(0x20e6cf);
          battPartMat.color.setHex(0x5cffe0);
        }
        batteryLedMat.emissiveIntensity =
          (tel.batteryAction === "idle" ? 0.55 : 1.35 * breath) *
          (focusNode === "battery" ? 1.35 : 1);

        solarConduitMat.opacity = tel.solarUsedKwh > 0.05 ? 0.65 : 0.1;
        gridConduitMat.opacity = tel.gridImportKwh > 0.05 ? 0.6 : 0.1;
        battConduitMat.opacity = tel.batteryDeltaKwh > 0.05 ? 0.65 : 0.1;

        updateParticles(
          solarParticles,
          solarCurve,
          tel.solarUsedKwh > 0.05,
          0.18 + solarRatio * 0.35,
          false
        );
        updateParticles(
          gridParticles,
          gridCurve,
          tel.gridImportKwh > 0.05,
          0.15 + gridRatio * 0.32,
          false
        );
        updateParticles(
          battParticles,
          batteryCurve,
          tel.batteryAction !== "idle" && tel.batteryDeltaKwh > 0.05,
          0.28,
          tel.batteryAction === "charge"
        );
      } else {
        solarPanelMat.emissiveIntensity = 0.65 * breath * (focusNode === "solar" ? 1.3 : 1);
        windowMat.emissiveIntensity = 0.45 * (focusNode === "campus" ? 1.3 : 1);
        gridAccentMat.emissiveIntensity = 0.4 * (focusNode === "grid" ? 1.3 : 1);
        costPillar.scale.y = 0.25;
        costPillarMat.emissive.setHex(0x20e6cf);
        batteryLedMat.emissive.setHex(0x20e6cf);
        batteryLedMat.emissiveIntensity = 0.45 * (focusNode === "battery" ? 1.3 : 1);
        socBarMesh.scale.y = 0.5;
        socSideBar.scale.y = 0.5;
        solarConduitMat.opacity = 0.12;
        gridConduitMat.opacity = 0.12;
        battConduitMat.opacity = 0.12;
        solarParticles.visible = false;
        gridParticles.visible = false;
        battParticles.visible = false;
      }

      const activeTagNode = selectedRef.current || hoveredRef.current;
      if (activeTagNode) {
        const [rx, , rz] = NODE_META[activeTagNode].anchor;
        selectionRing.visible = true;
        selectionRing.position.x = THREE.MathUtils.lerp(selectionRing.position.x, rx, 0.16);
        selectionRing.position.z = THREE.MathUtils.lerp(selectionRing.position.z, rz, 0.16);
        const pulse = reducedRef.current ? 1 : 1 + Math.sin(elapsed * 3.0) * 0.08;
        selectionRing.scale.setScalar(pulse);
        ringMat.opacity = 0.42 + (pulse - 0.92) * 1.4;
      } else {
        selectionRing.visible = false;
      }
      if (activeTagNode) {
        const [ax, ay, az] = NODE_META[activeTagNode].anchor;
        tmpVec.set(ax, ay, az).project(camera);
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const sx = (tmpVec.x * 0.5 + 0.5) * w;
        const sy = (-tmpVec.y * 0.5 + 0.5) * h;
        const visible = tmpVec.z < 1 && sx > 20 && sx < w - 20 && sy > 20 && sy < h - 20;
        setTagPos((prev) => {
          if (
            prev &&
            prev.id === activeTagNode &&
            prev.visible === visible &&
            Math.abs(prev.x - sx) < 0.8 &&
            Math.abs(prev.y - sy) < 0.8
          ) {
            return prev;
          }
          return { id: activeTagNode, x: sx, y: sy, visible };
        });
      } else {
        setTagPos((prev) => (prev === null ? null : null));
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    setSceneReady(true);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      controls.removeEventListener("start", onControlStart);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      resizeObserver.disconnect();
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      if (composer) composer.dispose();
      renderer.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [quality]);

  if (webglFailed) {
    return (
      <CampusFallback2D
        telemetry={telemetry}
        selectedNode={selectedNode}
        onSelectNode={(n) => onSelectNode(n)}
        reason={webglFailed}
      />
    );
  }

  const renderTagDetails = (id: CampusNodeId) => {
    if (!telemetry) {
      return { line1: "Standby", line2: "Generate or run a scenario" };
    }
    switch (id) {
      case "solar":
        return {
          line1: `${telemetry.solarUsedKwh.toFixed(1)} / ${telemetry.solarAvailableKwh.toFixed(1)} kWh`,
          line2: `Saved ৳${telemetry.solarSavingsBdt.toFixed(0)} BDT this hour`,
        };
      case "campus":
        return {
          line1: `${telemetry.demandKwh.toFixed(1)} kWh load`,
          line2: `Baseline ৳${telemetry.baselineCostBdt.toFixed(0)} BDT`,
        };
      case "battery": {
        const pct = Math.round(
          (telemetry.batterySocKwh / Math.max(1, telemetry.batteryCapacityKwh)) * 100
        );
        return {
          line1: `${pct}% SoC (${telemetry.batterySocKwh.toFixed(0)} kWh)`,
          line2: `${telemetry.batteryAction} • ${telemetry.batteryDeltaKwh.toFixed(1)} kWh`,
        };
      }
      case "grid":
        return {
          line1: `${telemetry.gridImportKwh.toFixed(1)} kWh • ৳${telemetry.gridCostBdt.toFixed(0)} BDT`,
          line2: `Tariff ৳${telemetry.tariffBdt.toFixed(2)}/kWh`,
        };
    }
  };

  const TagIcon = tagPos ? NODE_META[tagPos.id].icon : null;
  const tagDetails = tagPos ? renderTagDetails(tagPos.id) : null;

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div
        ref={containerRef}
        aria-label="Interactive 3D Smart Energy Campus Scene"
        className={`w-full h-full transition-opacity duration-700 ${
          sceneReady ? "opacity-100" : "opacity-0"
        }`}
      />

      {!sceneReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#05080A]/80 pointer-events-none">
          <div className="w-11 h-11 rounded-full border-2 border-[#20E6CF]/20 border-t-[#20E6CF] animate-spin" />
          <p className="mt-3 text-xs text-[#8EA3A1] tracking-wide">Initializing 3D Microgrid…</p>
        </div>
      )}

      {/* Floating 3D Financial Telemetry Pill (Live BDT Spend & Savings visible right in 3D!) */}
      {telemetry && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-4 px-4 py-2 rounded-2xl gw-glass-3 text-xs">
          <div className="flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-[#F5A623]" />
            <span className="text-[#8EA3A1]">Hr {String(telemetry.hour).padStart(2, "0")}:00 Spend</span>
            <span className="font-display font-semibold text-[#F0F5F4] tabular-nums">
              ৳{telemetry.gridCostBdt.toFixed(0)}
            </span>
          </div>
          <span className="w-px h-3.5 bg-white/15" />
          <div className="flex items-center gap-1.5">
            <span className="text-[#8EA3A1]">Cumulative</span>
            <span className="font-display font-semibold text-[#F5A623] tabular-nums">
              ৳{telemetry.cumulativeCostBdt.toLocaleString("en-US", { maximumFractionDigits: 0 })}
            </span>
          </div>
          <span className="w-px h-3.5 bg-white/15" />
          <div className="flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5 text-[#20E6CF]" />
            <span className="text-[#8EA3A1]">24h Saved</span>
            <span className="font-display font-semibold text-[#20E6CF] tabular-nums">
              ৳{telemetry.totalSavingsBdt.toLocaleString("en-US", { maximumFractionDigits: 0 })} (
              {telemetry.savingsPct.toFixed(1)}%)
            </span>
          </div>
        </div>
      )}

      {/* Floating Glass Label Tag with Leader Line */}
      {tagPos && tagPos.visible && TagIcon && tagDetails && (
        <div
          style={{
            transform: `translate3d(${tagPos.x}px, ${tagPos.y}px, 0) translate(-50%, -100%)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-20 flex flex-col items-center"
        >
          <div className="gw-glass-3 px-3.5 py-2 flex items-center gap-2.5 whitespace-nowrap">
            <span className="w-7 h-7 rounded-lg bg-[#20E6CF]/15 border border-[#20E6CF]/35 flex items-center justify-center text-[#20E6CF]">
              <TagIcon className="w-4 h-4" />
            </span>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-[#F0F5F4]">
                {NODE_META[tagPos.id].title}
              </p>
              <p className="text-[11px] text-[#20E6CF] tabular-nums mt-0.5">{tagDetails.line1}</p>
              <p className="text-[10px] text-[#F5A623] tabular-nums">{tagDetails.line2}</p>
            </div>
          </div>
          <div className="w-px h-9 bg-gradient-to-b from-[#20E6CF]/80 to-transparent" />
          <div className="w-2 h-2 -mt-1 rounded-full bg-[#20E6CF] shadow-[0_0_10px_#20E6CF]" />
        </div>
      )}
    </div>
  );
});
