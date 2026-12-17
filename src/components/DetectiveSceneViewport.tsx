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

  useEffect(() => {
    scannedRef.current = scannedIds;
  }, [scannedIds]);

  useEffect(() => {
    focusedRef.current = focusedEvidenceId;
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
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050810);
    scene.fog = new THREE.FogExp2(0x050810, 0.042);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 80);
    camera.position.set(0, 3.6, 6.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.85));
    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.85);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);
    const blueRim = new THREE.DirectionalLight(0x2563eb, 1.25);
    blueRim.position.set(-6, 4, -5);
    scene.add(blueRim);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Architectural Black/White/Blue Forensic Room Diorama
    const floorMat = track(
      new THREE.MeshStandardMaterial({color: 0x0b111e, roughness: 0.35, metalness: 0.45}),
    );
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(11, 8)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(10, 14, 0x2563eb, 0x1e293b);
    grid.position.y = 0.01;
    scene.add(grid);

    const wallMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.65, metalness: 0.35}),
    );
    const trimWhiteMat = track(
      new THREE.MeshStandardMaterial({color: 0xe2e8f0, roughness: 0.25, metalness: 0.5}),
    );
    const blueEmissiveMat = track(
      new THREE.MeshBasicMaterial({color: 0x3b82f6}),
    );

    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(10.5, 4.2, 0.22)), wallMat);
    backWall.position.set(0, 2.1, -3.2);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 4.2, 6.8)), wallMat);
    leftWall.position.set(-5.15, 2.1, 0.1);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 4.2, 6.8)), wallMat);
    rightWall.position.set(5.15, 2.1, 0.1);
    scene.add(rightWall);

    // Architectural ceiling light strip
    const ceilingStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(7.2, 0.08, 0.28)),
      track(new THREE.MeshBasicMaterial({color: 0xf8fafc})),
    );
    ceilingStrip.position.set(0, 3.85, -0.8);
    scene.add(ceilingStrip);

    // Case-specific architectural centerpieces
    if (caseId === 'vault-7') {
      const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(1.05, 1.25, 0.85, 24)), wallMat);
      plinth.position.set(0, 0.42, -1.0);
      scene.add(plinth);
      const vaultRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.95, 0.06, 10, 32)), blueEmissiveMat);
      vaultRing.rotation.x = Math.PI / 2;
      vaultRing.position.set(0, 0.88, -1.0);
      scene.add(vaultRing);
      const safeDoor = new THREE.Mesh(track(new THREE.CylinderGeometry(1.3, 1.3, 0.22, 24)), trimWhiteMat);
      safeDoor.rotation.x = Math.PI / 2;
      safeDoor.position.set(0, 2.0, -3.0);
      scene.add(safeDoor);
    } else if (caseId === 'express-4') {
      const bench = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.65, 1.2)), wallMat);
      bench.position.set(-2.2, 0.32, 0.5);
      scene.add(bench);
      const divider = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 2.6, 0.18)), trimWhiteMat);
      divider.position.set(0.3, 1.3, -2.5);
      scene.add(divider);
      for (const wx of [-2.8, 2.8]) {
        const winFrame = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 1.35, 0.08)), blueEmissiveMat);
        winFrame.position.set(wx, 2.1, -3.05);
        scene.add(winFrame);
      }
    } else if (caseId === 'alchemist-ledger') {
      const vat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.95, 2.6, 20)), trimWhiteMat);
      vat.position.set(-2.2, 1.3, -1.2);
      scene.add(vat);
      const vatGlow = new THREE.Mesh(track(new THREE.TorusGeometry(0.98, 0.05, 8, 24)), blueEmissiveMat);
      vatGlow.rotation.x = Math.PI / 2;
      vatGlow.position.set(-2.2, 1.5, -1.2);
      scene.add(vatGlow);
      const catwalk = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.16, 1.1)), wallMat);
      catwalk.position.set(0.2, 0.12, 1.0);
      scene.add(catwalk);
    } else {
      const consoleDesk = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.85, 1.1)), wallMat);
      consoleDesk.position.set(0, 0.42, 0.25);
      scene.add(consoleDesk);
      const rack = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 2.5, 0.9)), trimWhiteMat);
      rack.position.set(-2.4, 1.25, -0.6);
      scene.add(rack);
      const rackStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 2.1, 0.94)), blueEmissiveMat);
      rackStrip.position.set(-2.4, 1.25, -0.6);
      scene.add(rackStrip);
    }

    // Interactive Clickable Evidence Hotspots
    const interactiveMeshes: THREE.Object3D[] = [];
    const hotspotVisuals = new Map<
      string,
      {
        ring: THREE.Mesh;
        beacon: THREE.Mesh;
        ringMat: THREE.MeshBasicMaterial;
        beaconMat: THREE.MeshStandardMaterial;
        basePos: THREE.Vector3;
      }
    >();

    evidenceNodes.forEach((node) => {
      const [nx, ny, nz] = node.coords;
      const stationGroup = new THREE.Group();
      stationGroup.position.set(nx, 0, nz);
      scene.add(stationGroup);

      // Sleek forensic pedestal / marker
      const ped = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, Math.max(0.2, ny - 0.15), 0.85)), wallMat);
      ped.position.y = Math.max(0.1, (ny - 0.15) / 2);
      stationGroup.add(ped);

      const beaconMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: 0x2563eb,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          metalness: 0.8,
        }),
      );
      const beacon = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), beaconMat);
      beacon.position.set(0, ny + 0.18, 0);
      beacon.userData = {evidenceId: node.id};
      stationGroup.add(beacon);
      interactiveMeshes.push(beacon);

      const ringMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.42, 0.52, 24)), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, ny + 0.02, 0);
      ring.userData = {evidenceId: node.id};
      stationGroup.add(ring);
      interactiveMeshes.push(ring);

      // Invisible generous hit sphere so tapping on mobile is effortless
      const hitSphere = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.68, 8, 8)),
        track(new THREE.MeshBasicMaterial({visible: false})),
      );
      hitSphere.position.set(0, ny + 0.15, 0);
      hitSphere.userData = {evidenceId: node.id};
      stationGroup.add(hitSphere);
      interactiveMeshes.push(hitSphere);

      hotspotVisuals.set(node.id, {
        ring,
        beacon,
        ringMat,
        beaconMat,
        basePos: new THREE.Vector3(nx, ny, nz),
      });
    });

    // Forensic Sweep Light
    const scanSpot = new THREE.SpotLight(0x38bdf8, 4.5, 12, Math.PI / 5, 0.45);
    scanSpot.position.set(0, 4.5, 2.2);
    scene.add(scanSpot);
    scene.add(scanSpot.target);

    // Raycast click / tap selection inside 3D crime scene
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handlePointerDown = (e: PointerEvent) => {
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
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    const clock = new THREE.Clock();
    const camTargetPos = new THREE.Vector3(0, 3.6, 6.2);
    const lookTarget = new THREE.Vector3(0, 1.0, -0.6);
    const curLook = new THREE.Vector3(0, 1.0, -0.6);
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      const focusId = focusedRef.current;
      const focusNode = focusId ? hotspotVisuals.get(focusId) : null;

      if (focusNode) {
        camTargetPos.set(
          focusNode.basePos.x * 0.55,
          Math.max(1.85, focusNode.basePos.y + 1.15),
          focusNode.basePos.z + 2.85,
        );
        lookTarget.copy(focusNode.basePos);
        scanSpot.target.position.copy(focusNode.basePos);
      } else {
        camTargetPos.set(Math.sin(elapsed * 0.28) * 0.55, 3.55, 6.15);
        lookTarget.set(0, 1.0, -0.6);
        scanSpot.target.position.set(Math.sin(elapsed * 0.8) * 2.2, 0.8, -0.5);
      }

      camera.position.lerp(camTargetPos, Math.min(1, delta * 4.5));
      curLook.lerp(lookTarget, Math.min(1, delta * 5.0));
      camera.lookAt(curLook);

      hotspotVisuals.forEach((vis, id) => {
        const scanned = scannedRef.current.includes(id);
        const focused = focusId === id;
        vis.beacon.rotation.y = elapsed * (focused ? 2.8 : 1.4);
        vis.beacon.position.y = vis.basePos.y + 0.2 + Math.sin(elapsed * 3.0) * 0.06;
        vis.ring.scale.setScalar(focused ? 1.35 + Math.sin(elapsed * 5) * 0.1 : 1.0);
        vis.ringMat.color.setHex(scanned ? 0xffffff : focused ? 0x60a5fa : 0x2563eb);
        vis.beaconMat.emissive.setHex(scanned ? 0x60a5fa : 0x2563eb);
        vis.beaconMat.emissiveIntensity = scanned ? 1.15 : 0.7;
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
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.remove();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [caseId, evidenceNodes]);

  return (
    <div className="relative w-full h-56 sm:h-72 rounded-xl overflow-hidden border border-white/15 bg-[#050810]">
      <div ref={mountRef} className="w-full h-full cursor-pointer" />

      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-md bg-black/85 border border-white/15 px-2.5 py-1 text-[11px] font-medium text-blue-300">
          <Eye className="w-3.5 h-3.5" />
          <span>Interactive 3D Scene · Tap Markers to Scan</span>
        </div>

        {focusedEvidenceId && (
          <button
            type="button"
            onClick={onResetCamera}
            className="pointer-events-auto flex items-center gap-1 rounded-md bg-black/85 border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-blue-400 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-blue-400" />
            Room Overview
          </button>
        )}
      </div>

      {/* Quick Focus Evidence Strip */}
      <div className="pointer-events-auto absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap gap-1.5">
        {evidenceNodes.map((node, idx) => {
          const scanned = scannedIds.includes(node.id);
          const focused = focusedEvidenceId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectEvidence(node.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                focused
                  ? 'bg-blue-600 border-blue-300 text-white'
                  : scanned
                    ? 'bg-black/85 border-blue-400/60 text-blue-300'
                    : 'bg-black/85 border-white/15 text-slate-200 hover:border-white/40'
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
