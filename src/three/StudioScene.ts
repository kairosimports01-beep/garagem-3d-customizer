import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  BuiltCarModel,
  CameraPreset,
  CarCustomization,
  CarModelId,
  WheelStyle,
  WrapZone,
} from '../types/car';
import { CarMaterialLibrary } from './materials';
import { buildGolG5 } from './models/golG5';
import { buildGolfGti } from './models/golfGti';
import { buildCivicG10 } from './models/civicG10';
import { buildOnixRs } from './models/onixRs';
import { createWheelAssembly } from './components/wheels';

const WRAP_ZONES: readonly WrapZone[] = [
  'frontMouth',
  'frontBumper',
  'frontLip',
  'hood',
  'roof',
  'mirrors',
  'bPillar',
  'sideSkirts',
  'rearLower',
  'spoiler',
] as const;

interface CameraPresetPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraPresetPose> = {
  front34: {
    position: new THREE.Vector3(4.05, 1.52, 4.15),
    target: new THREE.Vector3(0, 0.55, 0),
  },
  rear34: {
    position: new THREE.Vector3(-4.05, 1.58, -4.15),
    target: new THREE.Vector3(0, 0.55, 0),
  },
  front: {
    position: new THREE.Vector3(0, 1.15, 5.15),
    target: new THREE.Vector3(0, 0.55, 0),
  },
  rear: {
    position: new THREE.Vector3(0, 1.18, -5.15),
    target: new THREE.Vector3(0, 0.55, 0),
  },
  side: {
    position: new THREE.Vector3(5.35, 1.15, 0.05),
    target: new THREE.Vector3(0, 0.55, 0),
  },
  top: {
    position: new THREE.Vector3(0.01, 6.2, 1.35),
    target: new THREE.Vector3(0, 0.45, 0),
  },
};

interface CameraTransition {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startTime: number;
  duration: number;
}

export class StudioScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly materials: CarMaterialLibrary;
  private readonly studioGroup: THREE.Group;
  private readonly resizeObserver: ResizeObserver;

  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private currentCar: BuiltCarModel | null = null;
  private currentModelId: CarModelId | null = null;
  private currentWheelStyle: WheelStyle | null = null;
  private cameraTransition: CameraTransition | null = null;
  private animationFrameId: number | null = null;
  private isDisposed = false;

  private readonly onControlsStart = (): void => {
    this.cameraTransition = null;
  };

  constructor(container: HTMLElement, initialConfig: CarCustomization) {
    this.container = container;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d0f14');
    this.scene.fog = new THREE.Fog('#0d0f14', 10, 26);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnvironment = new RoomEnvironment();
    this.envRenderTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnvironment.dispose();
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    this.camera.position.copy(CAMERA_PRESETS.front34.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 9.5;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.enablePan = false;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.85;
    this.controls.target.copy(CAMERA_PRESETS.front34.target);
    this.controls.addEventListener('start', this.onControlsStart);
    this.controls.update();

    this.materials = new CarMaterialLibrary();
    this.studioGroup = new THREE.Group();
    this.studioGroup.name = 'AutomotiveStudio';
    this.scene.add(this.studioGroup);

    this.buildStudioEnvironment();
    this.applyConfig(initialConfig);

    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private buildStudioEnvironment(): void {
    // Main reflective dark circular studio floor
    const floorGeometry = new THREE.CircleGeometry(24, 96);
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: '#11141c',
      roughness: 0.28,
      metalness: 0.35,
    });
    const floorMesh = new THREE.Mesh(floorGeometry, floorMaterial);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.studioGroup.add(floorMesh);

    // Subtle showroom circular turntable pad
    const padGeometry = new THREE.CylinderGeometry(3.25, 3.3, 0.014, 96);
    const padMaterial = new THREE.MeshStandardMaterial({
      color: '#161a24',
      roughness: 0.22,
      metalness: 0.45,
    });
    const padMesh = new THREE.Mesh(padGeometry, padMaterial);
    padMesh.position.y = 0.007;
    padMesh.receiveShadow = true;
    this.studioGroup.add(padMesh);

    // Subtle glowing showroom LED ring around the vehicle
    const ledRingGeometry = new THREE.TorusGeometry(3.29, 0.014, 16, 128);
    const ledRingMaterial = new THREE.MeshStandardMaterial({
      color: '#dbeafe',
      emissive: '#3b82f6',
      emissiveIntensity: 1.85,
      roughness: 0.18,
      metalness: 0.1,
    });
    const ledRingMesh = new THREE.Mesh(ledRingGeometry, ledRingMaterial);
    ledRingMesh.rotation.x = Math.PI / 2;
    ledRingMesh.position.y = 0.012;
    this.studioGroup.add(ledRingMesh);

    // Secondary outer architectural floor accent ring
    const outerRingGeometry = new THREE.RingGeometry(4.55, 4.59, 128);
    const outerRingMaterial = new THREE.MeshStandardMaterial({
      color: '#232938',
      roughness: 0.4,
      metalness: 0.6,
    });
    const outerRingMesh = new THREE.Mesh(outerRingGeometry, outerRingMaterial);
    outerRingMesh.rotation.x = -Math.PI / 2;
    outerRingMesh.position.y = 0.003;
    outerRingMesh.receiveShadow = true;
    this.studioGroup.add(outerRingMesh);

    // 3-point studio lighting + hemisphere ambient fill
    const hemiLight = new THREE.HemisphereLight('#dce8ff', '#161a24', 0.48);
    this.studioGroup.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff9f2', 2.45);
    keyLight.position.set(5.4, 8.2, 5.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 24.0;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -4.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 2.5;
    this.studioGroup.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#b7d5ff', 0.92);
    fillLight.position.set(-6.0, 4.2, 3.2);
    this.studioGroup.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#e2edff', 1.35);
    rimLight.position.set(-2.5, 4.5, -6.5);
    this.studioGroup.add(rimLight);

    // Two overhead ceiling LED softbox panels for crisp elongated reflections
    const frameMaterial = new THREE.MeshStandardMaterial({
      color: '#1b202b',
      roughness: 0.45,
      metalness: 0.7,
    });
    const panelEmissiveMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#f5f9ff',
      emissiveIntensity: 2.6,
      roughness: 0.1,
      metalness: 0.0,
    });

    const panelOffsets = [
      { x: -1.45, tiltZ: -0.14 },
      { x: 1.45, tiltZ: 0.14 },
    ];

    for (const cfg of panelOffsets) {
      const softboxGroup = new THREE.Group();
      softboxGroup.position.set(cfg.x, 4.35, 0);
      softboxGroup.rotation.z = cfg.tiltZ;

      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.06, 5.5),
        frameMaterial
      );
      softboxGroup.add(housing);

      const diffuser = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 5.36),
        panelEmissiveMaterial
      );
      diffuser.rotation.x = Math.PI / 2;
      diffuser.position.y = -0.032;
      softboxGroup.add(diffuser);

      this.studioGroup.add(softboxGroup);
    }
  }

  private buildCarById(modelId: CarModelId): BuiltCarModel {
    switch (modelId) {
      case 'gol-g5':
        return buildGolG5(this.materials);
      case 'golf-gti':
        return buildGolfGti(this.materials);
      case 'civic-g10':
        return buildCivicG10(this.materials);
      case 'onix-rs':
        return buildOnixRs(this.materials);
    }
  }

  private disposeObjectGeometries(object: THREE.Object3D): void {
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    });
  }

  private populateWheels(car: BuiltCarModel, wheelStyle: WheelStyle): void {
    car.wheelNodes.forEach((wheelNode, index) => {
      while (wheelNode.children.length > 0) {
        const child = wheelNode.children[0];
        this.disposeObjectGeometries(child);
        wheelNode.remove(child);
      }

      // Outer face points to +X when isRightSide = true, and -X when isRightSide = false
      const isRightSide =
        wheelNode.position.x !== 0 ? wheelNode.position.x > 0 : index === 1 || index === 3;
      const wheelAssembly = createWheelAssembly(
        wheelStyle,
        car.wheelRadius,
        car.wheelWidth,
        isRightSide,
        this.materials
      );
      wheelNode.add(wheelAssembly);
    });
  }

  public applyConfig(config: CarCustomization): void {
    if (this.isDisposed) return;

    this.materials.updateFromConfig(config);

    let carRebuilt = false;
    if (this.currentModelId !== config.model || !this.currentCar) {
      if (this.currentCar) {
        this.scene.remove(this.currentCar.root);
        this.disposeObjectGeometries(this.currentCar.root);
      }

      this.currentCar = this.buildCarById(config.model);
      this.currentCar.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      this.scene.add(this.currentCar.root);
      this.currentModelId = config.model;
      carRebuilt = true;
    }

    const car = this.currentCar;

    if (carRebuilt || this.currentWheelStyle !== config.wheelStyle) {
      this.populateWheels(car, config.wheelStyle);
      this.currentWheelStyle = config.wheelStyle;
    }

    // Apply wrap finish materials to each of the 10 customization zones
    for (const zone of WRAP_ZONES) {
      const meshes = car.zoneMeshes[zone];
      if (!meshes || meshes.length === 0) continue;
      const wrapMaterial = this.materials.getWrapMaterial(config.wraps[zone]);
      for (const mesh of meshes) {
        mesh.material = wrapMaterial;
      }
    }

    // Apply suspension drop height
    car.bodyGroup.position.y = -config.suspensionDrop * 0.11;

    // Ensure headlight/taillight meshes stay synchronized with smoke & lights state
    for (const beamMesh of car.headlightBeamMeshes) {
      beamMesh.material = this.materials.headlightBeam;
      beamMesh.castShadow = false;
    }
    for (const lensMesh of car.headlightLensMeshes) {
      lensMesh.material = this.materials.headlightLens;
      lensMesh.castShadow = false;
    }
    for (const housingMesh of car.headlightHousingMeshes) {
      housingMesh.material = this.materials.headlightHousing;
    }
    for (const tailMesh of car.taillightMeshes) {
      tailMesh.material = this.materials.taillightLens;
    }
  }

  public setCameraPreset(preset: CameraPreset): void {
    if (this.isDisposed) return;

    const targetPose = CAMERA_PRESETS[preset];
    this.cameraTransition = {
      startPos: this.camera.position.clone(),
      endPos: targetPose.position.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: targetPose.target.clone(),
      startTime: performance.now(),
      duration: 750,
    };
  }

  public setAutoRotate(enabled: boolean): void {
    if (this.isDisposed) return;
    this.controls.autoRotate = enabled;
  }

  public captureScreenshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public resize(): void {
    if (this.isDisposed) return;

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private readonly animate = (): void => {
    if (this.isDisposed) return;

    this.animationFrameId = window.requestAnimationFrame(this.animate);

    if (this.cameraTransition) {
      const elapsed = performance.now() - this.cameraTransition.startTime;
      const rawT = Math.min(elapsed / this.cameraTransition.duration, 1);
      // Ease out cubic
      const easedT = 1 - Math.pow(1 - rawT, 3);

      this.camera.position.lerpVectors(
        this.cameraTransition.startPos,
        this.cameraTransition.endPos,
        easedT
      );
      this.controls.target.lerpVectors(
        this.cameraTransition.startTarget,
        this.cameraTransition.endTarget,
        easedT
      );

      if (rawT >= 1) {
        this.cameraTransition = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    if (this.animationFrameId !== null) {
      window.cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.resizeObserver.disconnect();
    this.controls.removeEventListener('start', this.onControlsStart);
    this.controls.dispose();

    if (this.currentCar) {
      this.scene.remove(this.currentCar.root);
      this.disposeObjectGeometries(this.currentCar.root);
      this.currentCar = null;
    }

    // Dispose studio geometries and materials
    this.studioGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) {
            mat.dispose();
          }
        } else {
          obj.material.dispose();
        }
      }
    });
    this.scene.remove(this.studioGroup);

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    this.materials.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
