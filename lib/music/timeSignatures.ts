/**
 * Catálogo Completo de Métricas Musicales (Simples, Compuestas e Irregulares / Amalgamadas)
 * Proporciona especificaciones de numerador, denominador, subdivisión por defecto,
 * pasos por compás y equivalencia en pulsos de negra (quarterNoteBeats) para cálculo
 * exacto de duración temporal con Web Audio API.
 */

export interface TimeSignatureSpec {
  value: string; // Ej: "4/4", "6/8", "7/8"
  label: string; // Ej: "6/8 (Compuesto Binario)"
  numerator: number; // Ej: 6
  denominator: number; // Ej: 4 u 8
  defaultSubdivision: string;
  defaultSteps: number; // Pasos por compás por defecto
  quarterNoteBeats: number; // Equivalencia en negras para calcular duración exacta según BPM
  accentBeats?: number[]; // Índices de corcheas/negras donde caen los acentos naturales (0-indexed)
}

export const TIME_SIGNATURE_OPTIONS: TimeSignatureSpec[] = [
  // --------------------------------------------------------------------------
  // Métricas Simples (denominador 4 - pulso de negra)
  // --------------------------------------------------------------------------
  {
    value: '2/4',
    label: '2/4 (Binario Simple)',
    numerator: 2,
    denominator: 4,
    defaultSubdivision: '1/16',
    defaultSteps: 8,
    quarterNoteBeats: 2,
    accentBeats: [0],
  },
  {
    value: '3/4',
    label: '3/4 (Ternario / Vals)',
    numerator: 3,
    denominator: 4,
    defaultSubdivision: '1/16',
    defaultSteps: 12,
    quarterNoteBeats: 3,
    accentBeats: [0],
  },
  {
    value: '4/4',
    label: '4/4 (Cuaternario)',
    numerator: 4,
    denominator: 4,
    defaultSubdivision: '1/16',
    defaultSteps: 16,
    quarterNoteBeats: 4,
    accentBeats: [0, 2],
  },
  {
    value: '5/4',
    label: '5/4 (Irregular 3+2 / 2+3)',
    numerator: 5,
    denominator: 4,
    defaultSubdivision: '1/16',
    defaultSteps: 20,
    quarterNoteBeats: 5,
    accentBeats: [0, 3],
  },
  {
    value: '6/4',
    label: '6/4 (Séxtuplo Simple)',
    numerator: 6,
    denominator: 4,
    defaultSubdivision: '1/8',
    defaultSteps: 12,
    quarterNoteBeats: 6,
    accentBeats: [0, 3],
  },
  {
    value: '7/4',
    label: '7/4 (Irregular 4+3 / 3+4)',
    numerator: 7,
    denominator: 4,
    defaultSubdivision: '1/8',
    defaultSteps: 14,
    quarterNoteBeats: 7,
    accentBeats: [0, 4],
  },

  // --------------------------------------------------------------------------
  // Métricas Compuestas (denominador 8 - pulso de negra con puntillo)
  // --------------------------------------------------------------------------
  {
    value: '6/8',
    label: '6/8 (Compuesto Binario - 2 grupos de 3)',
    numerator: 6,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 6,
    quarterNoteBeats: 3,
    accentBeats: [0, 3], // Tiempos 1 y 4 (en corcheas)
  },
  {
    value: '9/8',
    label: '9/8 (Compuesto Ternario - 3 grupos de 3)',
    numerator: 9,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 9,
    quarterNoteBeats: 4.5,
    accentBeats: [0, 3, 6], // Tiempos 1, 4 y 7
  },
  {
    value: '12/8',
    label: '12/8 (Compuesto Cuaternario - 4 grupos de 3)',
    numerator: 12,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 12,
    quarterNoteBeats: 6,
    accentBeats: [0, 3, 6, 9], // Tiempos 1, 4, 7 y 10
  },

  // --------------------------------------------------------------------------
  // Métricas Irregulares / Amalgamadas (denominador 8)
  // --------------------------------------------------------------------------
  {
    value: '5/8',
    label: '5/8 (Irregular 3+2 / 2+3)',
    numerator: 5,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 5,
    quarterNoteBeats: 2.5,
    accentBeats: [0, 3],
  },
  {
    value: '7/8',
    label: '7/8 (Irregular 2+2+3 / 3+2+2)',
    numerator: 7,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 7,
    quarterNoteBeats: 3.5,
    accentBeats: [0, 2, 4],
  },
  {
    value: '10/8',
    label: '10/8 (Irregular 3+3+2+2)',
    numerator: 10,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 10,
    quarterNoteBeats: 5,
    accentBeats: [0, 3, 6, 8],
  },
  {
    value: '11/8',
    label: '11/8 (Irregular 3+3+3+2)',
    numerator: 11,
    denominator: 8,
    defaultSubdivision: '1/8',
    defaultSteps: 11,
    quarterNoteBeats: 5.5,
    accentBeats: [0, 3, 6, 9],
  },
];

/**
 * Obtiene la especificación completa de una métrica dada (o 4/4 por defecto).
 */
export function getTimeSignatureSpec(ts?: string): TimeSignatureSpec {
  if (!ts) {
    return TIME_SIGNATURE_OPTIONS.find((item) => item.value === '4/4')!;
  }
  const clean = ts.trim();
  const found = TIME_SIGNATURE_OPTIONS.find((item) => item.value === clean);
  if (found) return found;

  // Si no está exactamente en el catálogo, parsear numerador/denominador dinámicamente
  const parts = clean.split('/');
  const num = parseInt(parts[0], 10) || 4;
  const den = parseInt(parts[1], 10) || 4;
  const isEighth = den === 8;
  const quarterNoteBeats = isEighth ? num * 0.5 : num * (4 / den);

  return {
    value: clean,
    label: `${clean} (${num} pulsos)`,
    numerator: num,
    denominator: den,
    defaultSubdivision: isEighth ? '1/8' : '1/16',
    defaultSteps: isEighth ? num : num * 4,
    quarterNoteBeats,
  };
}

/**
 * Tabla canónica de pasos por tiempo (pulso) para subdivisión uniforme o mixta por tiempo.
 */
export const STEPS_PER_BEAT: Record<string, number> = {
  '1/4': 1,
  '1/8': 2,
  '1/8T': 3,
  '1/16': 4,
  '5:4': 5,
  quintillo: 5,
  '1/20': 5,
  '6-tuplet': 6,
  '1/16T': 6,
  '7:4': 7,
  septillo: 7,
  '1/28': 7,
  '1/32': 8,
};

export interface BeatSubdivisionOption {
  value: string;
  shortLabel: string;
  label: string;
  steps: number;
}

export const BEAT_SUBDIVISION_OPTIONS: BeatSubdivisionOption[] = [
  { value: '1/4', shortLabel: '1/4 (1)', label: 'Negra (1)', steps: 1 },
  { value: '1/8', shortLabel: '1/8 (2)', label: 'Corcheas (2)', steps: 2 },
  { value: '1/8T', shortLabel: 'Tresillo (3)', label: 'Tresillo (3)', steps: 3 },
  { value: '1/16', shortLabel: 'Semicor. (4)', label: 'Semicorcheas (4)', steps: 4 },
  { value: 'quintillo', shortLabel: 'Quintillo (5)', label: 'Quintillo 5:4 (5)', steps: 5 },
  { value: '6-tuplet', shortLabel: 'Seisillo (6)', label: 'Seisillo (6)', steps: 6 },
  { value: '1/16T', shortLabel: '3+3 (6)', label: 'Tresillo 16 (6)', steps: 6 },
  { value: 'septillo', shortLabel: 'Septillo (7)', label: 'Septillo 7:4 (7)', steps: 7 },
  { value: '1/32', shortLabel: 'Fusas (8)', label: 'Fusas 1/32 (8)', steps: 8 },
];

export interface BeatLayoutItem {
  beatIndex: number;
  beatNumber: number;
  subdivision: string;
  steps: number;
  startStep: number;
  endStep: number;
}

export interface StepBeatPosition {
  beatIndex: number;
  beatNumber: number;
  stepInBeat: number;
  stepsInBeat: number;
  subdivision: string;
  isBeatStart: boolean;
  isBeat: boolean;
  isSubGroupStart: boolean;
  label: string;
}

export interface StepTimingInMeasure {
  beatIndex: number;
  stepInBeat: number;
  stepsInBeat: number;
  beatDuration: number;
  stepDuration: number;
  stepOffsetInMeasure: number;
  measureDuration: number;
}

export function getStepsPerBeat(subdivision?: string): number {
  if (!subdivision) return 4;
  const clean = subdivision.trim();
  if (STEPS_PER_BEAT[clean] !== undefined) {
    return STEPS_PER_BEAT[clean];
  }
  const lower = clean.toLowerCase();
  if (lower.includes('6-tuplet') || lower.includes('seisillo') || lower.includes('1/16t')) return 6;
  if (lower.includes('1/8t') || lower.includes('tresillo')) return 3;
  if (lower.includes('5:4') || lower.includes('quintillo') || lower === '1/20') return 5;
  if (lower.includes('7:4') || lower.includes('septillo') || lower === '1/28') return 7;
  if (lower.includes('1/32') || lower.includes('fusa')) return 8;
  if (lower.includes('1/8') || lower.includes('corchea')) return 2;
  if (lower.includes('1/4') || lower.includes('negra')) return 1;
  return 4;
}

export function isMixedBeatSubdivisions(beatSubdivisions?: string[] | null): beatSubdivisions is string[] {
  return Array.isArray(beatSubdivisions) && beatSubdivisions.length > 0;
}

export function getBeatCountForTimeSignature(timeSignature?: string): number {
  const spec = getTimeSignatureSpec(timeSignature);
  return Math.max(1, spec.numerator);
}

export function normalizeBeatSubdivisions(
  beatSubdivisions: string[] | undefined | null,
  timeSignature: string = '4/4',
  fallbackSubdivision: string = '1/16'
): string[] | undefined {
  if (!isMixedBeatSubdivisions(beatSubdivisions)) return undefined;
  const beatCount = getBeatCountForTimeSignature(timeSignature);
  return Array.from({ length: beatCount }, (_, idx) => {
    const raw = beatSubdivisions[idx];
    if (raw && raw.trim().length > 0) return raw.trim();
    return fallbackSubdivision || '1/16';
  });
}

export function getMeasureBeatLayout(
  timeSignature: string = '4/4',
  subdivision: string = '1/16',
  beatSubdivisions?: string[]
): BeatLayoutItem[] {
  const spec = getTimeSignatureSpec(timeSignature);
  const beatCount = Math.max(1, spec.numerator);

  if (isMixedBeatSubdivisions(beatSubdivisions)) {
    let cursor = 0;
    return Array.from({ length: beatCount }, (_, beatIndex) => {
      const beatSub = beatSubdivisions[beatIndex] || subdivision || '1/16';
      const steps = getStepsPerBeat(beatSub);
      const item: BeatLayoutItem = {
        beatIndex,
        beatNumber: beatIndex + 1,
        subdivision: beatSub,
        steps,
        startStep: cursor,
        endStep: cursor + steps,
      };
      cursor += steps;
      return item;
    });
  }

  // Modo uniforme: distribuir pasos homogéneamente entre los tiempos del compás
  const totalUniformSteps = calculateStepsForMeasure(timeSignature, subdivision);
  const stepsPerUnit =
    spec.denominator === 8
      ? Math.max(1, Math.round(totalUniformSteps / beatCount))
      : getStepsPerBeat(subdivision);

  let cursor = 0;
  return Array.from({ length: beatCount }, (_, beatIndex) => {
    const steps =
      beatIndex === beatCount - 1
        ? Math.max(1, totalUniformSteps - cursor)
        : stepsPerUnit;
    const item: BeatLayoutItem = {
      beatIndex,
      beatNumber: beatIndex + 1,
      subdivision: subdivision || '1/16',
      steps,
      startStep: cursor,
      endStep: cursor + steps,
    };
    cursor += steps;
    return item;
  });
}

export function calculateMeasureSteps(
  timeSignature: string = '4/4',
  subdivision: string = '1/16',
  beatSubdivisions?: string[]
): number {
  if (isMixedBeatSubdivisions(beatSubdivisions)) {
    const layout = getMeasureBeatLayout(timeSignature, subdivision, beatSubdivisions);
    return layout.reduce((sum, item) => sum + item.steps, 0);
  }
  return calculateStepsForMeasure(timeSignature, subdivision);
}

function getBeatStepLabel(
  beatNumber: number,
  stepInBeat: number,
  stepsInBeat: number,
  beatSubdivision: string
): { label: string; isSubGroupStart: boolean } {
  if (stepsInBeat === 1) {
    return { label: `${beatNumber}`, isSubGroupStart: true };
  }
  if (stepsInBeat === 2) {
    return { label: stepInBeat === 0 ? `${beatNumber}` : 'y', isSubGroupStart: stepInBeat === 0 };
  }
  if (stepsInBeat === 3) {
    const syllables = [`${beatNumber}`, 'y', 'a'];
    return { label: syllables[stepInBeat] ?? 'a', isSubGroupStart: stepInBeat === 0 };
  }
  if (stepsInBeat === 4) {
    const syllables = [`${beatNumber}`, 'e', 'y', 'a'];
    return {
      label: syllables[stepInBeat] ?? 'a',
      isSubGroupStart: stepInBeat === 0 || stepInBeat === 2,
    };
  }
  if (stepsInBeat === 5) {
    return { label: `${stepInBeat + 1}`, isSubGroupStart: stepInBeat === 0 };
  }
  if (stepsInBeat === 6) {
    if (beatSubdivision === '1/16T') {
      const syllables = [`${beatNumber}`, 'y', 'a', '&', 'y', 'a'];
      return {
        label: syllables[stepInBeat] ?? 'a',
        isSubGroupStart: stepInBeat === 0 || stepInBeat === 3,
      };
    }
    return {
      label: `${stepInBeat + 1}`,
      isSubGroupStart: stepInBeat === 0 || stepInBeat === 2 || stepInBeat === 4,
    };
  }
  if (stepsInBeat === 7) {
    return { label: `${stepInBeat + 1}`, isSubGroupStart: stepInBeat === 0 };
  }
  if (stepsInBeat === 8) {
    const syllables = [`${beatNumber}`, '.', 'e', '.', 'y', '.', 'a', '.'];
    return {
      label: syllables[stepInBeat] ?? '.',
      isSubGroupStart: stepInBeat === 0 || stepInBeat === 4,
    };
  }
  return {
    label: stepInBeat === 0 ? `${beatNumber}` : `${stepInBeat + 1}`,
    isSubGroupStart: stepInBeat === 0,
  };
}

export function getStepBeatPosition(
  stepIndex: number,
  timeSignature: string = '4/4',
  subdivision: string = '1/16',
  beatSubdivisions?: string[]
): StepBeatPosition {
  const layout = getMeasureBeatLayout(timeSignature, subdivision, beatSubdivisions);
  const safeStep = Math.max(0, stepIndex);
  const beat =
    layout.find((item) => safeStep >= item.startStep && safeStep < item.endStep) ||
    layout[layout.length - 1];

  const stepInBeat = Math.max(0, Math.min(beat.steps - 1, safeStep - beat.startStep));
  const isBeatStart = stepInBeat === 0;
  const { label, isSubGroupStart } = getBeatStepLabel(
    beat.beatNumber,
    stepInBeat,
    beat.steps,
    beat.subdivision
  );

  return {
    beatIndex: beat.beatIndex,
    beatNumber: beat.beatNumber,
    stepInBeat,
    stepsInBeat: beat.steps,
    subdivision: beat.subdivision,
    isBeatStart,
    isBeat: isBeatStart,
    isSubGroupStart,
    label,
  };
}

/**
 * Calcula la duración y offset exactos al BPM de cualquier paso dentro del compás,
 * soportando tanto subdivisión uniforme como subdivisión mixta por tiempo.
 *
 * Para métricas /4 (4/4, 3/4, 5/4, etc.):
 * - beatDuration = 60 / bpm
 * - stepDuration = beatDuration / stepsInThisBeat
 * - stepOffsetInMeasure = (beatIndex * beatDuration) + (stepInBeat * stepDuration)
 */
export function getStepTimingInMeasure(
  stepIndex: number,
  bpm: number,
  timeSignature: string = '4/4',
  subdivision: string = '1/16',
  beatSubdivisions?: string[]
): StepTimingInMeasure {
  const safeBpm = Math.max(20, bpm || 100);
  const spec = getTimeSignatureSpec(timeSignature);
  const quarterDuration = 60 / safeBpm;
  const beatDuration = quarterDuration * (4 / spec.denominator);
  const measureDuration = quarterDuration * spec.quarterNoteBeats;

  if (!isMixedBeatSubdivisions(beatSubdivisions)) {
    const totalUniformSteps = Math.max(1, calculateStepsForMeasure(timeSignature, subdivision));
    const safeStep = Math.max(0, Math.min(totalUniformSteps - 1, stepIndex));
    const stepDuration = measureDuration / totalUniformSteps;
    const stepsPerBeatApprox = Math.max(1, totalUniformSteps / Math.max(1, spec.numerator));
    const beatIndex = Math.floor(safeStep / stepsPerBeatApprox);
    const stepInBeat = Math.floor(safeStep - beatIndex * stepsPerBeatApprox);
    return {
      beatIndex,
      stepInBeat,
      stepsInBeat: stepsPerBeatApprox,
      beatDuration,
      stepDuration,
      stepOffsetInMeasure: safeStep * stepDuration,
      measureDuration,
    };
  }

  const pos = getStepBeatPosition(stepIndex, timeSignature, subdivision, beatSubdivisions);
  const stepDuration = beatDuration / Math.max(1, pos.stepsInBeat);
  const stepOffsetInMeasure = pos.beatIndex * beatDuration + pos.stepInBeat * stepDuration;

  return {
    beatIndex: pos.beatIndex,
    stepInBeat: pos.stepInBeat,
    stepsInBeat: pos.stepsInBeat,
    beatDuration,
    stepDuration,
    stepOffsetInMeasure,
    measureDuration,
  };
}

export function formatBeatSubdivisionsSummary(
  timeSignature: string = '4/4',
  subdivision: string = '1/16',
  beatSubdivisions?: string[],
  stepsPerMeasure?: number
): string {
  if (isMixedBeatSubdivisions(beatSubdivisions)) {
    const layout = getMeasureBeatLayout(timeSignature, subdivision, beatSubdivisions);
    const counts = layout.map((b) => b.steps);
    const total = counts.reduce((acc, n) => acc + n, 0);
    return `${timeSignature} • Mixta (${counts.join('+')} = ${total} pasos)`;
  }
  const steps = stepsPerMeasure || calculateStepsForMeasure(timeSignature, subdivision);
  return `${timeSignature} • ${subdivision} • ${steps} pasos`;
}

export function formatCompactBeatSubdivisions(
  subdivision: string = '1/16',
  beatSubdivisions?: string[],
  timeSignature: string = '4/4'
): string {
  if (isMixedBeatSubdivisions(beatSubdivisions)) {
    const layout = getMeasureBeatLayout(timeSignature, subdivision, beatSubdivisions);
    return `Mixta (${layout.map((b) => b.steps).join('+')})`;
  }
  return subdivision;
}

/**
 * Calcula los pasos totales de un compás dada su métrica y subdivisión (o beatSubdivisions).
 */
export function calculateStepsForMeasure(
  timeSignature: string,
  subdivision: string,
  beatSubdivisions?: string[]
): number {
  if (isMixedBeatSubdivisions(beatSubdivisions)) {
    return calculateMeasureSteps(timeSignature, subdivision, beatSubdivisions);
  }
  const spec = getTimeSignatureSpec(timeSignature);
  const sub = subdivision.trim();

  // Caso métricas de denominador 8 (ej. 6/8, 7/8, 9/8, 12/8, 5/8, 11/8)
  if (spec.denominator === 8) {
    if (sub === '1/8') return spec.numerator; // 1 paso por corchea (ej. 6 en 6/8, 7 en 7/8)
    if (sub === '1/16') return spec.numerator * 2; // 2 pasos por corchea (ej. 12 en 6/8, 14 en 7/8)
    if (sub === '1/32') return spec.numerator * 4; // 4 pasos por corchea (ej. 24 en 6/8)
    if (sub === '1/4') return Math.max(1, Math.floor(spec.numerator / 2));
    if (sub === '1/8T') return spec.numerator;
    if (sub === '1/16T' || sub === '6-tuplet') return spec.numerator * 3;
    return spec.defaultSteps;
  }

  // Caso métricas de denominador 4 (ej. 2/4, 3/4, 4/4, 5/4, 6/4, 7/4)
  const num = spec.numerator;
  switch (sub) {
    case '1/4':
      return num; // 1 paso por negra (4 en 4/4, 3 en 3/4, 2 en 2/4, 5 en 5/4)
    case '1/8':
      return num * 2; // 2 pasos por negra (8 en 4/4, 6 en 3/4, 4 en 2/4, 10 en 5/4)
    case '1/8T':
      return num * 3; // 3 pasos por negra (12 en 4/4, 9 en 3/4, 6 en 2/4, 15 en 5/4)
    case '1/16':
      return num * 4; // 4 pasos por negra (16 en 4/4, 12 en 3/4, 8 en 2/4, 20 en 5/4)
    case '5:4':
    case 'quintillo':
    case '1/20':
      return num * 5; // 5 pasos por negra
    case '1/16T':
    case '6-tuplet':
      return num * 6; // 6 pasos por negra (24 en 4/4, 18 en 3/4, 12 en 2/4)
    case '7:4':
    case 'septillo':
    case '1/28':
      return num * 7; // 7 pasos por negra
    case '1/32':
      return num * 8; // 8 pasos por negra (32 en 4/4, 24 en 3/4)
    default:
      return num * 4;
  }
}

/**
 * Conteo rítmico estándar adaptado a métricas simples, compuestas e irregulares.
 * Para métricas en /8 (como 6/8, 7/8, 9/8, 12/8):
 * - En subdivisión 1/8 (corcheas): etiqueta directa "1", "2", "3", "4", "5", "6", destacando
 *   los acentos naturales del compás (ej. 1 y 4 en 6/8; 1, 4, 7 en 9/8).
 * - En subdivisión 1/16 (semicorcheas): etiqueta "1", "y", "2", "y", "3", "y"...
 */
export function getStepCountLabelForTimeSignature(
  stepIndex: number,
  stepsPerMeasure: number,
  subdivision: string = '1/16',
  timeSignature: string = '4/4',
  beatSubdivisions?: string[]
): {
  label: string;
  isBeatStart: boolean;
  isBeat: boolean;
  isSubGroupStart?: boolean;
} {
  if (isMixedBeatSubdivisions(beatSubdivisions)) {
    const pos = getStepBeatPosition(stepIndex, timeSignature, subdivision, beatSubdivisions);
    const spec = getTimeSignatureSpec(timeSignature);
    if (spec.denominator === 8) {
      const isAccent = (spec.accentBeats || [0]).includes(pos.beatIndex) && pos.isBeatStart;
      return {
        label: pos.label,
        isBeatStart: isAccent || (pos.beatIndex === 0 && pos.isBeatStart),
        isBeat: pos.isBeatStart,
        isSubGroupStart: pos.isBeatStart || pos.isSubGroupStart,
      };
    }
    return {
      label: pos.label,
      isBeatStart: pos.isBeatStart,
      isBeat: pos.isBeatStart,
      isSubGroupStart: pos.isSubGroupStart,
    };
  }

  const spec = getTimeSignatureSpec(timeSignature);

  // 1. Métrica con denominador 8 (6/8, 7/8, 9/8, 12/8, 5/8, 10/8, 11/8)
  if (spec.denominator === 8) {
    // Caso A: 1 paso por corchea (stepsPerMeasure === spec.numerator)
    if (stepsPerMeasure === spec.numerator) {
      const eighthIndex = stepIndex;
      const isAccent = (spec.accentBeats || [0]).includes(eighthIndex);
      return {
        label: `${eighthIndex + 1}`,
        isBeatStart: isAccent || eighthIndex === 0,
        isBeat: true,
        isSubGroupStart: isAccent || eighthIndex === 0,
      };
    }

    // Caso B: 2 pasos por corchea (semicorcheas, stepsPerMeasure === spec.numerator * 2)
    if (stepsPerMeasure === spec.numerator * 2) {
      const eighthIndex = Math.floor(stepIndex / 2);
      const isSecondStep = stepIndex % 2 === 1;
      const isAccent = (spec.accentBeats || [0]).includes(eighthIndex) && !isSecondStep;
      return {
        label: isSecondStep ? 'y' : `${eighthIndex + 1}`,
        isBeatStart: isAccent,
        isBeat: !isSecondStep,
        isSubGroupStart: !isSecondStep,
      };
    }

    // Caso C: 3 pasos por corchea
    if (stepsPerMeasure === spec.numerator * 3) {
      const eighthIndex = Math.floor(stepIndex / 3);
      const sub = stepIndex % 3;
      const syllables = [`${eighthIndex + 1}`, 'y', 'a'];
      const isAccent = (spec.accentBeats || [0]).includes(eighthIndex) && sub === 0;
      return {
        label: syllables[sub] || '·',
        isBeatStart: isAccent,
        isBeat: sub === 0,
        isSubGroupStart: sub === 0,
      };
    }
  }

  // 2. Métrica con denominador 4 (2/4, 3/4, 4/4, 5/4, 6/4, 7/4)
  const quarterBeats = spec.numerator;
  const stepsPerQuarter = Math.max(1, Math.round(stepsPerMeasure / quarterBeats));
  const beatNumber = Math.floor(stepIndex / stepsPerQuarter) + 1;
  const subIndex = stepIndex % stepsPerQuarter;
  const isBeatStart = subIndex === 0;

  if (stepsPerQuarter === 1) {
    return { label: `${beatNumber}`, isBeatStart: true, isBeat: true, isSubGroupStart: true };
  }

  if (stepsPerQuarter === 2) {
    return {
      label: subIndex === 0 ? `${beatNumber}` : 'y',
      isBeatStart,
      isBeat: isBeatStart,
      isSubGroupStart: isBeatStart,
    };
  }

  if (stepsPerQuarter === 3) {
    const syllables = [`${beatNumber}`, 'y', 'a'];
    return {
      label: syllables[subIndex] ?? 'a',
      isBeatStart,
      isBeat: isBeatStart,
      isSubGroupStart: isBeatStart,
    };
  }

  if (stepsPerQuarter === 4) {
    const syllables = [`${beatNumber}`, 'e', 'y', 'a'];
    return {
      label: syllables[subIndex] ?? 'a',
      isBeatStart,
      isBeat: isBeatStart,
      isSubGroupStart: subIndex === 0 || subIndex === 2,
    };
  }

  if (stepsPerQuarter === 5) {
    const syllables = [`${beatNumber}`, 'e', 'y', 'a', 'u'];
    return {
      label: syllables[subIndex] ?? 'u',
      isBeatStart,
      isBeat: isBeatStart,
      isSubGroupStart: isBeatStart,
    };
  }

  if (stepsPerQuarter === 6) {
    if (subdivision === '6-tuplet') {
      // Seisillos (agrupación 2 + 2 + 2): 1 e | y a | + e
      const syllables = [`${beatNumber}`, 'e', 'y', 'a', '+', 'e'];
      return {
        label: syllables[subIndex] ?? 'e',
        isBeatStart: subIndex === 0,
        isBeat: subIndex === 0,
        isSubGroupStart: subIndex === 0 || subIndex === 2 || subIndex === 4,
      };
    }

    // Tresillos de Semicorcheas (1/16T, agrupación 3 + 3): 1 y a | + y a
    const syllables = [`${beatNumber}`, 'y', 'a', '+', 'y', 'a'];
    return {
      label: syllables[subIndex] ?? 'a',
      isBeatStart: subIndex === 0,
      isBeat: subIndex === 0,
      isSubGroupStart: subIndex === 0 || subIndex === 3,
    };
  }

  if (stepsPerQuarter === 7) {
    return {
      label: subIndex === 0 ? `${beatNumber}` : `${subIndex + 1}`,
      isBeatStart,
      isBeat: isBeatStart,
      isSubGroupStart: isBeatStart,
    };
  }

  if (stepsPerQuarter === 8) {
    const syllables = [`${beatNumber}`, 'e', 'y', 'a', '+', 'e', 'y', 'a'];
    return {
      label: syllables[subIndex] ?? 'a',
      isBeatStart,
      isBeat: isBeatStart,
      isSubGroupStart: subIndex === 0 || subIndex === 4,
    };
  }

  return {
    label: subIndex === 0 ? `${beatNumber}` : `·${subIndex + 1}`,
    isBeatStart,
    isBeat: isBeatStart,
    isSubGroupStart: isBeatStart,
  };
}
