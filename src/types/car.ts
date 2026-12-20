import type * as THREE from 'three';

export type CarModelId = 'gol-g5' | 'golf-gti' | 'civic-g10' | 'onix-rs';

export type WrapFinish = 'original' | 'black-piano' | 'matte-black' | 'carbon' | 'graphite' | 'red-accent';

export type WheelStyle = 'vw-5spoke' | 'bbs-mesh' | 'orbital' | 'concave-sport';

export type CameraPreset = 'front34' | 'rear34' | 'front' | 'rear' | 'side' | 'top';

export type WrapZone =
  | 'frontMouth'
  | 'frontBumper'
  | 'frontLip'
  | 'hood'
  | 'roof'
  | 'mirrors'
  | 'bPillar'
  | 'sideSkirts'
  | 'rearLower'
  | 'spoiler';

export interface CarCustomization {
  model: CarModelId;
  bodyColor: string;
  bodyFinish: 'gloss' | 'metallic' | 'matte' | 'pearl';
  wraps: Record<WrapZone, WrapFinish>;
  wheelStyle: WheelStyle;
  wheelColor: string;
  caliperColor: string;
  suspensionDrop: number; // 0 (original) to 1 (rebaixado)
  windowTint: number; // 0 (claro) to 1 (G5 escuro)
  headlightSmoke: boolean; // máscara negra
  taillightSmoke: boolean; // lanterna fumê
  plateText: string;
  showLightsOn: boolean;
}

export interface CarModelInfo {
  id: CarModelId;
  name: string;
  subtitle: string;
  year: string;
  category: string;
  wheelbase: number;
  trackWidth: number;
  wheelRadius: number;
}

export interface BuiltCarModel {
  root: THREE.Group;
  bodyGroup: THREE.Group; // moves up/down with suspensionDrop
  wheelNodes: THREE.Group[]; // 4 wheel anchor groups (FL, FR, RL, RR)
  zoneMeshes: Record<WrapZone, THREE.Mesh[]>;
  bodyMeshes: THREE.Mesh[];
  glassMeshes: THREE.Mesh[];
  headlightLensMeshes: THREE.Mesh[];
  headlightHousingMeshes: THREE.Mesh[];
  headlightBeamMeshes: THREE.Mesh[];
  taillightMeshes: THREE.Mesh[];
  plateMeshes: THREE.Mesh[];
  wheelRadius: number;
  wheelWidth: number;
}

export interface CarPreset {
  id: string;
  name: string;
  description: string;
  config: Partial<CarCustomization>;
}
