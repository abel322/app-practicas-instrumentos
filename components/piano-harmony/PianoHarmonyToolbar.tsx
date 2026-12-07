'use client';

import React from 'react';
import {
  DISPLAY_ROOTS,
  PROGRESSIONS_CATALOG,
  ProgressionDef,
  resolveProgressionChords,
} from '@/lib/music-theory/fretboard';
import {
  PIANO_SCALES_CATALOG,
  PianoScaleKey,
} from '@/lib/music-theory/pianoHarmony';
import { resolveCleanKeyRoot } from '@/lib/music/diatonicSpelling';
import { getImprovResourceShortLabel } from '@/lib/music-theory/chordImprovOptions';
import { StudyMode } from '@/components/fretboard/FretboardToolbar';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Layers,
  Music,
  ListMusic,
  Plus,
  Music2,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';

interface PianoHarmonyToolbarProps {
  studyMode: StudyMode;
  onStudyModeChange: (mode: StudyMode) => void;
  rootNote: string;
  onRootNoteChange: (root: string) => void;
  scaleKey: PianoScaleKey;
  onScaleKeyChange: (scale: PianoScaleKey) => void;
  progressionsList: ProgressionDef[];
  selectedProgressionId: string;
  onProgressionIdChange: (id: string) => void;
  progressionPlaying: boolean;
  onToggleProgressionPlay: () => void;
  onNextProgressionStep: () => void;
  onPrevProgressionStep: () => void;
  onSelectProgressionStep: (idx: number) => void;
  currentProgressionStepIndex: number;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  onOpenCreateModal: () => void;
  onEditProgression: (progression: ProgressionDef) => void;
  onDeleteProgression: (progression: ProgressionDef) => void;
  onRemoveProgressionStep: (stepIndex: number) => void;
  stepScaleOverrides?: Record<number, string>;
}

export const PianoHarmonyToolbar: React.FC<PianoHarmonyToolbarProps> = ({
  studyMode,
  onStudyModeChange,
  rootNote,
  onRootNoteChange,
  scaleKey,
  onScaleKeyChange,
  progressionsList = PROGRESSIONS_CATALOG,
  selectedProgressionId,
  onProgressionIdChange,
  progressionPlaying,
  onToggleProgressionPlay,
  onNextProgressionStep,
  onPrevProgressionStep,
  onSelectProgressionStep,
  currentProgressionStepIndex,
  bpm,
  onBpmChange,
  onOpenCreateModal,
  onEditProgression,
  onDeleteProgression,
  onRemoveProgressionStep,
  stepScaleOverrides,
}) => {
  const currentProgression =
    progressionsList.find((p) => p.id === selectedProgressionId) || progressionsList[0];
  const resolvedSteps = resolveProgressionChords(currentProgression, rootNote);
  const isCurrentCustom = Boolean(
    currentProgression?.isCustom || currentProgression?.name?.startsWith('★')
  );
  const currentCleanRoot = resolveCleanKeyRoot(
    rootNote,
    studyMode === 'scales' ? PIANO_SCALES_CATALOG[scaleKey]?.spellingKey : 'major'
  );

  return (
    <div className="w-full max-w-full bg-white/95 dark:bg-slate-900/95 border border-slate-300/90 dark:border-slate-800 rounded-2xl p-2 sm:p-3 flex flex-col gap-2 backdrop-blur-xl shadow-sm select-none">
      {/* FILA 1: TONALIDAD + PROGRESIÓN / ESCALA + PESTAÑAS */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full">
        {/* Selectores contextuales izquierda */}
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          {/* TONALIDAD */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase font-bold">
              Tonalidad:
            </span>
            <select
              value={currentCleanRoot}
              onChange={(e) => onRootNoteChange(e.target.value)}
              className="h-8 bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 text-xs sm:text-sm font-black text-slate-900 dark:text-white rounded-xl px-2.5 focus:outline-none focus:border-cyan-500 cursor-pointer"
              title="Seleccionar Tónica / Tonalidad"
            >
              {DISPLAY_ROOTS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* MODO ESCALAS: selector de escala/modo */}
          {studyMode === 'scales' && (
            <div className="flex items-center gap-1.5 flex-1 min-w-[160px] max-w-sm">
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase font-bold hidden sm:inline">
                Escala:
              </span>
              <select
                value={scaleKey}
                onChange={(e) => onScaleKeyChange(e.target.value as PianoScaleKey)}
                className="w-full h-8 bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 text-xs font-bold text-slate-900 dark:text-slate-100 rounded-xl px-2.5 focus:outline-none focus:border-cyan-500 cursor-pointer truncate"
                title="Elegir escala o modo griego"
              >
                <optgroup label="🎼 Modos Griegos">
                  {(['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'minor_natural', 'locrian'] as PianoScaleKey[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {PIANO_SCALES_CATALOG[key].name}
                      </option>
                    )
                  )}
                </optgroup>
                <optgroup label="🎸 Pentatónicas y Blues">
                  {(['pentatonic_minor', 'pentatonic_major', 'minor_blues', 'major_blues'] as PianoScaleKey[]).map(
                    (key) => (
                      <option key={key} value={key}>
                        {PIANO_SCALES_CATALOG[key].name}
                      </option>
                    )
                  )}
                </optgroup>
                <optgroup label="🎹 Escalas Menores">
                  {(['harmonic_minor', 'melodic_minor'] as PianoScaleKey[]).map((key) => (
                    <option key={key} value={key}>
                      {PIANO_SCALES_CATALOG[key].name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          )}

          {/* MODO PROGRESIONES: selector de progresión + botones CRUD */}
          {studyMode === 'progressions' && (
            <div className="flex items-center gap-1 flex-1 min-w-[180px] max-w-md">
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase font-bold hidden sm:inline">
                Progresión:
              </span>
              <select
                value={selectedProgressionId}
                onChange={(e) => onProgressionIdChange(e.target.value)}
                className="flex-1 min-w-0 h-8 bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 text-xs font-bold text-slate-900 dark:text-slate-100 rounded-xl px-2 focus:outline-none focus:border-cyan-500 cursor-pointer truncate"
                title="Elegir progresión armónica"
              >
                {progressionsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onOpenCreateModal}
                className="h-8 w-8 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
                title="Crear nueva progresión personalizada"
              >
                <Plus className="w-4 h-4" />
              </button>

              {isCurrentCustom && currentProgression && (
                <>
                  <button
                    type="button"
                    onClick={() => onEditProgression(currentProgression)}
                    className="h-8 w-8 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
                    title="Editar progresión personalizada"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProgression(currentProgression)}
                    className="h-8 w-8 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 dark:text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
                    title="Eliminar progresión personalizada"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Pestañas Acordes | Escalas | Progresiones */}
        <div className="inline-flex p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs shrink-0">
          {(
            [
              { id: 'chords', label: 'Acordes', icon: Layers },
              { id: 'scales', label: 'Escalas', icon: Music },
              { id: 'progressions', label: 'Progresiones', icon: ListMusic },
            ] as { id: StudyMode; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = studyMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStudyModeChange(tab.id)}
                className={`px-2.5 sm:px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0891b2] dark:bg-cyan-500 text-white dark:text-slate-950 shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FILA 2 (SOLO PROGRESIONES): PLAY + BPM + CHIPS DE ACORDES */}
      {studyMode === 'progressions' && (
        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleProgressionPlay}
              className={`h-8 px-3 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                progressionPlaying
                  ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-sm'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm'
              }`}
            >
              {progressionPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>PAUSA</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>PLAY</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onPrevProgressionStep}
              className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-cyan-500 flex items-center justify-center cursor-pointer"
              title="Acorde anterior"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onNextProgressionStep}
              className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-cyan-500 flex items-center justify-center cursor-pointer"
              title="Siguiente acorde"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1 h-8 px-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-[11px] font-mono">
              <span className="text-slate-500 font-bold">BPM</span>
              <input
                type="number"
                min={40}
                max={220}
                value={bpm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) onBpmChange(Math.min(220, Math.max(40, val)));
                }}
                className="w-10 bg-transparent text-slate-900 dark:text-cyan-300 font-black text-center focus:outline-none"
              />
            </div>
          </div>

          {/* Chips horizontales de acordes */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5">
            {resolvedSteps.map((step, idx) => {
              const isActive = idx === currentProgressionStepIndex;
              const effectiveScaleId =
                stepScaleOverrides?.[idx] ?? step.scaleId ?? step.assignedImprovResourceId;
              const scaleShortLabel = getImprovResourceShortLabel(effectiveScaleId);
              const canRemove = resolvedSteps.length > 1;

              return (
                <div key={`${step.roman}_${idx}`} className="relative shrink-0 group">
                  <button
                    type="button"
                    onClick={() => onSelectProgressionStep(idx)}
                    className={`px-2.5 py-1 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-1.5 ${
                      canRemove ? 'pr-6' : ''
                    } ${
                      isActive
                        ? 'bg-cyan-500/20 border-cyan-400 text-slate-900 dark:text-white shadow-sm ring-1 ring-cyan-400/50'
                        : step.isBorrowed
                        ? 'bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                        : 'bg-slate-100 dark:bg-slate-950 border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-cyan-500/50'
                    }`}
                  >
                    <div className="flex flex-col leading-tight">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-black">{step.fullChordLabel}</span>
                        <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400 font-bold">
                          {step.roman}
                        </span>
                      </div>
                      {scaleShortLabel && (
                        <span className="text-[9px] font-mono text-amber-600 dark:text-amber-300/90 flex items-center gap-0.5 truncate max-w-[95px]">
                          <Music2 className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{scaleShortLabel}</span>
                        </span>
                      )}
                    </div>
                  </button>

                  {canRemove && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveProgressionStep(idx);
                      }}
                      className="absolute top-1 right-1 w-4 h-4 rounded-full bg-slate-300/80 dark:bg-slate-800 hover:bg-rose-500 text-slate-700 dark:text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      title={`Quitar ${step.fullChordLabel} de la progresión`}
                      aria-label={`Quitar ${step.fullChordLabel} de la progresión`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
