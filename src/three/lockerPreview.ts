import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PlayerCustomization } from '../types/game';
import { buildBallModel, buildTampinhaModel, TampinhaRig } from './tampinhaBuilder';

export class LockerPreviewStudio {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private currentRig: TampinhaRig | null = null;
  private currentBall: ReturnType<typeof buildBallModel> | null = null;
  private envTexture: THREE.Texture | null = null;
  private staticDisposables: { dispose: () => void }[] = [];
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, initialCustom: PlayerCustomization) {
    this.container = container;
    this.isSoftwareGl = this.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 500, container.clientHeight || 420);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c121e');
    this.scene.fog = new THREE.FogExp2('#0c121e', 0.045);

    this.camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 500) / (container.clientHeight || 420),
      0.1,
      50,
    );
    this.camera.position.set(1.65, 1.35, 2.35);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0.15, 0.25, 0);
    this.controls.minDistance = 1.4;
    this.controls.maxDistance = 4.2;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.25;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.setupStage();
    this.updateModel(initialCustom);

    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(container);
    }
    this.clock.start();
    this.tick();
  }

  private detectSoftwareWebGL(): boolean {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private setupStage(): void {
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 0.85);
    const key = new THREE.DirectionalLight('#fff7ed', 1.75);
    key.position.set(3, 5, 4);
    key.castShadow = !this.isSoftwareGl;
    const rim = new THREE.DirectionalLight('#38bdf8', 0.9);
    rim.position.set(-4, 2, -3);
    this.scene.add(hemi, key, rim);

    // Sleek studio turntable pedestal
    const pedGeo = new THREE.CylinderGeometry(1.15, 1.28, 0.16, 48);
    const pedMat = new THREE.MeshPhysicalMaterial({
      color: '#1e293b',
      metalness: 0.7,
      roughness: 0.25,
      clearcoat: 0.6,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.08;
    ped.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ped);

    const ringGeo = new THREE.TorusGeometry(1.16, 0.018, 10, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.0,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.002;
    this.scene.add(ring);

    const floorGeo = new THREE.PlaneGeometry(30, 30);
    const floorMat = new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.8 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.16;
    this.scene.add(floor);

    this.staticDisposables.push(pedGeo, pedMat, ringGeo, ringMat, floorGeo, floorMat);
  }

  public updateModel(custom: PlayerCustomization): void {
    if (this.currentRig) {
      this.scene.remove(this.currentRig.root);
      this.currentRig.disposables.forEach((d) => d.dispose());
      this.currentRig = null;
    }
    if (this.currentBall) {
      this.scene.remove(this.currentBall.group);
      this.currentBall.disposables.forEach((d) => d.dispose());
      this.currentBall = null;
    }

    this.currentRig = buildTampinhaModel(custom, this.maxAnisotropy, {
      includeGroundGuides: false,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.currentRig.root.scale.setScalar(1.25);
    this.currentRig.root.position.set(-0.1, 0, 0);
    this.currentRig.root.rotation.y = 0.35;
    this.scene.add(this.currentRig.root);

    this.currentBall = buildBallModel(custom.ballStyle, 0.28, this.maxAnisotropy, this.isSoftwareGl);
    this.currentBall.group.position.set(0.68, 0, 0.25);
    this.currentBall.sphere.position.y = 0.28;
    this.scene.add(this.currentBall.group);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.controls.update();

    if (this.currentRig) {
      this.currentRig.root.rotation.y += dt * 0.45;
      if (this.currentRig.haloMesh) {
        this.currentRig.haloMesh.position.y = 0.68 + Math.sin(this.clock.elapsedTime * 3.5) * 0.03;
      }
    }
    if (this.currentBall) {
      this.currentBall.sphere.rotation.y += dt * 0.85;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls.dispose();
    if (this.currentRig) {
      this.scene.remove(this.currentRig.root);
      this.currentRig.disposables.forEach((d) => d.dispose());
    }
    if (this.currentBall) {
      this.scene.remove(this.currentBall.group);
      this.currentBall.disposables.forEach((d) => d.dispose());
    }
    this.staticDisposables.forEach((d) => d.dispose());
    if (this.envTexture) this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
