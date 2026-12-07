import { ChordKey, getChordSuffix } from './fretboard';
import {
  resolveCleanKeyRoot,
  getCleanNoteNameForTonality,
  getPitchClass,
} from '@/lib/music/diatonicSpelling';

export type ParallelModeType =
  | 'aeolian'
  | 'dorian'
  | 'lydian'
  | 'mixolydian'
  | 'phrygian'
  | 'locrian'
  | 'harmonic_minor'
  | 'melodic_minor';

export interface BorrowedChordDefinition {
  idSuffix: string;
  parallelMode: ParallelModeType;
  degreeLabel: string;
  degreeDisplay: string;
  semitoneOffset: number;
  chordKey: ChordKey;
  suggestedResourceId: string;
  suggestedScaleName: string;
  harmonicFunction: string;
  description: string;
}

export interface BorrowedChordInfo {
  id: string;
  parallelMode: ParallelModeType;
  parallelModeLabel: string;
  degreeLabel: string;
  degreeDisplay: string;
  semitoneOffset: number;
  chordKey: ChordKey;
  chordName: string;
  rootNote: string;
  suggestedResourceId: string;
  suggestedScaleName: string;
  harmonicFunction: string;
  description: string;
}

export interface ModalInterchangeGroup {
  mode: ParallelModeType;
  shortLabel: string;
  modeLabel: string;
  badge: string;
  description: string;
  chords: BorrowedChordInfo[];
}

const PARALLEL_MODE_DEFINITIONS: Record<
  ParallelModeType,
  {
    shortLabel: string;
    label: string;
    badge: string;
    description: string;
    chordDefs: BorrowedChordDefinition[];
  }
> = {
  aeolian: {
    shortLabel: 'Eólico',
    label: 'Eólico / Menor Paralelo',
    badge: '♭3, ♭6, ♭7',
    description: 'La fuente más rica de intercambio modal en música popular, cinematográfica y jazz.',
    chordDefs: [
      {
        idSuffix: 'ivm7',
        parallelMode: 'aeolian',
        degreeLabel: 'ivm7',
        degreeDisplay: 'IVm7',
        semitoneOffset: 5,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (o Eólico)',
        harmonicFunction: 'Subdominante Menor',
        description: 'Cadencia plagal emotiva (IVm7 → Imaj7), sonido icónico de baladas.',
      },
      {
        idSuffix: 'bVImaj7',
        parallelMode: 'aeolian',
        degreeLabel: '♭VImaj7',
        degreeDisplay: '♭VImaj7',
        semitoneOffset: 8,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio',
        harmonicFunction: 'Tensión Épica / Resonancia Menor',
        description: 'Sonido cinematográfico majestuoso (♭VImaj7 → ♭VII7 → Imaj7).',
      },
      {
        idSuffix: 'bVII7',
        parallelMode: 'aeolian',
        degreeLabel: '♭VII7',
        degreeDisplay: '♭VII7',
        semitoneOffset: 10,
        chordKey: 'dom7',
        suggestedResourceId: 'mixolydian',
        suggestedScaleName: 'Modo Mixolidio',
        harmonicFunction: 'Cadencia Backdoor (♭VII7 → I)',
        description: 'Resolución backdoor hacia la tónica sin el tritono duro de V7.',
      },
      {
        idSuffix: 'iim7b5',
        parallelMode: 'aeolian',
        degreeLabel: 'iim7b5',
        degreeDisplay: 'IIm7b5',
        semitoneOffset: 2,
        chordKey: 'm7b5',
        suggestedResourceId: 'locrian',
        suggestedScaleName: 'Modo Locrio (o Locrio #2)',
        harmonicFunction: 'Subdominante Semidisminuido',
        description: 'Prepara cadencias menores sofisticadas (IIm7b5 → V7alt → Im/I).',
      },
      {
        idSuffix: 'bIIImaj7',
        parallelMode: 'aeolian',
        degreeLabel: '♭IIImaj7',
        degreeDisplay: '♭IIImaj7',
        semitoneOffset: 3,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio',
        harmonicFunction: 'Tónica Menor Relativa Prestada',
        description: 'Color neo-soul y rock alternativo (Imaj7 → ♭IIImaj7 → IVmaj7).',
      },
      {
        idSuffix: 'im7',
        parallelMode: 'aeolian',
        degreeLabel: 'im7',
        degreeDisplay: 'Im7',
        semitoneOffset: 0,
        chordKey: 'm7',
        suggestedResourceId: 'aeolian',
        suggestedScaleName: 'Modo Eólico',
        harmonicFunction: 'Tónica Menor Paralela',
        description: 'Cambio directo de centro modal mayor hacia la tónica menor paralela.',
      },
    ],
  },
  dorian: {
    shortLabel: 'Dórico',
    label: 'Dórico Paralelo',
    badge: '6ª Mayor Natural',
    description: 'Aporta acordes mayores y dominantes con sabor soul, funk y jazz.',
    chordDefs: [
      {
        idSuffix: 'IV7',
        parallelMode: 'dorian',
        degreeLabel: 'IV7',
        degreeDisplay: 'IV7',
        semitoneOffset: 5,
        chordKey: 'dom7',
        suggestedResourceId: 'mixolydian',
        suggestedScaleName: 'Modo Mixolidio (IV)',
        harmonicFunction: 'Subdominante Dominante Bluesy',
        description: 'Groove funky y blues característico del modo Dórico.',
      },
      {
        idSuffix: 'vm7',
        parallelMode: 'dorian',
        degreeLabel: 'vm7',
        degreeDisplay: 'Vm7',
        semitoneOffset: 7,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (V)',
        harmonicFunction: 'Dominante Suave sin Tritono',
        description: 'Dominante menor atmosférico para cadencias modales.',
      },
      {
        idSuffix: 'bVIImaj7',
        parallelMode: 'dorian',
        degreeLabel: '♭VIImaj7',
        degreeDisplay: '♭VIImaj7',
        semitoneOffset: 10,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio (♭VII)',
        harmonicFunction: 'Séptimo Bemol Brillante',
        description: 'Color moderno y flotante hacia la tónica.',
      },
      {
        idSuffix: 'vim7b5',
        parallelMode: 'dorian',
        degreeLabel: 'vim7b5',
        degreeDisplay: 'VIm7b5',
        semitoneOffset: 9,
        chordKey: 'm7b5',
        suggestedResourceId: 'locrian_sharp2',
        suggestedScaleName: 'Modo Locrio #2',
        harmonicFunction: 'Acorde Característico Dórico',
        description: 'Sexto grado semidisminuido con la 6ª mayor natural característica del Dórico.',
      },
    ],
  },
  lydian: {
    shortLabel: 'Lidio',
    label: 'Lidio Paralelo',
    badge: '#4 / #11 Aumentada',
    description: 'Expande la tonalidad con acordes mayores ultra-brillantes y dominantes secundarios.',
    chordDefs: [
      {
        idSuffix: 'II7',
        parallelMode: 'lydian',
        degreeLabel: 'II7',
        degreeDisplay: 'II7',
        semitoneOffset: 2,
        chordKey: 'dom7',
        suggestedResourceId: 'lydian_dominant',
        suggestedScaleName: 'Modo Lidio Dominante (#11)',
        harmonicFunction: 'Dominante Secundario (V/V)',
        description: 'Impulso brillante que conduce directamente a V7 o a IVmaj7.',
      },
      {
        idSuffix: 'IImaj7',
        parallelMode: 'lydian',
        degreeLabel: 'IImaj7',
        degreeDisplay: 'IImaj7',
        semitoneOffset: 2,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio (II)',
        harmonicFunction: 'Mayor Brillante Lidio',
        description: 'Tensión mística y etérea gracias a la nota #11.',
      },
      {
        idSuffix: 'viim7',
        parallelMode: 'lydian',
        degreeLabel: 'viim7',
        degreeDisplay: 'VIIm7',
        semitoneOffset: 11,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (VII)',
        harmonicFunction: 'Sensible Menor Suave',
        description: 'Reemplaza el viim7b5 por un acorde menor estable.',
      },
      {
        idSuffix: 'sharpIVm7b5',
        parallelMode: 'lydian',
        degreeLabel: '#ivm7b5',
        degreeDisplay: '#IVm7b5',
        semitoneOffset: 6,
        chordKey: 'm7b5',
        suggestedResourceId: 'locrian',
        suggestedScaleName: 'Modo Locrio (#4)',
        harmonicFunction: 'Acorde Característico Lidio (#11)',
        description: 'Semidisminuido construido sobre la 4ª aumentada del modo Lidio.',
      },
    ],
  },
  mixolydian: {
    shortLabel: 'Mixolidio',
    label: 'Mixolidio Paralelo',
    badge: '♭7 Dominante',
    description: 'Armonía de rock melódico y pop contemporáneo.',
    chordDefs: [
      {
        idSuffix: 'vm7_mixo',
        parallelMode: 'mixolydian',
        degreeLabel: 'vm7',
        degreeDisplay: 'Vm7',
        semitoneOffset: 7,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (V)',
        harmonicFunction: 'Quinto Menor Melódico',
        description: 'Quinto grado menor característico de progresiones folk y rock.',
      },
      {
        idSuffix: 'bVIImaj7_mixo',
        parallelMode: 'mixolydian',
        degreeLabel: '♭VIImaj7',
        degreeDisplay: '♭VIImaj7',
        semitoneOffset: 10,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio (♭VII)',
        harmonicFunction: 'Cadencia Modal Suave',
        description: 'Resolución sin tensión hacia Imaj7.',
      },
      {
        idSuffix: 'I7',
        parallelMode: 'mixolydian',
        degreeLabel: 'I7',
        degreeDisplay: 'I7',
        semitoneOffset: 0,
        chordKey: 'dom7',
        suggestedResourceId: 'mixolydian',
        suggestedScaleName: 'Modo Mixolidio',
        harmonicFunction: 'Tónica Dominante (V/IV)',
        description: 'Tónica con 7ª menor para color blues/rock o preparación hacia IV.',
      },
    ],
  },
  phrygian: {
    shortLabel: 'Frigio',
    label: 'Frigio Paralelo',
    badge: '♭2 Menor',
    description: 'El sonido dramático del acorde Napolitano (♭IImaj7) y cadencias españolas.',
    chordDefs: [
      {
        idSuffix: 'bIImaj7',
        parallelMode: 'phrygian',
        degreeLabel: '♭IImaj7',
        degreeDisplay: '♭IImaj7',
        semitoneOffset: 1,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio (Napolitano)',
        harmonicFunction: 'Acorde Napolitano (♭IImaj7)',
        description: 'Resolución dramática hacia Imaj7 o hacia V7.',
      },
      {
        idSuffix: 'bVIIm7_phrygian',
        parallelMode: 'phrygian',
        degreeLabel: '♭VIIm7',
        degreeDisplay: '♭VIIm7',
        semitoneOffset: 10,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (♭VII)',
        harmonicFunction: 'Subtónica Menor Frigia',
        description: 'Séptimo grado menor 7 característico de cadencias frigias oscuras.',
      },
      {
        idSuffix: 'bIIIm7_phrygian',
        parallelMode: 'phrygian',
        degreeLabel: '♭IIIm7',
        degreeDisplay: '♭IIIm7',
        semitoneOffset: 3,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (♭III)',
        harmonicFunction: 'Mediante Menor Frigia',
        description: 'Color menor exótico sobre la 3ª bemol del modo Frigio.',
      },
    ],
  },
  locrian: {
    shortLabel: 'Locrio',
    label: 'Locrio Paralelo',
    badge: '♭2, ♭5',
    description: 'Sonoridad cinematográfica, tritonal y moderna de jazz contemporáneo.',
    chordDefs: [
      {
        idSuffix: 'bVmaj7',
        parallelMode: 'locrian',
        degreeLabel: '♭Vmaj7',
        degreeDisplay: '♭Vmaj7',
        semitoneOffset: 6,
        chordKey: 'maj7',
        suggestedResourceId: 'lydian',
        suggestedScaleName: 'Modo Lidio (♭V)',
        harmonicFunction: 'Tritono Mayor Cinematográfico',
        description: 'Color de película y jazz moderno a distancia de tritono de la tónica.',
      },
      {
        idSuffix: 'bVIm7',
        parallelMode: 'locrian',
        degreeLabel: '♭VIm7',
        degreeDisplay: '♭VIm7',
        semitoneOffset: 8,
        chordKey: 'm7',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (♭VI)',
        harmonicFunction: 'Submediante Menor Locria',
        description: 'Acorde menor 7 sobre ♭VI con contraste armónico profundo.',
      },
    ],
  },
  harmonic_minor: {
    shortLabel: 'Armónica',
    label: 'Menor Armónica Paralela',
    badge: '♭3, ♭6, 7',
    description: 'Tensión clásica, neoclásica y cadencial con 7ª mayor sobre modo menor.',
    chordDefs: [
      {
        idSuffix: 'ivm6',
        parallelMode: 'harmonic_minor',
        degreeLabel: 'ivm6',
        degreeDisplay: 'IVm6',
        semitoneOffset: 5,
        chordKey: 'm6',
        suggestedResourceId: 'dorian',
        suggestedScaleName: 'Modo Dórico (o Menor Melódica)',
        harmonicFunction: 'Subdominante Menor 6',
        description: 'Clásico acorde plagal menor con 6ª mayor de gran calidez nostálgica.',
      },
      {
        idSuffix: 'viidim7',
        parallelMode: 'harmonic_minor',
        degreeLabel: 'viidim7',
        degreeDisplay: 'VIIdim7',
        semitoneOffset: 11,
        chordKey: 'dim7',
        suggestedResourceId: 'whole_half_diminished',
        suggestedScaleName: 'Disminuida Tono-Semitono',
        harmonicFunction: 'Sensible Disminuida 7',
        description: 'Acorde de paso simétrico con máxima atracción hacia I o i.',
      },
      {
        idSuffix: 'V7b9',
        parallelMode: 'harmonic_minor',
        degreeLabel: 'V7b9',
        degreeDisplay: 'V7♭9',
        semitoneOffset: 7,
        chordKey: 'dom7b9',
        suggestedResourceId: 'phrygian_dominant',
        suggestedScaleName: 'Frigio Dominante (♭9 ♭13)',
        harmonicFunction: 'Dominante Menor Armónico',
        description: 'Tensión dramática con 9ª menor para resolver con fuerza a la tónica.',
      },
    ],
  },
  melodic_minor: {
    shortLabel: 'Melódica',
    label: 'Menor Melódica Paralela',
    badge: '♭3, 6, 7',
    description: 'Armonía jazz moderna y sofisticada con color Lidio Dominante y m(maj7).',
    chordDefs: [
      {
        idSuffix: 'IV7sharp11',
        parallelMode: 'melodic_minor',
        degreeLabel: 'IV7#11',
        degreeDisplay: 'IV7#11',
        semitoneOffset: 5,
        chordKey: 'dom7sharp11',
        suggestedResourceId: 'lydian_dominant',
        suggestedScaleName: 'Lidio Dominante (#11)',
        harmonicFunction: 'Lidio Dominante (IV7#11)',
        description: 'Dominante acústico moderno sin notas a evitar, muy usado en jazz fusion.',
      },
      {
        idSuffix: 'immaj7',
        parallelMode: 'melodic_minor',
        degreeLabel: 'immaj7',
        degreeDisplay: 'Im(maj7)',
        semitoneOffset: 0,
        chordKey: 'mmaj7',
        suggestedResourceId: 'melodic_minor',
        suggestedScaleName: 'Menor Melódica',
        harmonicFunction: 'Tónica Menor Maj7',
        description: 'Acorde noir cinematográfico de tónica menor con 7ª mayor.',
      },
    ],
  },
};

/**
 * Genera todos los acordes de intercambio modal para una tonalidad dada,
 * garantizando ortografía limpia del Círculo de Quintas sin dobles alteraciones.
 */
export function getModalInterchangeChords(tonalityRoot: string): ModalInterchangeGroup[] {
  const cleanKeyRoot = resolveCleanKeyRoot(tonalityRoot);
  const rootIdx = getPitchClass(cleanKeyRoot);

  return (Object.keys(PARALLEL_MODE_DEFINITIONS) as ParallelModeType[]).map((modeKey) => {
    const modeDef = PARALLEL_MODE_DEFINITIONS[modeKey];
    const chords: BorrowedChordInfo[] = modeDef.chordDefs.map((def) => {
      const chordRootIdx = (rootIdx + def.semitoneOffset) % 12;
      const isFlatBorrowed = def.degreeLabel.startsWith('♭') || def.degreeLabel.startsWith('b');
      const isSharpBorrowed = def.degreeLabel.startsWith('#') || def.degreeLabel.startsWith('♯');
      const chordRoot = getCleanNoteNameForTonality(
        chordRootIdx,
        cleanKeyRoot,
        def.parallelMode,
        isFlatBorrowed ? 'b' : isSharpBorrowed ? '#' : undefined
      );

      const chordName = `${chordRoot}${getChordSuffix(def.chordKey)}`;

      return {
        id: `${modeKey}_${def.idSuffix}`,
        parallelMode: def.parallelMode,
        parallelModeLabel: modeDef.label,
        degreeLabel: def.degreeLabel,
        degreeDisplay: def.degreeDisplay,
        semitoneOffset: def.semitoneOffset,
        chordKey: def.chordKey,
        chordName,
        rootNote: chordRoot,
        suggestedResourceId: def.suggestedResourceId,
        suggestedScaleName: `${chordRoot} ${def.suggestedScaleName}`,
        harmonicFunction: def.harmonicFunction,
        description: def.description,
      };
    });

    return {
      mode: modeKey,
      shortLabel: modeDef.shortLabel,
      modeLabel: modeDef.label,
      badge: modeDef.badge,
      description: modeDef.description,
      chords,
    };
  });
}

/**
 * Busca un acorde prestado específico por su ID y tonalidad activa.
 */
export function findBorrowedChordById(
  id: string,
  tonalityRoot: string
): BorrowedChordInfo | null {
  const groups = getModalInterchangeChords(tonalityRoot);
  for (const group of groups) {
    const found = group.chords.find((c) => c.id === id);
    if (found) return found;
  }
  return null;
}

const BORROWED_DEGREE_ALIASES: Record<string, string> = {
  iv: 'ivm7',
  iv7: 'ivm7',
  '♭vi': '♭vimaj7',
  '♭vii': '♭vii7',
  '♭iii': '♭iiimaj7',
  '♭ii': '♭iimaj7',
  v: 'vm7',
};

/**
 * Busca un acorde prestado y su grupo modal paralelo a partir de su etiqueta de grado romano.
 */
export function findBorrowedChordByDegree(
  degreeLabel: string,
  tonalityRoot: string
): { chord: BorrowedChordInfo; group: ModalInterchangeGroup } | null {
  const normalizeDegree = (d: string) =>
    (d || '')
      .trim()
      .replace(/^b/, '♭')
      .replace(/♯/g, '#')
      .toLowerCase();

  const target = normalizeDegree(degreeLabel);
  if (!target) return null;

  const groups = getModalInterchangeChords(tonalityRoot);
  for (const group of groups) {
    const found = group.chords.find(
      (c) =>
        normalizeDegree(c.degreeLabel) === target ||
        normalizeDegree(c.degreeDisplay) === target
    );
    if (found) return { chord: found, group };
  }

  const aliasTarget = BORROWED_DEGREE_ALIASES[target];
  if (aliasTarget) {
    for (const group of groups) {
      const found = group.chords.find(
        (c) =>
          normalizeDegree(c.degreeLabel) === aliasTarget ||
          normalizeDegree(c.degreeDisplay) === aliasTarget
      );
      if (found) return { chord: found, group };
    }
  }

  return null;
}
