import * as THREE from 'three';
import { ArenaSpec } from '../types/game';
import { createPitchTexture } from './textures';

export interface TrainingTarget {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  baseY: number;
  baseZ: number;
  radius: number;
  phase: number;
  moving: boolean;
  hitTimer: number;
}

export interface TrainingDummy {
  mesh: THREE.Group;
  position: THREE.Vector3;
  radius: number;
}

export interface BuiltArena {
  group: THREE.Group;
  targets: TrainingTarget[];
  dummies: TrainingDummy[];
  launcherMesh: THREE.Group | null;
  crowdMesh: THREE.InstancedMesh | null;
  disposables: { dispose: () => void }[];
}

export function buildArena(
  spec: ArenaSpec,
  maxAnisotropy = 8,
  isSoftwareGl = false,
): BuiltArena {
  const disposables: { dispose: () => void }[] = [];
  const group = new THREE.Group();
  const targets: TrainingTarget[] = [];
  const dummies: TrainingDummy[] = [];
  let launcherMesh: THREE.Group | null = null;
  let crowdMesh: THREE.InstancedMesh | null = null;

  const { halfLength, halfWidth, goalWidth, goalHeight, goalDepth } = spec;

  // 1. Extended Surround Ground (prevents floating island look)
  const surroundGeo = new THREE.PlaneGeometry(260, 260);
  const surroundColor =
    spec.id === 'futsal'
      ? '#162032'
      : spec.id === 'street'
        ? '#141821'
        : spec.id === 'training'
          ? '#164e2a'
          : '#0f281b';
  const surroundMat = new THREE.MeshStandardMaterial({
    color: surroundColor,
    roughness: spec.id === 'futsal' ? 0.55 : 0.92,
    metalness: 0.05,
  });
  const surroundMesh = new THREE.Mesh(surroundGeo, surroundMat);
  surroundMesh.rotation.x = -Math.PI / 2;
  surroundMesh.position.y = -0.02;
  surroundMesh.receiveShadow = !isSoftwareGl;
  group.add(surroundMesh);
  disposables.push(surroundGeo, surroundMat);

  // 2. Main Pitch Surface (y = 0, sharp procedural texture)
  const pitchTex = createPitchTexture(spec, maxAnisotropy);
  const pitchGeo = new THREE.PlaneGeometry(halfLength * 2, halfWidth * 2);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: spec.id === 'futsal' ? 0.24 : spec.id === 'street' ? 0.78 : 0.85,
    metalness: spec.id === 'futsal' ? 0.08 : 0.02,
  });
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0;
  pitchMesh.receiveShadow = !isSoftwareGl;
  group.add(pitchMesh);
  disposables.push(pitchTex, pitchGeo, pitchMat);

  // 3. Goals (Home defends -X, Away defends +X)
  buildGoal(group, -halfLength, -1, goalWidth, goalHeight, goalDepth, spec.id, '#0ea5e9', disposables, isSoftwareGl);
  buildGoal(group, halfLength, 1, goalWidth, goalHeight, goalDepth, spec.id, '#ef4444', disposables, isSoftwareGl);

  // 4. Perimeter Walls / Rebound Boards (with gap for goals!)
  buildPerimeterWalls(group, spec, disposables, isSoftwareGl);

  // 5. Arena-Specific Architecture & Atmosphere
  if (spec.id === 'training') {
    buildTrainingProps(group, spec, targets, dummies, (m) => {
      launcherMesh = m;
    }, disposables, isSoftwareGl);
  } else if (spec.id === 'futsal') {
    buildFutsalHall(group, spec, disposables);
  } else if (spec.id === 'street') {
    buildStreetRooftop(group, spec, disposables);
  } else if (spec.id === 'stadium') {
    crowdMesh = buildStadiumGrandstands(group, spec, disposables);
  }

  return {
    group,
    targets,
    dummies,
    launcherMesh,
    crowdMesh,
    disposables,
  };
}

function buildGoal(
  parent: THREE.Group,
  goalLineX: number,
  sideSign: -1 | 1,
  goalWidth: number,
  goalHeight: number,
  goalDepth: number,
  arenaId: string,
  teamColor: string,
  disposables: { dispose: () => void }[],
  isSoftwareGl: boolean,
): void {
  const g = new THREE.Group();
  const postRadius = 0.085;
  const halfG = goalWidth / 2;

  const postMat = new THREE.MeshPhysicalMaterial({
    color: arenaId === 'street' ? '#f97316' : '#f8fafc',
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.5,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    emissive: teamColor,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const netMat = new THREE.MeshBasicMaterial({
    color: '#e2e8f0',
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });
  disposables.push(postMat, accentMat, netMat);

  // Front posts
  const postGeo = new THREE.CylinderGeometry(postRadius, postRadius, goalHeight, 14);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(goalLineX, goalHeight / 2, -halfG);
  leftPost.castShadow = !isSoftwareGl;
  g.add(leftPost);

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(goalLineX, goalHeight / 2, halfG);
  rightPost.castShadow = !isSoftwareGl;
  g.add(rightPost);

  // Crossbar
  const barGeo = new THREE.CylinderGeometry(postRadius, postRadius, goalWidth + postRadius * 2, 14);
  const crossbar = new THREE.Mesh(barGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(goalLineX, goalHeight, 0);
  crossbar.castShadow = !isSoftwareGl;
  g.add(crossbar);

  // Back frame & base bar
  const backX = goalLineX + sideSign * goalDepth;
  const backBar = new THREE.Mesh(barGeo, accentMat);
  backBar.rotation.x = Math.PI / 2;
  backBar.position.set(backX, 0.06, 0);
  g.add(backBar);

  const topBackBar = new THREE.Mesh(barGeo, postMat);
  topBackBar.rotation.x = Math.PI / 2;
  topBackBar.position.set(backX, goalHeight * 0.88, 0);
  g.add(topBackBar);

  const sideDepthGeo = new THREE.CylinderGeometry(0.05, 0.05, goalDepth, 10);
  for (const zSide of [-halfG, halfG]) {
    const topArm = new THREE.Mesh(sideDepthGeo, postMat);
    topArm.rotation.z = Math.PI / 2;
    topArm.position.set(goalLineX + sideSign * (goalDepth / 2), goalHeight * 0.94, zSide);
    g.add(topArm);

    const botArm = new THREE.Mesh(sideDepthGeo, accentMat);
    botArm.rotation.z = Math.PI / 2;
    botArm.position.set(goalLineX + sideSign * (goalDepth / 2), 0.06, zSide);
    g.add(botArm);

    const backPost = new THREE.Mesh(postGeo, postMat);
    backPost.scale.y = 0.88;
    backPost.position.set(backX, (goalHeight * 0.88) / 2, zSide);
    g.add(backPost);
  }

  // Goal Net (Back + Sides + Roof)
  const backNetGeo = new THREE.PlaneGeometry(goalWidth, goalHeight * 0.88, 16, 8);
  const backNet = new THREE.Mesh(backNetGeo, netMat);
  backNet.rotation.y = Math.PI / 2;
  backNet.position.set(backX, (goalHeight * 0.88) / 2, 0);
  g.add(backNet);

  const roofNetGeo = new THREE.PlaneGeometry(goalDepth, goalWidth, 6, 14);
  const roofNet = new THREE.Mesh(roofNetGeo, netMat);
  roofNet.rotation.x = Math.PI / 2;
  roofNet.position.set(goalLineX + sideSign * (goalDepth / 2), goalHeight * 0.94, 0);
  g.add(roofNet);

  const sideNetGeo = new THREE.PlaneGeometry(goalDepth, goalHeight * 0.92, 6, 8);
  for (const zSide of [-halfG, halfG]) {
    const sNet = new THREE.Mesh(sideNetGeo, netMat);
    sNet.position.set(goalLineX + sideSign * (goalDepth / 2), (goalHeight * 0.92) / 2, zSide);
    g.add(sNet);
  }

  disposables.push(postGeo, barGeo, sideDepthGeo, backNetGeo, roofNetGeo, sideNetGeo);
  parent.add(g);
}

function buildPerimeterWalls(
  parent: THREE.Group,
  spec: ArenaSpec,
  disposables: { dispose: () => void }[],
  isSoftwareGl: boolean,
): void {
  const { halfLength, halfWidth, goalWidth, wallHeight, id } = spec;
  const wallThick = 0.25;
  const halfG = goalWidth / 2;

  const baseMat = new THREE.MeshStandardMaterial({
    color: id === 'futsal' ? '#0f172a' : id === 'street' ? '#1e293b' : '#1e293b',
    roughness: 0.55,
    metalness: 0.35,
  });
  const topTrimMat = new THREE.MeshStandardMaterial({
    color: id === 'street' ? '#22d3ee' : id === 'futsal' ? '#38bdf8' : id === 'stadium' ? '#facc15' : '#94a3b8',
    emissive: id === 'street' ? '#06b6d4' : id === 'futsal' ? '#0284c7' : '#000000',
    emissiveIntensity: id === 'street' ? 0.85 : id === 'futsal' ? 0.45 : 0,
    roughness: 0.3,
    metalness: 0.6,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: id === 'street' ? 0.22 : 0.28,
    roughness: 0.15,
    metalness: 0.1,
    depthWrite: false,
  });
  disposables.push(baseMat, topTrimMat, glassMat);

  const addWallSeg = (x: number, z: number, lenX: number, lenZ: number, h: number) => {
    const lowerH = Math.min(0.65, h * 0.55);
    const lowerGeo = new THREE.BoxGeometry(lenX, lowerH, lenZ);
    const lower = new THREE.Mesh(lowerGeo, baseMat);
    lower.position.set(x, lowerH / 2, z);
    lower.castShadow = !isSoftwareGl;
    lower.receiveShadow = !isSoftwareGl;
    parent.add(lower);
    disposables.push(lowerGeo);

    if (h > lowerH + 0.1) {
      const upperH = h - lowerH;
      const upperGeo = new THREE.BoxGeometry(lenX * 0.99, upperH, lenZ * 0.99);
      const upper = new THREE.Mesh(upperGeo, glassMat);
      upper.position.set(x, lowerH + upperH / 2, z);
      parent.add(upper);
      disposables.push(upperGeo);
    }

    const railGeo = new THREE.BoxGeometry(lenX + 0.04, 0.08, lenZ + 0.04);
    const rail = new THREE.Mesh(railGeo, topTrimMat);
    rail.position.set(x, h, z);
    parent.add(rail);
    disposables.push(railGeo);
  };

  // Side walls (Z = ±halfWidth)
  addWallSeg(0, -halfWidth - wallThick / 2, halfLength * 2 + wallThick * 2, wallThick, wallHeight);
  addWallSeg(0, halfWidth + wallThick / 2, halfLength * 2 + wallThick * 2, wallThick, wallHeight);

  // End wall segments flanking each goal
  const endSegLen = halfWidth - halfG;
  const endCenterZ = halfG + endSegLen / 2;
  for (const xSide of [-halfLength - wallThick / 2, halfLength + wallThick / 2]) {
    addWallSeg(xSide, -endCenterZ, wallThick, endSegLen, wallHeight);
    addWallSeg(xSide, endCenterZ, wallThick, endSegLen, wallHeight);
  }
}

function buildTrainingProps(
  parent: THREE.Group,
  spec: ArenaSpec,
  targets: TrainingTarget[],
  dummies: TrainingDummy[],
  setLauncher: (m: THREE.Group) => void,
  disposables: { dispose: () => void }[],
  isSoftwareGl: boolean,
): void {
  // Instanced stylized pine trees around the sunny training ground perimeter
  const treeCount = 36;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.2, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 });
  const crownGeo = new THREE.ConeGeometry(1.75, 4.4, 9);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#1b6b3a', roughness: 0.8 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const rx = spec.halfLength + 12 + (i % 3) * 5;
    const rz = spec.halfWidth + 10 + ((i * 7) % 4) * 4;
    const tx = Math.cos(angle) * rx;
    const tz = Math.sin(angle) * rz;
    const sc = 0.85 + ((i * 13) % 10) * 0.03;

    dummy.position.set(tx, 1.1 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.6 * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.38 + ((i % 5) - 2) * 0.015, 0.56, 0.28 + (i % 3) * 0.04);
    crowns.setColorAt(i, tint);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  parent.add(trunks, crowns);
  disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);

  // Target Rings inside the Away Goal (+X)
  const targetDefs = [
    { id: 1, z: -2.1, y: 1.75, r: 0.56, moving: false },
    { id: 2, z: 2.1, y: 1.75, r: 0.56, moving: false },
    { id: 3, z: 0, y: 1.25, r: 0.65, moving: true },
  ];
  const outerGeo = new THREE.TorusGeometry(1, 0.11, 10, 28);
  const innerGeo = new THREE.CircleGeometry(0.88, 24);
  const outerMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#f59e0b',
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  disposables.push(outerGeo, innerGeo, outerMat, innerMat);

  targetDefs.forEach((td, idx) => {
    const tg = new THREE.Group();
    const ring = new THREE.Mesh(outerGeo, outerMat);
    ring.rotation.y = Math.PI / 2;
    ring.scale.setScalar(td.r);
    tg.add(ring);

    const bullseye = new THREE.Mesh(innerGeo, innerMat);
    bullseye.rotation.y = Math.PI / 2;
    bullseye.scale.setScalar(td.r);
    tg.add(bullseye);

    const pos = new THREE.Vector3(spec.halfLength + 0.15, td.y, td.z);
    tg.position.copy(pos);
    parent.add(tg);
    targets.push({
      id: td.id,
      mesh: tg,
      position: pos,
      baseY: td.y,
      baseZ: td.z,
      radius: td.r + 0.15,
      phase: idx * 1.4,
      moving: td.moving,
      hitTimer: 0,
    });
  });

  // Dummy defender wall mannequins (for curve/free-kick practice)
  const dummyMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 });
  const torsoGeo = new THREE.CylinderGeometry(0.32, 0.26, 1.15, 14);
  const headGeo = new THREE.SphereGeometry(0.22, 12, 12);
  const standGeo = new THREE.CylinderGeometry(0.45, 0.48, 0.08, 16);
  disposables.push(dummyMat, baseMat, torsoGeo, headGeo, standGeo);

  const dummyPositions = [
    new THREE.Vector3(14, 0, -1.6),
    new THREE.Vector3(14, 0, 0),
    new THREE.Vector3(14, 0, 1.6),
  ];
  dummyPositions.forEach((dp) => {
    const dg = new THREE.Group();
    const stand = new THREE.Mesh(standGeo, baseMat);
    stand.position.y = 0.04;
    const torso = new THREE.Mesh(torsoGeo, dummyMat);
    torso.position.y = 0.65;
    torso.castShadow = !isSoftwareGl;
    const head = new THREE.Mesh(headGeo, dummyMat);
    head.position.y = 1.42;
    head.castShadow = !isSoftwareGl;
    dg.add(stand, torso, head);
    dg.position.copy(dp);
    parent.add(dg);
    dummies.push({ mesh: dg, position: dp.clone(), radius: 0.48 });
  });

  // Ball Launcher Cannon on Sideline
  const lg = new THREE.Group();
  const cartGeo = new THREE.BoxGeometry(1.1, 0.4, 0.9);
  const barrelGeo = new THREE.CylinderGeometry(0.22, 0.26, 1.1, 16);
  const cartMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.4 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.5, roughness: 0.3 });
  const cart = new THREE.Mesh(cartGeo, cartMat);
  cart.position.y = 0.25;
  const barrel = new THREE.Mesh(barrelGeo, barrelMat);
  barrel.rotation.z = Math.PI / 3;
  barrel.position.set(0, 0.65, 0);
  lg.add(cart, barrel);
  lg.position.set(4, 0, -spec.halfWidth - 1.5);
  parent.add(lg);
  setLauncher(lg);
  disposables.push(cartGeo, barrelGeo, cartMat, barrelMat);
}

function buildFutsalHall(
  parent: THREE.Group,
  spec: ArenaSpec,
  disposables: { dispose: () => void }[],
): void {
  const beamMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 });
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const trussGeo = new THREE.BoxGeometry(0.45, 0.6, spec.halfWidth * 2 + 12);
  const panelGeo = new THREE.PlaneGeometry(5.5, 1.4);
  disposables.push(beamMat, lightPanelMat, trussGeo, panelGeo);

  for (let x = -spec.halfLength; x <= spec.halfLength; x += 11) {
    const truss = new THREE.Mesh(trussGeo, beamMat);
    truss.position.set(x, 12.5, 0);
    parent.add(truss);

    for (const z of [-6.5, 6.5]) {
      const panel = new THREE.Mesh(panelGeo, lightPanelMat);
      panel.rotation.x = Math.PI / 2;
      panel.position.set(x, 12.15, z);
      parent.add(panel);
    }
  }

  // Team benches along the far touchline
  const benchGeo = new THREE.BoxGeometry(5.2, 0.55, 0.9);
  const benchMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45 });
  const awayBenchMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });
  const b1 = new THREE.Mesh(benchGeo, benchMat);
  b1.position.set(-7, 0.28, -spec.halfWidth - 2.2);
  const b2 = new THREE.Mesh(benchGeo, awayBenchMat);
  b2.position.set(7, 0.28, -spec.halfWidth - 2.2);
  parent.add(b1, b2);
  disposables.push(benchGeo, benchMat, awayBenchMat);
}

function buildStreetRooftop(
  parent: THREE.Group,
  spec: ArenaSpec,
  disposables: { dispose: () => void }[],
): void {
  // Surrounding city skyline towers at horizon
  const towerCount = 44;
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.7,
    metalness: 0.3,
  });
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let i = 0; i < towerCount; i++) {
    const a = (i / towerCount) * Math.PI * 2;
    const dist = 48 + (i % 4) * 14;
    const h = 14 + ((i * 19) % 32);
    const w = 7 + (i % 5) * 2.5;
    dummy.position.set(Math.cos(a) * dist, h / 2 - 4, Math.sin(a) * dist);
    dummy.scale.set(w, h, w);
    dummy.rotation.y = a;
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);

    c.setHSL(0.6, 0.25, 0.08 + (i % 4) * 0.025);
    towers.setColorAt(i, c);
  }
  towers.instanceMatrix.needsUpdate = true;
  if (towers.instanceColor) towers.instanceColor.needsUpdate = true;
  towers.computeBoundingSphere();
  parent.add(towers);

  // Corner floodlight street poles
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 8.5, 10);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.3 });
  const lampGeo = new THREE.BoxGeometry(1.4, 0.45, 0.4);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  disposables.push(towerGeo, towerMat, poleGeo, poleMat, lampGeo, lampMat);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (spec.halfLength + 1.5);
      const pz = sz * (spec.halfWidth + 1.5);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(px, 4.25, pz);
      parent.add(pole);

      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(px, 8.5, pz);
      lamp.lookAt(0, 0, 0);
      parent.add(lamp);
    }
  }
}

function buildStadiumGrandstands(
  parent: THREE.Group,
  spec: ArenaSpec,
  disposables: { dispose: () => void }[],
): THREE.InstancedMesh {
  const standMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 });
  const tierGeoSide = new THREE.BoxGeometry(spec.halfLength * 2 + 10, 6.5, 8);
  const tierGeoEnd = new THREE.BoxGeometry(8, 6.5, spec.halfWidth * 2 + 4);
  disposables.push(standMat, tierGeoSide, tierGeoEnd);

  for (const sz of [-1, 1]) {
    const s = new THREE.Mesh(tierGeoSide, standMat);
    s.position.set(0, 3.0, sz * (spec.halfWidth + 7.5));
    parent.add(s);
  }
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(tierGeoEnd, standMat);
    e.position.set(sx * (spec.halfLength + 7.5), 3.0, 0);
    parent.add(e);
  }

  // 4 Floodlight Towers
  const mastGeo = new THREE.CylinderGeometry(0.35, 0.55, 22, 10);
  const mastMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.85, roughness: 0.25 });
  const headGeo = new THREE.BoxGeometry(4.2, 2.2, 0.6);
  const headMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  disposables.push(mastGeo, mastMat, headGeo, headMat);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = sx * (spec.halfLength + 10);
      const mz = sz * (spec.halfWidth + 10);
      const mast = new THREE.Mesh(mastGeo, mastMat);
      mast.position.set(mx, 11, mz);
      parent.add(mast);

      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(mx, 22, mz);
      head.lookAt(0, 0, 0);
      parent.add(head);
    }
  }

  // Instanced Crowd Spectators
  const crowdCount = 220;
  const specGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.72, 8);
  const specMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 });
  const crowd = new THREE.InstancedMesh(specGeo, specMat, crowdCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  const palette = ['#0ea5e9', '#ef4444', '#facc15', '#f8fafc', '#22d3ee'];

  for (let i = 0; i < crowdCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2) % 3;
    const t = ((Math.floor(i / 6) / (crowdCount / 6)) - 0.5) * (spec.halfLength * 1.9);
    dummy.position.set(t, 6.6 + row * 0.1, side * (spec.halfWidth + 4.8 + row * 1.8));
    dummy.scale.setScalar(0.9 + (i % 3) * 0.12);
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    c.set(palette[i % palette.length]);
    crowd.setColorAt(i, c);
  }
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  crowd.computeBoundingSphere();
  crowd.frustumCulled = false;
  parent.add(crowd);
  disposables.push(specGeo, specMat);

  return crowd;
}
