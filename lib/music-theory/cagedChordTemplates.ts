import { INSTRUMENTS } from './fretboard';
import type { ChordExtensionFamily, TonalityDegreeConfig } from './cagedHarmonics';

export type CagedShapeLetter = 'C' | 'A' | 'G' | 'E' | 'D';

export type CagedChordTemplateKey =
  | 'major'
  | 'minor'
  | 'dim'
  | 'aug'
  | 'sus4'
  | 'sus2'
  | 'maj7'
  | 'm7'
  | 'dom7'
  | 'm7b5'
  | 'dim7'
  | 'mmaj7'
  | 'maj7s5'
  | 'maj_6'
  | 'maj_69'
  | 'maj_add9'
  | 'maj9'
  | 'maj_slash'
  | 'min_6'
  | 'min_11'
  | 'min_add9'
  | 'min9'
  | 'dom9'
  | 'dom13'
  | 'dom_b9'
  | 'dom_s9'
  | 'dom_s11'
  | 'dom_b13'
  | 'dom_alt'
  | 'dom_slash';

// Orden estándar de plantilla: [E6, A5, D4, G3, B2, e1] -> índice i mapea a stringIndex = 5 - i
export type FretOffsetTuple = [
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
];

// Pitches al aire de guitarra 6 cuerdas en orden [E6, A5, D4, G3, B2, e1]
const GUITAR_TEMPLATE_OPEN_PITCHES = [4, 9, 2, 7, 11, 4] as const;

const SHAPE_ANCHOR_PITCH: Record<CagedShapeLetter, number> = {
  C: 9, // 5ª cuerda A5
  A: 9, // 5ª cuerda A5
  G: 4, // 6ª cuerda E6
  E: 4, // 6ª cuerda E6
  D: 2, // 4ª cuerda D4
};

export function boxIdToCagedShape(boxId: number): CagedShapeLetter {
  switch (boxId) {
    case 1:
      return 'C';
    case 2:
      return 'A';
    case 3:
      return 'G';
    case 4:
      return 'E';
    case 5:
      return 'D';
    default:
      return 'A';
  }
}

export const CAGED_CHORD_TEMPLATES: Record<
  CagedShapeLetter,
  Record<CagedChordTemplateKey, FretOffsetTuple>
> = {
  // Forma A: tónica base en 5ª cuerda (A5)
  A: {
    major: [null, 0, 2, 2, 2, 0],
    minor: [null, 0, 2, 2, 1, 0],
    dim: [null, 0, 1, 2, 1, null],
    aug: [null, 0, 3, 2, 2, null],
    sus4: [null, 0, 2, 2, 3, 0],
    sus2: [null, 0, 2, 2, 0, 0],
    maj7: [null, 0, 2, 1, 2, 0],
    m7: [null, 0, 2, 0, 1, 0],
    dom7: [null, 0, 2, 0, 2, 0],
    m7b5: [null, 0, 1, 0, 1, null],
    dim7: [null, 0, 1, -1, 1, null],
    mmaj7: [null, 0, 2, 1, 1, 0],
    maj7s5: [null, 0, 3, 1, 2, null],
    maj_6: [null, 0, 2, 2, 2, 2],
    maj_69: [null, 0, 4, 4, 2, 2],
    maj_add9: [null, 0, 2, 4, 2, 0],
    maj9: [null, 0, 2, 4, 2, 4],
    maj_slash: [null, 0, 0, 1, 2, 0],
    min_6: [null, 0, 2, -1, 1, 0],
    min_11: [null, 0, 0, 0, 1, 0],
    min_add9: [null, 0, -2, -3, 0, null],
    min9: [null, 0, -2, 0, 0, null],
    dom9: [null, 0, -1, 0, 0, 0],
    dom13: [null, 0, -1, 0, 0, 2],
    dom_b9: [null, 0, -1, 0, -1, null],
    dom_s9: [null, 0, -1, 0, 1, null],
    dom_s11: [null, 0, -1, 0, 0, -1],
    dom_b13: [null, 0, -1, 0, 0, 1],
    dom_alt: [null, 0, -1, 0, 1, 1],
    dom_slash: [null, 0, 0, 0, 0, 0],
  },

  // Forma E: tónica base en 6ª cuerda (E6)
  E: {
    major: [0, 2, 2, 1, 0, 0],
    minor: [0, 2, 2, 0, 0, 0],
    dim: [0, null, 2, 0, -1, null],
    aug: [0, null, 2, 1, 1, null],
    sus4: [0, 2, 2, 2, 0, 0],
    sus2: [0, 2, 2, -1, 0, null],
    maj7: [0, null, 1, 1, 0, null],
    m7: [0, 2, 0, 0, 0, 0],
    dom7: [0, 2, 0, 1, 0, 0],
    m7b5: [0, null, 0, 0, -1, null],
    dim7: [0, null, -1, 0, -1, null],
    mmaj7: [0, null, 1, 0, 0, null],
    maj7s5: [0, null, 1, 1, 1, null],
    maj_6: [0, null, -1, 1, 0, null],
    maj_69: [0, null, 2, 1, 2, 2],
    maj_add9: [0, 2, 2, 1, 0, 2],
    maj9: [0, null, 1, 1, 0, 2],
    maj_slash: [0, 0, 1, 1, 0, 0],
    min_6: [0, null, -1, 0, 0, null],
    min_11: [0, null, 0, 0, -2, null],
    min_add9: [0, 2, 2, 0, 0, 2],
    min9: [0, null, 0, 0, 0, 2],
    dom9: [0, null, 0, 1, 0, 2],
    dom13: [0, null, 0, 1, 2, null],
    dom_b9: [0, null, 0, 1, 0, 1],
    dom_s9: [0, null, 0, 1, 0, 3],
    dom_s11: [0, null, 0, 1, -1, null],
    dom_b13: [0, null, 0, 1, 1, null],
    dom_alt: [0, null, 0, 1, 1, 1],
    dom_slash: [0, null, 0, 2, 0, 2],
  },

  // Forma C: tónica base en 5ª cuerda (A5), cejilla en rootFret - 3
  C: {
    major: [null, 0, -1, -3, -2, -3],
    minor: [null, 0, -2, -3, -2, null],
    dim: [null, 0, -2, null, -2, -1],
    aug: [null, 0, -1, -2, -2, null],
    sus4: [null, 0, 0, -3, -2, -2],
    sus2: [null, 0, -3, -3, -2, 0],
    maj7: [null, 0, -1, -3, -3, -3],
    m7: [null, 0, -2, 0, -2, null],
    dom7: [null, 0, -1, 0, -2, null],
    m7b5: [null, 0, -2, 0, -2, -1],
    dim7: [null, 0, -2, -1, -2, -1],
    mmaj7: [null, 0, -2, -3, -3, null],
    maj7s5: [null, 0, -1, -2, -3, null],
    maj_6: [null, 0, -1, -1, -2, -3],
    maj_69: [null, 0, -1, -1, 0, 0],
    maj_add9: [null, 0, -1, -3, 0, -3],
    maj9: [null, 0, -1, 1, 0, null],
    maj_slash: [null, 0, -1, -1, 0, -1],
    min_6: [null, 0, -2, -1, -2, null],
    min_11: [null, 0, -2, 0, -2, -2],
    min_add9: [null, 0, -2, -3, 0, null],
    min9: [null, 0, -2, 0, 0, null],
    dom9: [null, 0, -1, 0, 0, null],
    dom13: [null, 0, -1, 0, 0, 2],
    dom_b9: [null, 0, -1, 0, -1, null],
    dom_s9: [null, 0, -1, 0, 1, null],
    dom_s11: [null, 0, -1, 0, 0, -1],
    dom_b13: [null, 0, -1, 0, 0, 1],
    dom_alt: [null, 0, -1, 0, 1, 1],
    dom_slash: [null, 0, 0, 0, 0, null],
  },

  // Forma G: tónica base en 6ª cuerda (E6), cejilla en rootFret - 3
  G: {
    major: [0, -1, -3, -3, -3, 0],
    minor: [0, -2, -3, -3, 0, null],
    dim: [0, -2, null, -3, -1, null],
    aug: [0, -1, -2, -3, -3, null],
    sus4: [0, null, -3, -3, -2, 0],
    sus2: [0, null, -3, -1, 0, 0],
    maj7: [0, -1, -3, -3, -3, -1],
    m7: [0, -2, -3, -3, null, -2],
    dom7: [0, -1, -3, -3, -3, -2],
    m7b5: [0, -2, null, -3, -1, -2],
    dim7: [0, null, -1, 0, -1, null],
    mmaj7: [0, -2, -3, -3, null, -1],
    maj7s5: [0, -1, -2, -3, null, -1],
    maj_6: [0, -1, -3, -3, -3, -3],
    maj_69: [0, -1, -1, -1, 0, 0],
    maj_add9: [0, -1, -3, -1, -3, 0],
    maj9: [0, -1, -3, -1, -3, -1],
    maj_slash: [0, -1, -3, -1, -1, -1],
    min_6: [0, -2, -3, -3, 0, -3],
    min_11: [0, -2, -3, -3, -2, -2],
    min_add9: [0, -2, -3, -1, 0, null],
    min9: [0, -2, -3, -1, null, -2],
    dom9: [0, -1, -3, -1, -3, -2],
    dom13: [0, null, 0, 1, 2, null],
    dom_b9: [0, null, 0, 1, 0, 1],
    dom_s9: [0, null, 0, 1, 0, 3],
    dom_s11: [0, null, 0, 1, -1, null],
    dom_b13: [0, null, 0, 1, 1, null],
    dom_alt: [0, null, 0, 1, 1, 1],
    dom_slash: [0, null, -3, -1, -2, -2],
  },

  // Forma D: tónica base en 4ª cuerda (D4)
  D: {
    major: [null, null, 0, 2, 3, 2],
    minor: [null, null, 0, 2, 3, 1],
    dim: [null, null, 0, 1, 3, 1],
    aug: [null, null, 0, 3, 3, 2],
    sus4: [null, null, 0, 2, 3, 3],
    sus2: [null, null, 0, 2, 3, 0],
    maj7: [null, null, 0, 2, 2, 2],
    m7: [null, null, 0, 2, 1, 1],
    dom7: [null, null, 0, 2, 1, 2],
    m7b5: [null, null, 0, 1, 1, 1],
    dim7: [null, null, 0, 1, 0, 1],
    mmaj7: [null, null, 0, 2, 2, 1],
    maj7s5: [null, null, 0, 3, 2, 2],
    maj_6: [null, null, 0, 2, 0, 2],
    maj_69: [null, null, 0, 2, 0, 0],
    maj_add9: [null, 0, 4, 2, 3, 0],
    maj9: [null, null, 0, 2, 2, 0],
    maj_slash: [null, null, 0, 1, 2, 0],
    min_6: [null, null, 0, 2, 0, 1],
    min_11: [null, null, 0, 0, 1, 1],
    min_add9: [null, 0, 0, -2, null, 0],
    min9: [null, null, 0, -2, 1, 0],
    dom9: [null, null, 0, -1, 1, 0],
    dom13: [null, 2, 0, -1, 1, null],
    dom_b9: [null, null, 0, -1, 1, -1],
    dom_s9: [null, null, 0, -1, 1, 1],
    dom_s11: [null, null, 0, 1, 1, 2],
    dom_b13: [null, null, 0, 3, 1, 2],
    dom_alt: [null, null, 0, 3, 1, 1],
    dom_slash: [null, null, 0, 0, 1, 0],
  },
};

function getIntervalLabelForTemplate(
  semitones: number,
  templateKey: CagedChordTemplateKey
): string {
  switch (semitones) {
    case 0:
      return 'R';
    case 1:
      return 'b9';
    case 2:
      if (templateKey === 'sus2') return '2';
      return '9';
    case 3:
      if (
        templateKey === 'dom_s9' ||
        templateKey === 'dom_alt'
      ) {
        return '#9';
      }
      return 'b3';
    case 4:
      return '3';
    case 5:
      if (
        templateKey === 'sus4' ||
        templateKey === 'dom_slash'
      ) {
        return '4';
      }
      return '11';
    case 6:
      if (
        templateKey === 'dim' ||
        templateKey === 'dim7' ||
        templateKey === 'm7b5'
      ) {
        return 'b5';
      }
      return '#11';
    case 7:
      return '5';
    case 8:
      if (
        templateKey === 'aug' ||
        templateKey === 'maj7s5'
      ) {
        return '#5';
      }
      return 'b13';
    case 9:
      if (templateKey === 'dim7') return 'bb7';
      if (templateKey === 'dom13' || templateKey === 'maj_slash') return '13';
      return '6';
    case 10:
      return 'b7';
    case 11:
      return '7';
    default:
      return `${semitones}`;
  }
}

export interface CagedZoneAnchor {
  zoneShape: CagedShapeLetter;
  minFret: number;
  maxFret: number;
  center: number;
}

export interface CagedZoneVoicingResult {
  shape: CagedShapeLetter;
  zoneShape: CagedShapeLetter;
  notes: {
    stringIndex: number;
    fret: number;
    finger: number;
    intervalLabel: string;
    isRoot: boolean;
  }[];
  minFret: number;
  maxFret: number;
  center: number;
}

const CAGED_SHAPE_ORDER: CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D'];

export function cagedShapeToBoxId(shape: CagedShapeLetter): number {
  switch (shape) {
    case 'C':
      return 1;
    case 'A':
      return 2;
    case 'G':
      return 3;
    case 'E':
      return 4;
    case 'D':
      return 5;
  }
}

function buildNormalizedFretsForShape(
  chordRootPitch: number,
  shape: CagedShapeLetter,
  templateKey: CagedChordTemplateKey
): (number | null)[] {
  const template =
    CAGED_CHORD_TEMPLATES[shape]?.[templateKey] ||
    CAGED_CHORD_TEMPLATES[shape]?.major ||
    CAGED_CHORD_TEMPLATES.A.major;

  const anchorOpen = SHAPE_ANCHOR_PITCH[shape];
  const baseRootFret = ((chordRootPitch - anchorOpen) % 12 + 12) % 12;

  let frets = template.map((offset) => (offset === null ? null : baseRootFret + offset));
  let activeFrets = frets.filter((f): f is number => f !== null);
  if (activeFrets.length === 0) return frets;

  while (Math.min(...activeFrets) < 0) {
    frets = frets.map((f) => (f === null ? null : f + 12));
    activeFrets = frets.filter((f): f is number => f !== null);
  }

  return frets;
}

function fretsArrayToNotes(
  frets: (number | null)[],
  chordRootPitch: number,
  templateKey: CagedChordTemplateKey
) {
  const activeFrets = frets.filter((f): f is number => f !== null);
  const positiveFrets = activeFrets.filter((f) => f > 0);
  const minPositiveFret = positiveFrets.length > 0 ? Math.min(...positiveFrets) : 0;

  const notes: {
    stringIndex: number;
    fret: number;
    finger: number;
    intervalLabel: string;
    isRoot: boolean;
  }[] = [];

  for (let tplIdx = 0; tplIdx < 6; tplIdx++) {
    const fret = frets[tplIdx];
    if (fret === null) continue;

    const stringIndex = 5 - tplIdx;
    const openPitch = GUITAR_TEMPLATE_OPEN_PITCHES[tplIdx];
    const semitones = ((openPitch + fret - chordRootPitch) % 12 + 12) % 12;
    const intervalLabel = getIntervalLabelForTemplate(semitones, templateKey);
    const isRoot = semitones === 0;
    const finger =
      fret === 0 ? 0 : Math.min(4, Math.max(1, fret - minPositiveFret + 1));

    notes.push({
      stringIndex,
      fret,
      finger,
      intervalLabel,
      isRoot,
    });
  }

  return notes;
}

export function buildTransportableCagedVoicing(
  chordRootPitch: number,
  boxId: number,
  templateKey: CagedChordTemplateKey
): {
  stringIndex: number;
  fret: number;
  finger: number;
  intervalLabel: string;
  isRoot: boolean;
}[] {
  const shape = boxIdToCagedShape(boxId);
  let frets = buildNormalizedFretsForShape(chordRootPitch, shape, templateKey);
  let activeFrets = frets.filter((f): f is number => f !== null);
  if (activeFrets.length === 0) return [];

  // Mantener en zona cómoda (0..15) y dentro de 24 trastes
  const totalFrets = INSTRUMENTS.guitar_6.totalFrets;
  while (
    (Math.min(...activeFrets) > 14 || Math.max(...activeFrets) > totalFrets) &&
    Math.min(...activeFrets) - 12 >= 0
  ) {
    frets = frets.map((f) => (f === null ? null : f - 12));
    activeFrets = frets.filter((f): f is number => f !== null);
  }

  return fretsArrayToNotes(frets, chordRootPitch, templateKey);
}

/**
 * Calcula la zona ancla (minFret, maxFret, center) del grado I para el botón CAGED activo.
 */
export function getCagedZoneAnchor(
  keyRootPitch: number,
  zoneBoxId: number,
  tonicTemplateKey: CagedChordTemplateKey = 'major'
): CagedZoneAnchor {
  const zoneShape = boxIdToCagedShape(zoneBoxId);
  const tonicNotes = buildTransportableCagedVoicing(keyRootPitch, zoneBoxId, tonicTemplateKey);
  const frets = tonicNotes.map((n) => n.fret);
  if (frets.length === 0) {
    return { zoneShape, minFret: 0, maxFret: 4, center: 2 };
  }
  const minFret = Math.min(...frets);
  const maxFret = Math.max(...frets);
  return {
    zoneShape,
    minFret,
    maxFret,
    center: (minFret + maxFret) / 2,
  };
}

function buildAllOctaveCandidatesForShape(
  chordRootPitch: number,
  shape: CagedShapeLetter,
  templateKey: CagedChordTemplateKey
) {
  const baseFrets = buildNormalizedFretsForShape(chordRootPitch, shape, templateKey);
  const baseActive = baseFrets.filter((f): f is number => f !== null);
  if (baseActive.length === 0) return [];

  const totalFrets = INSTRUMENTS.guitar_6.totalFrets;
  const shifts = [-12, 0, 12];
  const candidates: {
    shape: CagedShapeLetter;
    notes: ReturnType<typeof fretsArrayToNotes>;
    minFret: number;
    maxFret: number;
    center: number;
    span: number;
  }[] = [];

  for (const shift of shifts) {
    const shifted = baseFrets.map((f) => (f === null ? null : f + shift));
    const active = shifted.filter((f): f is number => f !== null);
    const minF = Math.min(...active);
    const maxF = Math.max(...active);
    if (minF < 0 || maxF > totalFrets || maxF > 18) continue;

    const pos = active.filter((f) => f > 0);
    const span = pos.length > 0 ? Math.max(...pos) - Math.min(...pos) : 0;
    const notes = fretsArrayToNotes(shifted, chordRootPitch, templateKey);

    candidates.push({
      shape,
      notes,
      minFret: minF,
      maxFret: maxF,
      center: (minF + maxF) / 2,
      span,
    });
  }

  return candidates;
}

/**
 * Selecciona la forma CAGED más cercana a la zona ancla para mantener los 7 acordes en una sola región del mástil.
 */
export function selectBestCagedVoicingForZone(params: {
  keyRootPitch: number;
  chordRootPitch: number;
  zoneBoxId: number;
  templateKey: CagedChordTemplateKey;
  tonicTemplateKey?: CagedChordTemplateKey;
  isTonicDegree?: boolean;
}): CagedZoneVoicingResult {
  const {
    keyRootPitch,
    chordRootPitch,
    zoneBoxId,
    templateKey,
    tonicTemplateKey = 'major',
    isTonicDegree = false,
  } = params;

  const anchor = getCagedZoneAnchor(keyRootPitch, zoneBoxId, tonicTemplateKey);
  const candidateShapes = isTonicDegree ? [anchor.zoneShape] : CAGED_SHAPE_ORDER;

  const allCandidates = candidateShapes.flatMap((shape) =>
    buildAllOctaveCandidatesForShape(chordRootPitch, shape, templateKey)
  );

  if (allCandidates.length === 0) {
    const fallbackNotes = buildTransportableCagedVoicing(chordRootPitch, zoneBoxId, templateKey);
    const frets = fallbackNotes.map((n) => n.fret);
    const minF = frets.length > 0 ? Math.min(...frets) : 0;
    const maxF = frets.length > 0 ? Math.max(...frets) : 0;
    return {
      shape: anchor.zoneShape,
      zoneShape: anchor.zoneShape,
      notes: fallbackNotes,
      minFret: minF,
      maxFret: maxF,
      center: (minF + maxF) / 2,
    };
  }

  let best = allCandidates[0];
  let bestScore = Infinity;

  for (const cand of allCandidates) {
    const dist = Math.abs(cand.center - anchor.center);
    const spanPenalty = cand.span > 4 ? 100 : cand.span * 0.08;
    const highFretPenalty = cand.minFret > 14 ? 2.5 : 0;
    const sameZoneBonus = cand.shape === anchor.zoneShape ? -0.05 : 0;
    const score = dist + spanPenalty + highFretPenalty + sameZoneBonus;

    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return {
    shape: best.shape,
    zoneShape: anchor.zoneShape,
    notes: best.notes,
    minFret: best.minFret,
    maxFret: best.maxFret,
    center: best.center,
  };
}

export function resolveTemplateKeyForDegree(
  degConfig: TonalityDegreeConfig,
  extension: ChordExtensionFamily
): CagedChordTemplateKey {
  if (extension === 'triad') {
    if (degConfig.triadSuffix === 'm7b5') return 'm7b5';
    if (degConfig.triadType === 'dim') return 'dim';
    if (degConfig.triadType === 'aug') return 'aug';
    if (degConfig.triadType === 'min') return 'minor';
    return 'major';
  }

  if (extension === 'seventh') {
    if (degConfig.seventhSuffix === 'm(maj7)') return 'mmaj7';
    if (degConfig.seventhSuffix === 'maj7(#5)') return 'maj7s5';
    if (degConfig.seventhSuffix === '°7') return 'dim7';
    if (degConfig.seventhSuffix === 'm7b5') return 'm7b5';
    if (degConfig.seventhType === 'dom7') return 'dom7';
    if (degConfig.seventhType === 'min') return 'm7';
    return 'maj7';
  }

  if (extension === 'ninth') {
    if (degConfig.seventhSuffix === '°7') return 'dim7';
    if (degConfig.seventhSuffix === 'm7b5') return 'm7b5';
    if (degConfig.seventhSuffix === 'maj7(#5)') return 'maj7s5';
    if (degConfig.seventhType === 'dom7') return 'dom9';
    if (degConfig.seventhType === 'min') return 'min9';
    return 'maj9';
  }

  if (extension === 'eleventh') {
    if (degConfig.seventhSuffix === '°7') return 'dim7';
    if (degConfig.seventhSuffix === 'm7b5') return 'm7b5';
    if (degConfig.seventhType === 'dom7') return 'dom_s11';
    if (degConfig.seventhType === 'min') return 'min_11';
    return 'maj_slash';
  }

  if (extension === 'thirteenth') {
    if (degConfig.seventhSuffix === '°7') return 'dim7';
    if (degConfig.seventhSuffix === 'm7b5') return 'm7b5';
    if (degConfig.seventhType === 'dom7') return 'dom13';
    if (degConfig.seventhType === 'min') return 'min_6';
    return 'maj_69';
  }

  if (extension === 'added') {
    if (degConfig.triadSuffix === 'm7b5' || degConfig.triadType === 'dim') return 'm7b5';
    if (degConfig.triadType === 'min') return 'min_add9';
    return 'maj_add9';
  }

  if (extension === 'suspended') {
    if (degConfig.triadSuffix === 'm7b5') return 'm7b5';
    if (degConfig.triadType === 'dim') return 'dim';
    if (degConfig.degreeIndex === 1 || degConfig.degreeIndex === 3 || degConfig.degreeIndex === 5) {
      return 'sus2';
    }
    return 'sus4';
  }

  return 'major';
}

export function variationIdToTemplateKey(
  variationId: string
): CagedChordTemplateKey | null {
  switch (variationId) {
    case 'maj_std':
      return 'maj7';
    case 'dom_std':
      return 'dom7';
    case 'min_std':
      return 'm7';
    case 'dim_half_std':
    case 'dim_half':
      return 'm7b5';
    case 'dim_full_std':
    case 'dim_full':
      return 'dim7';
    case 'min_maj_std':
      return 'mmaj7';
    case 'aug_std':
      return 'maj7s5';
    case 'maj_6':
      return 'maj_6';
    case 'maj_69':
      return 'maj_69';
    case 'maj_add9':
      return 'maj_add9';
    case 'maj_slash':
      return 'maj_slash';
    case 'min_6':
      return 'min_6';
    case 'min_11':
      return 'min_11';
    case 'min_add9':
      return 'min_add9';
    case 'dom_b9':
      return 'dom_b9';
    case 'dom_s9':
      return 'dom_s9';
    case 'dom_s11':
      return 'dom_s11';
    case 'dom_b13':
      return 'dom_b13';
    case 'dom_alt':
      return 'dom_alt';
    case 'dom_slash':
      return 'dom_slash';
    default:
      return null;
  }
}
