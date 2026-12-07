'use client';

import React, { useState } from 'react';
import { Target, Music, Shuffle, ChevronDown, ChevronUp } from 'lucide-react';
import { ChordImprovisationGuide } from '@/lib/music-theory/progressionImprovisationCatalog';
import {
  getImprovOptionsForChord,
  findImprovResourceById,
  normalizeScaleId,
} from '@/lib/music-theory/chordImprovOptions';
import {
  PianoInversion,
  PianoVoicingType,
  PIANO_INVERSIONS,
  PIANO_VOICINGS,
} from '@/lib/music-theory/pianoHarmony';
import { ModalInterchangePanel } from '@/components/fretboard/ModalInterchangePanel';
import { BorrowedChordInfo } from '@/lib/music-theory/modalInterchange';

interface PianoProgressionPanelProps {
  currentChord: ChordImprovisationGuide | null;
  viewMode: 'chord_tones' | 'both';
  onViewModeChange: (mode: 'chord_tones' | 'both') => void;
  selectedResourceId: string;
  onResourceIdChange: (resourceId: string) => void;
  inversion: PianoInversion;
  onInversionChange: (inv: PianoInversion) => void;
  voicing: PianoVoicingType;
  onVoicingChange: (voicing: PianoVoicingType) => void;
  includeLeftHand: boolean;
  onToggleLeftHand: () => void;
  tonalityRoot: string;
  activeBorrowedChordId?: string | null;
  onSelectBorrowedChord: (chord: BorrowedChordInfo) => void;
  onAddBorrowedChordToProgression: (chord: BorrowedChordInfo) => void;
  onReplaceCurrentProgressionChord: (chord: BorrowedChordInfo) => void;
  currentProgressionStep?: {
    index: number;
    chordName: string;
    degreeLabel: string;
    isBorrowed: boolean;
  } | null;
  matchingBorrowedStepIndex?: number;
  canRemoveProgressionStep?: boolean;
  onRemoveProgressionStep?: (stepIndex: number) => void;
}

export function PianoProgressionPanel({
  currentChord,
  viewMode,
  onViewModeChange,
  selectedResourceId,
  onResourceIdChange,
  inversion,
  onInversionChange,
  voicing,
  onVoicingChange,
  includeLeftHand,
  onToggleLeftHand,
  tonalityRoot,
  activeBorrowedChordId,
  onSelectBorrowedChord,
  onAddBorrowedChordToProgression,
  onReplaceCurrentProgressionChord,
  currentProgressionStep,
  matchingBorrowedStepIndex = -1,
  canRemoveProgressionStep = false,
  onRemoveProgressionStep,
}: PianoProgressionPanelProps) {
  const [isModalInterchangeOpen, setIsModalInterchangeOpen] = useState(false);

  if (!currentChord) return null;

  const options = getImprovOptionsForChord(currentChord.degreeRoman || currentChord.chordName);
  const scalesList = options.filter((o) => o.type === 'scale' && !o.id.includes('blues'));
  const pentatonicsList = options.filter((o) => o.type === 'pentatonic' || o.id.includes('blues'));
  const arpeggiosList = options.filter((o) => o.type === 'arpeggio');

  const normalizedSelected = normalizeScaleId(selectedResourceId);
  const isMissingOption =
    normalizedSelected !== 'auto' && !options.some((o) => o.id === normalizedSelected);
  const fallbackOption = isMissingOption
    ? findImprovResourceById(normalizedSelected, currentChord.degreeRoman || currentChord.chordName)
    : null;

  const isTargetOnly = viewMode === 'chord_tones';

  return (
    <div className="w-full p-2 sm:p-2.5 bg-slate-900/95 border border-cyan-900/40 rounded-2xl flex flex-col gap-1.5 shadow-md select-none">
      {/* FILA 1: Sobre {Acorde} + Selector de Escala + Intercambio Modal */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
        <span className="text-xs font-black text-slate-100 whitespace-nowrap shrink-0">
          Sobre <span className="text-amber-400">{currentChord.chordName}</span>{' '}
          <span className="text-[10px] font-mono text-cyan-300 font-bold">
            ({currentChord.degreeRoman})
          </span>
        </span>

        <select
          value={normalizedSelected}
          onChange={(e) => onResourceIdChange(e.target.value)}
          className="flex-1 min-w-[140px] h-8 bg-slate-950 border border-slate-700/80 text-xs text-amber-300 font-bold rounded-xl px-2 focus:outline-none focus:border-cyan-400 cursor-pointer truncate"
          title="Elegir Escala, Modo Griego, Pentatónica o Arpegio para este acorde"
        >
          <option value="auto">💡 Auto ({currentChord.primaryMode.name})</option>
          {fallbackOption && (
            <option value={normalizedSelected}>🎼 {fallbackOption.name}</option>
          )}
          {scalesList.length > 0 && (
            <optgroup label="🎼 Modos Griegos y Escalas">
              {scalesList.map((res) => (
                <option key={res.id} value={res.id}>
                  🎼 {res.name} [{res.tag}]
                </option>
              ))}
            </optgroup>
          )}
          {pentatonicsList.length > 0 && (
            <optgroup label="🎹 Pentatónicas y Blues">
              {pentatonicsList.map((res) => (
                <option key={res.id} value={res.id}>
                  🎹 {res.name} [{res.tag}]
                </option>
              ))}
            </optgroup>
          )}
          {arpeggiosList.length > 0 && (
            <optgroup label="🎯 Arpegios (Notas Diana)">
              {arpeggiosList.map((res) => (
                <option key={res.id} value={res.id}>
                  🎯 {res.name} [{res.tag}]
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <button
          type="button"
          onClick={() => setIsModalInterchangeOpen((prev) => !prev)}
          className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all active:scale-95 cursor-pointer ${
            isModalInterchangeOpen || activeBorrowedChordId
              ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 shadow-sm'
              : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-700/80'
          }`}
          title="Explorar acordes prestados de los 8 modos paralelos"
        >
          <Shuffle className="w-3 h-3 text-amber-400 shrink-0" />
          <span className="whitespace-nowrap">🔀 Intercambio Modal</span>
          {isModalInterchangeOpen ? (
            <ChevronUp className="w-3 h-3 text-amber-400 shrink-0" />
          ) : (
            <ChevronDown className="w-3 h-3 text-amber-400 shrink-0" />
          )}
        </button>
      </div>

      {/* FILA 2: Voicing + Inversión + Bajo MI + Toggle Solo Acorde | Escala Completa */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Voicing pianístico */}
          <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[10px] sm:text-[11px] items-center">
            {PIANO_VOICINGS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onVoicingChange(v.id)}
                className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                  voicing === v.id
                    ? 'bg-cyan-500 text-slate-950 font-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title={v.description}
              >
                {v.shortLabel}
              </button>
            ))}
          </div>

          {/* Inversión */}
          <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[10px] sm:text-[11px] items-center">
            {PIANO_INVERSIONS.map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => onInversionChange(inv.id)}
                className={`px-2 py-0.5 rounded-lg font-mono font-bold transition-all cursor-pointer ${
                  inversion === inv.id
                    ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
                title={inv.label}
              >
                {inv.shortLabel}
              </button>
            ))}
          </div>

          {/* Toggle Mano Izquierda (Bajo) */}
          <button
            type="button"
            onClick={onToggleLeftHand}
            className={`px-2 py-1 rounded-xl border text-[10px] font-mono font-bold transition-all cursor-pointer ${
              includeLeftHand
                ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
            }`}
            title="Añadir tónica grave en Mano Izquierda"
          >
            MI Bajo {includeLeftHand ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Toggle Solo Acorde | Escala Completa */}
        <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px] shrink-0 ml-auto">
          <button
            type="button"
            onClick={() => onViewModeChange('chord_tones')}
            className={`px-2 py-0.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
              isTargetOnly
                ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Mostrar únicamente las teclas del voicing del acorde (Notas Diana)"
          >
            <Target className="w-3 h-3" />
            <span>Solo Acorde</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('both')}
            className={`px-2 py-0.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
              !isTargetOnly
                ? 'bg-cyan-500 text-slate-950 font-black shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Mostrar el voicing del acorde junto con la escala asignada para improvisar"
          >
            <Music className="w-3 h-3" />
            <span>Escala Completa</span>
          </button>
        </div>
      </div>

      {/* Panel de Intercambio Modal completo */}
      {isModalInterchangeOpen && (
        <ModalInterchangePanel
          embedded
          tonalityRoot={tonalityRoot}
          activeBorrowedChordId={activeBorrowedChordId}
          onSelectBorrowedChord={onSelectBorrowedChord}
          onAddBorrowedChordToProgression={onAddBorrowedChordToProgression}
          onReplaceCurrentProgressionChord={onReplaceCurrentProgressionChord}
          currentProgressionStep={currentProgressionStep}
          matchingBorrowedStepIndex={matchingBorrowedStepIndex}
          canRemoveProgressionStep={canRemoveProgressionStep}
          onRemoveProgressionStep={onRemoveProgressionStep}
        />
      )}
    </div>
  );
}
