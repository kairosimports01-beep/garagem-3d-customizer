import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import {
  AlertCircle,
  ArrowLeft,
  Box,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  MousePointerClick,
  Palette,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { createCarbonTexture, createMatteNoiseTexture } from '../three/materials';

export interface RealGlbStudioProps {
  onBackToPhoto: () => void;
}

type GlbPresetId = 'ferrari' | 'car-concept' | 'custom';
type GlbCameraPreset = 'front34' | 'rear34' | 'side' | 'interior';
type RightPanelTab = 'edit' | 'catalog' | 'search';
type GlbWrapId =
  | 'original'
  | 'black-piano'
  | 'matte-black'
  | 'carbon'
  | 'graphite'
  | 'custom-paint';
type PartCategory = 'Lataria' | 'Rodas' | 'Vidros' | 'Interior' | 'Detalhes';

interface SketchfabThumbnailImage {
  uid?: string;
  width: number;
  height: number;
  url: string;
  size?: number;
}

interface SketchfabModelItem {
  uid: string;
  name: string;
  vertexCount: number;
  faceCount?: number;
  viewerUrl?: string;
  user: {
    displayName: string;
    username?: string;
  };
  thumbnails?: {
    images?: SketchfabThumbnailImage[];
  };
}

interface SketchfabSearchResponse {
  results?: SketchfabModelItem[];
}

interface SketchfabDownloadFormat {
  url: string;
  size?: number;
  expires?: number;
}

interface SketchfabDownloadResponse {
  glb?: SketchfabDownloadFormat;
  gltf?: SketchfabDownloadFormat;
  source?: SketchfabDownloadFormat;
  detail?: string;
}

interface ImportFallbackNotice {
  modelName: string;
  reason: string;
  downloadUrl: string;
  isDirectGlb: boolean;
}

interface GlbModelOption {
  id: Exclude<GlbPresetId, 'custom'>;
  name: string;
  subtitle: string;
  url: string;
}

interface MeshMaterialSlot {
  mesh: THREE.Mesh;
  materialIndex: number; // -1 when mesh.material is a single Material
  originalMaterial: THREE.Material;
  currentMaterial: THREE.Material;
}

interface PartGroupRecord {
  id: string;
  label: string;
  rawName: string;
  category: PartCategory;
  slots: MeshMaterialSlot[];
  appliedWrap: GlbWrapId;
  customColor: string;
}

interface PartGroupSummary {
  id: string;
  label: string;
  category: PartCategory;
  meshCount: number;
  appliedWrap: GlbWrapId;
  customColor: string;
}

interface CameraAnimation {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  progress: number;
  duration: number;
}

const DRACO_DECODER_PATH =
  'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

const BUILTIN_MODELS: GlbModelOption[] = [
  {
    id: 'ferrari',
    name: 'Ferrari 458 Italia',
    subtitle: 'Real 3D — Exterior + Interior',
    url: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@master/examples/models/gltf/ferrari.glb',
  },
  {
    id: 'car-concept',
    name: 'Khronos Car Concept',
    subtitle: 'Real 3D — Exterior + Interior',
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CarConcept/glTF-Binary/CarConcept.glb',
  },
];

const SKETCHFAB_TOKEN_STORAGE_KEY = 'sketchfab_api_token_v1';

const QUICK_CAR_CHIPS: string[] = [
  'VW Gol G5',
  'VW Golf MK7 GTI',
  'Honda Civic G10',
  'Chevrolet Onix',
  'Toyota Corolla',
  'VW Saveiro',
  'BMW M3',
];

function pickBestThumbnail(images?: SketchfabThumbnailImage[]): string | null {
  if (!images || images.length === 0) return null;
  const sorted = [...images].sort((a, b) => a.width - b.width);
  const medium = sorted.find((img) => img.width >= 320 && img.width <= 800);
  return (medium ?? sorted[sorted.length - 1])?.url ?? null;
}

const SKETCHFAB_LINKS = [
  {
    name: 'VW Gol G5',
    url: 'https://sketchfab.com/search?q=vw+gol+g5&type=models',
  },
  {
    name: 'VW Golf MK7 GTI',
    url: 'https://sketchfab.com/search?q=vw+golf+mk7+gti&type=models',
  },
  {
    name: 'Honda Civic G10',
    url: 'https://sketchfab.com/search?q=honda+civic+2018+type+r&type=models',
  },
  {
    name: 'Chevrolet Onix',
    url: 'https://sketchfab.com/search?q=chevrolet+onix&type=models',
  },
];

const WRAP_OPTIONS: Array<{
  id: GlbWrapId;
  label: string;
  desc: string;
  swatch: string;
}> = [
  {
    id: 'original',
    label: 'Original',
    desc: 'Material de fábrica do .GLB',
    swatch: 'linear-gradient(135deg, #f4f4f5 0%, #a1a1aa 100%)',
  },
  {
    id: 'black-piano',
    label: 'Black Piano',
    desc: 'Preto brilhante espelhado',
    swatch: 'linear-gradient(135deg, #050507 0%, #27272a 50%, #050507 100%)',
  },
  {
    id: 'matte-black',
    label: 'Preto Fosco',
    desc: 'Fosco acetinado jateado',
    swatch: '#1c1e24',
  },
  {
    id: 'carbon',
    label: 'Fibra de Carbono',
    desc: 'Trama 3D com verniz',
    swatch:
      'repeating-linear-gradient(45deg, #111318 0px, #111318 4px, #2b303a 4px, #2b303a 8px)',
  },
  {
    id: 'graphite',
    label: 'Grafite Metálico',
    desc: 'Cinza escuro metálico',
    swatch: 'linear-gradient(135deg, #2b3038 0%, #525a66 50%, #272c34 100%)',
  },
  {
    id: 'custom-paint',
    label: 'Pintura Customizada',
    desc: 'Escolha qualquer cor',
    swatch: 'conic-gradient(from 0deg, #ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)',
  },
];

const CUSTOM_COLOR_SWATCHES = [
  { name: 'Branco Cristal', hex: '#f1f5f9' },
  { name: 'Preto Ninja', hex: '#0d0f14' },
  { name: 'Vermelho Corsa', hex: '#c8101c' },
  { name: 'Azul Riviera', hex: '#1d4ed8' },
  { name: 'Prata Lunar', hex: '#94a3b8' },
  { name: 'Cinza Nardo', hex: '#525866' },
  { name: 'Amarelo Modena', hex: '#eab308' },
  { name: 'Verde Esmeralda', hex: '#059669' },
];

const CATEGORY_ORDER: PartCategory[] = [
  'Lataria',
  'Rodas',
  'Vidros',
  'Interior',
  'Detalhes',
];

function classifyPartCategory(name: string): PartCategory {
  const n = name.toLowerCase();
  if (
    /glass|window|windshield|windscreen|vidro|lens|headlight_glass|mirror_glass/.test(
      n
    )
  ) {
    return 'Vidros';
  }
  if (
    /wheel|rim|tire|tyre|brake|caliper|disc|hub|lug|spoke|roda|pneu|freio/.test(
      n
    )
  ) {
    return 'Rodas';
  }
  if (
    /interior|seat|leather|dash|steering|cockpit|cabin|carpet|stitch|console|pedal|cluster|alcantara|banco|volante|painel/.test(
      n
    )
  ) {
    return 'Interior';
  }
  if (
    /body|paint|carpaint|car_paint|coat|chassis|hood|bonnet|roof|bumper|door|fender|trunk|spoiler|wing|skirt|lataria|capo|teto|parachoque|porta/.test(
      n
    )
  ) {
    return 'Lataria';
  }
  return 'Detalhes';
}

function formatPartLabel(rawName: string, index: number): string {
  const cleaned = rawName
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return `Peça ${index + 1}`;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) geometries.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (m) materials.add(m);
        }
      } else if (obj.material) {
        materials.add(obj.material);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export function RealGlbStudio({ onBackToPhoto }: RealGlbStudioProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Three.js mutable refs
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const loaderRef = useRef<GLTFLoader | null>(null);
  const dracoRef = useRef<DRACOLoader | null>(null);
  const currentModelRootRef = useRef<THREE.Group | null>(null);
  const carBoundsRef = useRef<THREE.Box3>(
    new THREE.Box3(new THREE.Vector3(-1, 0, -2.1), new THREE.Vector3(1, 1.35, 2.1))
  );
  const cameraAnimRef = useRef<CameraAnimation | null>(null);
  const carbonTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const matteNoiseTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const partGroupsRef = useRef<Map<string, PartGroupRecord>>(new Map());
  const meshToGroupIdRef = useRef<Map<string, string>>(new Map());
  const highlightTimersRef = useRef<number[]>([]);
  const activeObjectUrlRef = useRef<string | null>(null);
  const loadRequestIdRef = useRef<number>(0);

  // React UI state
  const [activePreset, setActivePreset] = useState<GlbPresetId>('ferrari');
  const [loadedModelName, setLoadedModelName] = useState<string>(
    'Ferrari 458 Italia'
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const [parts, setParts] = useState<PartGroupSummary[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [partSearch, setPartSearch] = useState<string>('');
  const [customColor, setCustomColor] = useState<string>('#f1f5f9');

  const [activeCamera, setActiveCamera] = useState<GlbCameraPreset>('front34');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState<boolean>(false);

  // Right panel tabs & Sketchfab auto-search state
  const [rightTab, setRightTab] = useState<RightPanelTab>('edit');
  const [sketchfabQuery, setSketchfabQuery] = useState<string>('VW Gol G5');
  const [sketchfabResults, setSketchfabResults] = useState<SketchfabModelItem[]>(
    []
  );
  const [sketchfabSearching, setSketchfabSearching] = useState<boolean>(false);
  const [sketchfabError, setSketchfabError] = useState<string | null>(null);
  const [activeSketchfabModel, setActiveSketchfabModel] =
    useState<SketchfabModelItem | null>(null);
  const [sketchfabToken, setSketchfabToken] = useState<string>(() => {
    try {
      return window.localStorage.getItem(SKETCHFAB_TOKEN_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [tokenInputDraft, setTokenInputDraft] = useState<string>(() => {
    try {
      return window.localStorage.getItem(SKETCHFAB_TOKEN_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [tokenPanelOpen, setTokenPanelOpen] = useState<boolean>(false);
  const [importingModelUid, setImportingModelUid] = useState<string | null>(null);
  const [importFallback, setImportFallback] =
    useState<ImportFallbackNotice | null>(null);

  const hasAutoSearchedRef = useRef<boolean>(false);
  const searchAbortRef = useRef<AbortController | null>(null);

  const syncPartSummaries = useCallback(() => {
    const list: PartGroupSummary[] = [];
    partGroupsRef.current.forEach((group) => {
      list.push({
        id: group.id,
        label: group.label,
        category: group.category,
        meshCount: group.slots.length,
        appliedWrap: group.appliedWrap,
        customColor: group.customColor,
      });
    });

    list.sort((a, b) => {
      const catDiff =
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
      if (catDiff !== 0) return catDiff;
      return a.label.localeCompare(b.label);
    });

    setParts(list);
  }, []);

  const flashHighlightGroup = useCallback((groupId: string) => {
    const group = partGroupsRef.current.get(groupId);
    if (!group) return;

    const savedEmissives: Array<{
      mat: THREE.MeshStandardMaterial;
      color: THREE.Color;
      intensity: number;
    }> = [];

    for (const slot of group.slots) {
      const mat = slot.currentMaterial;
      if (mat instanceof THREE.MeshStandardMaterial) {
        savedEmissives.push({
          mat,
          color: mat.emissive.clone(),
          intensity: mat.emissiveIntensity,
        });
        mat.emissive.set('#38bdf8');
        mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 0.55);
        mat.needsUpdate = true;
      }
    }

    const timer = window.setTimeout(() => {
      for (const item of savedEmissives) {
        item.mat.emissive.copy(item.color);
        item.mat.emissiveIntensity = item.intensity;
        item.mat.needsUpdate = true;
      }
    }, 520);

    highlightTimersRef.current.push(timer);
  }, []);

  const animateCameraToPreset = useCallback((preset: GlbCameraPreset) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const bounds = carBoundsRef.current;
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const maxLen = Math.max(size.x, size.z, 3.8);

    const endPos = new THREE.Vector3();
    const endTarget = new THREE.Vector3(center.x, size.y * 0.42, center.z);

    if (preset === 'front34') {
      controls.minDistance = 1.6;
      controls.maxDistance = 12;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      endPos.set(maxLen * 0.78, size.y * 1.15, maxLen * 0.92);
    } else if (preset === 'rear34') {
      controls.minDistance = 1.6;
      controls.maxDistance = 12;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      endPos.set(-maxLen * 0.78, size.y * 1.15, -maxLen * 0.92);
    } else if (preset === 'side') {
      controls.minDistance = 1.6;
      controls.maxDistance = 12;
      controls.maxPolarAngle = Math.PI / 2 - 0.02;
      endPos.set(maxLen * 1.25, size.y * 0.78, 0.02);
    } else {
      // Interior (Cabine): coloca a câmera dentro da cabine olhando para o painel/volante
      controls.minDistance = 0.05;
      controls.maxDistance = 6;
      controls.maxPolarAngle = Math.PI * 0.85;
      endPos.set(center.x + size.x * 0.14, size.y * 0.72, center.z - size.z * 0.08);
      endTarget.set(center.x + size.x * 0.06, size.y * 0.62, center.z + size.z * 0.22);
    }

    cameraAnimRef.current = {
      startPos: camera.position.clone(),
      endPos,
      startTarget: controls.target.clone(),
      endTarget,
      progress: 0,
      duration: 0.75,
    };

    setActiveCamera(preset);
  }, []);

  const buildMaterialForWrap = useCallback(
    (wrapId: GlbWrapId, hexColor: string): THREE.MeshPhysicalMaterial => {
      if (wrapId === 'black-piano') {
        return new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#07080b'),
          roughness: 0.05,
          metalness: 0.15,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.85,
        });
      }

      if (wrapId === 'matte-black') {
        return new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#16181e'),
          roughness: 0.74,
          metalness: 0.08,
          clearcoat: 0.04,
          clearcoatRoughness: 0.55,
          bumpMap: matteNoiseTextureRef.current,
          bumpScale: 0.008,
          envMapIntensity: 0.55,
        });
      }

      if (wrapId === 'carbon') {
        return new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#1d2026'),
          map: carbonTextureRef.current,
          bumpMap: carbonTextureRef.current,
          bumpScale: 0.015,
          roughness: 0.26,
          metalness: 0.28,
          clearcoat: 0.9,
          clearcoatRoughness: 0.1,
          envMapIntensity: 1.45,
        });
      }

      if (wrapId === 'graphite') {
        return new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#3a404c'),
          metalness: 0.68,
          roughness: 0.22,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.55,
        });
      }

      // custom-paint
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hexColor),
        metalness: 0.32,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.65,
      });
    },
    []
  );

  const applyWrapToGroup = useCallback(
    (groupId: string, wrapId: GlbWrapId, hexColor?: string) => {
      const group = partGroupsRef.current.get(groupId);
      if (!group) return;

      const targetColor = hexColor ?? group.customColor ?? customColor;

      for (const slot of group.slots) {
        // Dispose previous custom material if it's not the original backup
        if (slot.currentMaterial !== slot.originalMaterial) {
          slot.currentMaterial.dispose();
        }

        const nextMat =
          wrapId === 'original'
            ? slot.originalMaterial.clone()
            : buildMaterialForWrap(wrapId, targetColor);

        slot.currentMaterial = nextMat;

        if (slot.materialIndex === -1) {
          slot.mesh.material = nextMat;
        } else if (Array.isArray(slot.mesh.material)) {
          const clonedArr = [...slot.mesh.material];
          clonedArr[slot.materialIndex] = nextMat;
          slot.mesh.material = clonedArr;
        }
      }

      group.appliedWrap = wrapId;
      if (hexColor) group.customColor = hexColor;
      syncPartSummaries();
    },
    [buildMaterialForWrap, customColor, syncPartSummaries]
  );

  const applyWrapToAllBodyParts = useCallback(
    (wrapId: GlbWrapId, hexColor?: string) => {
      let appliedAny = false;
      partGroupsRef.current.forEach((group, groupId) => {
        if (group.category === 'Lataria') {
          applyWrapToGroup(groupId, wrapId, hexColor);
          appliedAny = true;
        }
      });

      // Fallback: if model had no explicitly named body parts, apply to currently selected part
      if (!appliedAny && selectedPartId) {
        applyWrapToGroup(selectedPartId, wrapId, hexColor);
      }
    },
    [applyWrapToGroup, selectedPartId]
  );

  const handleResetAllParts = useCallback(() => {
    partGroupsRef.current.forEach((_, groupId) => {
      applyWrapToGroup(groupId, 'original');
    });
  }, [applyWrapToGroup]);

  const indexLoadedModel = useCallback(
    (root: THREE.Group) => {
      partGroupsRef.current.clear();
      meshToGroupIdRef.current.clear();

      let unnamedCounter = 0;

      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;

        obj.castShadow = true;
        obj.receiveShadow = true;

        const meshName = obj.name?.trim() || '';
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        const isMulti = Array.isArray(obj.material);

        const nextMaterials: THREE.Material[] = [];

        materials.forEach((mat, idx) => {
          if (!mat) return;
          const originalBackup = mat.clone();
          const workingClone = mat.clone();
          nextMaterials.push(workingClone);

          const matName = mat.name?.trim() || '';
          const baseKey = matName || meshName || `peca_${unnamedCounter++}`;
          const groupId = baseKey.toLowerCase();

          let group = partGroupsRef.current.get(groupId);
          if (!group) {
            const label = formatPartLabel(
              matName || meshName,
              partGroupsRef.current.size
            );
            group = {
              id: groupId,
              label,
              rawName: baseKey,
              category: classifyPartCategory(`${matName} ${meshName}`),
              slots: [],
              appliedWrap: 'original',
              customColor: '#f1f5f9',
            };
            partGroupsRef.current.set(groupId, group);
          }

          group.slots.push({
            mesh: obj,
            materialIndex: isMulti ? idx : -1,
            originalMaterial: originalBackup,
            currentMaterial: workingClone,
          });

          // Map mesh UUID to the first group it belongs to for raycaster selection
          if (!meshToGroupIdRef.current.has(obj.uuid)) {
            meshToGroupIdRef.current.set(obj.uuid, groupId);
          }
        });

        if (isMulti) {
          obj.material = nextMaterials;
        } else if (nextMaterials[0]) {
          obj.material = nextMaterials[0];
        }
      });

      syncPartSummaries();

      // Auto-select the primary body part if available
      let preferredId: string | null = null;
      partGroupsRef.current.forEach((g) => {
        if (!preferredId && g.category === 'Lataria') {
          preferredId = g.id;
        }
      });
      if (!preferredId) {
        const first = partGroupsRef.current.keys().next();
        preferredId = first.done ? null : first.value;
      }
      setSelectedPartId(preferredId);
    },
    [syncPartSummaries]
  );

  const loadGlbFromUrl = useCallback(
    (url: string, displayName: string, presetId: GlbPresetId) => {
      const scene = sceneRef.current;
      const loader = loaderRef.current;
      if (!scene || !loader) return;

      const requestId = ++loadRequestIdRef.current;
      setActiveSketchfabModel(null);
      setIsLoading(true);
      setLoadProgress(0);
      setErrorMessage(null);
      setActivePreset(presetId);
      setLoadedModelName(displayName);

      loader.load(
        url,
        (gltf) => {
          if (requestId !== loadRequestIdRef.current) {
            disposeObject3D(gltf.scene);
            return;
          }

          // Remove previous model cleanly
          if (currentModelRootRef.current) {
            scene.remove(currentModelRootRef.current);
            // Dispose stored original backups as well
            partGroupsRef.current.forEach((g) => {
              g.slots.forEach((s) => s.originalMaterial.dispose());
            });
            disposeObject3D(currentModelRootRef.current);
            currentModelRootRef.current = null;
          }

          const wrapper = new THREE.Group();
          const model = gltf.scene;
          wrapper.add(model);

          // Normalize scale to ~4.2m length, orient along Z if needed, center X/Z and rest wheels on y = 0
          const rawBox = new THREE.Box3().setFromObject(model);
          const rawSize = rawBox.getSize(new THREE.Vector3());

          if (rawSize.x > rawSize.z * 1.15) {
            model.rotation.y = Math.PI / 2;
            model.updateMatrixWorld(true);
          }

          const rotatedBox = new THREE.Box3().setFromObject(model);
          const rotatedSize = rotatedBox.getSize(new THREE.Vector3());
          const maxHorizontal = Math.max(rotatedSize.x, rotatedSize.z, 0.001);
          const scaleFactor = 4.2 / maxHorizontal;
          model.scale.multiplyScalar(scaleFactor);
          model.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(model);
          const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
          model.position.x -= scaledCenter.x;
          model.position.z -= scaledCenter.z;
          model.position.y -= scaledBox.min.y;
          model.updateMatrixWorld(true);

          const finalBox = new THREE.Box3().setFromObject(wrapper);
          carBoundsRef.current = finalBox;

          scene.add(wrapper);
          currentModelRootRef.current = wrapper;

          indexLoadedModel(wrapper);
          animateCameraToPreset('front34');

          setIsLoading(false);
          setLoadProgress(100);
        },
        (xhr) => {
          if (requestId !== loadRequestIdRef.current) return;
          if (xhr.total > 0) {
            setLoadProgress(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
          }
        },
        (err) => {
          if (requestId !== loadRequestIdRef.current) return;
          console.error('Erro ao carregar modelo .GLB:', err);
          setIsLoading(false);
          setErrorMessage(
            'Não foi possível carregar o modelo 3D. Verifique sua conexão com a internet ou importe um arquivo .GLB / .GLTF do seu computador.'
          );
        }
      );
    },
    [animateCameraToPreset, indexLoadedModel]
  );

  const handleImportFile = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
        setErrorMessage(
          'Formato inválido. Selecione ou arraste um arquivo .GLB ou .GLTF.'
        );
        return;
      }

      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }

      const objectUrl = URL.createObjectURL(file);
      activeObjectUrlRef.current = objectUrl;
      const cleanName = file.name.replace(/\.(glb|gltf)$/i, '');
      loadGlbFromUrl(objectUrl, cleanName, 'custom');
    },
    [loadGlbFromUrl]
  );

  // Initialize Three.js Studio Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090b10');
    scene.fog = new THREE.FogExp2('#090b10', 0.032);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.05,
      100
    );
    camera.position.set(3.4, 1.55, 4.0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio Environment PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Studio Lighting
    const hemiLight = new THREE.HemisphereLight('#dce6f7', '#141720', 0.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
    keyLight.position.set(5.5, 8.5, 5.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -3.8;
    keyLight.shadow.camera.right = 3.8;
    keyLight.shadow.camera.top = 3.8;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.9);
    rimLight.position.set(-5.0, 4.5, -5.5);
    scene.add(rimLight);

    // Reflective Dark Showroom Floor
    const floorGeo = new THREE.CircleGeometry(22, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0f1219'),
      roughness: 0.24,
      metalness: 0.35,
      envMapIntensity: 0.9,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Subtle Showroom Floor Ring
    const ringGeo = new THREE.RingGeometry(2.75, 2.82, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8'),
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.003;
    scene.add(ringMesh);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.minDistance = 1.6;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.autoRotateSpeed = 1.4;
    controls.target.set(0, 0.6, 0);
    controls.update();
    controlsRef.current = controls;

    const cancelCameraAnim = () => {
      cameraAnimRef.current = null;
    };
    controls.addEventListener('start', cancelCameraAnim);

    // Shared procedural wrap textures
    carbonTextureRef.current = createCarbonTexture();
    matteNoiseTextureRef.current = createMatteNoiseTexture();

    // GLTFLoader + DRACOLoader
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(DRACO_DECODER_PATH);
    dracoRef.current = dracoLoader;

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    loaderRef.current = gltfLoader;

    // Raycaster click-to-select piece (distinguishing click vs orbit drag)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownX = 0;
    let pointerDownY = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 6) return;
      if (!currentModelRootRef.current) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(currentModelRootRef.current, true);
      for (const hit of hits) {
        if (hit.object instanceof THREE.Mesh) {
          const groupId = meshToGroupIdRef.current.get(hit.object.uuid);
          if (groupId) {
            setSelectedPartId(groupId);
            setRightTab('edit');
            flashHighlightGroup(groupId);
            break;
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Render Loop
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      const anim = cameraAnimRef.current;
      if (anim) {
        anim.progress = Math.min(1, anim.progress + delta / anim.duration);
        // Cubic ease-out
        const t = 1 - Math.pow(1 - anim.progress, 3);
        camera.position.lerpVectors(anim.startPos, anim.endPos, t);
        controls.target.lerpVectors(anim.startTarget, anim.endTarget, t);
        if (anim.progress >= 1) {
          cameraAnimRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Load default Ferrari 458 Italia immediately
    const defaultModel = BUILTIN_MODELS[0];
    loadGlbFromUrl(defaultModel.url, defaultModel.name, defaultModel.id);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelCameraAnim);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      highlightTimersRef.current.forEach((id) => window.clearTimeout(id));
      highlightTimersRef.current = [];

      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }

      if (currentModelRootRef.current) {
        partGroupsRef.current.forEach((g) => {
          g.slots.forEach((s) => s.originalMaterial.dispose());
        });
        disposeObject3D(currentModelRootRef.current);
        currentModelRootRef.current = null;
      }

      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envRT.dispose();

      carbonTextureRef.current?.dispose();
      matteNoiseTextureRef.current?.dispose();
      dracoLoader.dispose();
      controls.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync auto-rotate with OrbitControls
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const handleScreenshot = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    const safeName = loadedModelName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `estudio-3d-${safeName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [loadedModelName]);

  const handleSelectPartFromList = useCallback(
    (partId: string) => {
      setSelectedPartId(partId);
      flashHighlightGroup(partId);
      const group = partGroupsRef.current.get(partId);
      if (group) {
        setCustomColor(group.customColor);
      }
    },
    [flashHighlightGroup]
  );

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === selectedPartId) ?? null,
    [parts, selectedPartId]
  );

  const filteredParts = useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    if (!q) return parts;
    return parts.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [parts, partSearch]);

  const handleRetryCurrent = useCallback(() => {
    const preset = BUILTIN_MODELS.find((m) => m.id === activePreset) ?? BUILTIN_MODELS[0];
    loadGlbFromUrl(preset.url, preset.name, preset.id);
  }, [activePreset, loadGlbFromUrl]);

  const searchSketchfabModels = useCallback(async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setSketchfabSearching(true);
    setSketchfabError(null);
    setImportFallback(null);

    try {
      const endpoint = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=12&q=${encodeURIComponent(
        trimmed
      )}`;
      const res = await fetch(endpoint, { signal: controller.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as SketchfabSearchResponse;
      setSketchfabResults(Array.isArray(data.results) ? data.results : []);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('Erro na busca Sketchfab:', err);
      setSketchfabError(
        'Não foi possível buscar modelos no Sketchfab agora. Verifique sua conexão e tente novamente.'
      );
    } finally {
      if (searchAbortRef.current === controller) {
        setSketchfabSearching(false);
      }
    }
  }, []);

  // Auto-search VW Gol G5 when opening the "Buscar 3D" tab for the first time
  useEffect(() => {
    if (rightTab === 'search' && !hasAutoSearchedRef.current) {
      hasAutoSearchedRef.current = true;
      void searchSketchfabModels(sketchfabQuery);
    }
  }, [rightTab, searchSketchfabModels, sketchfabQuery]);

  // Cleanup pending search fetch on unmount
  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  const handleSaveSketchfabToken = useCallback(() => {
    const cleaned = tokenInputDraft.trim();
    setSketchfabToken(cleaned);
    try {
      if (cleaned) {
        window.localStorage.setItem(SKETCHFAB_TOKEN_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(SKETCHFAB_TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [tokenInputDraft]);

  const handleClearSketchfabToken = useCallback(() => {
    setSketchfabToken('');
    setTokenInputDraft('');
    try {
      window.localStorage.removeItem(SKETCHFAB_TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleImportSketchfabGlb = useCallback(
    async (model: SketchfabModelItem) => {
      const token = sketchfabToken.trim();
      if (!token) {
        setTokenPanelOpen(true);
        return;
      }

      setImportingModelUid(model.uid);
      setImportFallback(null);

      try {
        const res = await fetch(
          `https://api.sketchfab.com/v3/models/${encodeURIComponent(
            model.uid
          )}/download`,
          {
            headers: {
              Authorization: `Token ${token}`,
            },
          }
        );

        if (res.status === 401 || res.status === 403) {
          setImportFallback({
            modelName: model.name,
            reason:
              'Token Sketchfab inválido ou sem permissão de download. Confira seu token gratuito em sketchfab.com/settings/password.',
            downloadUrl: `https://sketchfab.com/3d-models/${model.uid}`,
            isDirectGlb: false,
          });
          setTokenPanelOpen(true);
          return;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as SketchfabDownloadResponse;
        const glbUrl = data.glb?.url;

        if (!glbUrl) {
          setImportFallback({
            modelName: model.name,
            reason:
              'Este modelo não disponibiliza arquivo .GLB direto via API. Abra a página no Sketchfab para baixar o .GLB e arraste para a tela.',
            downloadUrl: `https://sketchfab.com/3d-models/${model.uid}`,
            isDirectGlb: false,
          });
          return;
        }

        // Try fetching the signed S3 .GLB directly into memory for GLTFLoader
        try {
          const glbRes = await fetch(glbUrl);
          if (!glbRes.ok) {
            throw new Error(`S3 HTTP ${glbRes.status}`);
          }
          const blob = await glbRes.blob();
          if (activeObjectUrlRef.current) {
            URL.revokeObjectURL(activeObjectUrlRef.current);
          }
          const objectUrl = URL.createObjectURL(blob);
          activeObjectUrlRef.current = objectUrl;
          setActiveSketchfabModel(null);
          setRightTab('edit');
          loadGlbFromUrl(objectUrl, model.name, 'custom');
        } catch (corsErr) {
          console.warn('Download direto .GLB bloqueado por CORS/S3:', corsErr);
          setImportFallback({
            modelName: model.name,
            reason:
              'O servidor do Sketchfab bloqueou o download direto via navegador (CORS). Clique abaixo para baixar o arquivo .GLB e arraste-o direto para esta tela!',
            downloadUrl: glbUrl,
            isDirectGlb: true,
          });
          window.open(glbUrl, '_blank', 'noopener,noreferrer');
        }
      } catch (err) {
        console.error('Erro ao solicitar download Sketchfab:', err);
        setImportFallback({
          modelName: model.name,
          reason:
            'Não foi possível obter o link de download automático. Você pode abrir o modelo no Sketchfab, baixar o .GLB e arrastar para a tela.',
          downloadUrl: `https://sketchfab.com/3d-models/${model.uid}`,
          isDirectGlb: false,
        });
      } finally {
        setImportingModelUid(null);
      }
    },
    [loadGlbFromUrl, sketchfabToken]
  );

  return (
    <div
      className="relative flex h-screen w-screen flex-col md:flex-row bg-zinc-950 text-zinc-100 overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleImportFile(file);
      }}
    >
      {/* Hidden File Input for .GLB / .GLTF */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImportFile(file);
          e.target.value = '';
        }}
      />

      {/* Fullscreen Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 backdrop-blur-md border-2 border-dashed border-sky-400 m-3 rounded-3xl">
          <div className="text-center space-y-3">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-400">
              <Upload className="h-8 w-8" />
            </div>
            <p className="text-lg font-bold text-white">
              Solte o arquivo .GLB ou .GLTF aqui
            </p>
            <p className="text-xs text-zinc-400">
              O carro será escalado, centralizado e apoiado automaticamente no estúdio 3D
            </p>
          </div>
        </div>
      )}

      {/* Main 3D Viewport */}
      <main className="relative flex-1 h-full overflow-hidden">
        <div
          ref={containerRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Estúdio 3D Real (.GLB / .GLTF)"
        />

        {/* Top Floating Bar */}
        <div className="pointer-events-none absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-white/10 bg-zinc-900/80 px-3.5 py-2 backdrop-blur-xl shadow-2xl">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">
                  {loadedModelName}
                </span>
                <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300 border border-sky-500/30">
                  3D Real (.GLB)
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                <MousePointerClick className="h-3 w-3 text-sky-400" />
                Clique em qualquer peça do carro (exterior ou interior) para editar
              </p>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-600/90 hover:bg-sky-500 px-3 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md transition cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar .GLB / .GLTF</span>
            </button>

            <button
              type="button"
              onClick={onBackToPhoto}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-600/90 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md transition cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Foto Realista (Gol G5)</span>
            </button>
          </div>
        </div>

        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/75 backdrop-blur-sm">
            <div className="w-72 rounded-2xl border border-white/10 bg-zinc-900/95 p-5 text-center shadow-2xl space-y-3">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-sky-400" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Carregando {loadedModelName}...
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Preparando malha 3D, interior e reflexos PBR
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-400 transition-all duration-200"
                  style={{ width: `${Math.max(8, loadProgress)}%` }}
                />
              </div>
              <p className="text-[11px] font-medium text-sky-300">
                {loadProgress > 0 ? `${loadProgress}%` : 'Baixando arquivo .GLB...'}
              </p>
            </div>
          </div>
        )}

        {/* Friendly Error Overlay */}
        {errorMessage && !isLoading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/80 backdrop-blur-sm p-4">
            <div className="max-w-md rounded-2xl border border-red-500/30 bg-zinc-900/95 p-5 text-center shadow-2xl space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-white">
                Falha ao carregar o modelo 3D
              </h3>
              <p className="text-xs text-zinc-300 leading-relaxed">{errorMessage}</p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleRetryCurrent}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Tentar Novamente
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-800 hover:bg-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Importar .GLB Local
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Floating Camera & Action Bar */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/10 bg-zinc-900/85 p-1.5 backdrop-blur-xl shadow-2xl max-w-[95%]">
          {(
            [
              { id: 'front34', label: 'Frente 3/4' },
              { id: 'rear34', label: 'Traseira 3/4' },
              { id: 'side', label: 'Lateral' },
              { id: 'interior', label: 'Interior (Cabine)' },
            ] as Array<{ id: GlbCameraPreset; label: string }>
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => animateCameraToPreset(cam.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                activeCamera === cam.id
                  ? 'bg-white text-zinc-950 shadow'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              {cam.label}
            </button>
          ))}

          <div className="mx-1 hidden sm:block h-5 w-px bg-white/15" />

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              autoRotate
                ? 'bg-sky-600 text-white shadow'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Girar 360°</span>
          </button>

          <button
            type="button"
            onClick={handleScreenshot}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tirar Foto (PNG)</span>
          </button>
        </div>

        {/* Sketchfab Real 3D Fullscreen Embed Overlay (when viewing a searched car) */}
        {activeSketchfabModel && (
          <div className="absolute inset-0 z-25 flex flex-col bg-zinc-950">
            {/* Clean Top Bar for Sketchfab 3D Viewer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-900/95 px-4 py-2.5 backdrop-blur-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
                  <Globe className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {activeSketchfabModel.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/30">
                      3D Real (Sketchfab)
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-zinc-400">
                    Por {activeSketchfabModel.user.displayName} •{' '}
                    {activeSketchfabModel.vertexCount.toLocaleString('pt-BR')} vértices
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sketchfabToken.trim() && (
                  <button
                    type="button"
                    disabled={importingModelUid === activeSketchfabModel.uid}
                    onClick={() => void handleImportSketchfabGlb(activeSketchfabModel)}
                    className="flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/90 hover:bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white shadow transition cursor-pointer disabled:opacity-60"
                  >
                    {importingModelUid === activeSketchfabModel.uid ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    <span>Editar/Envelopar em 3D</span>
                  </button>
                )}

                <a
                  href={`https://sketchfab.com/3d-models/${activeSketchfabModel.uid}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                  <span>Abrir no Sketchfab para Baixar .GLB</span>
                </a>

                <button
                  type="button"
                  onClick={() => setActiveSketchfabModel(null)}
                  className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white shadow transition cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar ao Editor de Envelopamento (.GLB)</span>
                </button>
              </div>
            </div>

            {/* Official Sketchfab 3D Embed Iframe */}
            <div className="relative flex-1 bg-zinc-950">
              <iframe
                key={activeSketchfabModel.uid}
                title={activeSketchfabModel.name}
                src={`https://sketchfab.com/models/${activeSketchfabModel.uid}/embed?autostart=1&ui_theme=dark&ui_infos=0&ui_watermark=0`}
                className="h-full w-full border-0"
                allow="autoplay; fullscreen; xr-spatial-tracking"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* Mobile Floating Toggle for Sidebar */}
        <button
          type="button"
          onClick={() => setMobilePanelOpen((o) => !o)}
          className="md:hidden fixed bottom-20 right-4 z-30 flex items-center gap-1.5 rounded-full bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white shadow-xl"
        >
          <Eye className="h-4 w-4" />
          {mobilePanelOpen ? 'Fechar Painel' : 'Abrir Painel'}
        </button>
      </main>

      {/* Right Studio Customization Panel */}
      <aside
        className={`${
          mobilePanelOpen
            ? 'fixed inset-x-0 bottom-0 top-16 z-30 flex'
            : 'hidden md:flex'
        } w-full md:w-[400px] flex-col border-l border-white/10 bg-zinc-900/95 backdrop-blur-xl overflow-hidden`}
      >
        {/* Header */}
        <div className="border-b border-white/10 px-4 py-3.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sky-400" />
              Estúdio 3D Real (.GLB)
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Exterior + interior reais editáveis por peça
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAllParts}
            title="Restaurar todas as peças ao original"
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-800/80 hover:bg-zinc-700 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Resetar Tudo
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-zinc-950/60 p-1.5">
          <button
            type="button"
            onClick={() => setRightTab('edit')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-semibold transition cursor-pointer ${
              rightTab === 'edit'
                ? 'bg-sky-600 text-white shadow'
                : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
            }`}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Editar Peças</span>
          </button>

          <button
            type="button"
            onClick={() => setRightTab('catalog')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-semibold transition cursor-pointer ${
              rightTab === 'catalog'
                ? 'bg-sky-600 text-white shadow'
                : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
            }`}
          >
            <Box className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Catálogo .GLB</span>
          </button>

          <button
            type="button"
            onClick={() => setRightTab('search')}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-semibold transition cursor-pointer ${
              rightTab === 'search'
                ? 'bg-sky-600 text-white shadow'
                : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Buscar 3D</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* TAB 1: EDITAR PEÇAS */}
          {rightTab === 'edit' && (
            <>
              {/* Selected Part Editor */}
              <section className="rounded-2xl border border-white/10 bg-zinc-950/75 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                      Peça Selecionada
                    </span>
                    <h3 className="text-sm font-bold text-white">
                      {selectedPart
                        ? selectedPart.label
                        : 'Clique em uma peça do carro'}
                    </h3>
                    {selectedPart && (
                      <p className="text-[11px] text-zinc-400">
                        Categoria: {selectedPart.category} •{' '}
                        {selectedPart.meshCount}{' '}
                        {selectedPart.meshCount === 1 ? 'malha' : 'malhas'}
                      </p>
                    )}
                  </div>
                  {selectedPart && (
                    <button
                      type="button"
                      onClick={() => applyWrapToGroup(selectedPart.id, 'original')}
                      className="rounded-lg border border-white/10 bg-zinc-900 hover:bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-300 transition cursor-pointer"
                    >
                      Resetar Peça
                    </button>
                  )}
                </div>

                {/* Wrap Finishes Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {WRAP_OPTIONS.map((wrap) => {
                    const isActive = selectedPart?.appliedWrap === wrap.id;
                    return (
                      <button
                        key={wrap.id}
                        type="button"
                        disabled={!selectedPart}
                        onClick={() => {
                          if (!selectedPart) return;
                          applyWrapToGroup(
                            selectedPart.id,
                            wrap.id,
                            wrap.id === 'custom-paint' ? customColor : undefined
                          );
                        }}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isActive
                            ? 'border-sky-500 bg-sky-500/15'
                            : 'border-white/10 bg-zinc-900/80 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-6 w-6 shrink-0 rounded-full border border-white/25 shadow-inner"
                          style={{ background: wrap.swatch }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-white">
                            {wrap.label}
                          </div>
                          <div className="truncate text-[10px] text-zinc-400">
                            {wrap.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Paint Color Picker & Swatches */}
                <div className="rounded-xl border border-white/10 bg-zinc-900/70 p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
                      <Palette className="h-3.5 w-3.5 text-sky-400" />
                      Cor da Pintura Customizada
                    </span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <span className="text-[10px] font-mono text-zinc-400 uppercase">
                        {customColor}
                      </span>
                      <input
                        type="color"
                        value={customColor}
                        onChange={(e) => {
                          const nextHex = e.target.value;
                          setCustomColor(nextHex);
                          if (selectedPart) {
                            applyWrapToGroup(
                              selectedPart.id,
                              'custom-paint',
                              nextHex
                            );
                          }
                        }}
                        className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        disabled={!selectedPart}
                        onClick={() => {
                          setCustomColor(swatch.hex);
                          if (selectedPart) {
                            applyWrapToGroup(
                              selectedPart.id,
                              'custom-paint',
                              swatch.hex
                            );
                          }
                        }}
                        className="h-6 w-6 rounded-full border border-white/25 shadow transition hover:scale-110 cursor-pointer disabled:opacity-40"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Quick Apply to All Body Parts */}
                {selectedPart && (
                  <button
                    type="button"
                    onClick={() =>
                      applyWrapToAllBodyParts(
                        selectedPart.appliedWrap,
                        selectedPart.appliedWrap === 'custom-paint'
                          ? customColor
                          : undefined
                      )
                    }
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/15 hover:bg-sky-500/25 py-2 text-xs font-semibold text-sky-200 transition cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Aplicar acabamento atual em toda a Lataria
                  </button>
                )}
              </section>

              {/* Parts / Materials List */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Peças & Materiais ({parts.length})
                  </h3>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={partSearch}
                    onChange={(e) => setPartSearch(e.target.value)}
                    placeholder="Filtrar peças (lataria, interior, rodas...)"
                    className="w-full rounded-xl border border-white/10 bg-zinc-950/70 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                  {filteredParts.map((part) => {
                    const isSelected = part.id === selectedPartId;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        onClick={() => handleSelectPartFromList(part.id)}
                        className={`w-full flex items-center justify-between rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                          isSelected
                            ? 'border-sky-500 bg-sky-500/15 text-white'
                            : 'border-white/5 bg-zinc-950/50 text-zinc-300 hover:border-white/20'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-xs font-medium">
                            {part.label}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {part.category}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            part.appliedWrap === 'original'
                              ? 'bg-white/5 text-zinc-400'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {WRAP_OPTIONS.find((w) => w.id === part.appliedWrap)
                            ?.label ?? 'Original'}
                        </span>
                      </button>
                    );
                  })}

                  {filteredParts.length === 0 && (
                    <p className="py-4 text-center text-xs text-zinc-500">
                      Nenhuma peça encontrada.
                    </p>
                  )}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: CATÁLOGO .GLB */}
          {rightTab === 'catalog' && (
            <>
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Carros 3D Prontos (Envelopáveis)
                  </h3>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    + Importar .GLB
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {BUILTIN_MODELS.map((model) => {
                    const isSelected =
                      activePreset === model.id && !activeSketchfabModel;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => {
                          loadGlbFromUrl(model.url, model.name, model.id);
                          setRightTab('edit');
                        }}
                        className={`flex items-center justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                          isSelected
                            ? 'border-sky-500 bg-sky-500/10 shadow-md shadow-sky-500/10'
                            : 'border-white/10 bg-zinc-950/60 hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold text-white">
                            {model.name}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {model.subtitle}
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-sky-400" />}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-dashed border-sky-500/35 bg-sky-500/5 p-4 text-center space-y-2.5">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
                  <Upload className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">
                    Importar qualquer carro .GLB / .GLTF
                  </h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                    Arraste um arquivo do seu computador para esta tela ou clique
                    abaixo. O carro é escalado e separado por peças automaticamente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Escolher Arquivo .GLB / .GLTF
                </button>
              </section>

              <section className="rounded-2xl border border-white/10 bg-zinc-950/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">
                    Links rápidos no Sketchfab
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRightTab('search')}
                    className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    Buscar aqui →
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  Baixe o modelo <strong className="text-zinc-200">.GLB</strong> no
                  Sketchfab e arraste o arquivo direto para esta tela:
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {SKETCHFAB_LINKS.map((item) => (
                    <a
                      key={item.name}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-zinc-900/90 hover:border-sky-500/40 hover:bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition"
                    >
                      <span className="truncate">{item.name}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-sky-400" />
                    </a>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* TAB 3: BUSCAR 3D (AUTOMÁTICO — API SKETCHFAB) */}
          {rightTab === 'search' && (
            <>
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5" />
                    Buscar 3D (Automático)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Pesquise qualquer carro e ano reais via API oficial do Sketchfab
                  </p>
                </div>

                {/* Expandable Token Block for 1-Click Auto .GLB Import */}
                <div className="rounded-xl border border-white/10 bg-zinc-950/75 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setTokenPanelOpen((o) => !o)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/5 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <KeyRound
                        className={`h-3.5 w-3.5 shrink-0 ${
                          sketchfabToken.trim()
                            ? 'text-emerald-400'
                            : 'text-zinc-400'
                        }`}
                      />
                      <span className="truncate text-[11px] font-semibold text-zinc-200">
                        Importação Automática .GLB (Token Sketchfab)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {sketchfabToken.trim() && (
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 border border-emerald-500/30">
                          Ativo
                        </span>
                      )}
                      {tokenPanelOpen ? (
                        <ChevronUp className="h-3.5 w-3.5 text-zinc-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                    </div>
                  </button>

                  {tokenPanelOpen && (
                    <div className="border-t border-white/10 p-3 space-y-2.5 bg-zinc-900/50">
                      <p className="text-[11px] leading-relaxed text-zinc-400">
                        Cole seu token gratuito do Sketchfab (salvo apenas no seu
                        navegador) para habilitar o botão{' '}
                        <strong className="text-zinc-200">
                          Editar/Envelopar em 3D
                        </strong>{' '}
                        direto no estúdio:
                      </p>
                      <a
                        href="https://sketchfab.com/settings/password"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                      >
                        Obter token gratuito em sketchfab.com/settings/password
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <div className="flex gap-1.5">
                        <input
                          type="password"
                          value={tokenInputDraft}
                          onChange={(e) => setTokenInputDraft(e.target.value)}
                          placeholder="Cole seu API Token do Sketchfab..."
                          className="flex-1 min-w-0 rounded-lg border border-white/10 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleSaveSketchfabToken}
                          className="rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                        >
                          Salvar
                        </button>
                        {sketchfabToken.trim() && (
                          <button
                            type="button"
                            onClick={handleClearSketchfabToken}
                            title="Remover token salvo"
                            className="rounded-lg border border-white/10 bg-zinc-800 hover:bg-red-500/20 hover:text-red-300 px-2 py-1.5 text-zinc-300 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Search Input Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void searchSketchfabModels(sketchfabQuery);
                  }}
                  className="flex gap-1.5"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                    <input
                      type="text"
                      value={sketchfabQuery}
                      onChange={(e) => setSketchfabQuery(e.target.value)}
                      placeholder="Ex: VW Gol G5, Honda Civic 2020..."
                      className="w-full rounded-xl border border-white/10 bg-zinc-950/80 py-2 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={sketchfabSearching}
                    className="flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-50"
                  >
                    {sketchfabSearching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    <span>Buscar</span>
                  </button>
                </form>

                {/* Quick 1-Click Car Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CAR_CHIPS.map((chip) => {
                    const isActiveChip =
                      sketchfabQuery.trim().toLowerCase() === chip.toLowerCase();
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setSketchfabQuery(chip);
                          void searchSketchfabModels(chip);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition cursor-pointer ${
                          isActiveChip
                            ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-zinc-950/70 text-zinc-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Friendly Fallback Banner for CORS / Non-GLB Download */}
              {importFallback && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-bold text-amber-200">
                        {importFallback.modelName}
                      </p>
                      <p className="text-[11px] leading-relaxed text-amber-100/90">
                        {importFallback.reason}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <a
                      href={importFallback.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-2.5 py-1.5 text-[11px] font-bold text-zinc-950 transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {importFallback.isDirectGlb
                        ? 'Baixar .GLB e arrastar aqui'
                        : 'Abrir no Sketchfab'}
                    </a>
                    <button
                      type="button"
                      onClick={() => setImportFallback(null)}
                      className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-white/10 cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              )}

              {/* Search Error */}
              {sketchfabError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center space-y-2">
                  <p className="text-xs text-red-200">{sketchfabError}</p>
                  <button
                    type="button"
                    onClick={() => void searchSketchfabModels(sketchfabQuery)}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 px-3 py-1 text-[11px] font-semibold text-red-100 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Tentar novamente
                  </button>
                </div>
              )}

              {/* Search Loading State */}
              {sketchfabSearching && (
                <div className="py-10 text-center space-y-2.5">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-sky-400" />
                  <p className="text-xs font-medium text-zinc-300">
                    Buscando modelos 3D reais de "{sketchfabQuery}"...
                  </p>
                </div>
              )}

              {/* Results Grid */}
              {!sketchfabSearching && !sketchfabError && (
                <div className="space-y-3">
                  {sketchfabResults.length > 0 && (
                    <p className="text-[11px] text-zinc-400">
                      {sketchfabResults.length} carros 3D reais encontrados para{' '}
                      <strong className="text-zinc-200">{sketchfabQuery}</strong>
                    </p>
                  )}

                  {sketchfabResults.map((model) => {
                    const thumbUrl = pickBestThumbnail(model.thumbnails?.images);
                    const isViewing = activeSketchfabModel?.uid === model.uid;
                    const isImporting = importingModelUid === model.uid;

                    return (
                      <article
                        key={model.uid}
                        className={`overflow-hidden rounded-2xl border transition ${
                          isViewing
                            ? 'border-sky-500 bg-sky-500/10 shadow-lg shadow-sky-500/10'
                            : 'border-white/10 bg-zinc-950/75 hover:border-white/25'
                        }`}
                      >
                        {/* Real Thumbnail */}
                        <div className="relative aspect-[16/9] w-full bg-zinc-900 overflow-hidden">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={model.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-zinc-600">
                              <Car className="h-8 w-8" />
                            </div>
                          )}
                          <span className="absolute bottom-2 right-2 rounded-md bg-zinc-950/85 px-2 py-0.5 text-[10px] font-semibold text-zinc-200 backdrop-blur-md border border-white/10">
                            {model.vertexCount.toLocaleString('pt-BR')} vértices
                          </span>
                        </div>

                        {/* Model Info & Actions */}
                        <div className="p-3 space-y-2.5">
                          <div>
                            <h4 className="line-clamp-1 text-xs font-bold text-white">
                              {model.name}
                            </h4>
                            <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                              Autor: {model.user.displayName}
                            </p>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSketchfabModel(model);
                                  setMobilePanelOpen(false);
                                }}
                                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                  isViewing
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                                }`}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>
                                  {isViewing
                                    ? 'Visualizando em 3D Real'
                                    : 'Ver em 3D Real'}
                                </span>
                              </button>

                              <a
                                href={`https://sketchfab.com/3d-models/${model.uid}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir no Sketchfab para baixar .GLB"
                                className="flex items-center justify-center rounded-xl border border-white/10 bg-zinc-900 hover:bg-zinc-800 p-2 text-zinc-300 hover:text-sky-300 transition"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>

                            {sketchfabToken.trim() && (
                              <button
                                type="button"
                                disabled={isImporting}
                                onClick={() => void handleImportSketchfabGlb(model)}
                                className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-600/20 hover:bg-violet-600/35 px-3 py-1.5 text-[11px] font-semibold text-violet-200 transition cursor-pointer disabled:opacity-50"
                              >
                                {isImporting ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>Baixando .GLB para o Editor...</span>
                                  </>
                                ) : (
                                  <>
                                    <Wand2 className="h-3.5 w-3.5" />
                                    <span>Editar/Envelopar em 3D</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}

                  {sketchfabResults.length === 0 && (
                    <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-5 text-center space-y-1">
                      <p className="text-xs font-semibold text-zinc-300">
                        Nenhum carro 3D encontrado
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Tente outro modelo ou ano (ex: &quot;VW Gol G5&quot;,
                        &quot;Golf GTI&quot;, &quot;Civic&quot;).
                      </p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

export default RealGlbStudio;
