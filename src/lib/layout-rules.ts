/**
 * SiliconVerse AI — Layout Design Rules
 * SKY130 PDK compatible DRC rules for layout playground
 * All dimensions in lambda (λ) units where 1λ = 0.45μm for SKY130
 */

export const SKY130_LAMBDA = 0.45; // um

export const DRC_RULES = {
  // Metal1 rules
  M1_MIN_WIDTH: 2,      // 2λ = 0.9μm
  M1_MIN_SPACING: 2,    // 2λ
  M1_MIN_AREA: 4,       // 4λ²

  // Metal2 rules
  M2_MIN_WIDTH: 2,
  M2_MIN_SPACING: 2,

  // Metal3 rules
  M3_MIN_WIDTH: 2,
  M3_MIN_SPACING: 2,

  // Poly rules
  POLY_MIN_WIDTH: 2,
  POLY_MIN_SPACING: 2,
  POLY_MIN_LENGTH: 2,

  // Diffusion (Active) rules
  DIFF_MIN_WIDTH: 2,
  DIFF_MIN_SPACING: 2,
  DIFF_MIN_ENCLOSURE: 1, // poly over diffusion

  // Contact rules
  CONTACT_MIN_WIDTH: 2,
  CONTACT_MIN_HEIGHT: 2,
  CONTACT_MIN_SPACING: 2,
  CONTACT_MIN_ENCLOSURE: 1, // metal over contact

  // Well rules
  NWELL_MIN_WIDTH: 6,
  NWELL_MIN_SPACING: 6,
  NWELL_MIN_ENCLOSURE: 3, // well over diffusion

  // Via rules
  VIA_MIN_WIDTH: 2,
  VIA_MIN_HEIGHT: 2,
  VIA_MIN_SPACING: 2,
} as const;

// Predefined layout components (DRC-correct by construction)
export const DEVICE_LIBRARY = {
  nmos: {
    name: 'NMOS',
    symbol: 'nmos',
    color: '#4ade80', // semiconductor green
    width: 4,   // 2λ wide, 2λ tall
    height: 2,
    ports: [
      { name: 'G', x: 2, y: 0, layer: 'poly' },
      { name: 'S', x: 0, y: 2, layer: 'diff' },
      { name: 'D', x: 4, y: 2, layer: 'diff' },
    ],
    description: 'N-channel MOSFET - 4λ × 2λ',
  },
  pmos: {
    name: 'PMOS',
    symbol: 'pmos',
    color: '#38bdf8', // electric blue
    width: 4,
    height: 2,
    ports: [
      { name: 'G', x: 2, y: 0, layer: 'poly' },
      { name: 'S', x: 0, y: 2, layer: 'diff' },
      { name: 'D', x: 4, y: 2, layer: 'diff' },
    ],
    description: 'P-channel MOSFET - 4λ × 2λ',
  },
  contact: {
    name: 'Contact',
    symbol: 'contact',
    color: '#f0f9ff',
    width: 2,
    height: 2,
    ports: [],
    description: 'Via contact - 2λ × 2λ',
  },
  resistor: {
    name: 'Resistor (Poly)',
    symbol: 'resistor',
    color: '#22c55e',
    width: 2,
    height: 6,
    ports: [
      { name: 'P1', x: 1, y: 0, layer: 'poly' },
      { name: 'P2', x: 1, y: 6, layer: 'poly' },
    ],
    description: 'Poly resistor - 2λ × 6λ',
  },
  capacitor: {
    name: 'MIM Capacitor',
    symbol: 'capacitor',
    color: '#fbbf24',
    width: 4,
    height: 4,
    ports: [
      { name: 'PLATE1', x: 2, y: 0, layer: 'metal1' },
      { name: 'PLATE2', x: 2, y: 4, layer: 'metal2' },
    ],
    description: 'MIM Capacitor - 4λ × 4λ',
  },
} as const;

// Design Rule Check results
export interface DRCViolation {
  id: string;
  rule: string;
  severity: 'error' | 'warning';
  message: string;
  elementId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutElement {
  id: string;
  type: 'nmos' | 'pmos' | 'contact' | 'resistor' | 'capacitor' | 'wire' | 'via';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  layer: string;
  connections: string[];
}

/**
 * DRC Checker - Validates layout against SKY130 rules
 */
export class DRCChecker {
  private rules = DRC_RULES;

  check(elements: LayoutElement[]): DRCViolation[] {
    const violations: DRCViolation[] = [];

    // Check each element individually
    for (const element of elements) {
      violations.push(...this.checkElement(element));
    }

    // Check pairwise interactions
    for (let i = 0; i < elements.length; i++) {
      for (let j = i + 1; j < elements.length; j++) {
        violations.push(...this.checkPair(elements[i], elements[j]));
      }
    }

    return violations;
  }

  private checkElement(element: LayoutElement): DRCViolation[] {
    const violations: DRCViolation[] = [];
    const { type, width, height, x, y, id } = element;

    // Minimum width/height checks
    const minDimension = this.getMinDimension(type);
    if (width < minDimension) {
      violations.push({
        id: `${id}-min-width`,
        rule: 'MIN_WIDTH',
        severity: 'error',
        message: `${type} width ${width}λ is less than minimum ${minDimension}λ`,
        elementId: id,
        x, y, width, height,
      });
    }
    if (height < minDimension) {
      violations.push({
        id: `${id}-min-height`,
        rule: 'MIN_HEIGHT',
        severity: 'error',
        message: `${type} height ${height}λ is less than minimum ${minDimension}λ`,
        elementId: id,
        x, y, width, height,
      });
    }

    return violations;
  }

  private checkElement(element: LayoutElement): DRCViolation[] {
    // Keep this as is from above
    return [];
  }

  private checkPair(a: LayoutElement, b: LayoutElement): DRCViolation[] {
    const violations: DRCViolation[] = [];

    // Check overlap
    const overlap = this.getOverlap(a, b);
    if (overlap.overlapping) {
      violations.push({
        id: `${a.id}-${b.id}-overlap`,
        rule: 'OVERLAP',
        severity: 'error',
        message: `${a.type} overlaps with ${b.type} by ${overlap.area.toFixed(1)}λ²`,
        elementId: a.id,
        x: overlap.x, y: overlap.y,
        width: overlap.w, height: overlap.h,
      });
    }

    // Check spacing (only for same layer)
    if (a.layer === b.layer) {
      const spacing = this.getDistance(a, b);
      const minSpacing = this.getMinSpacing(a.type, b.type);
      if (spacing > 0 && spacing < minSpacing) {
        violations.push({
          id: `${a.id}-${b.id}-spacing`,
          rule: 'MIN_SPACING',
          severity: 'error',
          message: `${a.type} and ${b.type} spacing ${spacing.toFixed(1)}λ is less than minimum ${minSpacing}λ`,
          elementId: a.id,
          x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
          width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y),
        });
      }
    }

    return violations;
  }

  private getMinDimension(type: LayoutElement['type']): number {
    switch (type) {
      case 'contact':
      case 'via':
        return this.rules.CONTACT_MIN_WIDTH;
      case 'resistor':
        return this.rules.POLY_MIN_WIDTH;
      case 'capacitor':
        return 2;
      default:
        return 2;
    }
  }

  private getMinSpacing(type1: LayoutElement['type'], type2: LayoutElement['type']): number {
    return 2; // Minimum 2λ spacing for same layer
  }

  private getOverlap(a: LayoutElement, b: LayoutElement): {
    overlapping: boolean;
    x: number; y: number; w: number; h: number; area: number;
  } {
    const left = Math.max(a.x, b.x);
    const right = Math.min(a.x + a.width, b.x + b.width);
    const top = Math.max(a.y, b.y);
    const bottom = Math.min(a.y + a.height, b.y + b.height);

    if (left < right && top < bottom) {
      return {
        overlapping: true,
        x: left, y: top,
        w: right - left, h: bottom - top,
        area: (right - left) * (bottom - top),
      };
    }
    return { overlapping: false, x: 0, y: 0, w: 0, h: 0, area: 0 };
  }

  private getDistance(a: LayoutElement, b: LayoutElement): number {
    const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
    const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
    return Math.sqrt(dx * dx + dy * dy);
  }
}

export const drcChecker = new DRCChecker();
