'use client';

import React, { useMemo, useRef, useEffect, useCallback } from 'react';
import { Play, Square, Pencil, RotateCcw, Piano, Sparkles, Volume2 } from 'lucide-react';
import {
  PianoKeyHighlight,
  PianoLabelMode,
  PianoOctaveRange,
  PIANO_RANGE_BOUNDS,
} from '@/lib/music-theory/pianoHarmony';
import { pianoPreviewSynth } from '@/lib/audio/pianoPreviewSynth';

export interface PianoHarmonyKeyboardProps {
  notes: PianoKeyHighlight[];
  octaveRange: PianoOctaveRange;
  onOctaveRangeChange: (range: PianoOctaveRange) => void;
  labelMode: PianoLabelMode;
  onLabelModeChange: (mode: PianoLabelMode) => void;
  midiPressedNotes: Set<number>;
  isMidiConnected?: boolean;
  midiDeviceName?: string | null;
  playingMidi?: number | null;
  badgeText?: string;
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onEditKeyToggle: (midi: number) => void;
  hasCustomEdits: boolean;
  onResetCustomEdits: () => void;
  onPlayChord?: () => void;
  onPlayArpeggio?: () => void;
  onPlayScale?: () => void;
  onStopScale?: () => void;
  isPlayingScale?: boolean;
  scrollTriggerKey?: string | number;
}

const CHROMATIC_FLAT_SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const BLACK_PITCHES = new Set([1, 3, 6, 8, 10]);

interface PianoKeyDef {
  midi: number;
  pitch: number;
  octave: number;
  defaultName: string;
  isBlack: boolean;
  whiteIndex: number;
}

export const PianoHarmonyKeyboard: React.FC<PianoHarmonyKeyboardProps> = ({
  notes,
  octaveRange,
  onOctaveRangeChange,
  labelMode,
  onLabelModeChange,
  midiPressedNotes,
  isMidiConnected = false,
  midiDeviceName,
  playingMidi = null,
  badgeText,
  isEditMode,
  onToggleEditMode,
  onEditKeyToggle,
  hasCustomEdits,
  onResetCustomEdits,
  onPlayChord,
  onPlayArpeggio,
  onPlayScale,
  onStopScale,
  isPlayingScale = false,
  scrollTriggerKey,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isInitialMountRef = useRef(true);

  const bounds = PIANO_RANGE_BOUNDS[octaveRange];

  const noteByMidi = useMemo(() => {
    const map = new Map<number, PianoKeyHighlight>();
    notes.forEach((n) => map.set(n.midi, n));
    return map;
  }, [notes]);

  const { whiteKeys, blackKeys, totalWhiteKeys } = useMemo(() => {
    const whites: PianoKeyDef[] = [];
    const blacks: PianoKeyDef[] = [];
    let whiteIdx = 0;

    for (let midi = bounds.startMidi; midi <= bounds.endMidi; midi++) {
      const pitch = ((midi % 12) + 12) % 12;
      const octave = Math.floor(midi / 12) - 1;
      const defaultName = CHROMATIC_FLAT_SHARP[pitch];
      const isBlack = BLACK_PITCHES.has(pitch);

      if (isBlack) {
        blacks.push({
          midi,
          pitch,
          octave,
          defaultName,
          isBlack: true,
          whiteIndex: whiteIdx,
        });
      } else {
        whites.push({
          midi,
          pitch,
          octave,
          defaultName,
          isBlack: false,
          whiteIndex: whiteIdx,
        });
        whiteIdx++;
      }
    }

    return { whiteKeys: whites, blackKeys: blacks, totalWhiteKeys: whiteIdx };
  }, [bounds.startMidi, bounds.endMidi]);

  const activeMidiSignature = useMemo(() => {
    if (notes.length === 0) return 'empty';
    const minM = Math.min(...notes.map((n) => n.midi));
    const maxM = Math.max(...notes.map((n) => n.midi));
    return `${minM}_${maxM}_${notes.length}`;
  }, [notes]);

  const centerActiveKeys = useCallback(
    (smooth: boolean) => {
      const container = scrollContainerRef.current;
      if (!container) return;

      const rightHandNotes = notes.filter((n) => n.hand === 'right');
      const targetPool = rightHandNotes.length > 0 ? rightHandNotes : notes;

      if (targetPool.length === 0) {
        const midMidi = Math.round((bounds.startMidi + bounds.endMidi) / 2);
        const midEl = container.querySelector(`[data-midi="${midMidi}"]`) as HTMLElement | null;
        if (midEl) {
          const targetLeft = Math.max(
            0,
            midEl.offsetLeft - container.clientWidth / 2 + midEl.clientWidth / 2
          );
          container.scrollTo({ left: targetLeft, behavior: smooth ? 'smooth' : 'auto' });
        }
        return;
      }

      const avgMidi = Math.round(
        targetPool.reduce((acc, n) => acc + n.midi, 0) / targetPool.length
      );
      let el = container.querySelector(`[data-midi="${avgMidi}"]`) as HTMLElement | null;
      if (!el && targetPool[0]) {
        el = container.querySelector(`[data-midi="${targetPool[0].midi}"]`) as HTMLElement | null;
      }
      if (el) {
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const elCenterInScroll =
          elRect.left - containerRect.left + container.scrollLeft + elRect.width / 2;
        const targetLeft = Math.max(0, Math.round(elCenterInScroll - container.clientWidth / 2));
        container.scrollTo({ left: targetLeft, behavior: smooth ? 'smooth' : 'auto' });
      }
    },
    [notes, bounds.startMidi, bounds.endMidi]
  );

  useEffect(() => {
    const isFirst = isInitialMountRef.current;
    if (isFirst) isInitialMountRef.current = false;

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        centerActiveKeys(!isFirst);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [activeMidiSignature, octaveRange, scrollTriggerKey, centerActiveKeys]);

  const handleKeyPress = (midi: number) => {
    pianoPreviewSynth.unlockAudio();
    pianoPreviewSynth.playNote(midi, 1.8, 92, undefined, true);
    if (isEditMode) {
      onEditKeyToggle(midi);
    }
  };

  const getKeyDisplayLabel = (
    info: PianoKeyHighlight | undefined,
    octave: number,
    isCKey: boolean
  ) => {
    if (!info) {
      return isCKey ? `C${octave}` : '';
    }
    if (labelMode === 'degree') return info.interval;
    if (labelMode === 'finger') return info.finger || '•';
    return info.note;
  };

  const keyboardMinWidth = octaveRange === 2 ? '520px' : octaveRange === 3 ? '740px' : '960px';
  const whitePct = 100 / Math.max(1, totalWhiteKeys);

  return (
    <div className="w-full max-w-full bg-white/95 dark:bg-slate-900/95 border border-slate-300/90 dark:border-slate-800 rounded-2xl p-2.5 sm:p-3.5 shadow-sm flex flex-col gap-2 select-none">
      {/* Barra superior de controles del teclado */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-200/80 dark:border-slate-800">
        {/* Badge activo + estado MIDI */}
        <div className="flex items-center gap-1.5 min-w-0">
          {badgeText && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border border-cyan-500/30 text-[11px] font-mono font-bold truncate max-w-[230px] sm:max-w-xs">
              <Piano className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{badgeText}</span>
            </span>
          )}

          {isMidiConnected && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold shrink-0"
              title={`Teclado MIDI conectado: ${midiDeviceName || 'USB MIDI'}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>MIDI</span>
            </span>
          )}
        </div>

        {/* Selector de Octavas + Etiquetas + Acciones */}
        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {/* 2 Oct | 3 Oct | 4 Oct */}
          <div className="inline-flex p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-[11px]">
            {([2, 3, 4] as PianoOctaveRange[]).map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() => onOctaveRangeChange(oct)}
                className={`px-2 py-0.5 rounded-lg font-mono font-bold transition-all cursor-pointer ${
                  octaveRange === oct
                    ? 'bg-cyan-500 text-slate-950 font-black shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {oct} Oct
              </button>
            ))}
          </div>

          {/* Nota | Grado | Dedo */}
          <div className="inline-flex p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-[11px]">
            {(
              [
                { id: 'note', label: 'Nota' },
                { id: 'degree', label: 'Grado' },
                { id: 'finger', label: 'Dedo' },
              ] as { id: PianoLabelMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onLabelModeChange(opt.id)}
                className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                  labelMode === opt.id
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Botones de escucha */}
          {onPlayChord && (
            <button
              type="button"
              onClick={onPlayChord}
              className="h-7 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
              title="Escuchar acorde completo en el piano"
            >
              <Volume2 className="w-3 h-3" />
              <span>Acorde</span>
            </button>
          )}

          {onPlayArpeggio && (
            <button
              type="button"
              onClick={onPlayArpeggio}
              className="h-7 px-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
              title="Escuchar voicing nota por nota (arpegio)"
            >
              <Sparkles className="w-3 h-3" />
              <span>Arpegio</span>
            </button>
          )}

          {onPlayScale && (
            <button
              type="button"
              onClick={isPlayingScale ? onStopScale : onPlayScale}
              className={`h-7 px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer ${
                isPlayingScale
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              }`}
              title={isPlayingScale ? 'Detener escala' : 'Escuchar escala ascendente y descendente'}
            >
              {isPlayingScale ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
              <span>{isPlayingScale ? 'Detener' : 'Escuchar Escala'}</span>
            </button>
          )}

          {/* Editar teclas manualmente */}
          <button
            type="button"
            onClick={onToggleEditMode}
            className={`h-7 px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer ${
              isEditMode
                ? 'bg-amber-400 text-slate-950 border-amber-300 font-black shadow-sm'
                : 'bg-slate-200/80 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800 hover:border-amber-400/50'
            }`}
            title="Activar edición manual de teclas en el teclado"
          >
            <Pencil className="w-3 h-3" />
            <span>Editar</span>
          </button>

          {hasCustomEdits && (
            <button
              type="button"
              onClick={onResetCustomEdits}
              className="h-7 px-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[11px] font-bold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
              title="Restaurar teclas originales"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar</span>
            </button>
          )}
        </div>
      </div>

      {/* Hint modo edición */}
      {isEditMode && (
        <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-medium">
          ✏️ <strong>Editar Teclado:</strong> toca una tecla vacía para encenderla • toca una nota activa para marcarla como <strong>Nota Diana (dorada)</strong> • toca una Nota Diana para apagarla.
        </div>
      )}

      {/* Superficie interactiva del teclado */}
      <div
        ref={scrollContainerRef}
        className="w-full overflow-x-auto no-scrollbar pb-1"
      >
        <div
          className="relative mx-auto rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl p-2.5 sm:p-3 pt-3.5"
          style={{ minWidth: keyboardMinWidth, height: '205px' }}
        >
          {/* Fieltro rojo superior */}
          <div className="absolute top-0 left-3 right-3 h-1.5 bg-gradient-to-r from-rose-900 via-rose-600 to-rose-900 rounded-b-sm" />

          {/* Contenedor interno relativo de teclas */}
          <div className="relative w-full h-full flex">
            {/* Teclas Blancas */}
            {whiteKeys.map((k) => {
              const info = noteByMidi.get(k.midi);
              const isMidiLive = midiPressedNotes.has(k.midi);
              const isSounding = playingMidi === k.midi;
              const isActive = Boolean(info);
              const label = getKeyDisplayLabel(info, k.octave, k.pitch === 0);

              let keyClasses =
                'bg-slate-100 hover:bg-white text-slate-500 border-slate-300 dark:border-slate-700';
              if (isMidiLive) {
                keyClasses =
                  'bg-emerald-400 text-slate-950 border-cyan-300 ring-2 ring-cyan-300 shadow-[0_0_18px_rgba(52,211,153,0.9)] z-10 translate-y-0.5';
              } else if (isSounding) {
                keyClasses =
                  'bg-white text-slate-950 border-cyan-400 ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.95)] z-10 translate-y-0.5';
              } else if (info?.isRoot) {
                keyClasses =
                  'bg-gradient-to-b from-orange-400 to-orange-500 text-slate-950 border-orange-300 shadow-[0_0_16px_rgba(251,146,60,0.65)] z-10';
              } else if (info?.isTargetTone || info?.isChordTone) {
                keyClasses =
                  'bg-gradient-to-b from-amber-300 to-amber-400 text-slate-950 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.55)] z-10';
              } else if (info?.isScaleTone) {
                keyClasses =
                  'bg-gradient-to-b from-cyan-400 to-cyan-500 text-slate-950 border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.45)]';
              }

              return (
                <button
                  key={k.midi}
                  data-midi={k.midi}
                  type="button"
                  onClick={() => handleKeyPress(k.midi)}
                  className={`relative flex-1 h-full rounded-b-lg border flex flex-col justify-end items-center pb-2 cursor-pointer transition-all active:translate-y-0.5 ${keyClasses}`}
                  title={`${info?.note || k.defaultName}${k.octave}${info ? ` • ${info.interval}` : ''}`}
                >
                  {isActive && info?.hand === 'left' && (
                    <span className="mb-1 px-1 py-0.2 rounded bg-slate-950/80 text-orange-300 text-[8px] font-mono font-black leading-tight">
                      MI
                    </span>
                  )}

                  {isActive && labelMode !== 'note' && (
                    <span className="text-[8px] font-mono font-bold opacity-80 leading-none mb-0.5">
                      {info?.note}
                    </span>
                  )}

                  {label && (
                    <span
                      className={`font-mono leading-none ${
                        isActive || isMidiLive
                          ? 'text-[11px] font-black text-slate-950'
                          : k.pitch === 0
                          ? 'text-[10px] font-extrabold text-cyan-600'
                          : 'text-[9px] font-bold text-slate-400'
                      }`}
                    >
                      {isMidiLive && !isActive ? `${k.defaultName}${k.octave}` : label}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Teclas Negras superpuestas */}
            {blackKeys.map((k) => {
              const info = noteByMidi.get(k.midi);
              const isMidiLive = midiPressedNotes.has(k.midi);
              const isSounding = playingMidi === k.midi;
              const isActive = Boolean(info);
              const leftPct = (k.whiteIndex - 0.31) * whitePct;
              const widthPct = 0.62 * whitePct;
              const label = getKeyDisplayLabel(info, k.octave, false);

              let blackClasses =
                'bg-gradient-to-b from-slate-800 to-slate-950 border-slate-700 text-slate-300 hover:from-slate-700';
              if (isMidiLive) {
                blackClasses =
                  'bg-emerald-400 border-cyan-300 text-slate-950 ring-2 ring-cyan-300 shadow-[0_0_16px_rgba(52,211,153,0.95)] translate-y-0.5';
              } else if (isSounding) {
                blackClasses =
                  'bg-white border-cyan-400 text-slate-950 ring-2 ring-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.95)] translate-y-0.5';
              } else if (info?.isRoot) {
                blackClasses =
                  'bg-gradient-to-b from-orange-400 to-orange-500 border-orange-300 text-slate-950 shadow-[0_0_14px_rgba(251,146,60,0.85)]';
              } else if (info?.isTargetTone || info?.isChordTone) {
                blackClasses =
                  'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-200 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.8)]';
              } else if (info?.isScaleTone) {
                blackClasses =
                  'bg-gradient-to-b from-cyan-400 to-cyan-600 border-cyan-300 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.75)]';
              }

              return (
                <button
                  key={k.midi}
                  data-midi={k.midi}
                  type="button"
                  onClick={() => handleKeyPress(k.midi)}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 h-[62%] z-20 rounded-b-md border flex flex-col justify-end items-center pb-1.5 cursor-pointer shadow-lg transition-all active:translate-y-0.5 ${blackClasses}`}
                  title={`${info?.note || k.defaultName}${k.octave}${info ? ` • ${info.interval}` : ''}`}
                >
                  {isActive && info?.hand === 'left' && (
                    <span className="mb-0.5 px-1 rounded bg-slate-950/80 text-orange-300 text-[7px] font-mono font-black leading-tight">
                      MI
                    </span>
                  )}

                  {(isActive || isMidiLive) && (
                    <span className="font-mono font-black text-[9px] sm:text-[10px] leading-tight text-slate-950">
                      {isMidiLive && !isActive ? k.defaultName : label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Leyenda compacta de colores */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-600 dark:text-slate-400 pt-0.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-orange-400 inline-block" />
            <span>Tónica (1)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
            <span>Acorde / Diana</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block" />
            <span>Escala</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" />
            <span>MIDI en vivo</span>
          </span>
        </div>
        <span className="text-slate-500">Desliza horizontalmente para recorrer octavas</span>
      </div>
    </div>
  );
};
