import * as THREE from 'three';
import {
  BallStyle,
  GlassesStyle,
  HatStyle,
  PlayerCustomization,
} from '../types/game';
import {
  createBallTexture,
  createCapTopTexture,
  createContactShadowTexture,
  createTeamNameLabel,
} from './textures';

export interface TampinhaRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // Tilts & squashes on jump/slide
  chargeRing: THREE.Mesh;
  aimArrow: THREE.Mesh;
  headbandTails: THREE.Group | null;
  haloMesh: THREE.Mesh | null;
  disposables: { dispose: () => void }[];
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTexture(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

export function buildTampinhaModel(
  custom: PlayerCustomization,
  maxAnisotropy = 8,
  options: { includeGroundGuides?: boolean; isSoftwareGl?: boolean; teamColor?: string; showNameTag?: boolean; isKeeper?: boolean } = {},
): TampinhaRig {
  const disposables: { dispose: () => void }[] = [];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const capRadius = 0.52;
  const capHeight = 0.42;
  const effectivePrimary = options.teamColor ?? custom.primaryColor;
  const effectiveSecondary = options.teamColor ? '#f8fafc' : custom.secondaryColor;

  // 1. Grounded contact shadow (y = 0.015, never Z-fights)
  const shadowGeo = new THREE.PlaneGeometry(1.38, 1.38);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  // 2. Base Rubber Skirt / Cleat Ring (y = 0..0.09)
  const skirtGeo = new THREE.CylinderGeometry(capRadius * 0.98, capRadius * 1.03, 0.09, 32);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.85,
    metalness: 0.1,
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = 0.045;
  skirtMesh.castShadow = !options.isSoftwareGl;
  bodyGroup.add(skirtMesh);
  disposables.push(skirtGeo, skirtMat);

  // 3. Sculpted Tampinha Main Rim Body (LatheGeometry with beveled lip)
  const lathePoints = [
    new THREE.Vector2(capRadius * 0.85, 0.08),
    new THREE.Vector2(capRadius * 0.99, 0.09),
    new THREE.Vector2(capRadius * 1.01, 0.18),
    new THREE.Vector2(capRadius * 0.96, 0.34),
    new THREE.Vector2(capRadius * 0.88, capHeight),
    new THREE.Vector2(0.0, capHeight),
  ];
  const rimGeo = new THREE.LatheGeometry(lathePoints, 40);

  let rimMaterial: THREE.MeshPhysicalMaterial;
  if (custom.capStyle === 'chrome-pro') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? custom.primaryColor,
      metalness: 0.78,
      roughness: 0.16,
      clearcoat: 0.8,
    });
  } else if (custom.capStyle === 'gold-royal') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? '#facc15',
      metalness: 0.82,
      roughness: 0.18,
      clearcoat: 0.85,
    });
  } else if (custom.capStyle === 'carbon-matte') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? '#1e293b',
      metalness: 0.2,
      roughness: 0.68,
    });
  } else if (custom.capStyle === 'neon-tech') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: effectivePrimary,
      emissive: effectivePrimary,
      emissiveIntensity: 0.42,
      metalness: 0.35,
      roughness: 0.25,
      clearcoat: 1.0,
    });
  } else if (custom.capStyle === 'wood-craft') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? '#8b5a2b',
      metalness: 0.05,
      roughness: 0.45,
      clearcoat: 0.55,
    });
  } else if (custom.capStyle === 'emerald-crystal') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? '#10b981',
      metalness: 0.25,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: options.teamColor ?? '#059669',
      emissiveIntensity: 0.16,
    });
  } else if (custom.capStyle === 'obsidian-flame') {
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? '#090d14',
      emissive: '#ea580c',
      emissiveIntensity: 0.24,
      metalness: 0.58,
      roughness: 0.24,
      clearcoat: 0.9,
    });
  } else {
    // bottle-ribbed: painted metallic bottle cap in team/cap color
    rimMaterial = new THREE.MeshPhysicalMaterial({
      color: options.teamColor ?? custom.primaryColor,
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 0.75,
    });
  }

  const rimMesh = new THREE.Mesh(rimGeo, rimMaterial);
  rimMesh.castShadow = !options.isSoftwareGl;
  rimMesh.receiveShadow = !options.isSoftwareGl;
  bodyGroup.add(rimMesh);
  disposables.push(rimGeo, rimMaterial);

  // 3b. Iconic 24 Fluted Crimped Ridges for "Tampinha Frisada" (InstancedMesh)
  if (custom.capStyle === 'bottle-ribbed') {
    const ridgeCount = 24;
    const ridgeGeo = new THREE.CylinderGeometry(0.032, 0.044, 0.24, 6);
    const ridgeMesh = new THREE.InstancedMesh(ridgeGeo, rimMaterial, ridgeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < ridgeCount; i++) {
      const a = (i / ridgeCount) * Math.PI * 2;
      const r = capRadius * 0.99;
      dummy.position.set(Math.sin(a) * r, 0.21, Math.cos(a) * r);
      dummy.rotation.set(0.14, a, 0);
      dummy.updateMatrix();
      ridgeMesh.setMatrixAt(i, dummy.matrix);
    }
    ridgeMesh.instanceMatrix.needsUpdate = true;
    ridgeMesh.computeBoundingSphere();
    bodyGroup.add(ridgeMesh);
    disposables.push(ridgeGeo);
  }

  // 3c. Team Glow / Accent Collar (clearly visible from Pro Camera behind player)
  const accentColor =
    options.teamColor ??
    (custom.capStyle === 'neon-tech'
      ? custom.primaryColor
      : custom.capStyle === 'gold-royal'
        ? '#facc15'
        : custom.rimColor || custom.secondaryColor);
  const collarGeo = new THREE.TorusGeometry(capRadius * 0.96, 0.032, 10, 40);
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: options.teamColor || custom.capStyle === 'neon-tech' ? 0.75 : 0.3,
    roughness: 0.28,
    metalness: 0.45,
  });
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = 0.098;
  bodyGroup.add(collarMesh);
  disposables.push(collarGeo, collarMat);

  // 4. Top Jersey Medallion Plate (displays custom pattern + number oriented for behind-player Pro Camera!)
  const topTex = createCapTopTexture(
    custom.pattern,
    effectivePrimary,
    effectiveSecondary,
    custom.number,
    maxAnisotropy,
  );
  const topGeo = new THREE.CircleGeometry(capRadius * 0.87, 40);
  const topMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.42,
    metalness: 0.12,
  });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.rotation.x = -Math.PI / 2;
  // Rotate so when looking from -Z toward +Z (Pro Camera behind player), number reads upright!
  topMesh.rotation.z = Math.PI;
  topMesh.position.y = capHeight + 0.004;
  topMesh.receiveShadow = !options.isSoftwareGl;
  bodyGroup.add(topMesh);
  disposables.push(topTex, topGeo, topMat);

  // 5. Front Face Brow & Subtle Eyes (on +Z side so direction is always readable)
  const faceGroup = new THREE.Group();
  faceGroup.position.set(0, 0.25, capRadius * 0.92);
  bodyGroup.add(faceGroup);

  const eyeGeo = new THREE.SphereGeometry(0.044, 12, 12);
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 });
  const pupilGeo = new THREE.SphereGeometry(0.024, 10, 10);
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.15 });

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.13, 0.015, 0.03);
    eye.scale.set(1, 1.15, 0.65);
    faceGroup.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * 0.13, 0.015, 0.055);
    faceGroup.add(pupil);
  }
  disposables.push(eyeGeo, eyeMat, pupilGeo, pupilMat);

  // 6. Óculos (8 Multi-Part 3D Eyewear Models)
  if (custom.glasses !== 'none') {
    const glassesGroup = buildGlassesGroup(
      custom.glasses,
      custom.glassesTint || '#0f172a',
      capRadius,
      disposables,
    );
    glassesGroup.position.set(0, 0.265, capRadius * 0.95);
    bodyGroup.add(glassesGroup);
  }

  // 7. Acessórios de Cabeça (Hat / Crown / Headband / Beanie / Halo / etc.)
  let headbandTails: THREE.Group | null = null;
  let haloMesh: THREE.Mesh | null = null;
  if (custom.hat !== 'none') {
    const hatBuilt = buildHatGroup(custom.hat, custom.primaryColor, custom.secondaryColor, capRadius, capHeight, disposables);
    bodyGroup.add(hatBuilt.group);
    headbandTails = hatBuilt.tails;
    haloMesh = hatBuilt.halo;
  }

  // 7b. Goalkeeper Gloves (3D side pads when playing as Goleiro)
  if (options.isKeeper) {
    const gloveGeo = new THREE.BoxGeometry(0.11, 0.19, 0.18);
    const gloveMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#facc15',
      emissiveIntensity: 0.22,
      roughness: 0.4,
      metalness: 0.15,
    });
    const palmGeo = new THREE.BoxGeometry(0.04, 0.16, 0.15);
    const palmMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 });
    for (const side of [-1, 1]) {
      const glove = new THREE.Mesh(gloveGeo, gloveMat);
      glove.position.set(side * (capRadius + 0.08), 0.23, 0.16);
      glove.rotation.y = side * -0.25;
      bodyGroup.add(glove);

      const palm = new THREE.Mesh(palmGeo, palmMat);
      palm.position.set(side * (capRadius + 0.04), 0.23, 0.17);
      palm.rotation.y = side * -0.25;
      bodyGroup.add(palm);
    }
    disposables.push(gloveGeo, gloveMat, palmGeo, palmMat);
  }

  // 8. Ground Shot Charge Ring & Aim Direction Arrow (only for local player)
  const ringGeo = new THREE.RingGeometry(0.62, 0.72, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const chargeRing = new THREE.Mesh(ringGeo, ringMat);
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.y = 0.024;
  root.add(chargeRing);
  disposables.push(ringGeo, ringMat);

  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.34);
  arrowShape.lineTo(0.16, 0.08);
  arrowShape.lineTo(0.06, 0.08);
  arrowShape.lineTo(0.06, -0.06);
  arrowShape.lineTo(-0.06, -0.06);
  arrowShape.lineTo(-0.06, 0.08);
  arrowShape.lineTo(-0.16, 0.08);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  const arrowMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    transparent: true,
    opacity: options.includeGroundGuides ? 0.85 : 0.0,
    depthWrite: false,
  });
  const aimArrow = new THREE.Mesh(arrowGeo, arrowMat);
  aimArrow.rotation.x = -Math.PI / 2;
  // Rotate so shape +Y maps to +Z in world when X = -PI/2 -> wait: Shape +Y rotated -PI/2 around X goes to -Z!
  // So rotate Z by Math.PI to point +Z!
  aimArrow.rotation.z = Math.PI;
  aimArrow.position.set(0, 0.026, 0.68);
  root.add(aimArrow);
  disposables.push(arrowGeo, arrowMat);

  // 9. Floating Name / Number Tag above Tampinha
  if (options.showNameTag) {
    const labelStr = `#${custom.number} ${custom.name || 'JOGADOR'}`;
    const labelTex = createTeamNameLabel(labelStr, effectivePrimary);
    const spriteMat = new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 1.02, 0);
    sprite.scale.set(1.55, 0.38, 1);
    root.add(sprite);
    disposables.push(labelTex, spriteMat);
  }

  return {
    root,
    bodyGroup,
    chargeRing,
    aimArrow,
    headbandTails,
    haloMesh,
    disposables,
  };
}

function buildGlassesGroup(
  style: GlassesStyle,
  tintColor: string,
  capRadius: number,
  disposables: { dispose: () => void }[],
): THREE.Group {
  const g = new THREE.Group();

  const metalFrameMat = new THREE.MeshStandardMaterial({
    color: style === 'retro-round' || style === 'aviator' ? '#fbbf24' : '#0f172a',
    metalness: 0.85,
    roughness: 0.2,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: tintColor,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: style === 'cyber-visor' || style === 'ski-pro',
    opacity: style === 'cyber-visor' ? 0.84 : style === 'ski-pro' ? 0.88 : 1.0,
    emissive: style === 'cyber-visor' ? '#06b6d4' : '#000000',
    emissiveIntensity: style === 'cyber-visor' ? 0.45 : 0,
  });
  disposables.push(metalFrameMat, lensMat);

  if (style === 'aviator') {
    const lensShape = new THREE.Shape();
    lensShape.moveTo(-0.11, 0.055);
    lensShape.lineTo(0.11, 0.055);
    lensShape.quadraticCurveTo(0.12, -0.07, 0.01, -0.085);
    lensShape.quadraticCurveTo(-0.11, -0.07, -0.11, 0.055);
    const lensGeo = new THREE.ExtrudeGeometry(lensShape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    const rimGeo = new THREE.ExtrudeGeometry(lensShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 2 });
    disposables.push(lensGeo, rimGeo);

    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, metalFrameMat);
      rim.position.set(side * 0.14, 0, 0.012);
      rim.rotation.y = side * 0.16;
      g.add(rim);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(side * 0.14, 0, 0.022);
      lens.rotation.y = side * 0.16;
      g.add(lens);
    }
    const bridgeGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8);
    const bridge = new THREE.Mesh(bridgeGeo, metalFrameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.04, 0.04);
    g.add(bridge);
    disposables.push(bridgeGeo);
  } else if (style === 'street-shades') {
    const frameGeo = new THREE.BoxGeometry(0.22, 0.125, 0.036);
    const lensGeo = new THREE.BoxGeometry(0.18, 0.09, 0.042);
    const bridgeGeo = new THREE.BoxGeometry(0.12, 0.03, 0.035);
    const armGeo = new THREE.BoxGeometry(0.024, 0.032, 0.34);
    disposables.push(frameGeo, lensGeo, bridgeGeo, armGeo);

    for (const side of [-1, 1]) {
      const frame = new THREE.Mesh(frameGeo, metalFrameMat);
      frame.position.set(side * 0.145, 0, 0.025);
      frame.rotation.y = side * 0.14;
      g.add(frame);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(side * 0.145, 0, 0.028);
      lens.rotation.y = side * 0.14;
      g.add(lens);

      const arm = new THREE.Mesh(armGeo, metalFrameMat);
      arm.position.set(side * (capRadius * 0.56), 0.02, -0.14);
      g.add(arm);
    }
    const bridge = new THREE.Mesh(bridgeGeo, metalFrameMat);
    bridge.position.set(0, 0.032, 0.045);
    g.add(bridge);
  } else if (style === 'cyber-visor') {
    const visorGeo = new THREE.CylinderGeometry(capRadius * 1.06, capRadius * 1.06, 0.145, 28, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    const visorMat = lensMat.clone();
    visorMat.side = THREE.DoubleSide;
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.01, -capRadius * 0.92);
    g.add(visor);

    const podGeo = new THREE.BoxGeometry(0.05, 0.09, 0.12);
    const podMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 });
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(side * (capRadius * 0.92), 0.01, -0.25);
      g.add(pod);
    }
    disposables.push(visorGeo, visorMat, podGeo, podMat);
  } else if (style === 'retro-round') {
    const ringGeo = new THREE.TorusGeometry(0.095, 0.013, 10, 28);
    const discGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24);
    const bridgeGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.1, 8);
    disposables.push(ringGeo, discGeo, bridgeGeo);

    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeo, metalFrameMat);
      ring.position.set(side * 0.135, 0, 0.035);
      ring.rotation.y = side * 0.15;
      g.add(ring);

      const disc = new THREE.Mesh(discGeo, lensMat);
      disc.rotation.x = Math.PI / 2;
      disc.rotation.z = -side * 0.15;
      disc.position.set(side * 0.135, 0, 0.035);
      g.add(disc);
    }
    const bridge = new THREE.Mesh(bridgeGeo, metalFrameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.015, 0.05);
    g.add(bridge);
  } else if (style === 'pixel-thug') {
    const pixMat = new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.35, metalness: 0.1 });
    const glintMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 });
    const barGeo = new THREE.BoxGeometry(0.52, 0.038, 0.04);
    const blockGeo = new THREE.BoxGeometry(0.18, 0.075, 0.04);
    const stepGeo = new THREE.BoxGeometry(0.12, 0.035, 0.04);
    const glintGeo = new THREE.BoxGeometry(0.035, 0.035, 0.046);
    disposables.push(pixMat, glintMat, barGeo, blockGeo, stepGeo, glintGeo);

    const bar = new THREE.Mesh(barGeo, pixMat);
    bar.position.set(0, 0.045, 0.045);
    g.add(bar);

    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(blockGeo, pixMat);
      b.position.set(side * 0.13, 0, 0.045);
      g.add(b);
      const s = new THREE.Mesh(stepGeo, pixMat);
      s.position.set(side * 0.13, -0.045, 0.045);
      g.add(s);
      const gl = new THREE.Mesh(glintGeo, glintMat);
      gl.position.set(side * 0.13 - 0.035, 0.01, 0.048);
      g.add(gl);
    }
  } else if (style === 'star-pop') {
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.115 : 0.052;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    const starMat = new THREE.MeshPhysicalMaterial({ color: '#ec4899', metalness: 0.2, roughness: 0.15, clearcoat: 1.0 });
    disposables.push(starGeo, starMat);
    for (const side of [-1, 1]) {
      const s = new THREE.Mesh(starGeo, starMat);
      s.position.set(side * 0.14, 0, 0.025);
      s.rotation.y = side * 0.16;
      g.add(s);
    }
  } else if (style === 'ski-pro') {
    const goggleGeo = new THREE.CylinderGeometry(capRadius * 1.07, capRadius * 1.07, 0.16, 28, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
    const goggleMat = new THREE.MeshPhysicalMaterial({
      color: '#f97316',
      iridescence: 1.0,
      metalness: 0.45,
      roughness: 0.1,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    });
    const strapGeo = new THREE.TorusGeometry(capRadius * 0.99, 0.028, 8, 36);
    const strapMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
    const goggle = new THREE.Mesh(goggleGeo, goggleMat);
    goggle.position.set(0, 0.01, -capRadius * 0.92);
    g.add(goggle);

    const strap = new THREE.Mesh(strapGeo, strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.01, -capRadius * 0.94);
    g.add(strap);
    disposables.push(goggleGeo, goggleMat, strapGeo, strapMat);
  } else if (style === 'monocle') {
    const ringGeo = new THREE.TorusGeometry(0.095, 0.014, 10, 28);
    const discGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24);
    const goldMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.92, roughness: 0.18 });
    const ring = new THREE.Mesh(ringGeo, goldMat);
    ring.position.set(0.135, 0.01, 0.038);
    ring.rotation.y = 0.16;
    g.add(ring);

    const disc = new THREE.Mesh(discGeo, lensMat);
    disc.rotation.x = Math.PI / 2;
    disc.rotation.z = -0.16;
    disc.position.set(0.135, 0.01, 0.038);
    g.add(disc);

    const chainGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6);
    const chain = new THREE.Mesh(chainGeo, goldMat);
    chain.position.set(0.22, -0.07, 0.02);
    chain.rotation.z = 0.22;
    g.add(chain);
    disposables.push(ringGeo, discGeo, goldMat, chainGeo);
  } else if (style === 'laser-x') {
    const laserMat = new THREE.MeshStandardMaterial({
      color: tintColor,
      emissive: tintColor,
      emissiveIntensity: 1.3,
      roughness: 0.15,
    });
    const barGeo = new THREE.BoxGeometry(0.46, 0.048, 0.045);
    const b1 = new THREE.Mesh(barGeo, laserMat);
    b1.position.set(0, 0.01, 0.045);
    b1.rotation.z = 0.28;
    const b2 = new THREE.Mesh(barGeo, laserMat);
    b2.position.set(0, 0.01, 0.048);
    b2.rotation.z = -0.28;
    g.add(b1, b2);
    disposables.push(laserMat, barGeo);
  } else if (style === 'cat-eye') {
    const catShape = new THREE.Shape();
    catShape.moveTo(-0.12, 0.06);
    catShape.lineTo(0.09, 0.025);
    catShape.quadraticCurveTo(0.08, -0.065, -0.02, -0.07);
    catShape.quadraticCurveTo(-0.11, -0.05, -0.12, 0.06);
    const catGeo = new THREE.ExtrudeGeometry(catShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    const bridgeGeo = new THREE.BoxGeometry(0.11, 0.022, 0.028);
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(catGeo, lensMat);
      m.position.set(side * 0.145, 0.005, 0.028);
      m.scale.x = side;
      m.rotation.y = side * 0.16;
      g.add(m);
    }
    const bridge = new THREE.Mesh(bridgeGeo, metalFrameMat);
    bridge.position.set(0, 0.022, 0.045);
    g.add(bridge);
    disposables.push(catGeo, bridgeGeo);
  }

  return g;
}

function buildHatGroup(
  style: HatStyle,
  primary: string,
  secondary: string,
  capRadius: number,
  capHeight: number,
  disposables: { dispose: () => void }[],
): { group: THREE.Group; tails: THREE.Group | null; halo: THREE.Mesh | null } {
  const g = new THREE.Group();
  let tails: THREE.Group | null = null;
  let halo: THREE.Mesh | null = null;

  if (style === 'snapback') {
    const crownGeo = new THREE.SphereGeometry(capRadius * 0.72, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const crownMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.65 });
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.y = capHeight - 0.02;
    g.add(crown);

    const brimGeo = new THREE.CylinderGeometry(capRadius * 0.7, capRadius * 0.72, 0.032, 20, 1, false, -Math.PI * 0.35, Math.PI * 0.7);
    const brimMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.55 });
    const brim = new THREE.Mesh(brimGeo, brimMat);
    brim.position.set(0, capHeight + 0.01, 0.16);
    g.add(brim);

    const buttonGeo = new THREE.SphereGeometry(0.04, 10, 10);
    const button = new THREE.Mesh(buttonGeo, brimMat);
    button.position.set(0, capHeight + capRadius * 0.72, 0);
    g.add(button);
    disposables.push(crownGeo, crownMat, brimGeo, brimMat, buttonGeo);
  } else if (style === 'headband') {
    const bandGeo = new THREE.CylinderGeometry(capRadius * 0.99, capRadius * 0.99, 0.085, 32, 1, true);
    const bandMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.7, side: THREE.DoubleSide });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = capHeight - 0.08;
    g.add(band);

    tails = new THREE.Group();
    tails.position.set(0, capHeight - 0.08, -capRadius * 0.98);
    const tailGeo = new THREE.BoxGeometry(0.06, 0.022, 0.28);
    for (const side of [-1, 1]) {
      const t = new THREE.Mesh(tailGeo, bandMat);
      t.position.set(side * 0.045, -0.02, -0.12);
      t.rotation.y = side * 0.24;
      t.rotation.x = -0.15;
      tails.add(t);
    }
    g.add(tails);
    disposables.push(bandGeo, bandMat, tailGeo);
  } else if (style === 'crown') {
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: '#fbbf24',
      metalness: 0.95,
      roughness: 0.16,
      clearcoat: 0.8,
    });
    const baseRingGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.11, 20);
    const baseRing = new THREE.Mesh(baseRingGeo, goldMat);
    baseRing.position.y = capHeight + 0.055;
    g.add(baseRing);

    const spikeGeo = new THREE.ConeGeometry(0.065, 0.16, 4);
    const gemGeo = new THREE.OctahedronGeometry(0.032);
    const gemMat = new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.1, metalness: 0.2, clearcoat: 1.0 });

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, goldMat);
      spike.position.set(Math.sin(a) * 0.24, capHeight + 0.16, Math.cos(a) * 0.24);
      g.add(spike);

      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.set(Math.sin(a) * 0.27, capHeight + 0.06, Math.cos(a) * 0.27);
      g.add(gem);
    }
    disposables.push(goldMat, baseRingGeo, spikeGeo, gemGeo, gemMat);
  } else if (style === 'beanie') {
    const beanieGeo = new THREE.SphereGeometry(capRadius * 0.78, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const beanieMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.92 });
    const beanie = new THREE.Mesh(beanieGeo, beanieMat);
    beanie.position.y = capHeight - 0.04;
    g.add(beanie);

    const cuffGeo = new THREE.TorusGeometry(capRadius * 0.74, 0.065, 10, 28);
    const cuffMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.9 });
    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = capHeight + 0.01;
    g.add(cuff);
    disposables.push(beanieGeo, beanieMat, cuffGeo, cuffMat);
  } else if (style === 'halo') {
    const haloGeo = new THREE.TorusGeometry(0.32, 0.028, 12, 36);
    const haloMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#38bdf8',
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.5,
    });
    halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = capHeight + 0.26;
    g.add(halo);
    disposables.push(haloGeo, haloMat);
  } else if (style === 'top-hat') {
    const brimGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.032, 28);
    const hatMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.15 });
    const cylGeo = new THREE.CylinderGeometry(0.28, 0.25, 0.34, 24);
    const bandGeo = new THREE.CylinderGeometry(0.262, 0.258, 0.065, 24);
    const bandMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.4 });
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.position.y = capHeight + 0.02;
    const cyl = new THREE.Mesh(cylGeo, hatMat);
    cyl.position.y = capHeight + 0.19;
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = capHeight + 0.065;
    g.add(brim, cyl, band);
    disposables.push(brimGeo, hatMat, cylGeo, bandGeo, bandMat);
  } else if (style === 'viking') {
    const domeGeo = new THREE.SphereGeometry(capRadius * 0.75, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.26 });
    const dome = new THREE.Mesh(domeGeo, steelMat);
    dome.position.y = capHeight - 0.02;
    g.add(dome);

    const hornGeo = new THREE.ConeGeometry(0.065, 0.32, 12);
    const hornMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.38 });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(side * 0.38, capHeight + 0.18, 0);
      horn.rotation.z = side * -0.82;
      g.add(horn);
    }
    disposables.push(domeGeo, steelMat, hornGeo, hornMat);
  } else if (style === 'cap-back') {
    const crownGeo = new THREE.SphereGeometry(capRadius * 0.72, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const crownMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.65 });
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.y = capHeight - 0.02;
    g.add(crown);

    const brimGeo = new THREE.CylinderGeometry(capRadius * 0.7, capRadius * 0.72, 0.032, 20, 1, false, -Math.PI * 0.35, Math.PI * 0.7);
    const brimMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.55 });
    const brim = new THREE.Mesh(brimGeo, brimMat);
    brim.rotation.y = Math.PI;
    brim.position.set(0, capHeight + 0.01, -0.16);
    g.add(brim);
    disposables.push(crownGeo, crownMat, brimGeo, brimMat);
  } else if (style === 'headphones') {
    const bandGeo = new THREE.TorusGeometry(capRadius * 0.92, 0.035, 10, 28, Math.PI);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.3 });
    const band = new THREE.Mesh(bandGeo, frameMat);
    band.position.y = capHeight + 0.04;
    g.add(band);

    const cupGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 18);
    const glowMat = new THREE.MeshStandardMaterial({ color: secondary, emissive: secondary, emissiveIntensity: 0.55, roughness: 0.25 });
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, frameMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * (capRadius * 0.96), capHeight - 0.02, 0);
      g.add(cup);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 20), glowMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * (capRadius * 1.04), capHeight - 0.02, 0);
      g.add(ring);
      disposables.push(ring.geometry);
    }
    disposables.push(bandGeo, frameMat, cupGeo, glowMat);
  }

  return { group: g, tails, halo };
}

export function buildBallModel(
  ballStyle: BallStyle,
  radius = 0.28,
  maxAnisotropy = 8,
  isSoftwareGl = false,
): { group: THREE.Group; sphere: THREE.Mesh; shadow: THREE.Mesh; disposables: { dispose: () => void }[] } {
  const disposables: { dispose: () => void }[] = [];
  const group = new THREE.Group();

  const tex = createBallTexture(ballStyle, maxAnisotropy);
  const sphereGeo = new THREE.SphereGeometry(radius, 32, 24);
  const sphereMat = new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: ballStyle === 'gold-champions' ? 0.22 : 0.38,
    metalness: ballStyle === 'gold-champions' ? 0.8 : 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });
  const sphere = new THREE.Mesh(sphereGeo, sphereMat);
  sphere.castShadow = !isSoftwareGl;
  group.add(sphere);

  const shadowGeo = new THREE.PlaneGeometry(radius * 2.7, radius * 2.7);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);

  disposables.push(tex, sphereGeo, sphereMat, shadowGeo, shadowMat);
  return { group, sphere, shadow, disposables };
}
