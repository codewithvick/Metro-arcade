import {Eye, RotateCcw} from 'lucide-react';
import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export interface SceneEvidenceNode {
  id: string;
  title: string;
  location: string;
  coords: [number, number, number];
}

interface DetectiveSceneViewportProps {
  caseId: string;
  evidenceNodes: SceneEvidenceNode[];
  scannedIds: string[];
  focusedEvidenceId: string | null;
  onSelectEvidence: (evidenceId: string) => void;
  onResetCamera: () => void;
}

export function DetectiveSceneViewport({
  caseId,
  evidenceNodes,
  scannedIds,
  focusedEvidenceId,
  onSelectEvidence,
  onResetCamera,
}: DetectiveSceneViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const scannedRef = useRef<string[]>(scannedIds);
  const focusedRef = useRef<string | null>(focusedEvidenceId);
  const onSelectRef = useRef(onSelectEvidence);
  const orbitRef = useRef<{yaw: number; pitch: number}>({yaw: 0, pitch: 0.4});

  useEffect(() => {
    scannedRef.current = scannedIds;
  }, [scannedIds]);

  useEffect(() => {
    focusedRef.current = focusedEvidenceId;
    if (!focusedEvidenceId) {
      orbitRef.current = {yaw: 0, pitch: 0.4};
    }
  }, [focusedEvidenceId]);

  useEffect(() => {
    onSelectRef.current = onSelectEvidence;
  }, [onSelectEvidence]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex =
      caseId === 'express-4'
        ? 0x1e1b2e
        : caseId === 'alchemist-ledger'
          ? 0x1c1917
          : caseId === 'signal-ghost'
            ? 0x172033
            : 0x182235;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.028);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 80);
    camera.position.set(0, 3.6, 6.4);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x475569, 1.25));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.05);
    keyLight.position.set(4.5, 8.5, 6.5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    fillLight.position.set(-5.5, 4.5, 4.0);
    scene.add(fillLight);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const makeCanvasTex = (
      w: number,
      h: number,
      draw: (ctx: CanvasRenderingContext2D) => void,
      repeatX = 1,
      repeatY = 1,
    ) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      draw(ctx);
      const tex = track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      return tex;
    };

    // Room floor & wall materials tailored per realistic crime scene
    const tileFloorTex = makeCanvasTex(
      256,
      256,
      (ctx) => {
        if (caseId === 'express-4') {
          ctx.fillStyle = '#5c3a21';
          ctx.fillRect(0, 0, 256, 256);
          for (let y = 0; y < 256; y += 32) {
            ctx.fillStyle = y % 64 === 0 ? '#6e472b' : '#52331c';
            ctx.fillRect(0, y, 256, 30);
            ctx.fillStyle = '#3b2210';
            ctx.fillRect(0, y + 30, 256, 2);
          }
        } else if (caseId === 'alchemist-ledger') {
          ctx.fillStyle = '#44403c';
          ctx.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 600; i++) {
            const x = (i * 59) % 256;
            const y = (i * 113) % 256;
            ctx.fillStyle = i % 2 === 0 ? '#57534e' : '#3a3532';
            ctx.fillRect(x, y, 4, 4);
          }
          ctx.fillStyle = '#eab308';
          ctx.fillRect(0, 240, 256, 16);
        } else if (caseId === 'signal-ghost') {
          ctx.fillStyle = '#784c2a';
          ctx.fillRect(0, 0, 256, 256);
          for (let y = 0; y < 256; y += 24) {
            ctx.fillStyle = y % 48 === 0 ? '#8c5a34' : '#6b4223';
            ctx.fillRect(0, y, 256, 22);
          }
        } else {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(0, 0, 256, 256);
          for (let y = 0; y < 256; y += 64) {
            for (let x = 0; x < 256; x += 64) {
              ctx.fillStyle = (x + y) % 128 === 0 ? '#94a3b8' : '#7c8ea3';
              ctx.fillRect(x + 2, y + 2, 60, 60);
            }
          }
        }
      },
      4,
      3,
    );

    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: tileFloorTex,
        roughness: caseId === 'vault-7' ? 0.28 : 0.55,
        metalness: caseId === 'vault-7' ? 0.25 : 0.1,
      }),
    );
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(11.4, 8.2)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const wallColor =
      caseId === 'express-4'
        ? 0x7f1d1d
        : caseId === 'alchemist-ledger'
          ? 0x57534e
          : caseId === 'signal-ghost'
            ? 0x334155
            : 0x475569;
    const wallMat = track(
      new THREE.MeshStandardMaterial({color: wallColor, roughness: 0.68, metalness: 0.18}),
    );
    const steelMat = track(
      new THREE.MeshStandardMaterial({color: 0xcbd5e1, roughness: 0.26, metalness: 0.78}),
    );
    const darkMetalMat = track(
      new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.42, metalness: 0.65}),
    );
    const brassMat = track(
      new THREE.MeshStandardMaterial({color: 0xd97706, roughness: 0.25, metalness: 0.85}),
    );
    const woodMat = track(
      new THREE.MeshStandardMaterial({color: 0x6b3e26, roughness: 0.5, metalness: 0.08}),
    );
    const crimsonVelvetMat = track(
      new THREE.MeshStandardMaterial({color: 0xb91c1c, roughness: 0.82, metalness: 0.05}),
    );
    const creamMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.3, metalness: 0.08}),
    );

    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(11.2, 4.4, 0.24)), wallMat);
    backWall.position.set(0, 2.2, -3.3);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 4.4, 7.2)), wallMat);
    leftWall.position.set(-5.5, 2.2, 0.2);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 4.4, 7.2)), wallMat);
    rightWall.position.set(5.5, 2.2, 0.2);
    scene.add(rightWall);

    // Baseboard trim
    const baseboardMat = caseId === 'express-4' ? woodMat : darkMetalMat;
    const backBase = new THREE.Mesh(track(new THREE.BoxGeometry(11.0, 0.22, 0.08)), baseboardMat);
    backBase.position.set(0, 0.11, -3.16);
    scene.add(backBase);

    // Overhead warm studio light fixtures
    for (const lx of [-2.4, 2.4]) {
      const fixture = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, 0.1, 0.35)),
        track(new THREE.MeshBasicMaterial({color: 0xfef3c7})),
      );
      fixture.position.set(lx, 4.1, -0.8);
      scene.add(fixture);
    }

    // Track animated sub-meshes (like fan blades or subtle LED indicators)
    let ventFan: THREE.Group | null = null;
    const pulsingGlows: Array<{mat: THREE.MeshBasicMaterial; phase: number}> = [];

    // Helper to register clickable 3D prop assemblies and subtle ground rings
    const interactiveMeshes: THREE.Object3D[] = [];
    const hotspotVisuals = new Map<
      string,
      {
        ring: THREE.Mesh;
        ringMat: THREE.MeshBasicMaterial;
        basePos: THREE.Vector3;
      }
    >();

    const registerEvidenceProp = (node: SceneEvidenceNode, propGroup: THREE.Group) => {
      scene.add(propGroup);
      propGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData = {evidenceId: node.id};
          interactiveMeshes.push(child);
        }
      });

      const [nx, ny, nz] = node.coords;
      const ringMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        }),
      );
      const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.55, 0.68, 32)), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(nx, 0.03, nz);
      ring.userData = {evidenceId: node.id};
      scene.add(ring);
      interactiveMeshes.push(ring);

      // Generous invisible tap target around the prop
      const hitSphere = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.95, 10, 10)),
        track(new THREE.MeshBasicMaterial({visible: false})),
      );
      hitSphere.position.set(nx, Math.max(0.65, ny), nz);
      hitSphere.userData = {evidenceId: node.id};
      scene.add(hitSphere);
      interactiveMeshes.push(hitSphere);

      hotspotVisuals.set(node.id, {
        ring,
        ringMat,
        basePos: new THREE.Vector3(nx, ny, nz),
      });
    };

    const nodeById = (id: string): SceneEvidenceNode | undefined =>
      evidenceNodes.find((n) => n.id === id);

    // =========================================================================
    // CASE 01: THE VAULT 7 BLACKOUT — Bank Vault Chamber
    // =========================================================================
    if (caseId === 'vault-7') {
      // Wall security stripe
      const stripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(11.0, 0.14, 0.06)),
        track(new THREE.MeshBasicMaterial({color: 0x2563eb})),
      );
      stripe.position.set(0, 1.45, -3.16);
      scene.add(stripe);

      // Massive Circular Bank Vault Door on Back Wall
      const vaultDoor = new THREE.Group();
      vaultDoor.position.set(0, 2.0, -3.02);
      const frameRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.52, 0.14, 14, 36)), darkMetalMat);
      vaultDoor.add(frameRing);
      const doorDisc = new THREE.Mesh(track(new THREE.CylinderGeometry(1.42, 1.42, 0.24, 32)), steelMat);
      doorDisc.rotation.x = Math.PI / 2;
      vaultDoor.add(doorDisc);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const bolt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8)), brassMat);
        bolt.rotation.z = a;
        bolt.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
        vaultDoor.add(bolt);
      }
      const wheelHub = new THREE.Mesh(track(new THREE.TorusGeometry(0.45, 0.05, 8, 24)), brassMat);
      wheelHub.position.z = 0.22;
      vaultDoor.add(wheelHub);
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.05, 0.05)), brassMat);
        spoke.rotation.z = (i * Math.PI) / 4;
        spoke.position.z = 0.22;
        vaultDoor.add(spoke);
      }
      scene.add(vaultDoor);

      // Central Shattered Containment Pedestal (Empty Stabilizer Core)
      const pedBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.85, 1.05, 0.72, 24)), darkMetalMat);
      pedBase.position.set(0, 0.36, -0.45);
      scene.add(pedBase);
      const pedCollar = new THREE.Mesh(track(new THREE.TorusGeometry(0.75, 0.06, 10, 28)), brassMat);
      pedCollar.rotation.x = Math.PI / 2;
      pedCollar.position.set(0, 0.74, -0.45);
      scene.add(pedCollar);
      const coreGlow = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 18)),
        track(new THREE.MeshBasicMaterial({color: 0x38bdf8})),
      );
      coreGlow.position.set(0, 0.75, -0.45);
      scene.add(coreGlow);

      const glassMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xbae6fd,
          roughness: 0.1,
          metalness: 0.1,
          transparent: true,
          opacity: 0.48,
        }),
      );
      // Broken glass cylinder rim + scattered shards on floor
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.32, 3)), glassMat);
        shard.position.set(Math.cos(ang) * 0.68, 0.86, -0.45 + Math.sin(ang) * 0.68);
        shard.rotation.set(0.25, ang, 0.15);
        scene.add(shard);
      }

      // PROP 1: West Relay Terminal Desk + Glow Monitor + Keycard Scanner (ev-badge)
      const badgeNode = nodeById('ev-badge');
      if (badgeNode) {
        const g = new THREE.Group();
        const [nx, , nz] = badgeNode.coords;
        const desk = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.78, 0.9)), darkMetalMat);
        desk.position.set(nx, 0.39, nz);
        g.add(desk);
        const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 0.06, 0.96)), steelMat);
        deskTop.position.set(nx, 0.81, nz);
        g.add(deskTop);
        const monitorCase = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.56, 0.08)), darkMetalMat);
        monitorCase.position.set(nx - 0.1, 1.15, nz - 0.2);
        monitorCase.rotation.y = 0.28;
        g.add(monitorCase);
        const screenMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
        pulsingGlows.push({mat: screenMat, phase: 0});
        const screen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.74, 0.44)), screenMat);
        screen.position.set(nx - 0.08, 1.15, nz - 0.15);
        screen.rotation.y = 0.28;
        g.add(screen);
        const keyboard = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.03, 0.22)), creamMat);
        keyboard.position.set(nx - 0.12, 0.86, nz + 0.12);
        keyboard.rotation.y = 0.28;
        g.add(keyboard);
        // Keycard scanner + glowing cloned badge #409
        const reader = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.08, 0.32)), darkMetalMat);
        reader.position.set(nx + 0.45, 0.88, nz + 0.1);
        g.add(reader);
        const card = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.16, 0.015, 0.24)),
          track(new THREE.MeshStandardMaterial({color: 0xfacc15, roughness: 0.3, metalness: 0.3})),
        );
        card.position.set(nx + 0.45, 0.93, nz + 0.1);
        card.rotation.y = -0.2;
        g.add(card);
        registerEvidenceProp(badgeNode, g);
      }

      // PROP 2: Open Electrical Breaker Housing + Scorched Brass Cuff Thread (ev-glove)
      const gloveNode = nodeById('ev-glove');
      if (gloveNode) {
        const g = new THREE.Group();
        const [nx, , nz] = gloveNode.coords;
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 1.6, 0.35)), darkMetalMat);
        post.position.set(nx, 0.8, nz - 0.18);
        g.add(post);
        const boxBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 1.05, 0.42)), steelMat);
        boxBody.position.set(nx, 1.15, nz);
        boxBody.rotation.y = -0.35;
        g.add(boxBody);
        // Hinged open door
        const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.88, 0.98, 0.05)), darkMetalMat);
        door.position.set(nx - 0.56, 1.15, nz + 0.46);
        door.rotation.y = 0.72;
        g.add(door);
        // Internal copper bus bars + red/blue breakers
        for (const bx of [-0.2, 0, 0.2]) {
          const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.65, 0.06)), brassMat);
          bar.position.set(nx + bx * 0.9, 1.16, nz + 0.2);
          bar.rotation.y = -0.35;
          g.add(bar);
        }
        const arcScorch = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.18, 12)),
          track(new THREE.MeshBasicMaterial({color: 0xf97316})),
        );
        arcScorch.position.set(nx + 0.12, 1.02, nz + 0.22);
        arcScorch.rotation.y = -0.35;
        g.add(arcScorch);
        // Gold-copper frayed thread caught on latch
        const thread = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.09, 0.02, 6, 12)),
          brassMat,
        );
        thread.position.set(nx + 0.32, 1.15, nz + 0.26);
        g.add(thread);
        registerEvidenceProp(gloveNode, g);
      }

      // PROP 3: Upper Cooling Shaft + Open Grille + Fan + Maintenance Ladder + Footprints (ev-vent)
      const ventNode = nodeById('ev-vent');
      if (ventNode) {
        const g = new THREE.Group();
        const [nx, ny, nz] = ventNode.coords;
        // Ceiling/wall duct housing
        const ductFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.95, 0.65)), darkMetalMat);
        ductFrame.position.set(nx, ny + 0.72, nz - 0.85);
        g.add(ductFrame);
        const shaftOpening = new THREE.Mesh(
          track(new THREE.PlaneGeometry(1.12, 0.68)),
          track(new THREE.MeshBasicMaterial({color: 0x0f172a})),
        );
        shaftOpening.position.set(nx, ny + 0.72, nz - 0.51);
        g.add(shaftOpening);
        // Spinning fan inside shaft
        ventFan = new THREE.Group();
        ventFan.position.set(nx, ny + 0.72, nz - 0.56);
        for (let b = 0; b < 4; b++) {
          const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.11, 0.02)), steelMat);
          blade.rotation.z = (b * Math.PI) / 4;
          ventFan.add(blade);
        }
        g.add(ventFan);
        // Hanging open metal louver grille
        const openGrille = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.62, 0.04)), steelMat);
        openGrille.position.set(nx, ny + 0.25, nz - 0.34);
        openGrille.rotation.x = 0.78;
        g.add(openGrille);
        // Steel maintenance ladder below
        for (const rx of [-0.34, 0.34]) {
          const rail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 8)), steelMat);
          rail.position.set(nx + rx, 1.15, nz + 0.05);
          rail.rotation.x = -0.18;
          g.add(rail);
        }
        for (let r = 0; r < 6; r++) {
          const rung = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8)), steelMat);
          rung.rotation.z = Math.PI / 2;
          rung.position.set(nx, 0.35 + r * 0.36, nz + 0.2 - r * 0.06);
          g.add(rung);
        }
        // Dusty footprints on floor right below
        const printMat = track(new THREE.MeshBasicMaterial({color: 0xe2e8f0}));
        for (let p = 0; p < 3; p++) {
          const fp = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.015, 0.32)), printMat);
          fp.position.set(nx + (p % 2 === 0 ? -0.16 : 0.16), 0.02, nz + 0.65 + p * 0.35);
          g.add(fp);
        }
        registerEvidenceProp(ventNode, g);
      }
    }

    // =========================================================================
    // CASE 02: MIDNIGHT ON EXPRESS CAR 4 — First-Class Metro Car
    // =========================================================================
    else if (caseId === 'express-4') {
      // Brass-framed night windows along back wall
      for (const wx of [-2.8, 2.8]) {
        const frame = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.5, 0.12)), brassMat);
        frame.position.set(wx, 2.25, -3.14);
        scene.add(frame);
        const nightPane = new THREE.Mesh(
          track(new THREE.PlaneGeometry(2.36, 1.26)),
          track(new THREE.MeshBasicMaterial({color: 0x0f172a})),
        );
        nightPane.position.set(wx, 2.25, -3.07);
        scene.add(nightPane);
        for (let l = 0; l < 4; l++) {
          const streak = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.45, 0.05, 0.01)),
            track(new THREE.MeshBasicMaterial({color: l % 2 === 0 ? 0xfbbf24 : 0x38bdf8})),
          );
          streak.position.set(wx - 0.7 + l * 0.45, 1.9 + (l % 2) * 0.45, -3.06);
          scene.add(streak);
        }
      }

      // Two crimson velvet banquette booths
      for (const bx of [-3.4, -0.95]) {
        const seat = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.52, 1.35)), crimsonVelvetMat);
        seat.position.set(bx, 0.26, 0.5);
        scene.add(seat);
        const back = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 1.15, 1.35)), crimsonVelvetMat);
        back.position.set(bx + (bx < -2 ? -0.45 : 0.45), 0.78, 0.5);
        scene.add(back);
      }

      // PROP 1: Mercer's Walnut Table + Banker's Lamp + Porcelain Espresso Cup (ev-cup)
      const cupNode = nodeById('ev-cup');
      if (cupNode) {
        const g = new THREE.Group();
        const [nx, , nz] = cupNode.coords;
        const ped = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.28, 0.78, 14)), brassMat);
        ped.position.set(nx, 0.39, nz);
        g.add(ped);
        const tableTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.08, 1.15)), woodMat);
        tableTop.position.set(nx, 0.8, nz);
        g.add(tableTop);
        // Brass lamp with green shade
        const lampStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.09, 0.42, 10)), brassMat);
        lampStem.position.set(nx - 0.32, 1.04, nz - 0.25);
        g.add(lampStem);
        const shade = new THREE.Mesh(
          track(new THREE.ConeGeometry(0.22, 0.18, 14)),
          track(new THREE.MeshStandardMaterial({color: 0x059669, roughness: 0.25, metalness: 0.2})),
        );
        shade.position.set(nx - 0.32, 1.24, nz - 0.25);
        g.add(shade);
        // Porcelain cup + saucer + spilled espresso
        const saucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.13, 0.03, 18)), creamMat);
        saucer.position.set(nx + 0.14, 0.855, nz + 0.12);
        g.add(saucer);
        const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 18)), creamMat);
        cup.position.set(nx + 0.14, 0.94, nz + 0.12);
        g.add(cup);
        const coffee = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.09, 14)),
          track(new THREE.MeshBasicMaterial({color: 0x3f2312})),
        );
        coffee.rotation.x = -Math.PI / 2;
        coffee.position.set(nx + 0.14, 1.022, nz + 0.12);
        g.add(coffee);
        registerEvidenceProp(cupNode, g);
      }

      // PROP 2: Cabin Threshold Sliding Door + Brass Podium + Punched Ticket Stub (ev-ticket)
      const ticketNode = nodeById('ev-ticket');
      if (ticketNode) {
        const g = new THREE.Group();
        const [nx, , nz] = ticketNode.coords;
        const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 2.75, 0.18)), woodMat);
        doorFrame.position.set(nx, 1.38, nz - 0.65);
        g.add(doorFrame);
        const doorGlass = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.95, 1.6, 0.06)),
          track(new THREE.MeshStandardMaterial({color: 0xbae6fd, transparent: true, opacity: 0.4})),
        );
        doorGlass.position.set(nx, 1.65, nz - 0.62);
        g.add(doorGlass);
        const podium = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.35, 1.05, 16)), brassMat);
        podium.position.set(nx, 0.52, nz);
        g.add(podium);
        const ticket = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.02, 0.18)), creamMat);
        ticket.position.set(nx - 0.05, 1.06, nz + 0.04);
        ticket.rotation.y = 0.35;
        g.add(ticket);
        const inkSmear = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.05, 10)),
          track(new THREE.MeshBasicMaterial({color: 0x1d4ed8})),
        );
        inkSmear.rotation.x = -Math.PI / 2;
        inkSmear.position.set(nx - 0.02, 1.072, nz + 0.04);
        g.add(inkSmear);
        registerEvidenceProp(ticketNode, g);
      }

      // PROP 3: Waste Chute Cabinet + Torn Envelope + Transit Blueprint (ev-cipher)
      const cipherNode = nodeById('ev-cipher');
      if (cipherNode) {
        const g = new THREE.Group();
        const [nx, , nz] = cipherNode.coords;
        const chute = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 1.15, 0.85)), steelMat);
        chute.position.set(nx, 0.575, nz);
        g.add(chute);
        const chuteFlap = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.36, 0.06)), darkMetalMat);
        chuteFlap.position.set(nx, 0.82, nz + 0.44);
        chuteFlap.rotation.x = -0.35;
        g.add(chuteFlap);
        const envelope = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.42, 0.02, 0.28)),
          track(new THREE.MeshStandardMaterial({color: 0xd97706, roughness: 0.7})),
        );
        envelope.position.set(nx - 0.12, 1.16, nz);
        envelope.rotation.y = -0.25;
        g.add(envelope);
        const blueprint = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 12)),
          track(new THREE.MeshStandardMaterial({color: 0x2563eb, roughness: 0.4})),
        );
        blueprint.rotation.z = Math.PI / 2;
        blueprint.rotation.y = 0.4;
        blueprint.position.set(nx + 0.2, 1.2, nz + 0.08);
        g.add(blueprint);
        registerEvidenceProp(cipherNode, g);
      }
    }

    // =========================================================================
    // CASE 03: THE ALCHEMIST'S LEDGER — Industrial Chemical Forge Lab
    // =========================================================================
    else if (caseId === 'alchemist-ledger') {
      // Copper Distillation Vat + Sight Glass + Overhead Piping
      const copperMat = track(
        new THREE.MeshStandardMaterial({color: 0xb45309, roughness: 0.32, metalness: 0.78}),
      );
      const vat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.95, 2.7, 24)), copperMat);
      vat.position.set(-2.5, 1.35, -1.65);
      scene.add(vat);
      const vatDome = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.95, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
        copperMat,
      );
      vatDome.position.set(-2.5, 2.7, -1.65);
      scene.add(vatDome);
      const fluidGlass = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 12)),
        track(new THREE.MeshBasicMaterial({color: 0x10b981})),
      );
      fluidGlass.position.set(-1.62, 1.45, -1.2);
      scene.add(fluidGlass);

      // Overhead brass pipe bridge
      const pipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 6.2, 12)), brassMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, 3.25, -1.65);
      scene.add(pipe);

      // PROP 1: Shattered Red Pressure Valve Manifold (ev-valve)
      const valveNode = nodeById('ev-valve');
      if (valveNode) {
        const g = new THREE.Group();
        const [nx, , nz] = valveNode.coords;
        const pipeStand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 1.35, 12)), darkMetalMat);
        pipeStand.position.set(nx, 0.675, nz);
        g.add(pipeStand);
        const tee = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.32, 0.32)), brassMat);
        tee.position.set(nx, 1.25, nz);
        g.add(tee);
        const redMat = track(
          new THREE.MeshStandardMaterial({color: 0xdc2626, roughness: 0.35, metalness: 0.45}),
        );
        const wheelRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.05, 8, 20)), redMat);
        wheelRim.position.set(nx + 0.15, 1.35, nz + 0.25);
        wheelRim.rotation.set(0.4, 0.2, 0.5);
        g.add(wheelRim);
        for (let i = 0; i < 3; i++) {
          const sp = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.04, 0.04)), redMat);
          sp.position.copy(wheelRim.position);
          sp.rotation.copy(wheelRim.rotation);
          sp.rotateZ((i * Math.PI) / 3);
          g.add(sp);
        }
        registerEvidenceProp(valveNode, g);
      }

      // PROP 2: Steel Catwalk + Steps + Luminescent Cyan Boot Prints (ev-boot)
      const bootNode = nodeById('ev-boot');
      if (bootNode) {
        const g = new THREE.Group();
        const [nx, , nz] = bootNode.coords;
        const catwalkDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.14, 1.15)), darkMetalMat);
        catwalkDeck.position.set(nx, 0.35, nz);
        g.add(catwalkDeck);
        for (let st = 0; st < 3; st++) {
          const step = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.1, 0.38)), steelMat);
          step.position.set(nx - 1.55 + st * 0.28, 0.1 + st * 0.12, nz + 0.55 - st * 0.22);
          g.add(step);
        }
        // 5 glowing cyan coolant boot footprints
        const glowBootMat = track(new THREE.MeshBasicMaterial({color: 0x22d3ee}));
        pulsingGlows.push({mat: glowBootMat, phase: 1.2});
        for (let p = 0; p < 5; p++) {
          const print = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.025, 0.3)), glowBootMat);
          print.position.set(nx - 0.8 + p * 0.42, 0.43, nz + (p % 2 === 0 ? -0.18 : 0.18));
          print.rotation.y = Math.PI / 2 - 0.12;
          g.add(print);
        }
        registerEvidenceProp(bootNode, g);
      }

      // PROP 3: Cast-Iron Furnace + Glowing Embers + Charred Ledger Binder (ev-ledger)
      const ledgerNode = nodeById('ev-ledger');
      if (ledgerNode) {
        const g = new THREE.Group();
        const [nx, , nz] = ledgerNode.coords;
        const brickMat = track(
          new THREE.MeshStandardMaterial({color: 0x7c2d12, roughness: 0.85, metalness: 0.05}),
        );
        const furnace = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 1.85, 1.1)), brickMat);
        furnace.position.set(nx + 0.25, 0.925, nz - 0.65);
        g.add(furnace);
        const emberHearth = new THREE.Mesh(
          track(new THREE.PlaneGeometry(0.7, 0.48)),
          track(new THREE.MeshBasicMaterial({color: 0xf97316})),
        );
        emberHearth.position.set(nx + 0.25, 0.72, nz - 0.09);
        g.add(emberHearth);
        const desk = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.85, 0.78)), darkMetalMat);
        desk.position.set(nx - 0.25, 0.425, nz + 0.25);
        g.add(desk);
        const charredBinder = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.48, 0.06, 0.36)),
          track(new THREE.MeshStandardMaterial({color: 0x1c1917, roughness: 0.9})),
        );
        charredBinder.position.set(nx - 0.25, 0.88, nz + 0.25);
        charredBinder.rotation.y = -0.25;
        g.add(charredBinder);
        const survivingPage = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.02, 0.3)), creamMat);
        survivingPage.position.set(nx - 0.14, 0.915, nz + 0.25);
        survivingPage.rotation.y = -0.25;
        g.add(survivingPage);
        registerEvidenceProp(ledgerNode, g);
      }
    }

    // =========================================================================
    // CASE 04: SIGNAL GHOST — Broadcast Studio Booth
    // =========================================================================
    else {
      // Studio Observation Window + ON AIR Red Marquee
      const obsFrame = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.85, 0.14)), darkMetalMat);
      obsFrame.position.set(0, 2.25, -3.14);
      scene.add(obsFrame);
      const obsGlass = new THREE.Mesh(
        track(new THREE.PlaneGeometry(4.1, 1.55)),
        track(new THREE.MeshStandardMaterial({color: 0x93c5fd, transparent: true, opacity: 0.32})),
      );
      obsGlass.position.set(0, 2.25, -3.06);
      scene.add(obsGlass);
      const onAirBox = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.15, 0.34, 0.14)),
        track(new THREE.MeshBasicMaterial({color: 0xef4444})),
      );
      onAirBox.position.set(0, 3.42, -3.06);
      scene.add(onAirBox);

      // PROP 1: 19-Inch Server/Audio Rack Bay + Coiled XLR Patch Bridge (ev-patch)
      const patchNode = nodeById('ev-patch');
      if (patchNode) {
        const g = new THREE.Group();
        const [nx, , nz] = patchNode.coords;
        const rack = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 2.35, 0.9)), darkMetalMat);
        rack.position.set(nx, 1.175, nz);
        rack.rotation.y = 0.3;
        g.add(rack);
        const ledColors = [0x22c55e, 0x38bdf8, 0xf59e0b, 0x22c55e, 0xef4444];
        for (let r = 0; r < 5; r++) {
          const panel = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.28, 0.04)), steelMat);
          panel.position.set(nx + 0.14, 0.52 + r * 0.36, nz + 0.43);
          panel.rotation.y = 0.3;
          g.add(panel);
          const led = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.28, 0.06, 0.02)),
            track(new THREE.MeshBasicMaterial({color: ledColors[r]})),
          );
          led.position.set(nx + 0.14, 0.52 + r * 0.36, nz + 0.46);
          led.rotation.y = 0.3;
          g.add(led);
        }
        // Bright soldered XLR bridge cable loop
        const cable = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.26, 0.035, 8, 20, Math.PI)),
          track(new THREE.MeshStandardMaterial({color: 0x22d3ee, roughness: 0.25, metalness: 0.5})),
        );
        cable.position.set(nx + 0.2, 1.24, nz + 0.48);
        cable.rotation.z = Math.PI;
        cable.rotation.y = 0.3;
        g.add(cable);
        registerEvidenceProp(patchNode, g);
      }

      // PROP 2: Broadcast Mixing Console + Dual EQ Waveform Monitors (ev-audio)
      const audioNode = nodeById('ev-audio');
      if (audioNode) {
        const g = new THREE.Group();
        const [nx, , nz] = audioNode.coords;
        const desk = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.82, 1.05)), woodMat);
        desk.position.set(nx, 0.41, nz);
        g.add(desk);
        const mixer = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.14, 0.72)), darkMetalMat);
        mixer.position.set(nx, 0.88, nz + 0.08);
        mixer.rotation.x = 0.16;
        g.add(mixer);
        for (let k = -3; k <= 3; k++) {
          const knob = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.08, 0.06, 0.16)),
            k % 2 === 0 ? creamMat : brassMat,
          );
          knob.position.set(nx + k * 0.2, 0.96, nz + 0.12);
          g.add(knob);
        }
        for (const mx of [-0.52, 0.52]) {
          const mon = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.48, 0.06)), darkMetalMat);
          mon.position.set(nx + mx, 1.18, nz - 0.32);
          g.add(mon);
          const wave = new THREE.Mesh(
            track(new THREE.PlaneGeometry(0.66, 0.38)),
            track(new THREE.MeshBasicMaterial({color: 0x38bdf8})),
          );
          wave.position.set(nx + mx, 1.18, nz - 0.28);
          g.add(wave);
        }
        registerEvidenceProp(audioNode, g);
      }

      // PROP 3: Roof Access Ladder + Open Hatch + Thermal Flask & Cap (ev-coffee)
      const coffeeNode = nodeById('ev-coffee');
      if (coffeeNode) {
        const g = new THREE.Group();
        const [nx, , nz] = coffeeNode.coords;
        const hatchPlatform = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.14, 1.1)), darkMetalMat);
        hatchPlatform.position.set(nx, 1.48, nz);
        g.add(hatchPlatform);
        for (const rx of [-0.36, 0.36]) {
          const rail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8)), steelMat);
          rail.position.set(nx + rx, 0.75, nz + 0.42);
          g.add(rail);
        }
        for (let r = 0; r < 4; r++) {
          const rung = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8)), steelMat);
          rung.rotation.z = Math.PI / 2;
          rung.position.set(nx, 0.32 + r * 0.35, nz + 0.42);
          g.add(rung);
        }
        const flask = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 16)), steelMat);
        flask.position.set(nx - 0.15, 1.76, nz);
        g.add(flask);
        const cap = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 14)),
          track(new THREE.MeshStandardMaterial({color: 0x2563eb, roughness: 0.3})),
        );
        cap.position.set(nx + 0.22, 1.6, nz + 0.15);
        g.add(cap);
        registerEvidenceProp(coffeeNode, g);
      }
    }

    // Forensic Inspection Light (highlights whichever prop is focused or sweeps smoothly)
    const scanSpot = new THREE.SpotLight(0x7dd3fc, 5.5, 14, Math.PI / 4, 0.4);
    scanSpot.position.set(0, 4.8, 2.8);
    scene.add(scanSpot);
    scene.add(scanSpot.target);

    // Drag to Orbit + Tap Prop to Scan
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragDist = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragDist = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragDist += Math.hypot(dx, dy);
      orbitRef.current.yaw = THREE.MathUtils.clamp(orbitRef.current.yaw - dx * 0.007, -0.95, 0.95);
      orbitRef.current.pitch = THREE.MathUtils.clamp(orbitRef.current.pitch + dy * 0.005, 0.16, 0.82);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (dragDist < 8) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(interactiveMeshes, false);
        if (hits.length > 0) {
          const evId = hits[0].object.userData?.evidenceId as string | undefined;
          if (evId) {
            onSelectRef.current(evId);
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const clock = new THREE.Clock();
    const camTargetPos = new THREE.Vector3(0, 3.6, 6.4);
    const lookTarget = new THREE.Vector3(0, 1.15, -0.8);
    const curLook = new THREE.Vector3(0, 1.15, -0.8);
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      if (ventFan) {
        ventFan.rotation.z = elapsed * 4.5;
      }
      for (const g of pulsingGlows) {
        const bright = 0.78 + Math.sin(elapsed * 3.5 + g.phase) * 0.22;
        g.mat.color.setRGB(bright * 0.25, bright * 0.82, bright);
      }

      const focusId = focusedRef.current;
      const focusNode = focusId ? hotspotVisuals.get(focusId) : null;

      if (focusNode) {
        const orbitDist = 3.05;
        const yaw = orbitRef.current.yaw;
        const pitch = orbitRef.current.pitch;
        camTargetPos.set(
          focusNode.basePos.x + Math.sin(yaw) * orbitDist,
          Math.max(1.25, focusNode.basePos.y + Math.sin(pitch) * 2.15),
          focusNode.basePos.z + Math.cos(yaw) * orbitDist,
        );
        lookTarget.copy(focusNode.basePos);
        scanSpot.target.position.copy(focusNode.basePos);
      } else {
        const radius = 6.95;
        const yaw = orbitRef.current.yaw + Math.sin(elapsed * 0.22) * 0.06;
        const pitch = orbitRef.current.pitch;
        camTargetPos.set(
          Math.sin(yaw) * radius,
          1.2 + Math.sin(pitch) * 5.2,
          -0.6 + Math.cos(yaw) * radius,
        );
        lookTarget.set(0, 1.15, -0.8);
        scanSpot.target.position.set(Math.sin(elapsed * 0.7) * 2.4, 1.0, -0.6);
      }

      camera.position.lerp(camTargetPos, Math.min(1, delta * 5.2));
      curLook.lerp(lookTarget, Math.min(1, delta * 5.6));
      camera.lookAt(curLook);

      hotspotVisuals.forEach((vis, id) => {
        const scanned = scannedRef.current.includes(id);
        const focused = focusId === id;
        const pulse = focused ? 1.2 + Math.sin(elapsed * 5) * 0.08 : 1.0;
        vis.ring.scale.setScalar(pulse);
        vis.ringMat.color.setHex(scanned ? 0x10b981 : focused ? 0xfacc15 : 0x38bdf8);
        vis.ringMat.opacity = focused ? 1.0 : scanned ? 0.85 : 0.72;
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
            else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(tick, 90);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(tick, 90);
        }
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 0);
    else frameId = requestAnimationFrame(tick);

    const onResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.remove();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [caseId, evidenceNodes]);

  return (
    <div className="relative w-full h-64 sm:h-80 overflow-hidden bg-slate-950 select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/15 px-3 py-1.5 text-[11px] font-medium text-violet-100">
          <Eye className="w-3.5 h-3.5 text-violet-300" />
          <span>Drag to orbit · Tap marker to scan</span>
        </div>

        {focusedEvidenceId && (
          <button
            type="button"
            onClick={() => {
              orbitRef.current = {yaw: 0, pitch: 0.4};
              onResetCamera();
            }}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 px-3 py-1.5 text-[11px] font-semibold text-white transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-violet-300" />
            <span>Overview</span>
          </button>
        )}
      </div>

      {/* Quick Focus Evidence Strip */}
      <div className="pointer-events-auto absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5">
        {evidenceNodes.map((node, idx) => {
          const scanned = scannedIds.includes(node.id);
          const focused = focusedEvidenceId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectEvidence(node.id)}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md border transition cursor-pointer ${
                focused
                  ? 'bg-violet-500/85 border-violet-300 text-white shadow-lg shadow-violet-500/25'
                  : scanned
                    ? 'bg-emerald-400/85 border-emerald-200 text-slate-950'
                    : 'bg-slate-950/60 border-white/20 text-slate-100 hover:bg-slate-900/80'
              }`}
            >
              0{idx + 1}. {node.location}
            </button>
          );
        })}
      </div>
    </div>
  );
}
