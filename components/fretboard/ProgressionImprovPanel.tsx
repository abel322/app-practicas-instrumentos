'use client';

import React, { useState } from 'react';
import { Target, Music, Shuffle, ChevronDown, ChevronUp } from 'lucide-react';
import { ChordImprovisationGuide } from '@/lib/music-theory/progressionImprovisationCatalog';
import {
  getImprovOptionsForChord,
  findImprovResourceById,
  normalizeScaleId,
} from '@/lib/music-theory/chordImprovOptions';
import { THREE_TO_TWO_PATTERNS } from '@/lib/music-theory/threeToTwoSystem';
import { CAGED_BASE_BOXES, THREE_NPS_BASE_PATTERNS } from '@/lib/music-theory/scaleSystems';
import { ModalInterchangePanel } from '@/components/fretboard/ModalInterchangePanel';
import { BorrowedChordInfo } from '@/lib/music-theory/modalInterchange';

export type ImprovDisplayMode = 'chord_tones' | 'scale_mode' | 'both';

interface ProgressionImprovPanelProps {
  currentChord: ChordImprovisationGuide | null;
  improvMode: ImprovDisplayMode;
  onImprovModeChange: (mode: ImprovDisplayMode) => void;
  selectedResourceId?: string;
  onResourceIdChange?: (resourceId: string) => void;
  progressionSystem?: 'all' | 'caged' | '3nps' | 'three_to_two';
  onProgressionSystemChange?: (sys: 'all' | 'caged' | '3nps' | 'three_to_two') => void;
  activeCagedBoxId?: number;
  onSelectCagedBoxId?: (id: number) => void;
  activeNpsPatternId?: number;
  onSelectNpsPatternId?: (id: number) => void;
  selectedThreeToTwoPattern?: string;
  onSelectThreeToTwoPattern?: (id: string) => void;
  tonalityRoot?: string;
  activeBorrowedChordId?: string | null;
  onSelectBorrowedChord?: (chord: BorrowedChordInfo) => void;
  onAddBorrowedChordToProgression?: (chord: BorrowedChordInfo) => void;
  onReplaceCurrentProgressionChord?: (chord: BorrowedChordInfo) => void;
  isPentatonicScale?: boolean;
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

export function ProgressionImprovPanel({
  currentChord,
  improvMode,
  onImprovModeChange,
  selectedResourceId = 'default',
  onResourceIdChange,
  progressionSystem = 'three_to_two',
  onProgressionSystemChange,
  activeCagedBoxId = 1,
  onSelectCagedBoxId,
  activeNpsPatternId = 1,
  onSelectNpsPatternId,
  selectedThreeToTwoPattern = '32_p1',
  onSelectThreeToTwoPattern,
  tonalityRoot,
  activeBorrowedChordId,
  onSelectBorrowedChord,
  onAddBorrowedChordToProgression,
  onReplaceCurrentProgressionChord,
  isPentatonicScale = false,
  currentProgressionStep,
  matchingBorrowedStepIndex = -1,
  canRemoveProgressionStep = false,
  onRemoveProgressionStep,
}: ProgressionImprovPanelProps) {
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

  const isTargetOnly = improvMode === 'chord_tones';

  return (
    <div className="w-full p-2 sm:p-2.5 bg-slate-900/95 border border-cyan-900/40 rounded-2xl flex flex-col gap-1.5 shadow-md select-none">
      {/* FILA 1: Sobre {Acorde} + 1 único selector de Escala/Modo Griego + Botón Intercambio Modal */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
        <span className="text-xs font-black text-slate-100 whitespace-nowrap shrink-0">
          Sobre <span className="text-amber-400">{currentChord.chordName}</span>{' '}
          <span className="text-[10px] font-mono text-cyan-300 font-bold">
            ({currentChord.degreeRoman})
          </span>
        </span>

        {onResourceIdChange && (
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
              <optgroup label="🎸 Pentatónicas y Blues">
                {pentatonicsList.map((res) => (
                  <option key={res.id} value={res.id}>
                    🎸 {res.name} [{res.tag}]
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
        )}

        {tonalityRoot && onSelectBorrowedChord && (
          <button
            type="button"
            onClick={() => setIsModalInterchangeOpen((prev) => !prev)}
            className={`h-8 px-2 sm:px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 shrink-0 transition-all active:scale-95 ${
              isModalInterchangeOpen || activeBorrowedChordId
                ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 shadow-sm'
                : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-700/80'
            }`}
            title="Explorar acordes prestados de modos paralelos"
          >
            <Shuffle className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="whitespace-nowrap">🔀 Intercambio Modal</span>
            {isModalInterchangeOpen ? (
              <ChevronUp className="w-3 h-3 text-amber-400 shrink-0" />
            ) : (
              <ChevronDown className="w-3 h-3 text-amber-400 shrink-0" />
            )}
          </button>
        )}
      </div>

      {/* FILA 2: Digitación (Mástil | CAGED / 5 Cajas | 3NPS | 3 a 2) + Posiciones + Vista (Solo Acorde | Escala Completa) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/70">
        {onProgressionSystemChange && (
          <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px] items-center shrink-0">
            <button
              type="button"
              onClick={() => onProgressionSystemChange('all')}
              className={`px-2 py-0.5 rounded-lg font-bold transition-all ${
                progressionSystem === 'all'
                  ? 'bg-slate-700 text-white font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Mástil
            </button>
            <button
              type="button"
              onClick={() => onProgressionSystemChange('caged')}
              className={`px-2 py-0.5 rounded-lg font-bold transition-all ${
                progressionSystem === 'caged' || (isPentatonicScale && progressionSystem !== 'all')
                  ? 'bg-cyan-500 text-slate-950 font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={isPentatonicScale ? '5 Cajas Pentatónicas (2 notas por cuerda)' : '5 Cajas CAGED'}
            >
              {isPentatonicScale ? '5 Cajas' : 'CAGED'}
            </button>
            <button
              type="button"
              disabled={isPentatonicScale}
              onClick={() => onProgressionSystemChange('3nps')}
              className={`px-2 py-0.5 rounded-lg font-bold transition-all ${
                isPentatonicScale
                  ? 'opacity-40 cursor-not-allowed text-slate-500'
                  : progressionSystem === '3nps'
                  ? 'bg-purple-600 text-white font-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={
                isPentatonicScale
                  ? 'Pentatónicas y Blues usan 5 Cajas o Mástil Completo'
                  : 'Patrones 3 Notas por Cuerda (3NPS)'
              }
            >
              3NPS
            </button>
            <button
              type="button"
              disabled={isPentatonicScale}
              onClick={() => onProgressionSystemChange('three_to_two')}
              className={`px-2 py-0.5 rounded-lg font-bold transition-all ${
                isPentatonicScale
                  ? 'opacity-40 cursor-not-allowed text-slate-500'
                  : progressionSystem === 'three_to_two'
                  ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                  : 'text-amber-400/80 hover:text-amber-300'
              }`}
              title={
                isPentatonicScale
                  ? 'Pentatónicas y Blues usan 5 Cajas o Mástil Completo'
                  : 'Patrones ergonómicos 3 a 2'
              }
            >
              3 a 2
            </button>
          </div>
        )}

        {/* Toggle compacto de vista: Solo Acorde | Escala Completa */}
        <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px] shrink-0 ml-auto sm:ml-0">
          <button
            type="button"
            onClick={() => onImprovModeChange('chord_tones')}
            className={`px-2 py-0.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
              isTargetOnly
                ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Mostrar únicamente los tonos del acorde activo (Notas Diana)"
          >
            <Target className="w-3 h-3" />
            <span>Solo Acorde</span>
          </button>
          <button
            type="button"
            onClick={() => onImprovModeChange('both')}
            className={`px-2 py-0.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
              !isTargetOnly
                ? 'bg-cyan-500 text-slate-950 font-black shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Mostrar todas las notas de la escala seleccionada destacando tónica y tonos del acorde"
          >
            <Music className="w-3 h-3" />
            <span>Escala Completa</span>
          </button>
        </div>

        {/* Botones de Posición Contextuales (CAGED / 5 Cajas / 3NPS / 3 a 2) */}
        {(progressionSystem === 'caged' || (isPentatonicScale && progressionSystem !== 'all')) &&
          onSelectCagedBoxId && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto">
              {CAGED_BASE_BOXES.map((box) => {
                const isSelected = activeCagedBoxId === box.id;
                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => onSelectCagedBoxId(box.id)}
                    className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all ${
                      isSelected
                        ? 'bg-cyan-500 text-slate-950 font-black shadow-sm ring-1 ring-cyan-300'
                        : 'bg-slate-950/90 text-cyan-300/80 hover:bg-slate-800 border border-cyan-900/40 hover:text-white'
                    }`}
                    title={isPentatonicScale ? `Caja Pentatónica ${box.id}` : box.shortLabel}
                  >
                    Caja {box.id}
                  </button>
                );
              })}
            </div>
          )}

        {!isPentatonicScale && progressionSystem === '3nps' && onSelectNpsPatternId && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto">
            {THREE_NPS_BASE_PATTERNS.map((pat) => {
              const isSelected = activeNpsPatternId === pat.id;
              return (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => onSelectNpsPatternId(pat.id)}
                  className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all ${
                    isSelected
                      ? 'bg-purple-500 text-white font-black shadow-sm ring-1 ring-purple-300'
                      : 'bg-slate-950/90 text-purple-300/80 hover:bg-slate-800 border border-purple-900/40 hover:text-white'
                  }`}
                  title={pat.shortLabel}
                >
                  P{pat.id}
                </button>
              );
            })}
          </div>
        )}

        {!isPentatonicScale && progressionSystem === 'three_to_two' && onSelectThreeToTwoPattern && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto">
            {THREE_TO_TWO_PATTERNS.map((p) => {
              const isSelected = (selectedThreeToTwoPattern || '32_p1') === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectThreeToTwoPattern(p.id)}
                  className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-all ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 font-black shadow-sm ring-1 ring-amber-300'
                      : 'bg-slate-950/90 text-amber-300/80 hover:bg-slate-800 border border-amber-900/40 hover:text-white'
                  }`}
                  title={`${p.shortLabel} • ${p.description}`}
                >
                  P{p.patternIndex}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Panel de Intercambio Modal plegado por defecto */}
      {isModalInterchangeOpen && tonalityRoot && onSelectBorrowedChord && (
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

export default ProgressionImprovPanel;
