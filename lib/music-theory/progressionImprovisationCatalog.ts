import {
  CHROMATIC_NOTES,
  ChromaticNote,
  ChordKey,
  ScaleKey,
  SCALES_CATALOG,
  CHORDS_CATALOG,
} from './fretboard';
import {
  resolveCleanKeyRoot,
  getCleanNoteNameForTonality,
  getPitchClass,
} from '@/lib/music/diatonicSpelling';

export interface ChordImprovisationGuide {
  chordName: string;            // ej: "Dm7"
  chordRoot: string;            // ej: "D", "Eb", "Ab"
  degreeRoman: string;          // ej: "ii7"
  chordTones: string[];         // ej: ["D", "F", "A", "C"]
  primaryMode: {
    name: string;               // ej: "D Dórico"
    scaleKey: ScaleKey;         // ej: "dorian"
    scaleNotes: string[];       // ej: ["D", "E", "F", "G", "A", "B", "C"]
    description: string;        // ej: "Sonido clásico de jazz y worship menor con 6ª mayor natural."
  };
  alternativeOptions: {
    name: string;               // ej: "Pentatónica Menor de D"
    scaleNotes: string[];
  }[];
}

function buildScaleNotes(root: string, intervals: number[]): string[] {
  const cleanRoot = resolveCleanKeyRoot(root);
  const rootIdx = getPitchClass(cleanRoot);
  return intervals.map((semitones) => getCleanNoteNameForTonality((rootIdx + semitones) % 12, cleanRoot));
}

function extractRootFromSymbol(chordSymbol: string, fallbackRoot: string): string {
  const match = chordSymbol.match(/^([A-Ga-g][#b♯♭]?)/);
  if (match) {
    return resolveCleanKeyRoot(match[1]);
  }
  return resolveCleanKeyRoot(fallbackRoot || 'C');
}

function inferChordKey(chordSymbol: string, degreeLabel: string): ChordKey {
  if (chordSymbol.endsWith('m7b5') || degreeLabel.includes('m7b5') || degreeLabel.includes('ø')) return 'm7b5';
  if (chordSymbol.endsWith('dim7') || degreeLabel.includes('dim7') || degreeLabel.includes('°')) return 'dim7';
  if (chordSymbol.includes('m(maj7)') || chordSymbol.endsWith('mmaj7') || degreeLabel.includes('m(maj7)')) return 'mmaj7';
  if (chordSymbol.endsWith('m6') || degreeLabel.includes('m6')) return 'm6';
  if (chordSymbol.endsWith('7b9') || chordSymbol.endsWith('7♭9') || degreeLabel.includes('7b9') || degreeLabel.includes('7♭9')) return 'dom7b9';
  if (chordSymbol.endsWith('7#11') || degreeLabel.includes('7#11')) return 'dom7sharp11';
  if (chordSymbol.endsWith('maj7') || degreeLabel.includes('maj7')) return 'maj7';
  if (chordSymbol.endsWith('m7') || /^(ii|iii|vi)7/.test(degreeLabel)) return 'm7';
  if (chordSymbol.endsWith('7') || degreeLabel.endsWith('7')) return 'dom7';
  if (chordSymbol.endsWith('m') || /^(ii|iii|vi)$/.test(degreeLabel)) return 'minor';
  return 'major';
}

export function getImprovisationGuide(
  keyRoot: string,
  chordSymbol: string,
  degreeLabel: string
): ChordImprovisationGuide {
  const chordRoot = extractRootFromSymbol(chordSymbol, keyRoot);
  const chordKey = inferChordKey(chordSymbol, degreeLabel);
  const chordFormula = CHORDS_CATALOG[chordKey]?.formula || [0, 4, 7];
  const chordTones = buildScaleNotes(chordRoot, chordFormula);

  const normalizedRoman = degreeLabel.trim();

  // Determinación del modo canónico según el grado armónico
  let scaleKey: ScaleKey = 'major';
  let modeLabel = `${chordRoot} Jónico (Mayor)`;
  let description =
    'Modo mayor luminoso y estable; enfatiza la 3ª mayor y 7ª mayor en resoluciones.';
  let alternatives: { name: string; scaleNotes: string[] }[] = [];

  if (/dim7|°/i.test(normalizedRoman) && !/m7b5/i.test(normalizedRoman)) {
    scaleKey = 'harmonic_minor';
    modeLabel = `${chordRoot} Disminuida / Menor Armónica`;
    description = 'Sensible disminuida 7 propia de la escala Menor Armónica (VIIdim7).';
    alternatives = [
      {
        name: `Arpegio Disminuido 7 de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, [0, 3, 6, 9]),
      },
    ];
  } else if (/m7b5|ø|vii/i.test(normalizedRoman) && !/viim7/i.test(normalizedRoman)) {
    scaleKey = 'locrian';
    modeLabel = `${chordRoot} Locrio`;
    description = 'Modo de acorde semidisminuido con 5ª disminuida (♭5).';
    alternatives = [
      {
        name: `Arpegio Semidisminuido de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, [0, 3, 6, 10]),
      },
    ];
  } else if (/^immaj7$|^Im\(maj7\)$/i.test(normalizedRoman)) {
    scaleKey = 'melodic_minor';
    modeLabel = `${chordRoot} Menor Melódica`;
    description = 'Tónica menor con 6ª mayor y 7ª mayor característica de la Menor Melódica.';
    alternatives = [];
  } else if (/^im7$/i.test(normalizedRoman)) {
    scaleKey = 'minor_natural';
    modeLabel = `${chordRoot} Eólico (Im7 Paralelo)`;
    description = 'Tónica menor paralela prestada del modo Eólico.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^(♭|b)Vmaj7/i.test(normalizedRoman)) {
    scaleKey = 'lydian';
    modeLabel = `${chordRoot} Lidio (♭Vmaj7 Locrio)`;
    description = 'Color cinematográfico/jazz del grado ♭Vmaj7 prestado del modo Locrio.';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (/^(♭|b)VIm7/i.test(normalizedRoman)) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico (♭VIm7 Locrio)`;
    description = 'Acorde menor 7 sobre el sexto grado bemol prestado del modo Locrio.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^(♭|b)VI/i.test(normalizedRoman)) {
    scaleKey = 'lydian';
    modeLabel = `${chordRoot} Lidio (Intercambio Eólico)`;
    description = 'Sonoridad majestuosa de ♭VI prestado del modo Eólico con 4ª aumentada (#11).';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (/^(♭|b)VIIm7/i.test(normalizedRoman)) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico (♭VIIm7 Frigio)`;
    description = 'Acorde menor 7 sobre el séptimo grado bemol prestado del modo Frigio.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^(♭|b)VII7/i.test(normalizedRoman)) {
    scaleKey = 'mixolydian';
    modeLabel = `${chordRoot} Mixolidio (Backdoor ♭VII7)`;
    description = 'Dominante Backdoor prestado del modo Eólico que resuelve hacia Imaj7.';
    alternatives = [
      {
        name: `Blues de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.blues.intervals),
      },
    ];
  } else if (/^(♭|b)VII/i.test(normalizedRoman)) {
    scaleKey = 'lydian';
    modeLabel = `${chordRoot} Lidio (♭VIImaj7 Dórico)`;
    description = 'Acorde mayor prestado de Dórico o Mixolidio con brillo de 4ª aumentada.';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (/^(♭|b)IIIm7/i.test(normalizedRoman)) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico (♭IIIm7 Frigio)`;
    description = 'Acorde menor 7 sobre ♭III prestado del modo Frigio.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^(♭|b)III/i.test(normalizedRoman)) {
    scaleKey = 'lydian';
    modeLabel = `${chordRoot} Lidio (♭III Eólico)`;
    description = 'Tónica menor relativa prestada del modo Eólico.';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (/^(♭|b)II/i.test(normalizedRoman)) {
    scaleKey = 'lydian';
    modeLabel = `${chordRoot} Lidio (Napolitano ♭II)`;
    description = 'Acorde Napolitano prestado del modo Frigio.';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (
    normalizedRoman === 'iv' ||
    normalizedRoman === 'iv7' ||
    /^ivm/i.test(normalizedRoman) ||
    (/^iv/i.test(normalizedRoman) && (normalizedRoman.includes('m') || chordSymbol.includes('m')))
  ) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico (IVm Eólico)`;
    description = 'Subdominante menor clásica de intercambio modal (cadencia plagal ivm → I).';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
      {
        name: `Modo Eólico de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.minor_natural.intervals),
      },
    ];
  } else if (
    normalizedRoman === 'v' ||
    normalizedRoman === 'vm7' ||
    /^vm/i.test(normalizedRoman)
  ) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico (Vm7)`;
    description = 'Quinto grado menor de intercambio Dórico / Mixolidio.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^iii/i.test(normalizedRoman)) {
    scaleKey = 'phrygian';
    modeLabel = `${chordRoot} Frigio`;
    description = 'Color modal con 2ª menor; funciona como sustituto expresivo de la tónica.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^II7$/i.test(normalizedRoman)) {
    scaleKey = 'mixolydian';
    modeLabel = `${chordRoot} Mixolidio (V/V)`;
    description = 'Dominante secundario del quinto grado (II7).';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (/^IImaj7$/i.test(normalizedRoman)) {
    scaleKey = 'lydian';
    modeLabel = `${chordRoot} Lidio (II Lidio)`;
    description = 'Segundo grado mayor de intercambio modal Lidio.';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  } else if (/^ii/i.test(normalizedRoman)) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico`;
    description = 'Sonido clásico de jazz y worship menor con 6ª mayor natural.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
      {
        name: `Escala de Blues de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.blues.intervals),
      },
    ];
  } else if (/^viim7$/i.test(normalizedRoman)) {
    scaleKey = 'dorian';
    modeLabel = `${chordRoot} Dórico (VIIm7 Lidio)`;
    description = 'Acorde menor 7 sobre el séptimo grado prestado del modo Lidio.';
    alternatives = [];
  } else if (/^vi/i.test(normalizedRoman)) {
    scaleKey = 'minor_natural';
    modeLabel = `${chordRoot} Eólico (Menor Natural)`;
    description = 'Relativo menor expresivo y lírico; conecta con fluidez hacia el ii7 o IV.';
    alternatives = [
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else if (/^V/i.test(normalizedRoman)) {
    scaleKey = 'mixolydian';
    modeLabel = `${chordRoot} Mixolidio`;
    description =
      'Modo dominante con 7ª menor que impulsa la tensión cadencial hacia la tónica.';
    alternatives = [
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
      {
        name: `Blues Dominante de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.blues.intervals),
      },
    ];
  } else if (/^IV/i.test(normalizedRoman)) {
    if (normalizedRoman.includes('7') && !normalizedRoman.includes('maj7')) {
      scaleKey = 'mixolydian';
      modeLabel = `${chordRoot} Mixolidio (Blues IV7)`;
      description = 'Subdominante dominante de Blues con 7ª menor característica.';
      alternatives = [
        {
          name: `Escala de Blues de ${chordRoot}`,
          scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.blues.intervals),
        },
      ];
    } else {
      scaleKey = 'lydian';
      modeLabel = `${chordRoot} Lidio`;
      description = 'Sonoridad abierta y moderna con 4ª aumentada (#11) sin notas evitadas.';
      alternatives = [
        {
          name: `Pentatónica Mayor de ${chordRoot}`,
          scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
        },
      ];
    }
  } else if (/^I7$/i.test(normalizedRoman)) {
    scaleKey = 'mixolydian';
    modeLabel = `${chordRoot} Mixolidio / Blues`;
    description = 'Tónica dominante de Blues; combina la 3ª mayor del acorde con fraseo Blues.';
    alternatives = [
      {
        name: `Escala de Blues de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.blues.intervals),
      },
      {
        name: `Pentatónica Menor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_minor.intervals),
      },
    ];
  } else {
    // I / Imaj7 por defecto
    scaleKey = 'major';
    modeLabel = `${chordRoot} Jónico (Mayor)`;
    description =
      'Modo mayor estable de resolución tonal; aterriza frases sobre la 3ª (E) y 7ª mayor (B).';
    alternatives = [
      {
        name: `${chordRoot} Lidio (Color Moderno #11)`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.lydian.intervals),
      },
      {
        name: `Pentatónica Mayor de ${chordRoot}`,
        scaleNotes: buildScaleNotes(chordRoot, SCALES_CATALOG.pentatonic_major.intervals),
      },
    ];
  }

  const scaleNotes = buildScaleNotes(chordRoot, SCALES_CATALOG[scaleKey].intervals);

  return {
    chordName: chordSymbol,
    chordRoot,
    degreeRoman: degreeLabel,
    chordTones,
    primaryMode: {
      name: modeLabel,
      scaleKey,
      scaleNotes,
      description,
    },
    alternativeOptions: alternatives,
  };
}

