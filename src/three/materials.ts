import * as THREE from 'three';
import type { CarCustomization, WrapFinish, WrapZone } from '../types/car';

export function createEmptyZoneMap(): Record<WrapZone, THREE.Mesh[]> {
  return {
    frontMouth: [],
    frontBumper: [],
    frontLip: [],
    hood: [],
    roof: [],
    mirrors: [],
    bPillar: [],
    sideSkirts: [],
    rearLower: [],
    spoiler: [],
  };
}

export function createCarbonTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#14161a';
    ctx.fillRect(0, 0, size, size);

    const cells = 4;
    const cell = size / cells;

    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const x = col * cell;
        const y = row * cell;
        const phase = (row + col) % 4;
        const isHorizontal = phase < 2;

        if (isHorizontal) {
          const grad = ctx.createLinearGradient(x, y, x, y + cell);
          grad.addColorStop(0, '#101216');
          grad.addColorStop(0.22, '#2d3138');
          grad.addColorStop(0.5, '#4c525e');
          grad.addColorStop(0.78, '#282c33');
          grad.addColorStop(1, '#0e1014');
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, cell, cell);

          // Micro-strands along the horizontal weave
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(x, y + cell * 0.35, cell, 1.5);
          ctx.fillRect(x, y + cell * 0.6, cell, 1.5);

          // Subtle diagonal sheen difference between phase 0 and 1
          ctx.fillStyle = phase === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(x, y, cell, cell);
        } else {
          const grad = ctx.createLinearGradient(x, y, x + cell, y);
          grad.addColorStop(0, '#0d0f12');
          grad.addColorStop(0.22, '#22262c');
          grad.addColorStop(0.5, '#3b404a');
          grad.addColorStop(0.78, '#1e2228');
          grad.addColorStop(1, '#0b0d10');
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, cell, cell);

          // Micro-strands along the vertical weave
          ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
          ctx.fillRect(x + cell * 0.35, y, 1.5, cell);
          ctx.fillRect(x + cell * 0.6, y, 1.5, cell);

          ctx.fillStyle = phase === 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
          ctx.fillRect(x, y, cell, cell);
        }

        // Crisp dark seam between weave cells
        ctx.strokeStyle = 'rgba(5, 6, 8, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createMatteNoiseTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    // Deterministic pseudo-random micro-grain for sandblasted matte finish
    let seed = 4219;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const n = (seed / 2147483647) * 2 - 1;
      const value = Math.round(128 + n * 18);
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }

    ctx.putImageData(imgData, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(14, 14);
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function normalizePlateText(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 7);
  return cleaned.length > 0 ? cleaned : 'BRA2E19';
}

export function createMercosulPlateTexture(plateText: string): THREE.CanvasTexture {
  const width = 512;
  const height = 168;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const formatted = normalizePlateText(plateText);

  if (ctx) {
    const radius = 12;

    const drawRoundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      r: number
    ) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    // Base dark outer background
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, width, height);

    // Clip to rounded plate body
    ctx.save();
    drawRoundedRect(4, 4, width - 8, height - 8, radius);
    ctx.clip();

    // Crisp white metallic plate background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#f8fafc');
    bgGrad.addColorStop(0.5, '#eef2f6');
    bgGrad.addColorStop(1, '#e4e9ef');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Top Mercosul blue bar
    const barHeight = 40;
    ctx.fillStyle = '#003399';
    ctx.fillRect(0, 0, width, barHeight);

    // Subtle Mercosul emblem (left side of blue bar)
    ctx.fillStyle = '#ffffff';
    const starCoords: Array<[number, number]> = [
      [26, 20],
      [34, 15],
      [42, 20],
      [34, 25],
    ];
    for (const [sx, sy] of starCoords) {
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 31);
    ctx.quadraticCurveTo(34, 27, 48, 31);
    ctx.stroke();

    // "BRASIL" header text
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px "Segoe UI", Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BRASIL', width / 2, barHeight / 2 + 2);

    // Small Brazilian flag on top-right
    const flagW = 36;
    const flagH = 24;
    const flagX = width - flagW - 18;
    const flagY = (barHeight - flagH) / 2 + 1;

    ctx.fillStyle = '#009c3b';
    ctx.fillRect(flagX, flagY, flagW, flagH);

    // Yellow diamond
    ctx.fillStyle = '#ffdf00';
    ctx.beginPath();
    ctx.moveTo(flagX + flagW / 2, flagY + 3);
    ctx.lineTo(flagX + flagW - 3, flagY + flagH / 2);
    ctx.lineTo(flagX + flagW / 2, flagY + flagH - 3);
    ctx.lineTo(flagX + 3, flagY + flagH / 2);
    ctx.closePath();
    ctx.fill();

    // Blue globe
    ctx.fillStyle = '#002776';
    ctx.beginPath();
    ctx.arc(flagX + flagW / 2, flagY + flagH / 2, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle white band across globe
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(flagX + flagW / 2 - 1, flagY + flagH / 2 + 4, 6.2, -2.2, -0.9);
    ctx.stroke();

    // Small "BR" mark at bottom-left
    ctx.fillStyle = '#182030';
    ctx.font = '800 18px "Segoe UI", Arial, Helvetica, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('BR', 18, height - 14);

    // Main plate characters (bold black, centered)
    ctx.fillStyle = '#0c0f14';
    ctx.font = '900 84px "Arial Black", "Segoe UI", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const chars = formatted.split('');
    const totalSpacing = 54;
    const startX = width / 2 - ((chars.length - 1) * totalSpacing) / 2 + 8;
    const textY = barHeight + (height - barHeight) / 2 + 4;

    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], startX + i * totalSpacing, textY);
    }

    ctx.restore();

    // Crisp dark inner border around the plate
    drawRoundedRect(5, 5, width - 10, height - 10, radius);
    ctx.strokeStyle = '#1b1f27';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export class CarMaterialLibrary {
  public readonly bodyPaint: THREE.MeshPhysicalMaterial;
  public readonly wraps: Record<WrapFinish, THREE.MeshPhysicalMaterial>;
  public readonly glass: THREE.MeshPhysicalMaterial;
  public readonly chrome: THREE.MeshStandardMaterial;
  public readonly darkTrim: THREE.MeshStandardMaterial;
  public readonly tireRubber: THREE.MeshStandardMaterial;
  public readonly brakeDisc: THREE.MeshStandardMaterial;
  public readonly headlightLens: THREE.MeshPhysicalMaterial;
  public readonly headlightHousing: THREE.MeshStandardMaterial;
  public readonly headlightBeam: THREE.MeshStandardMaterial;
  public readonly taillightLens: THREE.MeshPhysicalMaterial;
  public readonly plateMat: THREE.MeshStandardMaterial;
  public readonly wheelMat: THREE.MeshPhysicalMaterial;
  public readonly caliperMat: THREE.MeshStandardMaterial;

  private readonly carbonTexture: THREE.CanvasTexture;
  private readonly matteNoiseTexture: THREE.CanvasTexture;
  private plateTexture: THREE.CanvasTexture | null = null;
  private lastPlateText = '';

  constructor(initialConfig?: CarCustomization) {
    this.carbonTexture = createCarbonTexture();
    this.matteNoiseTexture = createMatteNoiseTexture();

    this.bodyPaint = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e6e8ec'),
      metalness: 0.35,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.55,
    });

    const blackPiano = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#07080a'),
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    });

    const matteBlack = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#16181c'),
      roughness: 0.72,
      metalness: 0.08,
      clearcoat: 0.05,
      clearcoatRoughness: 0.55,
      bumpMap: this.matteNoiseTexture,
      bumpScale: 0.008,
      envMapIntensity: 0.55,
    });

    const carbon = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1a1c20'),
      map: this.carbonTexture,
      bumpMap: this.carbonTexture,
      bumpScale: 0.014,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      roughness: 0.28,
      metalness: 0.25,
      envMapIntensity: 1.35,
    });

    const graphite = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#3a404a'),
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.45,
    });

    const redAccent = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#cc1622'),
      metalness: 0.2,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.5,
    });

    this.wraps = {
      original: this.bodyPaint,
      'black-piano': blackPiano,
      'matte-black': matteBlack,
      carbon,
      graphite,
      'red-accent': redAccent,
    };

    this.glass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#111820'),
      metalness: 0.1,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.9,
    });

    this.chrome = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e8ecf2'),
      metalness: 0.96,
      roughness: 0.08,
      envMapIntensity: 1.8,
    });

    this.darkTrim = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1a1d22'),
      metalness: 0.08,
      roughness: 0.68,
      envMapIntensity: 0.5,
    });

    this.tireRubber = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#151618'),
      metalness: 0.02,
      roughness: 0.88,
      envMapIntensity: 0.3,
    });

    this.brakeDisc = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9ea4ad'),
      metalness: 0.86,
      roughness: 0.34,
      envMapIntensity: 1.1,
    });

    this.headlightLens = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eef4ff'),
      metalness: 0.05,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.36,
      envMapIntensity: 1.7,
    });

    this.headlightHousing = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d4dae3'),
      metalness: 0.88,
      roughness: 0.15,
      envMapIntensity: 1.4,
    });

    this.headlightBeam = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#f4f8ff'),
      emissiveIntensity: 2.8,
      roughness: 0.15,
      metalness: 0.1,
    });

    this.taillightLens = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b80d18'),
      emissive: new THREE.Color('#ff1420'),
      emissiveIntensity: 1.8,
      metalness: 0.12,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.88,
      envMapIntensity: 1.4,
    });

    this.plateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      metalness: 0.15,
      roughness: 0.32,
      envMapIntensity: 0.8,
    });

    this.wheelMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c8ced6'),
      metalness: 0.85,
      roughness: 0.2,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.5,
    });

    this.caliperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d61c24'),
      metalness: 0.35,
      roughness: 0.28,
      envMapIntensity: 1.0,
    });

    if (initialConfig) {
      this.updateFromConfig(initialConfig);
    } else {
      this.updatePlateTexture('BRA2E19');
    }
  }

  private updatePlateTexture(plateText: string): void {
    const normalized = normalizePlateText(plateText);
    if (normalized === this.lastPlateText && this.plateTexture) {
      return;
    }

    if (this.plateTexture) {
      this.plateTexture.dispose();
    }

    this.plateTexture = createMercosulPlateTexture(normalized);
    this.lastPlateText = normalized;
    this.plateMat.map = this.plateTexture;
    this.plateMat.needsUpdate = true;
  }

  public updateFromConfig(config: CarCustomization): void {
    // 1. Body paint color & finish
    this.bodyPaint.color.set(config.bodyColor);
    switch (config.bodyFinish) {
      case 'gloss':
        this.bodyPaint.metalness = 0.12;
        this.bodyPaint.roughness = 0.14;
        this.bodyPaint.clearcoat = 1.0;
        this.bodyPaint.clearcoatRoughness = 0.05;
        this.bodyPaint.envMapIntensity = 1.5;
        this.bodyPaint.iridescence = 0.0;
        this.bodyPaint.sheen = 0.0;
        break;
      case 'metallic':
        this.bodyPaint.metalness = 0.62;
        this.bodyPaint.roughness = 0.22;
        this.bodyPaint.clearcoat = 1.0;
        this.bodyPaint.clearcoatRoughness = 0.06;
        this.bodyPaint.envMapIntensity = 1.65;
        this.bodyPaint.iridescence = 0.0;
        this.bodyPaint.sheen = 0.0;
        break;
      case 'matte':
        this.bodyPaint.metalness = 0.18;
        this.bodyPaint.roughness = 0.68;
        this.bodyPaint.clearcoat = 0.06;
        this.bodyPaint.clearcoatRoughness = 0.55;
        this.bodyPaint.envMapIntensity = 0.65;
        this.bodyPaint.iridescence = 0.0;
        this.bodyPaint.sheen = 0.0;
        break;
      case 'pearl':
        this.bodyPaint.metalness = 0.38;
        this.bodyPaint.roughness = 0.18;
        this.bodyPaint.clearcoat = 1.0;
        this.bodyPaint.clearcoatRoughness = 0.04;
        this.bodyPaint.envMapIntensity = 1.75;
        this.bodyPaint.iridescence = 0.65;
        this.bodyPaint.iridescenceIOR = 1.35;
        this.bodyPaint.sheen = 0.35;
        this.bodyPaint.sheenRoughness = 0.25;
        break;
    }

    // 2. Window tint (0 = light factory glass, 1 = G5 dark tint)
    const tint = THREE.MathUtils.clamp(config.windowTint, 0, 1);
    const lightGlass = new THREE.Color('#4a5c6a');
    const darkGlass = new THREE.Color('#050709');
    this.glass.color.copy(lightGlass).lerp(darkGlass, tint);
    this.glass.opacity = THREE.MathUtils.lerp(0.42, 0.94, tint);

    // 3. Headlight smoke (máscara negra)
    if (config.headlightSmoke) {
      this.headlightHousing.color.set('#0a0c10');
      this.headlightHousing.metalness = 0.35;
      this.headlightHousing.roughness = 0.22;
      this.headlightLens.color.set('#6e7682');
      this.headlightLens.opacity = 0.52;
    } else {
      this.headlightHousing.color.set('#d4dae3');
      this.headlightHousing.metalness = 0.88;
      this.headlightHousing.roughness = 0.15;
      this.headlightLens.color.set('#eef4ff');
      this.headlightLens.opacity = 0.36;
    }

    // 4. Taillight smoke (lanterna fumê)
    if (config.taillightSmoke) {
      this.taillightLens.color.set('#38060a');
      this.taillightLens.opacity = 0.92;
    } else {
      this.taillightLens.color.set('#b80d18');
      this.taillightLens.opacity = 0.86;
    }

    // 5. Lights on/off emissive intensity
    if (config.showLightsOn) {
      this.headlightBeam.color.set('#ffffff');
      this.headlightBeam.emissive.set('#f4f8ff');
      this.headlightBeam.emissiveIntensity = 3.2;

      this.taillightLens.emissive.set('#ff1420');
      this.taillightLens.emissiveIntensity = config.taillightSmoke ? 1.7 : 2.3;
    } else {
      this.headlightBeam.color.set('#a6b0bf');
      this.headlightBeam.emissive.set('#d8e4ff');
      this.headlightBeam.emissiveIntensity = 0.08;

      this.taillightLens.emissive.set('#66050a');
      this.taillightLens.emissiveIntensity = 0.04;
    }

    // 6. Wheel & caliper colors
    this.wheelMat.color.set(config.wheelColor);
    this.caliperMat.color.set(config.caliperColor);

    // 7. Mercosul license plate texture (recreated only on text change)
    this.updatePlateTexture(config.plateText);
  }

  public getWrapMaterial(finish: WrapFinish): THREE.MeshPhysicalMaterial {
    return this.wraps[finish];
  }

  public dispose(): void {
    this.carbonTexture.dispose();
    this.matteNoiseTexture.dispose();
    if (this.plateTexture) {
      this.plateTexture.dispose();
      this.plateTexture = null;
    }

    const uniqueMaterials = new Set<THREE.Material>([
      this.bodyPaint,
      ...Object.values(this.wraps),
      this.glass,
      this.chrome,
      this.darkTrim,
      this.tireRubber,
      this.brakeDisc,
      this.headlightLens,
      this.headlightHousing,
      this.headlightBeam,
      this.taillightLens,
      this.plateMat,
      this.wheelMat,
      this.caliperMat,
    ]);

    for (const mat of uniqueMaterials) {
      mat.dispose();
    }
  }
}
