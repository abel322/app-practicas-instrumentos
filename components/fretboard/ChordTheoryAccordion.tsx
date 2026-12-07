'use client';

import React, { useState } from 'react';
import {
  InstrumentType,
  CHORDS_CATALOG,
  ChordKey,
  SCALES_CATALOG,
  ScaleKey,
  NoteRole,
  getScaleNoteList,
  PROGRESSIONS_CATALOG,
  ProgressionDef,
  resolveProgressionChords,
  INTERVAL_MAP,
} from '@/lib/music-theory/fretboard';
import { CagedChordVoicing, TONALITY_MODE_LABELS } from '@/lib/music-theory/cagedHarmonics';
import {
  BorrowedChordInfo,
  ParallelModeType,
  findBorrowedChordByDegree,
} from '@/lib/music-theory/modalInterchange';
import {
  resolveCleanKeyRoot,
  getCleanNoteNameForTonality,
  getPitchClass,
} from '@/lib/music/diatonicSpelling';
import { StudyMode } from './FretboardToolbar';
import { Sparkles, BookOpen, Award, Zap, ChevronDown, ChevronUp } from 'lucide-react';

interface ChordTheoryAccordionProps {
  studyMode: StudyMode;
  instrument: InstrumentType;
  rootNote: string;
  chordKey?: ChordKey;
  scaleKey: ScaleKey;
  selectedProgressionId: string;
  currentProgressionStepIndex: number;
  defaultExpanded?: boolean;
  cagedChord?: CagedChordVoicing;
  cagedBoxName?: string;
  activeProgression?: ProgressionDef;
  previewBorrowedChord?: BorrowedChordInfo | null;
  activeScaleName?: string;
  activeScaleId?: string;
}

const PARALLEL_MODE_SHORT_LABELS: Record<ParallelModeType, string> = {
  aeolian: 'Eólico',
  dorian: 'Dórico',
  lydian: 'Lidio',
  mixolydian: 'Mixolidio',
  phrygian: 'Frigio',
  locrian: 'Locrio',
  harmonic_minor: 'Menor Armónica',
  melodic_minor: 'Menor Melódica',
};

function getGuideNotesForChord(
  chordRoot: string,
  chordKey: ChordKey
): { note: string; intervalLabel: string; role: NoteRole }[] {
  const chord = CHORDS_CATALOG[chordKey];
  if (!chord) return [];
  const cleanChordRoot = resolveCleanKeyRoot(chordRoot);
  const rootIdx = getPitchClass(cleanChordRoot);

  return chord.formula.map((interval, idx) => {
    const semitones = ((interval % 12) + 12) % 12;
    const rawLabel = chord.labels[idx] || INTERVAL_MAP[semitones]?.label || `${semitones}`;
    const displayInterval = rawLabel === 'R' ? '1' : rawLabel;
    const note =
      idx === 0
        ? cleanChordRoot
        : getCleanNoteNameForTonality((rootIdx + semitones) % 12, cleanChordRoot, undefined, rawLabel);
    const role: NoteRole =
      rawLabel === 'R'
        ? 'root'
        : rawLabel.includes('3')
        ? 'third'
        : rawLabel.includes('7')
        ? 'seventh'
        : rawLabel.includes('5')
        ? 'fifth'
        : 'other';

    return { note, intervalLabel: displayInterval, role };
  });
}

function getDiatonicFunctionDescription(roman: string, fallbackName: string): string {
  const normalized = (roman || '').trim();
  const base = normalized.replace(/(maj7|m7b5|m7|ø7|°|7)$/i, '');

  switch (base) {
    case 'I':
      return `Primer Grado Mayor (${normalized}) — Tónica / Centro Tonal`;
    case 'ii':
      return `Segundo Grado Menor (${normalized}) — Subdominante / Pre-Dominante`;
    case 'iii':
      return `Tercer Grado Menor (${normalized}) — Mediante / Tónica Secundaria`;
    case 'IV':
      return `Cuarto Grado Mayor (${normalized}) — Subdominante`;
    case 'V':
      return `Quinto Grado Mayor (${normalized}) — Dominante`;
    case 'vi':
      return `Sexto Grado Menor (${normalized}) — Relativa Menor / Tónica Secundaria`;
    case 'vii':
      return `Séptimo Grado Disminuido (${normalized}) — Sensible / Función Dominante`;
    default:
      return `${fallbackName} (${normalized})`;
  }
}

function buildCustomProgressionAnalysis(
  resolvedSteps: ReturnType<typeof resolveProgressionChords>,
  tonalityRoot: string
): string {
  if (resolvedSteps.length === 0) {
    return `Progresión personalizada centrada en la tonalidad de ${tonalityRoot}.`;
  }

  const cleanRomans = resolvedSteps.map((s) => (s.roman || '').trim());
  const baseDegrees = cleanRomans.map((r) =>
    r.replace(/^(♭|b|#|♯)/, (m) => (m === 'b' ? '♭' : m === '♯' ? '#' : m))
  );
  const hasDegree = (targets: string[]) =>
    baseDegrees.some((deg) => targets.some((t) => deg.toLowerCase() === t.toLowerCase()));

  const fragments: string[] = [];

  if (
    resolvedSteps.length === 2 &&
    hasDegree(['vi', 'vi7']) &&
    hasDegree(['V', 'V7'])
  ) {
    const viChord = resolvedSteps.find((s) => /^vi/i.test(s.roman))?.fullChordLabel || 'vi';
    const vChord = resolvedSteps.find((s) => /^V(?!I)/i.test(s.roman))?.fullChordLabel || 'V';
    fragments.push(
      `Vamp modal entre la relativa menor (${viChord}) y el dominante mayor (${vChord}) en ${tonalityRoot}, manteniendo tensión abierta sin resolver directamente a la tónica I.`
    );
  } else {
    const hasI = hasDegree(['I', 'Imaj7']);
    const hasII = hasDegree(['ii', 'ii7']);
    const hasIV = hasDegree(['IV', 'IVmaj7']);
    const hasV = hasDegree(['V', 'V7']);
    const hasVi = hasDegree(['vi', 'vi7']);
    const hasBackdoor = hasDegree(['♭VII', '♭VII7', '♭VIImaj7']);
    const hasFlatVI = hasDegree(['♭VI', '♭VImaj7']);
    const hasMinorIv = hasDegree(['iv', 'iv7', 'ivm7']);

    if (hasII && hasV && hasI) {
      fragments.push(`Cadencia completa ii–V–I por movimiento de cuartas hacia la tónica de ${tonalityRoot}.`);
    } else if (hasV && hasI) {
      fragments.push(`Cadencia auténtica V → I con resolución armónica directa hacia la tónica en ${tonalityRoot}.`);
    } else if (hasV && hasVi && !hasI) {
      fragments.push(`Cadencia rota / movimiento hacia la relativa menor (vi) con impulso de dominante (V).`);
    } else if (hasIV && hasI) {
      fragments.push(`Cadencia plagal (IV → I) de carácter abierto y melódico en ${tonalityRoot}.`);
    } else if (hasMinorIv && hasI) {
      fragments.push(`Cadencia plagal menor (iv → I) con voz descendente expresiva hacia la tónica.`);
    } else if (hasFlatVI && hasBackdoor) {
      fragments.push(`Giro épico modal (♭VI → ♭VII) con color paralelo tomado del modo Eólico.`);
    } else if (hasBackdoor) {
      fragments.push(`Movimiento tipo backdoor (♭VII) que suaviza la llegada tonal frente al dominante V.`);
    } else {
      const chordChain = resolvedSteps.map((s) => `${s.fullChordLabel} (${s.roman})`).join(' → ');
      fragments.push(`Secuencia armónica personalizada en ${tonalityRoot}: ${chordChain}.`);
    }
  }

  const borrowedModes = new Set<string>();
  resolvedSteps.forEach((step) => {
    const match = findBorrowedChordByDegree(step.roman, tonalityRoot);
    if (step.isBorrowed || match) {
      borrowedModes.add(match ? match.group.shortLabel : 'Modo Paralelo');
    }
  });

  if (borrowedModes.size > 0) {
    fragments.push(
      `Incluye intercambio modal desde ${Array.from(borrowedModes).join(', ')} para enriquecer la sonoridad fuera de la escala diatónica.`
    );
  } else if (resolvedSteps.length > 2 || !hasDegree(['I', 'Imaj7'])) {
    fragments.push(
      `Ideal para conectar notas guía (3ª y 7ª/5ª) entre cada cambio de acorde y practicar escalas independientes por paso.`
    );
  } else {
    fragments.push(`Enfatiza las notas del acorde (1–3–5) para marcar claramente cada cambio armónico.`);
  }

  return fragments.join(' ');
}

export const ChordTheoryAccordion: React.FC<ChordTheoryAccordionProps> = ({
  studyMode,
  instrument,
  rootNote,
  chordKey = 'major',
  scaleKey,
  selectedProgressionId,
  currentProgressionStepIndex,
  defaultExpanded = false,
  cagedChord,
  cagedBoxName,
  activeProgression,
  previewBorrowedChord,
  activeScaleName,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const isBass = instrument.startsWith('bass');
  const cleanRoot = resolveCleanKeyRoot(rootNote, cagedChord?.tonalityMode || scaleKey);

  const progressionContext = (() => {
    const prog =
      activeProgression ||
      PROGRESSIONS_CATALOG.find((p) => p.id === selectedProgressionId) ||
      PROGRESSIONS_CATALOG[0];
    const resolved = resolveProgressionChords(prog, cleanRoot);
    const safeIdx = Math.min(
      Math.max(0, currentProgressionStepIndex),
      Math.max(0, resolved.length - 1)
    );
    const cur = resolved[safeIdx] || resolved[0];
    const borrowedMatch = !previewBorrowedChord && cur
      ? findBorrowedChordByDegree(cur.roman, cleanRoot)
      : null;

    return {
      prog,
      resolved,
      safeIdx,
      cur,
      borrowedMatch,
    };
  })();

  // Título resumen para la barra del acordeón
  const summaryBadge =
    studyMode === 'chords'
      ? cagedChord
        ? `${cagedChord.fullName} (${cagedBoxName || 'CAGED'})`
        : `${cleanRoot} Mayor`
      : studyMode === 'scales'
      ? `${cleanRoot} ${SCALES_CATALOG[scaleKey]?.name || ''}`
      : previewBorrowedChord
      ? `${previewBorrowedChord.chordName} (${previewBorrowedChord.degreeDisplay} • ${PARALLEL_MODE_SHORT_LABELS[previewBorrowedChord.parallelMode] || previewBorrowedChord.parallelModeLabel})`
      : progressionContext.borrowedMatch
      ? `${progressionContext.cur?.fullChordLabel || ''} (${progressionContext.cur?.roman || ''} • ${progressionContext.borrowedMatch.group.shortLabel})`
      : `${progressionContext.cur?.fullChordLabel || ''} (${progressionContext.cur?.roman || ''})`;

  return (
    <div className="w-full max-w-full bg-white/95 dark:bg-slate-900/90 rounded-2xl border border-stone-200/90 dark:border-slate-800 shadow-sm overflow-hidden my-2 backdrop-blur-xl transition-all">
      {/* Botón de Cabecera del Acordeón: 1 solo tap para expandir/colapsar */}
      <button
        onClick={() => setIsExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between px-3.5 py-3 text-left hover:bg-stone-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer select-none"
        aria-expanded={isExpanded}
        aria-label="Alternar análisis armónico y notas guía"
      >
        <div className="flex items-center gap-2 truncate">
          <BookOpen className="w-4 h-4 text-teal-700 dark:text-cyan-400 shrink-0" />
          <span className="text-xs sm:text-sm font-bold text-stone-800 dark:text-slate-200">
            {isExpanded ? '▴ Ocultar' : '▾ Ver'} Análisis Armónico y Notas Guía
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-800 dark:text-cyan-300 border border-teal-500/30 dark:border-cyan-500/30 shrink-0 font-bold">
            {summaryBadge}
          </span>
        </div>

        <div className="flex items-center gap-1 text-stone-500 dark:text-slate-400 shrink-0 ml-2">
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-teal-700 dark:text-cyan-400 transition-transform" />
          ) : (
            <ChevronDown className="w-4 h-4 text-stone-500 dark:text-slate-400 transition-transform" />
          )}
        </div>
      </button>

      {/* Contenido desplegable */}
      {isExpanded && (
        <div className="p-3 sm:p-5 pt-2 border-t border-stone-200/80 dark:border-slate-800/80 bg-stone-50/70 dark:bg-slate-950/40 animate-in fade-in duration-200">
          {studyMode === 'chords' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Estructura del Acorde CAGED */}
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-stone-200/90 dark:border-slate-800 shadow-sm">
                <div className="flex items-center gap-1.5 text-teal-700 dark:text-cyan-400 text-xs font-mono font-bold uppercase">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Campo Armónico Diatónico</span>
                </div>
                <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {cagedChord ? cagedChord.fullName : `${cleanRoot} Mayor`}
                </div>
                <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  <span>Grado: </span>
                  <strong className="text-cyan-600 dark:text-cyan-400">
                    {cagedChord?.degreeRoman} ({cagedChord?.degreeName})
                  </strong>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span>Tonalidad: </span>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {cleanRoot} {TONALITY_MODE_LABELS[cagedChord?.tonalityMode || 'ionian']}
                  </strong>
                  <span> • Forma: </span>
                  <strong className="text-purple-600 dark:text-purple-400">{cagedBoxName || 'CAGED'}</strong>
                </div>
              </div>

              {/* Notas del Voicing Posicional */}
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center gap-1.5 text-fuchsia-600 dark:text-fuchsia-400 text-xs font-mono font-bold uppercase">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Notas del Voicing Cerrado</span>
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  {cagedChord?.notes.map((n, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    >
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {n.intervalLabel === 'R' ? cagedChord.rootNote : n.intervalLabel}
                      </span>
                      <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 font-semibold">
                        ({n.intervalLabel})
                      </span>
                      <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/15 text-emerald-600 font-bold">
                        D{n.finger}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                  Las notas fundamentales (<strong className="text-cyan-500">R</strong>), terceras (<strong className="text-fuchsia-500">3/b3</strong>) y quintas (<strong className="text-amber-500">5/b5</strong>) definen la sonoridad posicional del acorde sin salir de la caja.
                </p>
              </div>

              {/* Tip de Instrumento */}
              <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs font-mono font-bold uppercase">
                  <Award className="w-3.5 h-3.5" />
                  <span>Pedagogía Armónica CAGED</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  En el sistema CAGED, dominar los 7 acordes diatónicos en una sola forma permite acompañar progresiones enteras (ej. ii–V–I o I–vi–IV–V) con mínima tensión biomecánica y economía máxima de movimiento.
                </p>
              </div>
            </div>
          )}

          {studyMode === 'scales' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(() => {
                const scaleInfo = SCALES_CATALOG[scaleKey];
                const notes = getScaleNoteList(cleanRoot, scaleKey);
                return (
                  <>
                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400 text-xs font-mono font-bold uppercase">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Modo / Escala</span>
                      </div>
                      <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {cleanRoot} {scaleInfo.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {notes.length} notas en el mapa tonal
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-1.5 text-fuchsia-600 dark:text-fuchsia-400 text-xs font-mono font-bold uppercase">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Notas del Modo</span>
                      </div>
                      <div className="flex flex-wrap gap-1 items-center">
                        {notes.map((n, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-slate-200"
                          >
                            {n.note}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-bold uppercase">
                        <Zap className="w-3.5 h-3.5" />
                        <span>Aplicación</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {isBass
                          ? 'Usa notas de la escala para conectar acordes en Walking Bass con notas de paso cromáticas y diatónicas.'
                          : 'Conecta las 5 Cajas CAGED a lo largo de los 24 trastes para improvisar sin perder la referencia de la tónica.'}
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {studyMode === 'progressions' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(() => {
                const { prog, resolved, safeIdx, cur, borrowedMatch } = progressionContext;
                const activeChordName = previewBorrowedChord
                  ? previewBorrowedChord.chordName
                  : cur?.fullChordLabel || '';
                const activeChordRoot = previewBorrowedChord
                  ? previewBorrowedChord.rootNote
                  : cur?.rootNote || cleanRoot;
                const activeChordKey: ChordKey = previewBorrowedChord
                  ? previewBorrowedChord.chordKey
                  : cur?.chordKey || 'major';
                const activeRoman = previewBorrowedChord
                  ? previewBorrowedChord.degreeDisplay
                  : cur?.roman || '';
                const activeFunctionLabel = previewBorrowedChord
                  ? `${previewBorrowedChord.harmonicFunction} (${previewBorrowedChord.degreeDisplay}) — Intercambio Modal (${PARALLEL_MODE_SHORT_LABELS[previewBorrowedChord.parallelMode] || previewBorrowedChord.parallelModeLabel})`
                  : cur?.isBorrowed || borrowedMatch
                  ? `${borrowedMatch?.chord.harmonicFunction || cur?.stepName || 'Acorde Prestado'} (${activeRoman}) — Intercambio Modal (${borrowedMatch?.group.shortLabel || 'Modo Paralelo'})`
                  : getDiatonicFunctionDescription(activeRoman, cur?.stepName || '');
                const guideNotes = getGuideNotesForChord(activeChordRoot, activeChordKey);
                const categoryLabel = prog.isCustom
                  ? prog.genre && prog.genre !== 'Personalizada'
                    ? `Progresión Personalizada • ${prog.genre}`
                    : 'Progresión Personalizada'
                  : prog.genre;
                const movementDescription = previewBorrowedChord
                  ? `${previewBorrowedChord.description} Aporta color del modo ${previewBorrowedChord.parallelModeLabel} sobre la tonalidad de ${cleanRoot}.`
                  : prog.isCustom
                  ? buildCustomProgressionAnalysis(resolved, cleanRoot)
                  : prog.description;

                return (
                  <>
                    {/* Tarjeta 1: PROGRESIÓN */}
                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="text-xs font-mono text-cyan-600 dark:text-cyan-400 font-bold uppercase">
                        Progresión
                      </div>
                      <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {prog.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {categoryLabel} • Tonalidad: <strong className="text-slate-800 dark:text-slate-200">{cleanRoot}</strong>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[11px] font-mono">
                        {resolved.map((step, idx) => {
                          const isCurrentStep = !previewBorrowedChord && idx === safeIdx;
                          return (
                            <React.Fragment key={`${step.roman}_${idx}`}>
                              {idx > 0 && <span className="text-slate-400">→</span>}
                              <span
                                className={`px-1.5 py-0.5 rounded font-bold ${
                                  isCurrentStep
                                    ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40'
                                    : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {step.fullChordLabel}
                              </span>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tarjeta 2: ACORDE ACTIVO + ESCALA + NOTAS GUÍA */}
                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="text-xs font-mono text-amber-600 dark:text-amber-400 font-bold uppercase">
                        Acorde Activo
                      </div>
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-xl font-black text-cyan-600 dark:text-cyan-400">
                          {activeChordName}
                        </span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold">
                          {activeRoman}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                        {activeFunctionLabel}
                      </div>
                      {activeScaleName && (
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Escala activa:{' '}
                          <strong className="text-fuchsia-600 dark:text-fuchsia-300">{activeScaleName}</strong>
                        </div>
                      )}
                      {guideNotes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 mt-0.5">
                          <span className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 mr-0.5">
                            Notas Guía:
                          </span>
                          {guideNotes.map((gn, idx) => (
                            <span
                              key={`${gn.note}_${idx}`}
                              className={`px-1.5 py-0.5 rounded-md border text-[11px] font-mono font-bold ${
                                gn.role === 'root'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                  : gn.role === 'third' || gn.role === 'seventh'
                                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30'
                                  : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                              }`}
                            >
                              {gn.note} ({gn.intervalLabel})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Tarjeta 3: MOVIMIENTO ARMÓNICO */}
                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                        Movimiento Armónico
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {movementDescription}
                      </p>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ChordTheoryAccordion;
