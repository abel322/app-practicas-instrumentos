import { ChordKey, CHORDS_CATALOG, INTERVAL_MAP, NoteRole } from '@/lib/music-theory/fretboard';
import {
  resolveCleanKeyRoot,
  getCleanNoteNameForTonality,
  getPitchClass,
  getCleanDiatonicScaleNotes,
} from '@/lib/music/diatonicSpelling';

export type PianoOctaveRange = 2 | 3 | 4;
export type PianoLabelMode = 'note' | 'degree' | 'finger';
export type PianoInversion = 0 | 1 | 2 | 3;
export type PianoVoicingType = 'closed' | 'drop2' | 'shell' | 'rootless';

export const PIANO_RANGE_BOUNDS: Record<
  PianoOctaveRange,
  { startMidi: number; endMidi: number; label: string; rhAnchorBase: number; lhAnchorBase: number }
> = {
  2: { startMidi: 48, endMidi: 72, label: '2 Oct', rhAnchorBase: 60, lhAnchorBase: 48 }, // C3 - C5
  3: { startMidi: 48, endMidi: 84, label: '3 Oct', rhAnchorBase: 60, lhAnchorBase: 48 }, // C3 - C6
  4: { startMidi: 36, endMidi: 84, label: '4 Oct', rhAnchorBase: 60, lhAnchorBase: 36 }, // C2 - C6
};

export const PIANO_INVERSIONS: { id: PianoInversion; label: string; shortLabel: string }[] = [
  { id: 0, label: 'Fundamental', shortLabel: 'Fund.' },
  { id: 1, label: '1ª Inversión', shortLabel: '1ª Inv.' },
  { id: 2, label: '2ª Inversión', shortLabel: '2ª Inv.' },
  { id: 3, label: '3ª Inversión', shortLabel: '3ª Inv.' },
];

export const PIANO_VOICINGS: {
  id: PianoVoicingType;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'closed',
    label: 'Cerrado',
    shortLabel: 'Cerrado',
    description: 'Voces agrupadas dentro de una octava para mano derecha.',
  },
  {
    id: 'drop2',
    label: 'Drop 2',
    shortLabel: 'Drop 2',
    description: 'Desciende una octava la 2ª voz más aguda para mayor amplitud armónica.',
  },
  {
    id: 'shell',
    label: 'Shell (1-3-7)',
    shortLabel: 'Shell',
    description: 'Esqueleto armónico esencial con Fundamental, 3ª y 7ª (notas guía).',
  },
  {
    id: 'rootless',
    label: 'Rootless (3-5-7-9)',
    shortLabel: 'Rootless',
    description: 'Voicing moderno tipo Bill Evans sin tónica en la mano derecha.',
  },
];

export type PianoChordQuality =
  | 'major'
  | 'minor'
  | 'maj7'
  | 'm7'
  | 'dom7'
  | 'm7b5'
  | 'dim7'
  | 'add9'
  | 'sus4'
  | 'dom9'
  | 'dom13';

export interface PianoChordSpec {
  id: PianoChordQuality;
  name: string;
  shortLabel: string;
  suffix: string;
  intervals: number[];
  labels: string[];
  chordKeyFallback: ChordKey;
}

export const PIANO_CHORD_CATALOG: Record<PianoChordQuality, PianoChordSpec> = {
  major: {
    id: 'major',
    name: 'Mayor',
    shortLabel: 'Mayor',
    suffix: '',
    intervals: [0, 4, 7],
    labels: ['1', '3', '5'],
    chordKeyFallback: 'major',
  },
  minor: {
    id: 'minor',
    name: 'Menor',
    shortLabel: 'Menor',
    suffix: 'm',
    intervals: [0, 3, 7],
    labels: ['1', 'b3', '5'],
    chordKeyFallback: 'minor',
  },
  maj7: {
    id: 'maj7',
    name: 'Maj7',
    shortLabel: 'Maj7',
    suffix: 'maj7',
    intervals: [0, 4, 7, 11],
    labels: ['1', '3', '5', '7'],
    chordKeyFallback: 'maj7',
  },
  m7: {
    id: 'm7',
    name: 'm7',
    shortLabel: 'm7',
    suffix: 'm7',
    intervals: [0, 3, 7, 10],
    labels: ['1', 'b3', '5', 'b7'],
    chordKeyFallback: 'm7',
  },
  dom7: {
    id: 'dom7',
    name: '7 (Dominante)',
    shortLabel: '7',
    suffix: '7',
    intervals: [0, 4, 7, 10],
    labels: ['1', '3', '5', 'b7'],
    chordKeyFallback: 'dom7',
  },
  m7b5: {
    id: 'm7b5',
    name: 'm7♭5',
    shortLabel: 'm7♭5',
    suffix: 'm7♭5',
    intervals: [0, 3, 6, 10],
    labels: ['1', 'b3', 'b5', 'b7'],
    chordKeyFallback: 'm7b5',
  },
  dim7: {
    id: 'dim7',
    name: 'dim7',
    shortLabel: 'dim7',
    suffix: 'dim7',
    intervals: [0, 3, 6, 9],
    labels: ['1', 'b3', 'b5', 'bb7'],
    chordKeyFallback: 'dim7',
  },
  add9: {
    id: 'add9',
    name: 'add9',
    shortLabel: 'add9',
    suffix: 'add9',
    intervals: [0, 4, 7, 14],
    labels: ['1', '3', '5', '9'],
    chordKeyFallback: 'add9',
  },
  sus4: {
    id: 'sus4',
    name: 'sus4',
    shortLabel: 'sus4',
    suffix: 'sus4',
    intervals: [0, 5, 7],
    labels: ['1', '4', '5'],
    chordKeyFallback: 'sus4',
  },
  dom9: {
    id: 'dom9',
    name: '9 (Dominante 9)',
    shortLabel: '9',
    suffix: '9',
    intervals: [0, 4, 7, 10, 14],
    labels: ['1', '3', '5', 'b7', '9'],
    chordKeyFallback: 'dom7',
  },
  dom13: {
    id: 'dom13',
    name: '13 (Dominante 13)',
    shortLabel: '13',
    suffix: '13',
    intervals: [0, 4, 7, 10, 14, 21],
    labels: ['1', '3', '5', 'b7', '9', '13'],
    chordKeyFallback: 'dom7',
  },
};

export const PIANO_CHORD_QUALITY_LIST: PianoChordSpec[] = [
  PIANO_CHORD_CATALOG.major,
  PIANO_CHORD_CATALOG.minor,
  PIANO_CHORD_CATALOG.maj7,
  PIANO_CHORD_CATALOG.m7,
  PIANO_CHORD_CATALOG.dom7,
  PIANO_CHORD_CATALOG.m7b5,
  PIANO_CHORD_CATALOG.dim7,
  PIANO_CHORD_CATALOG.add9,
  PIANO_CHORD_CATALOG.sus4,
  PIANO_CHORD_CATALOG.dom9,
  PIANO_CHORD_CATALOG.dom13,
];

export type PianoScaleKey =
  | 'major'
  | 'dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'minor_natural'
  | 'locrian'
  | 'pentatonic_minor'
  | 'pentatonic_major'
  | 'minor_blues'
  | 'major_blues'
  | 'harmonic_minor'
  | 'melodic_minor';

export interface PianoScaleSpec {
  id: PianoScaleKey;
  name: string;
  category: 'Modos Griegos' | 'Pentatónicas y Blues' | 'Escalas Menores';
  intervals: number[];
  labels: string[];
  spellingKey: string;
  description: string;
}

export const PIANO_SCALES_CATALOG: Record<PianoScaleKey, PianoScaleSpec> = {
  major: {
    id: 'major',
    name: 'Mayor (Jónica)',
    category: 'Modos Griegos',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    labels: ['1', '2', '3', '4', '5', '6', '7'],
    spellingKey: 'major',
    description: 'Escala diatónica mayor brillante. Base armónica del sistema tonal.',
  },
  dorian: {
    id: 'dorian',
    name: 'Dórica',
    category: 'Modos Griegos',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    labels: ['1', '2', 'b3', '4', '5', '6', 'b7'],
    spellingKey: 'dorian',
    description: 'Modo menor con 6ª mayor natural. Sonido soul, jazz y fusion.',
  },
  phrygian: {
    id: 'phrygian',
    name: 'Frigia',
    category: 'Modos Griegos',
    intervals: [0, 1, 3, 5, 7, 8, 10],
    labels: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
    spellingKey: 'phrygian',
    description: 'Modo menor tenso y exótico con 2ª menor (♭2).',
  },
  lydian: {
    id: 'lydian',
    name: 'Lidia',
    category: 'Modos Griegos',
    intervals: [0, 2, 4, 6, 7, 9, 11],
    labels: ['1', '2', '3', '#4', '5', '6', '7'],
    spellingKey: 'lydian',
    description: 'Modo mayor luminoso y cinematográfico definido por su #4 (#11).',
  },
  mixolydian: {
    id: 'mixolydian',
    name: 'Mixolidia',
    category: 'Modos Griegos',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    labels: ['1', '2', '3', '4', '5', '6', 'b7'],
    spellingKey: 'mixolydian',
    description: 'Modo mayor con 7ª menor (♭7), esencial sobre acordes dominantes.',
  },
  minor_natural: {
    id: 'minor_natural',
    name: 'Menor Natural (Eólica)',
    category: 'Modos Griegos',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    labels: ['1', '2', 'b3', '4', '5', 'b6', 'b7'],
    spellingKey: 'minor_natural',
    description: 'Escala menor clásica del sexto grado (vi), melancólica y cantabile.',
  },
  locrian: {
    id: 'locrian',
    name: 'Locria',
    category: 'Modos Griegos',
    intervals: [0, 1, 3, 5, 6, 8, 10],
    labels: ['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'],
    spellingKey: 'locrian',
    description: 'Modo semidisminuido sobre acordes m7♭5 con ♭2 y ♭5.',
  },
  pentatonic_minor: {
    id: 'pentatonic_minor',
    name: 'Pentatónica Menor',
    category: 'Pentatónicas y Blues',
    intervals: [0, 3, 5, 7, 10],
    labels: ['1', 'b3', '4', '5', 'b7'],
    spellingKey: 'pentatonic_minor',
    description: 'Cinco notas infalibles para blues, rock, gospel y neo-soul.',
  },
  pentatonic_major: {
    id: 'pentatonic_major',
    name: 'Pentatónica Mayor',
    category: 'Pentatónicas y Blues',
    intervals: [0, 2, 4, 7, 9],
    labels: ['1', '2', '3', '5', '6'],
    spellingKey: 'pentatonic_major',
    description: 'Sonoridad abierta y melódica sin semitonos disonantes.',
  },
  minor_blues: {
    id: 'minor_blues',
    name: 'Blues Menor',
    category: 'Pentatónicas y Blues',
    intervals: [0, 3, 5, 6, 7, 10],
    labels: ['1', 'b3', '4', 'b5', '5', 'b7'],
    spellingKey: 'minor_blues',
    description: 'Pentatónica menor enriquecida con la blue note (♭5).',
  },
  major_blues: {
    id: 'major_blues',
    name: 'Blues Mayor',
    category: 'Pentatónicas y Blues',
    intervals: [0, 2, 3, 4, 7, 9],
    labels: ['1', '2', 'b3', '3', '5', '6'],
    spellingKey: 'major_blues',
    description: 'Pentatónica mayor con aproximación cromática de ♭3 hacia la 3ª mayor.',
  },
  harmonic_minor: {
    id: 'harmonic_minor',
    name: 'Menor Armónica',
    category: 'Escalas Menores',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    labels: ['1', '2', 'b3', '4', '5', 'b6', '7'],
    spellingKey: 'harmonic_minor',
    description: 'Escala menor clásica con sensible (7ª mayor) que refuerza el V7.',
  },
  melodic_minor: {
    id: 'melodic_minor',
    name: 'Menor Melódica',
    category: 'Escalas Menores',
    intervals: [0, 2, 3, 5, 7, 9, 11],
    labels: ['1', '2', 'b3', '4', '5', '6', '7'],
    spellingKey: 'melodic_minor',
    description: 'Base del jazz moderno (m(maj7), Lidio Dominante y Alterada).',
  },
};

export interface PianoKeyHighlight {
  midi: number;
  note: string;
  interval: string;
  finger?: string;
  role: NoteRole;
  isRoot: boolean;
  isTargetTone: boolean;
  isChordTone: boolean;
  isScaleTone: boolean;
  hand: 'left' | 'right';
}

export interface PianoProgressionStepConfig {
  scaleId?: string;
  inversion?: PianoInversion;
  voicing?: PianoVoicingType;
  viewMode?: 'chord_tones' | 'both';
  includeLeftHand?: boolean;
}

export function normalizePianoInversion(raw: unknown): PianoInversion | undefined {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 3) {
    return raw as PianoInversion;
  }
  return undefined;
}

export function normalizePianoVoicing(raw: unknown): PianoVoicingType | undefined {
  if (raw === 'closed' || raw === 'drop2' || raw === 'shell' || raw === 'rootless') {
    return raw;
  }
  return undefined;
}

export function extractPianoStepConfig(raw: unknown): PianoProgressionStepConfig {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: PianoProgressionStepConfig = {};
  if (typeof obj.scaleId === 'string' && obj.scaleId.trim()) {
    out.scaleId = obj.scaleId.trim();
  }
  const inv = normalizePianoInversion(obj.inversion);
  if (inv !== undefined) out.inversion = inv;
  const voicing = normalizePianoVoicing(obj.voicing);
  if (voicing !== undefined) out.voicing = voicing;
  if (obj.viewMode === 'chord_tones' || obj.viewMode === 'both') {
    out.viewMode = obj.viewMode;
  }
  if (typeof obj.includeLeftHand === 'boolean') {
    out.includeLeftHand = obj.includeLeftHand;
  }
  return out;
}

function getRoleFromLabel(label: string): NoteRole {
  if (label === 'R' || label === '1') return 'root';
  if (label.includes('3')) return 'third';
  if (label.includes('7')) return 'seventh';
  if (label.includes('5')) return 'fifth';
  return 'other';
}

export function getFormulaForChordSpec(qualityOrChordKey: PianoChordQuality | ChordKey): {
  intervals: number[];
  labels: string[];
  suffix: string;
  name: string;
} {
  if (qualityOrChordKey in PIANO_CHORD_CATALOG) {
    const spec = PIANO_CHORD_CATALOG[qualityOrChordKey as PianoChordQuality];
    return {
      intervals: spec.intervals,
      labels: spec.labels,
      suffix: spec.suffix,
      name: spec.name,
    };
  }
  const catalogEntry = CHORDS_CATALOG[qualityOrChordKey as ChordKey];
  if (catalogEntry) {
    const labels = catalogEntry.labels.map((l) => (l === 'R' ? '1' : l));
    const suffix =
      qualityOrChordKey === 'major'
        ? ''
        : qualityOrChordKey === 'minor'
        ? 'm'
        : qualityOrChordKey === 'dom7'
        ? '7'
        : qualityOrChordKey === 'dom7b9'
        ? '7b9'
        : qualityOrChordKey === 'dom7sharp11'
        ? '7#11'
        : qualityOrChordKey === 'mmaj7'
        ? 'm(maj7)'
        : String(qualityOrChordKey);
    return {
      intervals: catalogEntry.formula,
      labels,
      suffix,
      name: catalogEntry.name,
    };
  }
  return {
    intervals: [0, 4, 7],
    labels: ['1', '3', '5'],
    suffix: '',
    name: 'Mayor',
  };
}

function buildRightHandVoicingVoices(
  intervals: number[],
  labels: string[],
  inversion: PianoInversion,
  voicing: PianoVoicingType
): { semitone: number; label: string; role: NoteRole }[] {
  const baseVoices = intervals.map((semitone, idx) => {
    const label = labels[idx] || INTERVAL_MAP[((semitone % 12) + 12) % 12]?.label || `${semitone}`;
    const displayLabel = label === 'R' ? '1' : label;
    return {
      semitone,
      label: displayLabel,
      role: getRoleFromLabel(displayLabel),
    };
  });

  let selected = baseVoices;

  if (voicing === 'shell') {
    if (baseVoices.length >= 4) {
      selected = [baseVoices[0], baseVoices[1], baseVoices[3]];
    } else {
      selected = baseVoices.slice(0, 3);
    }
  } else if (voicing === 'rootless') {
    const hasNine = baseVoices.some((v) => v.semitone === 14 || v.label === '9');
    const upperVoices = baseVoices.slice(1);
    selected = hasNine
      ? upperVoices
      : [
          ...upperVoices,
          { semitone: 14, label: '9', role: 'other' as NoteRole },
        ];
  } else if (baseVoices.length > 4 && inversion > 0) {
    // Mantener máximo 4 voces superiores claras para invertir sin saltos extremos
    selected = baseVoices.slice(0, 5);
  }

  // Aplicar inversión rotando voces hacia la octava superior
  const count = Math.max(1, selected.length);
  const effectiveInv = inversion % count;
  const inverted: { semitone: number; label: string; role: NoteRole }[] = [];

  for (let i = 0; i < count; i++) {
    const srcIdx = (i + effectiveInv) % count;
    const src = selected[srcIdx];
    let semitone = src.semitone;
    if (i + effectiveInv >= count) {
      semitone += 12;
    }
    if (inverted.length > 0) {
      while (semitone <= inverted[inverted.length - 1].semitone) {
        semitone += 12;
      }
    }
    inverted.push({ ...src, semitone });
  }

  // Drop 2: bajar una octava la segunda voz más aguda de la disposición cerrada
  if (voicing === 'drop2' && inverted.length >= 3) {
    const dropIdx = inverted.length - 2;
    const withDrop = inverted.map((v, i) =>
      i === dropIdx ? { ...v, semitone: v.semitone - 12 } : v
    );
    withDrop.sort((a, b) => a.semitone - b.semitone);
    return withDrop;
  }

  return inverted;
}

function assignRhChordFingers(voiceCount: number): string[] {
  if (voiceCount <= 1) return ['1'];
  if (voiceCount === 2) return ['1', '5'];
  if (voiceCount === 3) return ['1', '3', '5'];
  if (voiceCount === 4) return ['1', '2', '3', '5'];
  return ['1', '2', '3', '4', '5'];
}

export function buildPianoChordNotes(params: {
  rootNote: string;
  qualityOrChordKey: PianoChordQuality | ChordKey;
  inversion: PianoInversion;
  voicing: PianoVoicingType;
  includeLeftHand: boolean;
  octaveRange: PianoOctaveRange;
  spellingMode?: string;
}): {
  notes: PianoKeyHighlight[];
  chordSymbol: string;
  guideNotes: { note: string; interval: string; role: NoteRole }[];
} {
  const {
    rootNote,
    qualityOrChordKey,
    inversion,
    voicing,
    includeLeftHand,
    octaveRange,
    spellingMode,
  } = params;

  const cleanRoot = resolveCleanKeyRoot(rootNote);
  const rootPitch = getPitchClass(cleanRoot);
  const bounds = PIANO_RANGE_BOUNDS[octaveRange];
  const spec = getFormulaForChordSpec(qualityOrChordKey);
  const voices = buildRightHandVoicingVoices(spec.intervals, spec.labels, inversion, voicing);

  // Anclar voicing en la zona cómoda del rango visible (alrededor de C4 = MIDI 60)
  const baseMidiRoot = bounds.rhAnchorBase + rootPitch;
  let rhMidis = voices.map((v) => baseMidiRoot + v.semitone);

  // Ajustar en octavas para mantener las voces dentro de [startMidi, endMidi]
  while (rhMidis.length > 0 && Math.max(...rhMidis) > bounds.endMidi && Math.min(...rhMidis) - 12 >= bounds.startMidi) {
    rhMidis = rhMidis.map((m) => m - 12);
  }
  while (rhMidis.length > 0 && Math.min(...rhMidis) < bounds.startMidi) {
    rhMidis = rhMidis.map((m) => m + 12);
  }
  // Si tras Drop 2/inversión queda demasiado agudo en rangos de 3/4 octavas, centrar cerca de C4
  if (
    rhMidis.length > 0 &&
    Math.min(...rhMidis) >= 72 &&
    bounds.startMidi <= 48 &&
    Math.min(...rhMidis) - 12 >= (includeLeftHand ? bounds.startMidi + 7 : bounds.startMidi)
  ) {
    rhMidis = rhMidis.map((m) => m - 12);
  }

  const fingers = assignRhChordFingers(voices.length);
  const highlights: PianoKeyHighlight[] = [];
  const usedMidis = new Set<number>();

  // Mano Izquierda: Bajo en la tónica grave sin solaparse con Mano Derecha
  if (includeLeftHand) {
    let lhMidi = bounds.lhAnchorBase + rootPitch;
    if (lhMidi < bounds.startMidi) lhMidi += 12;
    const minRh = rhMidis.length > 0 ? Math.min(...rhMidis) : bounds.endMidi;
    while (lhMidi >= minRh - 2 && lhMidi - 12 >= bounds.startMidi) {
      lhMidi -= 12;
    }
    if (lhMidi >= bounds.startMidi && lhMidi <= bounds.endMidi && lhMidi < minRh) {
      usedMidis.add(lhMidi);
      highlights.push({
        midi: lhMidi,
        note: cleanRoot,
        interval: '1',
        finger: '5',
        role: 'root',
        isRoot: true,
        isTargetTone: true,
        isChordTone: false,
        isScaleTone: false,
        hand: 'left',
      });
    }
  }

  voices.forEach((voice, idx) => {
    const midi = rhMidis[idx];
    if (midi < bounds.startMidi || midi > bounds.endMidi || usedMidis.has(midi)) return;
    usedMidis.add(midi);
    const pitch = ((midi % 12) + 12) % 12;
    const isRoot = pitch === rootPitch || voice.role === 'root';
    const noteName = isRoot
      ? cleanRoot
      : getCleanNoteNameForTonality(pitch, cleanRoot, spellingMode, voice.label);

    highlights.push({
      midi,
      note: noteName,
      interval: voice.label,
      finger: fingers[idx] || String(Math.min(5, idx + 1)),
      role: voice.role,
      isRoot,
      isTargetTone: true,
      isChordTone: !isRoot,
      isScaleTone: false,
      hand: 'right',
    });
  });

  highlights.sort((a, b) => a.midi - b.midi);

  const guideNotes = spec.intervals.map((semitone, idx) => {
    const rawLabel = spec.labels[idx] || INTERVAL_MAP[((semitone % 12) + 12) % 12]?.label || `${semitone}`;
    const label = rawLabel === 'R' ? '1' : rawLabel;
    const pitch = (rootPitch + semitone) % 12;
    const note =
      idx === 0
        ? cleanRoot
        : getCleanNoteNameForTonality(pitch, cleanRoot, spellingMode, label);
    return {
      note,
      interval: label,
      role: getRoleFromLabel(label),
    };
  });

  return {
    notes: highlights,
    chordSymbol: `${cleanRoot}${spec.suffix}`,
    guideNotes,
  };
}

const BLACK_KEY_PITCHES = new Set([1, 3, 6, 8, 10]);

/**
 * Asigna digitación pianística ergonómica (1..5) evitando pulgar en tecla negra al iniciar o en pasajes estándar.
 */
function assignPianoScaleFingers(midis: number[]): string[] {
  const n = midis.length;
  if (n === 0) return [];
  const startIsBlack = BLACK_KEY_PITCHES.has(midis[0] % 12);

  if (n <= 6) {
    // Pentatónica / Blues (5 o 6 notas): grupo ergonómico sin forzar pulgar en teclas negras
    const pattern5 = startIsBlack ? ['2', '3', '1', '2', '3'] : ['1', '2', '3', '1', '2'];
    const pattern6 = startIsBlack ? ['2', '3', '4', '1', '2', '3'] : ['1', '2', '3', '1', '2', '3'];
    const chosen = n === 6 ? pattern6 : pattern5;
    return midis.map((_, idx) => chosen[idx % chosen.length]);
  }

  // Escala heptatónica estándar (7 notas): 1-2-3-1-2-3-4 (o empieza en 2 si parte en tecla negra)
  const heptaWhite = ['1', '2', '3', '1', '2', '3', '4'];
  const heptaBlack = ['2', '3', '1', '2', '3', '4', '1'];
  return midis.map((midi, idx) => {
    if (idx === n - 1 && idx % 7 === 0) return '5';
    const mod = idx % 7;
    const candidate = (startIsBlack ? heptaBlack : heptaWhite)[mod];
    // Evitar sugerir dedo 1 en tecla negra si no es necesario
    if (candidate === '1' && BLACK_KEY_PITCHES.has(midi % 12) && idx > 0) {
      return '2';
    }
    return candidate;
  });
}

export function buildPianoScaleNotes(params: {
  rootNote: string;
  scaleKey: PianoScaleKey;
  octaveRange: PianoOctaveRange;
}): {
  notes: PianoKeyHighlight[];
  orderedPlayMidis: number[];
  scaleName: string;
  uniqueNotes: { note: string; interval: string; isRoot: boolean }[];
} {
  const { rootNote, scaleKey, octaveRange } = params;
  const spec = PIANO_SCALES_CATALOG[scaleKey] || PIANO_SCALES_CATALOG.major;
  const cleanRoot = resolveCleanKeyRoot(rootNote, spec.spellingKey);
  const rootPitch = getPitchClass(cleanRoot);
  const bounds = PIANO_RANGE_BOUNDS[octaveRange];

  const cleanNames = getCleanDiatonicScaleNotes(cleanRoot, spec.spellingKey, spec.intervals);
  const pitchMeta = new Map<number, { note: string; interval: string; role: NoteRole; isRoot: boolean }>();

  spec.intervals.forEach((semitone, idx) => {
    const pitch = (rootPitch + semitone) % 12;
    const interval = spec.labels[idx] || `${semitone}`;
    const note =
      cleanNames[idx] ||
      getCleanNoteNameForTonality(pitch, cleanRoot, spec.spellingKey, interval);
    pitchMeta.set(pitch, {
      note,
      interval,
      role: getRoleFromLabel(interval),
      isRoot: idx === 0,
    });
  });

  // Construir patrón ascendente limpio desde la tónica en la zona central (1 o 2 octavas según rango)
  let startMidi = bounds.rhAnchorBase + rootPitch;
  if (startMidi + 12 > bounds.endMidi && startMidi - 12 >= bounds.startMidi) {
    startMidi -= 12;
  }
  const octavesToShow = octaveRange === 2 ? 1 : 2;
  const playMidis: number[] = [];

  for (let oct = 0; oct < octavesToShow; oct++) {
    spec.intervals.forEach((sem) => {
      const m = startMidi + oct * 12 + sem;
      if (m >= bounds.startMidi && m <= bounds.endMidi) {
        playMidis.push(m);
      }
    });
  }
  const topOctaveRoot = startMidi + octavesToShow * 12;
  if (topOctaveRoot <= bounds.endMidi) {
    playMidis.push(topOctaveRoot);
  }

  // Proyectar digitación sobre el recorrido tocable
  const fingerPattern = assignPianoScaleFingers(playMidis);
  const fingerByMidi = new Map<number, string>();
  playMidis.forEach((m, idx) => {
    fingerByMidi.set(m, fingerPattern[idx] || '1');
  });

  // Mostrar notas de la escala sobre el teclado activo (resaltando el recorrido principal)
  const highlights: PianoKeyHighlight[] = playMidis.map((midi) => {
    const pitch = ((midi % 12) + 12) % 12;
    const meta = pitchMeta.get(pitch)!;
    return {
      midi,
      note: meta.note,
      interval: meta.interval,
      finger: fingerByMidi.get(midi),
      role: meta.role,
      isRoot: meta.isRoot,
      isTargetTone: meta.isRoot,
      isChordTone: false,
      isScaleTone: !meta.isRoot,
      hand: midi < 60 && octaveRange === 4 ? 'left' : 'right',
    };
  });

  const uniqueNotes = spec.intervals.map((semitone, idx) => {
    const pitch = (rootPitch + semitone) % 12;
    const meta = pitchMeta.get(pitch)!;
    return {
      note: meta.note,
      interval: meta.interval,
      isRoot: idx === 0,
    };
  });

  return {
    notes: highlights,
    orderedPlayMidis: playMidis,
    scaleName: `${cleanRoot} ${spec.name}`,
    uniqueNotes,
  };
}

export function buildPianoProgressionNotes(params: {
  chordRoot: string;
  chordKey: ChordKey;
  scaleSemitones: number[];
  scaleNoteMap: Map<number, { interval: string; role: NoteRole }>;
  chordNoteMap: Map<number, { interval: string; role: NoteRole }>;
  activeSpellingMode: string;
  inversion: PianoInversion;
  voicing: PianoVoicingType;
  viewMode: 'chord_tones' | 'both';
  includeLeftHand: boolean;
  octaveRange: PianoOctaveRange;
  isArpeggioResource?: boolean;
}): {
  notes: PianoKeyHighlight[];
  playMidis: number[];
} {
  const {
    chordRoot,
    chordKey,
    scaleSemitones,
    scaleNoteMap,
    chordNoteMap,
    activeSpellingMode,
    inversion,
    voicing,
    viewMode,
    includeLeftHand,
    octaveRange,
    isArpeggioResource = false,
  } = params;

  const cleanChordRoot = resolveCleanKeyRoot(chordRoot);
  const rootPitch = getPitchClass(cleanChordRoot);
  const bounds = PIANO_RANGE_BOUNDS[octaveRange];

  const chordBuilt = buildPianoChordNotes({
    rootNote: cleanChordRoot,
    qualityOrChordKey: chordKey,
    inversion,
    voicing,
    includeLeftHand,
    octaveRange,
    spellingMode: activeSpellingMode,
  });

  const highlightByMidi = new Map<number, PianoKeyHighlight>();

  // Registrar notas del voicing del acorde (siempre visibles salvo si un acorde/escala restringe)
  chordBuilt.notes.forEach((kn) => {
    const pitch = ((kn.midi % 12) + 12) % 12;
    const restrictedMatch = chordNoteMap.get(pitch);
    const scaleMatch = scaleNoteMap.get(pitch);

    if (isArpeggioResource && !restrictedMatch && kn.hand !== 'left') {
      return;
    }

    const displayInterval =
      restrictedMatch?.interval || scaleMatch?.interval || kn.interval;
    const isRoot = pitch === rootPitch;

    highlightByMidi.set(kn.midi, {
      ...kn,
      interval: displayInterval === 'R' ? '1' : displayInterval,
      isRoot,
      isTargetTone: true,
      isChordTone: !isRoot,
      isScaleTone: false,
    });
  });

  // Si está activo "Escala Completa" (y no es un arpegio exclusivo), superponer escala en zona de improvisación (MD)
  if (viewMode === 'both' && !isArpeggioResource) {
    let scaleStartMidi = bounds.rhAnchorBase + rootPitch;
    if (scaleStartMidi + 12 > bounds.endMidi && scaleStartMidi - 12 >= bounds.startMidi) {
      scaleStartMidi -= 12;
    }
    const scaleOctaves = octaveRange === 2 ? 1 : 2;
    const candidateMidis: number[] = [];

    for (let oct = 0; oct < scaleOctaves; oct++) {
      scaleSemitones.forEach((sem) => {
        const m = scaleStartMidi + oct * 12 + sem;
        if (m >= bounds.startMidi && m <= bounds.endMidi) {
          candidateMidis.push(m);
        }
      });
    }
    const topRoot = scaleStartMidi + scaleOctaves * 12;
    if (topRoot <= bounds.endMidi) {
      candidateMidis.push(topRoot);
    }

    const scaleFingers = assignPianoScaleFingers(candidateMidis);

    candidateMidis.forEach((midi, idx) => {
      if (highlightByMidi.has(midi)) return;
      const pitch = ((midi % 12) + 12) % 12;
      const chordMatch = chordNoteMap.get(pitch);
      const scaleMatch = scaleNoteMap.get(pitch);
      const match = chordMatch || scaleMatch;
      if (!match) return;

      const isRoot = pitch === rootPitch;
      const isChordTone = Boolean(chordMatch) && !isRoot;
      const intervalLabel = match.interval === 'R' ? '1' : match.interval;
      const noteName = isRoot
        ? cleanChordRoot
        : getCleanNoteNameForTonality(pitch, cleanChordRoot, activeSpellingMode, match.interval);

      highlightByMidi.set(midi, {
        midi,
        note: noteName,
        interval: intervalLabel,
        finger: scaleFingers[idx] || undefined,
        role: isRoot ? 'root' : match.role,
        isRoot,
        isTargetTone: isRoot || isChordTone,
        isChordTone,
        isScaleTone: !isRoot && !isChordTone,
        hand: 'right',
      });
    });
  }

  const notes = Array.from(highlightByMidi.values()).sort((a, b) => a.midi - b.midi);
  const playMidis = chordBuilt.notes.map((n) => n.midi);

  return {
    notes,
    playMidis,
  };
}
