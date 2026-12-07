'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  NoteRole,
  PROGRESSIONS_CATALOG,
  ProgressionDef,
  getChordNoteList,
  getScaleNoteList,
  resolveProgressionChords,
  convertCustomProgressionToDef,
  parseDegreeLabelToStep,
  serializeProgressionStepsForStorage,
} from '@/lib/music-theory/fretboard';
import {
  resolveCleanKeyRoot,
  getCleanNoteNameForTonality,
  getPitchClass,
} from '@/lib/music/diatonicSpelling';
import {
  PianoOctaveRange,
  PianoLabelMode,
  PianoInversion,
  PianoVoicingType,
  PianoChordQuality,
  PianoScaleKey,
  PianoKeyHighlight,
  PianoProgressionStepConfig,
  PIANO_CHORD_CATALOG,
  PIANO_CHORD_QUALITY_LIST,
  PIANO_INVERSIONS,
  PIANO_VOICINGS,
  PIANO_SCALES_CATALOG,
  PIANO_RANGE_BOUNDS,
  extractPianoStepConfig,
  normalizePianoInversion,
  normalizePianoVoicing,
  buildPianoChordNotes,
  buildPianoScaleNotes,
  buildPianoProgressionNotes,
} from '@/lib/music-theory/pianoHarmony';
import { pianoPreviewSynth } from '@/lib/audio/pianoPreviewSynth';
import { useWebMidi } from '@/lib/midi/useWebMidi';
import { getImprovisationGuide } from '@/lib/music-theory/progressionImprovisationCatalog';
import { findImprovResourceById, normalizeScaleId } from '@/lib/music-theory/chordImprovOptions';
import { BorrowedChordInfo } from '@/lib/music-theory/modalInterchange';
import { StudyMode } from '@/components/fretboard/FretboardToolbar';
import { CreateProgressionModal } from '@/components/fretboard/CreateProgressionModal';
import { ChordTheoryAccordion } from '@/components/fretboard/ChordTheoryAccordion';
import { PianoHarmonyToolbar } from '@/components/piano-harmony/PianoHarmonyToolbar';
import { PianoHarmonyKeyboard } from '@/components/piano-harmony/PianoHarmonyKeyboard';
import { PianoProgressionPanel } from '@/components/piano-harmony/PianoProgressionPanel';
import { BookOpen, ChevronDown, ChevronUp, Sparkles, Award } from 'lucide-react';

const CUSTOM_PROGS_CACHE_KEY = 'fretboard_custom_progressions_v1';
const PIANO_LAST_STATE_KEY = 'piano_harmony_last_state_v1';
const PIANO_STEP_CONFIGS_KEY = 'piano_harmony_step_configs_v1';
const PIANO_KEY_EDITS_KEY = 'piano_harmony_custom_edits_v1';

type KeyEditAction = 'added' | 'diana' | 'hidden';
type CustomKeyEditsMap = Record<string, Record<number, KeyEditAction>>;

const SEMITONE_INTERVAL_LABELS: Record<number, { label: string; role: NoteRole }> = {
  0: { label: '1', role: 'root' },
  1: { label: 'b2', role: 'other' },
  2: { label: '2', role: 'other' },
  3: { label: 'b3', role: 'third' },
  4: { label: '3', role: 'third' },
  5: { label: '4', role: 'other' },
  6: { label: 'b5', role: 'fifth' },
  7: { label: '5', role: 'fifth' },
  8: { label: 'b6', role: 'other' },
  9: { label: '6', role: 'seventh' },
  10: { label: 'b7', role: 'seventh' },
  11: { label: '7', role: 'seventh' },
};

export default function PianoHarmonyPage() {
  // Estado Principal Compartido
  const [studyMode, setStudyMode] = useState<StudyMode>('chords');
  const [rootNote, setRootNote] = useState<string>('C');
  const [octaveRange, setOctaveRange] = useState<PianoOctaveRange>(3);
  const [labelMode, setLabelMode] = useState<PianoLabelMode>('note');

  // Estado Tab 1: Acordes
  const [chordQuality, setChordQuality] = useState<PianoChordQuality>('maj7');
  const [chordInversion, setChordInversion] = useState<PianoInversion>(0);
  const [chordVoicing, setChordVoicing] = useState<PianoVoicingType>('closed');
  const [includeLeftHand, setIncludeLeftHand] = useState<boolean>(true);

  // Estado Tab 2: Escalas
  const [scaleKey, setScaleKey] = useState<PianoScaleKey>('major');
  const [isPlayingScale, setIsPlayingScale] = useState<boolean>(false);
  const [playingScaleMidi, setPlayingScaleMidi] = useState<number | null>(null);
  const scalePlaybackTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Estado Tab 3: Progresiones (compartidas con /fretboard)
  const [selectedProgressionId, setSelectedProgressionId] = useState<string>('ii_v_i');
  const [progressionPlaying, setProgressionPlaying] = useState<boolean>(false);
  const [currentProgressionStepIndex, setCurrentProgressionStepIndex] = useState<number>(0);
  const [bpm, setBpm] = useState<number>(85);
  const [customProgressions, setCustomProgressions] = useState<ProgressionDef[]>([]);
  const [stepConfigsMap, setStepConfigsMap] = useState<Record<string, PianoProgressionStepConfig>>({});
  const [previewBorrowedChord, setPreviewBorrowedChord] = useState<BorrowedChordInfo | null>(null);
  const [borrowedPreviewConfig, setBorrowedPreviewConfig] = useState<PianoProgressionStepConfig>({});
  const [isCreateProgModalOpen, setIsCreateProgModalOpen] = useState<boolean>(false);
  const [editingProgression, setEditingProgression] = useState<ProgressionDef | null>(null);
  const [progressionToast, setProgressionToast] = useState<string | null>(null);

  // Estado Edición Manual de Teclas
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [customKeyEdits, setCustomKeyEdits] = useState<CustomKeyEditsMap>({});

  // Acordeón teórico para Acordes / Escalas
  const [isTheoryExpanded, setIsTheoryExpanded] = useState<boolean>(false);

  // Refs de hidratación y guardado
  const hasHydratedLastStateRef = useRef(false);
  const hasHydratedStepConfigsRef = useRef(false);
  const hasHydratedKeyEditsRef = useRef(false);
  const hasHydratedCustomProgsRef = useRef(false);
  const pendingSavedProgIdRef = useRef<string | null>(null);
  const pendingSavedStepIdxRef = useRef<number | null>(null);
  const [hasLoadedCustomProgsFromServer, setHasLoadedCustomProgsFromServer] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDbSaveRef = useRef<{
    id: string;
    payload: {
      name: string;
      category: string;
      chords: ReturnType<typeof serializeProgressionStepsForStorage>;
    };
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);

  // Precargar muestras reales de piano y desbloquear audio en primer toque (iOS / Android)
  useEffect(() => {
    pianoPreviewSynth.preloadSamples();
    const handleFirstUnlock = () => {
      pianoPreviewSynth.unlockAudio();
      window.removeEventListener('pointerdown', handleFirstUnlock);
      window.removeEventListener('keydown', handleFirstUnlock);
    };
    window.addEventListener('pointerdown', handleFirstUnlock, { passive: true });
    window.addEventListener('keydown', handleFirstUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstUnlock);
      window.removeEventListener('keydown', handleFirstUnlock);
    };
  }, []);

  // Web MIDI en tiempo real conectado al sampler acústico
  const { midiState, activeNotes: midiPressedNotes } = useWebMidi(
    (midi, velocity) => {
      pianoPreviewSynth.unlockAudio();
      pianoPreviewSynth.playNote(midi, 2.0, Math.max(35, velocity));
    },
    (midi) => {
      pianoPreviewSynth.noteOff(midi);
    }
  );

  const cleanRootNote = useMemo(
    () =>
      resolveCleanKeyRoot(
        rootNote,
        studyMode === 'scales' ? PIANO_SCALES_CATALOG[scaleKey]?.spellingKey : 'major'
      ),
    [rootNote, studyMode, scaleKey]
  );

  // Hidratación de última sesión desde localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PIANO_LAST_STATE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') {
          if (s.activeTab === 'chords' || s.activeTab === 'scales' || s.activeTab === 'progressions') {
            setStudyMode(s.activeTab);
          }
          if (typeof s.selectedKey === 'string' && s.selectedKey.trim()) {
            setRootNote(s.selectedKey);
          }
          if (s.octaveRange === 2 || s.octaveRange === 3 || s.octaveRange === 4) {
            setOctaveRange(s.octaveRange);
          }
          if (s.labelMode === 'note' || s.labelMode === 'degree' || s.labelMode === 'finger') {
            setLabelMode(s.labelMode);
          }
          if (typeof s.chordQuality === 'string' && s.chordQuality in PIANO_CHORD_CATALOG) {
            setChordQuality(s.chordQuality as PianoChordQuality);
          }
          const inv = normalizePianoInversion(s.chordInversion);
          if (inv !== undefined) setChordInversion(inv);
          const voicing = normalizePianoVoicing(s.chordVoicing);
          if (voicing !== undefined) setChordVoicing(voicing);
          if (typeof s.includeLeftHand === 'boolean') {
            setIncludeLeftHand(s.includeLeftHand);
          }
          if (typeof s.scaleKey === 'string' && s.scaleKey in PIANO_SCALES_CATALOG) {
            setScaleKey(s.scaleKey as PianoScaleKey);
          }
          if (typeof s.selectedProgressionId === 'string' && s.selectedProgressionId.trim()) {
            pendingSavedProgIdRef.current = s.selectedProgressionId;
            setSelectedProgressionId(s.selectedProgressionId);
          }
          if (typeof s.selectedChordIndex === 'number' && s.selectedChordIndex >= 0) {
            pendingSavedStepIdxRef.current = s.selectedChordIndex;
            setCurrentProgressionStepIndex(s.selectedChordIndex);
          }
          if (typeof s.bpm === 'number' && s.bpm >= 40 && s.bpm <= 220) {
            setBpm(s.bpm);
          }
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible
    } finally {
      hasHydratedLastStateRef.current = true;
    }
  }, []);

  // Persistencia automática de sesión activa
  useEffect(() => {
    if (!hasHydratedLastStateRef.current) return;
    try {
      window.localStorage.setItem(
        PIANO_LAST_STATE_KEY,
        JSON.stringify({
          activeTab: studyMode,
          selectedKey: rootNote,
          octaveRange,
          labelMode,
          chordQuality,
          chordInversion,
          chordVoicing,
          includeLeftHand,
          scaleKey,
          selectedProgressionId,
          selectedChordIndex: currentProgressionStepIndex,
          bpm,
        })
      );
    } catch {
      // Ignorar errores de cuota
    }
  }, [
    studyMode,
    rootNote,
    octaveRange,
    labelMode,
    chordQuality,
    chordInversion,
    chordVoicing,
    includeLeftHand,
    scaleKey,
    selectedProgressionId,
    currentProgressionStepIndex,
    bpm,
  ]);

  // Hidratación y persistencia de configuración por paso en progresiones
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PIANO_STEP_CONFIGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const sanitized: Record<string, PianoProgressionStepConfig> = {};
          Object.entries(parsed).forEach(([key, val]) => {
            const cfg = extractPianoStepConfig(val);
            if (Object.keys(cfg).length > 0) sanitized[key] = cfg;
          });
          setStepConfigsMap(sanitized);
        }
      }
    } catch {
      // Ignorar
    } finally {
      hasHydratedStepConfigsRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedStepConfigsRef.current) return;
    try {
      window.localStorage.setItem(PIANO_STEP_CONFIGS_KEY, JSON.stringify(stepConfigsMap));
    } catch {
      // Ignorar
    }
  }, [stepConfigsMap]);

  // Hidratación y persistencia de teclas editadas manualmente
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PIANO_KEY_EDITS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setCustomKeyEdits(parsed as CustomKeyEditsMap);
        }
      }
    } catch {
      // Ignorar
    } finally {
      hasHydratedKeyEditsRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedKeyEditsRef.current) return;
    try {
      window.localStorage.setItem(PIANO_KEY_EDITS_KEY, JSON.stringify(customKeyEdits));
    } catch {
      // Ignorar
    }
  }, [customKeyEdits]);

  const showToast = useCallback((message: string) => {
    setProgressionToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setProgressionToast(null), 2200);
  }, []);

  // Limpiar reproducción de escala al cambiar de pestaña/escala o desmontar
  const stopScalePlayback = useCallback(() => {
    scalePlaybackTimersRef.current.forEach((t) => clearTimeout(t));
    scalePlaybackTimersRef.current = [];
    pianoPreviewSynth.releaseAll();
    setIsPlayingScale(false);
    setPlayingScaleMidi(null);
  }, []);

  useEffect(() => {
    stopScalePlayback();
  }, [studyMode, scaleKey, cleanRootNote, octaveRange, stopScalePlayback]);

  // Guardado con debounce hacia PostgreSQL para escalas asignadas en progresiones custom
  const flushPendingDbSave = useCallback(() => {
    const pending = pendingDbSaveRef.current;
    if (!pending) return;
    if (pending.timer) clearTimeout(pending.timer);
    pendingDbSaveRef.current = null;
    fetch(`/api/progressions/${encodeURIComponent(pending.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pending.payload),
      keepalive: true,
    }).catch((err) => console.warn('Error auto-guardando progresión en BD:', err));
  }, []);

  const scheduleSaveCustomProgressionToDb = useCallback(
    (prog: ProgressionDef) => {
      if (prog.id.startsWith('custom_')) return;
      const payload = {
        name: prog.name.replace(/^★\s*/, ''),
        category: prog.genre || 'Personalizada',
        chords: serializeProgressionStepsForStorage(prog.steps),
      };
      const existing = pendingDbSaveRef.current;
      if (existing && existing.id !== prog.id) {
        flushPendingDbSave();
      } else if (existing?.timer) {
        clearTimeout(existing.timer);
      }
      const timer = setTimeout(() => {
        if (pendingDbSaveRef.current?.id === prog.id) flushPendingDbSave();
      }, 250);
      pendingDbSaveRef.current = { id: prog.id, payload, timer };
    },
    [flushPendingDbSave]
  );

  useEffect(() => {
    const onBeforeUnload = () => flushPendingDbSave();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      flushPendingDbSave();
      stopScalePlayback();
      pianoPreviewSynth.releaseAll();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [flushPendingDbSave, stopScalePlayback]);

  // Cargar progresiones personalizadas compartidas (PostgreSQL + localStorage)
  useEffect(() => {
    let isCancelled = false;

    const loadLocalFallback = () => {
      try {
        const cached = window.localStorage.getItem(CUSTOM_PROGS_CACHE_KEY);
        if (!cached) return [];
        const parsed = JSON.parse(cached);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((item) => item && item.name && Array.isArray(item.chordsJson) && item.chordsJson.length > 0)
          .map((item) => convertCustomProgressionToDef(item));
      } catch {
        return [];
      }
    };

    const localInitial = loadLocalFallback();
    if (localInitial.length > 0) {
      setCustomProgressions(localInitial);
    }

    fetch('/api/progressions')
      .then((res) => (res.ok ? res.json() : null))
      .then((list) => {
        if (isCancelled) return;
        if (Array.isArray(list)) {
          const converted = list
            .filter((item) => item && item.name && Array.isArray(item.chordsJson) && item.chordsJson.length > 0)
            .map((item) => convertCustomProgressionToDef(item));
          const localOnly = localInitial.filter(
            (lp) => lp.id.startsWith('custom_') && !converted.some((cp) => cp.id === lp.id)
          );
          setCustomProgressions([...localOnly, ...converted]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!isCancelled) {
          hasHydratedCustomProgsRef.current = true;
          setHasLoadedCustomProgsFromServer(true);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hasHydratedCustomProgsRef.current) return;
    try {
      const serialized = customProgressions.map((p) => ({
        id: p.id,
        name: p.name.replace(/^★\s*/, ''),
        category: p.genre || 'Personalizada',
        chordsJson: serializeProgressionStepsForStorage(p.steps),
      }));
      window.localStorage.setItem(CUSTOM_PROGS_CACHE_KEY, JSON.stringify(serialized));
    } catch {
      // Ignorar
    }
  }, [customProgressions]);

  const allProgressions = useMemo(() => {
    return [...customProgressions, ...PROGRESSIONS_CATALOG];
  }, [customProgressions]);

  useEffect(() => {
    if (!hasLoadedCustomProgsFromServer) return;
    const targetId = pendingSavedProgIdRef.current || selectedProgressionId;
    const found = allProgressions.find((p) => p.id === targetId);
    if (found) {
      if (pendingSavedProgIdRef.current) setSelectedProgressionId(found.id);
      if (pendingSavedStepIdxRef.current !== null) {
        const clampedIdx = Math.min(
          Math.max(0, pendingSavedStepIdxRef.current),
          Math.max(0, found.steps.length - 1)
        );
        setCurrentProgressionStepIndex(clampedIdx);
      }
      pendingSavedProgIdRef.current = null;
      pendingSavedStepIdxRef.current = null;
    } else if (pendingSavedProgIdRef.current) {
      pendingSavedProgIdRef.current = null;
      pendingSavedStepIdxRef.current = null;
      setSelectedProgressionId(allProgressions[0]?.id || 'ii_v_i');
      setCurrentProgressionStepIndex(0);
    }
  }, [hasLoadedCustomProgsFromServer, allProgressions, selectedProgressionId]);

  const activeProgression = useMemo(() => {
    return (
      allProgressions.find((p) => p.id === selectedProgressionId) ||
      allProgressions[0] ||
      PROGRESSIONS_CATALOG[0]
    );
  }, [allProgressions, selectedProgressionId]);

  const safeCurrentStepIndex = useMemo(() => {
    return Math.min(
      Math.max(0, currentProgressionStepIndex),
      Math.max(0, activeProgression.steps.length - 1)
    );
  }, [currentProgressionStepIndex, activeProgression.steps.length]);

  // Configuración independiente del paso activo de progresión
  const activeStepConfig = useMemo((): {
    scaleId: string;
    inversion: PianoInversion;
    voicing: PianoVoicingType;
    viewMode: 'chord_tones' | 'both';
    includeLeftHand: boolean;
  } => {
    if (previewBorrowedChord) {
      return {
        scaleId: normalizeScaleId(
          borrowedPreviewConfig.scaleId ?? previewBorrowedChord.suggestedResourceId
        ),
        inversion: borrowedPreviewConfig.inversion ?? 0,
        voicing: borrowedPreviewConfig.voicing ?? 'closed',
        viewMode: borrowedPreviewConfig.viewMode ?? 'both',
        includeLeftHand: borrowedPreviewConfig.includeLeftHand ?? true,
      };
    }

    const currentStep = activeProgression.steps[safeCurrentStepIndex];
    const override = stepConfigsMap[`${selectedProgressionId}_${safeCurrentStepIndex}`];
    const scaleId = normalizeScaleId(
      override?.scaleId ?? currentStep?.scaleId ?? currentStep?.assignedImprovResourceId
    );

    return {
      scaleId,
      inversion: override?.inversion ?? 0,
      voicing: override?.voicing ?? 'closed',
      viewMode: override?.viewMode ?? 'both',
      includeLeftHand: override?.includeLeftHand ?? true,
    };
  }, [
    previewBorrowedChord,
    borrowedPreviewConfig,
    activeProgression,
    safeCurrentStepIndex,
    stepConfigsMap,
    selectedProgressionId,
  ]);

  const activeProgStepScaleOverrides = useMemo(() => {
    const result: Record<number, string> = {};
    const prefix = `${selectedProgressionId}_`;
    Object.entries(stepConfigsMap).forEach(([key, cfg]) => {
      if (key.startsWith(prefix) && cfg.scaleId) {
        const idx = Number(key.slice(prefix.length));
        if (!Number.isNaN(idx)) result[idx] = cfg.scaleId;
      }
    });
    return result;
  }, [stepConfigsMap, selectedProgressionId]);

  const updateActiveStepConfig = useCallback(
    (patch: Partial<PianoProgressionStepConfig>, options?: { toast?: string }) => {
      const cleanPatch: PianoProgressionStepConfig = {};
      if ('scaleId' in patch && patch.scaleId !== undefined) {
        cleanPatch.scaleId = normalizeScaleId(patch.scaleId);
      }
      if ('inversion' in patch) {
        const inv = normalizePianoInversion(patch.inversion);
        if (inv !== undefined) cleanPatch.inversion = inv;
      }
      if ('voicing' in patch) {
        const v = normalizePianoVoicing(patch.voicing);
        if (v !== undefined) cleanPatch.voicing = v;
      }
      if (patch.viewMode === 'chord_tones' || patch.viewMode === 'both') {
        cleanPatch.viewMode = patch.viewMode;
      }
      if (typeof patch.includeLeftHand === 'boolean') {
        cleanPatch.includeLeftHand = patch.includeLeftHand;
      }

      if (previewBorrowedChord) {
        setBorrowedPreviewConfig((prev) => ({ ...prev, ...cleanPatch }));
        if (cleanPatch.scaleId !== undefined) {
          setPreviewBorrowedChord((prev) =>
            prev ? { ...prev, suggestedResourceId: cleanPatch.scaleId! } : null
          );
        }
        return;
      }

      const stepKey = `${selectedProgressionId}_${safeCurrentStepIndex}`;
      setStepConfigsMap((prev) => ({
        ...prev,
        [stepKey]: {
          ...(prev[stepKey] || {}),
          ...cleanPatch,
        },
      }));

      // Si cambia la escala y es una progresión personalizada ★, persistir también en customProgressions + BD
      const isCustomProg = Boolean(
        activeProgression.isCustom || activeProgression.name.startsWith('★')
      );
      if (isCustomProg && cleanPatch.scaleId !== undefined) {
        const updatedSteps = activeProgression.steps.map((s, idx) =>
          idx === safeCurrentStepIndex
            ? {
                ...s,
                scaleId: cleanPatch.scaleId,
                assignedImprovResourceId: cleanPatch.scaleId,
              }
            : s
        );
        const updatedProg: ProgressionDef = { ...activeProgression, steps: updatedSteps };
        setCustomProgressions((prev) =>
          prev.map((p) => (p.id === activeProgression.id ? updatedProg : p))
        );
        scheduleSaveCustomProgressionToDb(updatedProg);
        if (options?.toast) showToast(options.toast);
      }
    },
    [
      previewBorrowedChord,
      selectedProgressionId,
      safeCurrentStepIndex,
      activeProgression,
      scheduleSaveCustomProgressionToDb,
      showToast,
    ]
  );

  // Guía de improvisación actual para Progresiones
  const currentImprovGuide = useMemo(() => {
    const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
    const currentStep = previewBorrowedChord
      ? {
          roman: previewBorrowedChord.degreeDisplay,
          stepName: previewBorrowedChord.harmonicFunction,
          rootNote: previewBorrowedChord.rootNote,
          chordKey: previewBorrowedChord.chordKey,
          chordName: previewBorrowedChord.chordName,
          fullChordLabel: previewBorrowedChord.chordName,
          bars: 2,
          assignedImprovResourceId: previewBorrowedChord.suggestedResourceId,
        }
      : resolved[safeCurrentStepIndex] || resolved[0];

    if (!currentStep) return null;
    const baseGuide = getImprovisationGuide(
      cleanRootNote,
      currentStep.fullChordLabel,
      currentStep.roman
    );
    const customResource = findImprovResourceById(
      activeStepConfig.scaleId,
      currentStep.fullChordLabel || currentStep.roman
    );
    if (!customResource) return baseGuide;

    const safeRootIdx = getPitchClass(currentStep.rootNote);
    const customNotes = customResource.intervals.map((intervalItem) => {
      const sem = typeof intervalItem === 'number' ? intervalItem : intervalItem.semitones;
      const hint = typeof intervalItem === 'object' ? intervalItem.label : undefined;
      return getCleanNoteNameForTonality(
        (safeRootIdx + sem + 12) % 12,
        currentStep.rootNote,
        customResource.id,
        hint
      );
    });

    const resourceTitle = customResource.name || customResource.label || '';
    return {
      ...baseGuide,
      primaryMode: {
        ...baseGuide.primaryMode,
        name: `${currentStep.rootNote} ${resourceTitle}`,
        scaleNotes: customNotes,
        description: customResource.description,
      },
    };
  }, [
    activeProgression,
    cleanRootNote,
    safeCurrentStepIndex,
    previewBorrowedChord,
    activeStepConfig.scaleId,
  ]);

  // Tab 1: Construcción del Acorde de Piano
  const chordTabResult = useMemo(() => {
    return buildPianoChordNotes({
      rootNote: cleanRootNote,
      qualityOrChordKey: chordQuality,
      inversion: chordInversion,
      voicing: chordVoicing,
      includeLeftHand,
      octaveRange,
    });
  }, [cleanRootNote, chordQuality, chordInversion, chordVoicing, includeLeftHand, octaveRange]);

  // Tab 2: Construcción de la Escala de Piano
  const scaleTabResult = useMemo(() => {
    return buildPianoScaleNotes({
      rootNote: cleanRootNote,
      scaleKey,
      octaveRange,
    });
  }, [cleanRootNote, scaleKey, octaveRange]);

  // Tab 3: Construcción de Progresión + Escala por paso
  const progressionTabResult = useMemo(() => {
    const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
    const currentStep = previewBorrowedChord
      ? {
          roman: previewBorrowedChord.degreeDisplay,
          stepName: previewBorrowedChord.harmonicFunction,
          rootNote: previewBorrowedChord.rootNote,
          chordKey: previewBorrowedChord.chordKey,
          chordName: previewBorrowedChord.chordName,
          fullChordLabel: previewBorrowedChord.chordName,
          bars: 2,
        }
      : resolved[safeCurrentStepIndex] || resolved[0];

    if (!currentStep) {
      return { notes: [] as PianoKeyHighlight[], playMidis: [] as number[], activeRoot: cleanRootNote };
    }

    const cleanStepRoot = resolveCleanKeyRoot(currentStep.rootNote);
    const guide = getImprovisationGuide(cleanRootNote, currentStep.fullChordLabel, currentStep.roman);
    const customResource = findImprovResourceById(
      activeStepConfig.scaleId,
      currentStep.fullChordLabel || currentStep.roman
    );

    const safeRootIdx = getPitchClass(cleanStepRoot);
    const chordNoteMap = new Map<number, { interval: string; role: NoteRole }>();

    if (customResource && customResource.type === 'arpeggio') {
      customResource.intervals.forEach((item) => {
        const sem = typeof item === 'number' ? item : item.semitones;
        const pitch = (safeRootIdx + sem + 12) % 12;
        const meta = SEMITONE_INTERVAL_LABELS[((sem % 12) + 12) % 12] || { label: '', role: 'other' };
        const label = typeof item === 'object' && item.label ? item.label : meta.label;
        chordNoteMap.set(pitch, { interval: label, role: meta.role });
      });
    } else {
      const chordNotes = getChordNoteList(cleanStepRoot, currentStep.chordKey);
      chordNotes.forEach((cn) => {
        chordNoteMap.set(getPitchClass(cn.note), {
          interval: cn.interval.label === 'R' ? '1' : cn.interval.label,
          role: cn.interval.role,
        });
      });
    }

    const scaleNoteMap = new Map<number, { interval: string; role: NoteRole }>();
    let scaleSemitones: number[] = [];

    if (customResource && customResource.type !== 'arpeggio') {
      scaleSemitones = customResource.intervals.map((i) =>
        typeof i === 'number' ? i : i.semitones
      );
      customResource.intervals.forEach((item) => {
        const sem = typeof item === 'number' ? item : item.semitones;
        const pitch = (safeRootIdx + sem + 12) % 12;
        const meta = SEMITONE_INTERVAL_LABELS[((sem % 12) + 12) % 12] || { label: '', role: 'other' };
        const label = typeof item === 'object' && item.label ? item.label : meta.label;
        scaleNoteMap.set(pitch, { interval: label, role: meta.role });
      });

      for (const pitch of Array.from(chordNoteMap.keys())) {
        if (!scaleNoteMap.has(pitch)) chordNoteMap.delete(pitch);
      }
    } else {
      const scaleList = getScaleNoteList(cleanStepRoot, guide.primaryMode.scaleKey);
      scaleSemitones = scaleList.map((sn) => sn.interval.semitones);
      scaleList.forEach((sn) => {
        scaleNoteMap.set(getPitchClass(sn.note), {
          interval: sn.interval.label === 'R' ? '1' : sn.interval.label,
          role: sn.interval.role,
        });
      });
    }

    const activeSpellingMode = customResource ? customResource.id : guide.primaryMode.scaleKey;
    const built = buildPianoProgressionNotes({
      chordRoot: cleanStepRoot,
      chordKey: currentStep.chordKey,
      scaleSemitones,
      scaleNoteMap,
      chordNoteMap,
      activeSpellingMode,
      inversion: activeStepConfig.inversion,
      voicing: activeStepConfig.voicing,
      viewMode: activeStepConfig.viewMode,
      includeLeftHand: activeStepConfig.includeLeftHand,
      octaveRange,
      isArpeggioResource: Boolean(customResource && customResource.type === 'arpeggio'),
    });

    return { ...built, activeRoot: cleanStepRoot };
  }, [
    activeProgression,
    cleanRootNote,
    safeCurrentStepIndex,
    previewBorrowedChord,
    activeStepConfig,
    octaveRange,
  ]);

  // Clave de contexto para edición manual de teclas
  const editContextKey = useMemo(() => {
    if (studyMode === 'chords') {
      return `chords_${cleanRootNote}_${chordQuality}_${chordInversion}_${chordVoicing}_${includeLeftHand}_${octaveRange}`;
    }
    if (studyMode === 'scales') {
      return `scales_${cleanRootNote}_${scaleKey}_${octaveRange}`;
    }
    const stepKey = previewBorrowedChord
      ? `borrowed_${previewBorrowedChord.id}`
      : `${selectedProgressionId}_${safeCurrentStepIndex}`;
    return `prog_${stepKey}_${cleanRootNote}_${activeStepConfig.scaleId}_${activeStepConfig.inversion}_${activeStepConfig.voicing}_${octaveRange}`;
  }, [
    studyMode,
    cleanRootNote,
    chordQuality,
    chordInversion,
    chordVoicing,
    includeLeftHand,
    octaveRange,
    scaleKey,
    previewBorrowedChord,
    selectedProgressionId,
    safeCurrentStepIndex,
    activeStepConfig,
  ]);

  const baseKeyboardNotes: PianoKeyHighlight[] = useMemo(() => {
    if (studyMode === 'chords') return chordTabResult.notes;
    if (studyMode === 'scales') return scaleTabResult.notes;
    return progressionTabResult.notes;
  }, [studyMode, chordTabResult.notes, scaleTabResult.notes, progressionTabResult.notes]);

  const activeKeyboardRoot =
    studyMode === 'progressions' ? progressionTabResult.activeRoot : cleanRootNote;

  // Aplicar ediciones manuales (encender, Nota Diana dorada, apagar)
  const effectiveKeyboardNotes = useMemo(() => {
    const contextEdits = customKeyEdits[editContextKey];
    if (!contextEdits || Object.keys(contextEdits).length === 0) {
      return baseKeyboardNotes;
    }

    const rootPitch = getPitchClass(activeKeyboardRoot);
    const byMidi = new Map<number, PianoKeyHighlight>();

    baseKeyboardNotes.forEach((n) => {
      const action = contextEdits[n.midi];
      if (action === 'hidden') return;
      if (action === 'diana') {
        byMidi.set(n.midi, {
          ...n,
          isTargetTone: true,
          isChordTone: !n.isRoot,
          isScaleTone: false,
        });
      } else {
        byMidi.set(n.midi, n);
      }
    });

    Object.entries(contextEdits).forEach(([midiStr, action]) => {
      if (action === 'hidden') return;
      const midi = Number(midiStr);
      if (Number.isNaN(midi) || byMidi.has(midi)) return;

      const bounds = PIANO_RANGE_BOUNDS[octaveRange];
      if (midi < bounds.startMidi || midi > bounds.endMidi) return;

      const pitch = ((midi % 12) + 12) % 12;
      const relSem = ((pitch - rootPitch) % 12 + 12) % 12;
      const meta = SEMITONE_INTERVAL_LABELS[relSem] || { label: `${relSem}`, role: 'other' as NoteRole };
      const isRoot = pitch === rootPitch;
      const noteName = isRoot
        ? resolveCleanKeyRoot(activeKeyboardRoot)
        : getCleanNoteNameForTonality(pitch, activeKeyboardRoot, undefined, meta.label);

      byMidi.set(midi, {
        midi,
        note: noteName,
        interval: meta.label,
        role: meta.role,
        isRoot,
        isTargetTone: action === 'diana' || isRoot,
        isChordTone: action === 'diana' && !isRoot,
        isScaleTone: action === 'added' && !isRoot,
        hand: midi < 60 && octaveRange === 4 ? 'left' : 'right',
      });
    });

    return Array.from(byMidi.values()).sort((a, b) => a.midi - b.midi);
  }, [baseKeyboardNotes, customKeyEdits, editContextKey, activeKeyboardRoot, octaveRange]);

  const hasCustomEditsForContext = useMemo(() => {
    const edits = customKeyEdits[editContextKey];
    return Boolean(edits && Object.keys(edits).length > 0);
  }, [customKeyEdits, editContextKey]);

  const handleEditKeyToggle = useCallback(
    (midi: number) => {
      const currentlyInBase = baseKeyboardNotes.some((n) => n.midi === midi);
      setCustomKeyEdits((prev) => {
        const ctxEdits = { ...(prev[editContextKey] || {}) };
        const currentAction = ctxEdits[midi];

        if (!currentlyInBase) {
          if (!currentAction) ctxEdits[midi] = 'added';
          else if (currentAction === 'added') ctxEdits[midi] = 'diana';
          else delete ctxEdits[midi];
        } else {
          const baseNote = baseKeyboardNotes.find((n) => n.midi === midi);
          const alreadyTarget = Boolean(baseNote?.isTargetTone);
          if (!currentAction) {
            ctxEdits[midi] = alreadyTarget ? 'hidden' : 'diana';
          } else if (currentAction === 'diana') {
            ctxEdits[midi] = 'hidden';
          } else {
            delete ctxEdits[midi];
          }
        }

        const next = { ...prev };
        if (Object.keys(ctxEdits).length === 0) delete next[editContextKey];
        else next[editContextKey] = ctxEdits;
        return next;
      });
    },
    [baseKeyboardNotes, editContextKey]
  );

  const handleResetCustomEdits = useCallback(() => {
    setCustomKeyEdits((prev) => {
      if (!(editContextKey in prev)) return prev;
      const next = { ...prev };
      delete next[editContextKey];
      return next;
    });
  }, [editContextKey]);

  // Reproducción de Audio Acústico Real en Piano (Acorde con strum humano, Arpegio, Escala)
  const playMidisAsChord = useCallback((midis: number[], durationSec: number = 2.2) => {
    if (midis.length === 0) return;
    pianoPreviewSynth.unlockAudio();
    pianoPreviewSynth.releaseAll();
    pianoPreviewSynth.playChord(midis, durationSec, 88, undefined, 20, true);
  }, []);

  const playMidisAsArpeggio = useCallback((midis: number[]) => {
    if (midis.length === 0) return;
    pianoPreviewSynth.unlockAudio();
    pianoPreviewSynth.releaseAll();
    pianoPreviewSynth.playArpeggio(midis, 0.14, 88, 1.6);
  }, []);

  const handlePlayScaleAscDesc = useCallback(() => {
    stopScalePlayback();
    pianoPreviewSynth.unlockAudio();
    const asc = scaleTabResult.orderedPlayMidis;
    if (asc.length === 0) return;
    const sequence = [...asc, ...asc.slice(0, -1).reverse()];
    const stepMs = 260;

    setIsPlayingScale(true);
    const timers: ReturnType<typeof setTimeout>[] = [];

    sequence.forEach((midi, idx) => {
      const t = setTimeout(() => {
        pianoPreviewSynth.playNote(midi, 0.48, 86, undefined, true);
        setPlayingScaleMidi(midi);
      }, idx * stepMs);
      timers.push(t);
    });

    const endTimer = setTimeout(() => {
      setIsPlayingScale(false);
      setPlayingScaleMidi(null);
    }, sequence.length * stepMs + 220);
    timers.push(endTimer);

    scalePlaybackTimersRef.current = timers;
  }, [scaleTabResult.orderedPlayMidis, stopScalePlayback]);

  // Secuenciador ▶ PLAY de Progresiones con audio acústico real de piano
  const playProgressionStepChord = useCallback(
    (prog: ProgressionDef, stepIdx: number) => {
      const resolved = resolveProgressionChords(prog, cleanRootNote);
      const step = resolved[stepIdx] || resolved[0];
      if (!step) return;
      const override = stepConfigsMap[`${prog.id}_${stepIdx}`];
      const chordBuilt = buildPianoChordNotes({
        rootNote: step.rootNote,
        qualityOrChordKey: step.chordKey,
        inversion: override?.inversion ?? 0,
        voicing: override?.voicing ?? 'closed',
        includeLeftHand: override?.includeLeftHand ?? true,
        octaveRange,
      });
      const barDurationSec = (60 / bpm) * 4;
      playMidisAsChord(
        chordBuilt.notes.map((n) => n.midi),
        Math.max(0.8, barDurationSec * 0.92)
      );
    },
    [cleanRootNote, stepConfigsMap, octaveRange, bpm, playMidisAsChord]
  );

  const advanceProgressionStep = useCallback(() => {
    const prog = activeProgression;
    setCurrentProgressionStepIndex((prev) => {
      const nextIdx = (prev + 1) % prog.steps.length;
      playProgressionStepChord(prog, nextIdx);
      return nextIdx;
    });
  }, [activeProgression, playProgressionStepChord]);

  const prevProgressionStep = useCallback(() => {
    const prog = activeProgression;
    setCurrentProgressionStepIndex((prev) => {
      const nextIdx = (prev - 1 + prog.steps.length) % prog.steps.length;
      playProgressionStepChord(prog, nextIdx);
      return nextIdx;
    });
  }, [activeProgression, playProgressionStepChord]);

  useEffect(() => {
    if (!progressionPlaying || studyMode !== 'progressions') return;
    const barDurationMs = (60 / bpm) * 4 * 1000;
    const timer = setInterval(() => {
      advanceProgressionStep();
    }, barDurationMs);
    return () => clearInterval(timer);
  }, [progressionPlaying, studyMode, bpm, advanceProgressionStep]);

  // Manejadores de CRUD Progresiones e Intercambio Modal
  const handleDeleteProgression = useCallback(
    async (prog: ProgressionDef) => {
      const cleanName = prog.name.replace(/^★\s*/, '');
      if (!window.confirm(`¿Eliminar la progresión "${cleanName}"?`)) return;

      setProgressionPlaying(false);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});

      if (pendingDbSaveRef.current?.id === prog.id) {
        if (pendingDbSaveRef.current.timer) clearTimeout(pendingDbSaveRef.current.timer);
        pendingDbSaveRef.current = null;
      }

      try {
        await fetch(`/api/progressions/${encodeURIComponent(prog.id)}`, { method: 'DELETE' });
      } catch (err) {
        console.warn('Error al eliminar progresión de BD:', err);
      }

      const prevIndex = allProgressions.findIndex((p) => p.id === prog.id);
      const remainingCustom = customProgressions.filter((p) => p.id !== prog.id);
      const nextAll = [...remainingCustom, ...PROGRESSIONS_CATALOG];
      const nextFallback =
        nextAll[Math.min(Math.max(prevIndex, 0), nextAll.length - 1)] || PROGRESSIONS_CATALOG[0];

      setStepConfigsMap((prev) => {
        const prefix = `${prog.id}_`;
        const next: Record<string, PianoProgressionStepConfig> = {};
        Object.entries(prev).forEach(([k, v]) => {
          if (!k.startsWith(prefix)) next[k] = v;
        });
        return next;
      });
      setCustomProgressions(remainingCustom);
      setSelectedProgressionId(nextFallback.id);
      setCurrentProgressionStepIndex(0);
    },
    [allProgressions, customProgressions]
  );

  const handleSelectBorrowedChord = useCallback(
    (chord: BorrowedChordInfo) => {
      const built = buildPianoChordNotes({
        rootNote: chord.rootNote,
        qualityOrChordKey: chord.chordKey,
        inversion: 0,
        voicing: 'closed',
        includeLeftHand: true,
        octaveRange,
      });
      playMidisAsChord(built.notes.map((n) => n.midi));
      setBorrowedPreviewConfig({});
      setPreviewBorrowedChord(chord);
    },
    [octaveRange, playMidisAsChord]
  );

  const cloneProgressionWithStepConfigs = useCallback(
    (
      baseProg: ProgressionDef,
      updatedSteps: ProgressionDef['steps'],
      newStepIndexForConfig?: number,
      newConfig?: PianoProgressionStepConfig
    ) => {
      const isCustomAlready = Boolean(
        baseProg.isCustom || baseProg.id.startsWith('custom_') || baseProg.name.startsWith('★')
      );
      const updatedProgId = isCustomAlready ? baseProg.id : `custom_mod_${Date.now()}`;
      const updatedProgName = isCustomAlready
        ? baseProg.name
        : `★ ${baseProg.name.replace(/^★\s*/, '')} (Modificada)`;

      const updatedProg: ProgressionDef = {
        ...baseProg,
        id: updatedProgId,
        name: updatedProgName,
        steps: updatedSteps,
        isCustom: true,
      };

      setCustomProgressions((prev) => {
        const idx = prev.findIndex((p) => p.id === updatedProg.id);
        if (idx !== -1) {
          const next = [...prev];
          next[idx] = updatedProg;
          return next;
        }
        return [updatedProg, ...prev];
      });

      if (!isCustomAlready || newStepIndexForConfig !== undefined) {
        setStepConfigsMap((prev) => {
          const next = { ...prev };
          if (!isCustomAlready) {
            baseProg.steps.forEach((_, idx) => {
              const oldCfg = prev[`${baseProg.id}_${idx}`];
              if (oldCfg) next[`${updatedProgId}_${idx}`] = { ...oldCfg };
            });
          }
          if (newStepIndexForConfig !== undefined && newConfig && Object.keys(newConfig).length > 0) {
            next[`${updatedProgId}_${newStepIndexForConfig}`] = { ...newConfig };
          }
          return next;
        });
      }

      if (isCustomAlready && !updatedProg.id.startsWith('custom_')) {
        scheduleSaveCustomProgressionToDb(updatedProg);
      }

      return updatedProgId;
    },
    [scheduleSaveCustomProgressionToDb]
  );

  const handleAddBorrowedChordToProgression = useCallback(
    (chord: BorrowedChordInfo) => {
      const scaleId = normalizeScaleId(borrowedPreviewConfig.scaleId ?? chord.suggestedResourceId);
      const newStep = parseDegreeLabelToStep(chord.degreeLabel, 2, scaleId, true);
      const updatedSteps = [...activeProgression.steps, newStep];
      const targetIdx = updatedSteps.length - 1;
      const updatedProgId = cloneProgressionWithStepConfigs(
        activeProgression,
        updatedSteps,
        targetIdx,
        { ...borrowedPreviewConfig, scaleId }
      );
      setSelectedProgressionId(updatedProgId);
      setCurrentProgressionStepIndex(targetIdx);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});
      showToast('Acorde prestado guardado en la progresión');
    },
    [activeProgression, borrowedPreviewConfig, cloneProgressionWithStepConfigs, showToast]
  );

  const handleReplaceCurrentProgressionChord = useCallback(
    (chord: BorrowedChordInfo) => {
      const scaleId = normalizeScaleId(borrowedPreviewConfig.scaleId ?? chord.suggestedResourceId);
      const newStep = parseDegreeLabelToStep(chord.degreeLabel, 2, scaleId, true);
      const updatedSteps = [...activeProgression.steps];
      updatedSteps[safeCurrentStepIndex] = newStep;
      const updatedProgId = cloneProgressionWithStepConfigs(
        activeProgression,
        updatedSteps,
        safeCurrentStepIndex,
        { ...borrowedPreviewConfig, scaleId }
      );
      setSelectedProgressionId(updatedProgId);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});
      showToast('Acorde prestado guardado en la progresión');
    },
    [
      activeProgression,
      borrowedPreviewConfig,
      cloneProgressionWithStepConfigs,
      safeCurrentStepIndex,
      showToast,
    ]
  );

  const handleRemoveProgressionStep = useCallback(
    (stepIndex: number) => {
      if (activeProgression.steps.length <= 1) return;
      const updatedSteps = activeProgression.steps.filter((_, i) => i !== stepIndex);
      const updatedProgId = cloneProgressionWithStepConfigs(activeProgression, updatedSteps);

      // Reindexar stepConfigsMap tras eliminar el paso
      setStepConfigsMap((prev) => {
        const prefix = `${updatedProgId}_`;
        const next: Record<string, PianoProgressionStepConfig> = {};
        Object.entries(prev).forEach(([k, v]) => {
          if (!k.startsWith(prefix)) {
            next[k] = v;
            return;
          }
          const idx = Number(k.slice(prefix.length));
          if (Number.isNaN(idx) || idx === stepIndex) return;
          const newIdx = idx > stepIndex ? idx - 1 : idx;
          next[`${prefix}${newIdx}`] = v;
        });
        return next;
      });

      if (stepIndex < currentProgressionStepIndex) {
        setCurrentProgressionStepIndex((prev) => Math.max(0, prev - 1));
      } else if (stepIndex === currentProgressionStepIndex) {
        setCurrentProgressionStepIndex(
          Math.max(0, Math.min(stepIndex - 1, updatedSteps.length - 1))
        );
      } else if (currentProgressionStepIndex >= updatedSteps.length) {
        setCurrentProgressionStepIndex(updatedSteps.length - 1);
      }

      setSelectedProgressionId(updatedProgId);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});
      showToast('Acorde eliminado de la progresión');
    },
    [activeProgression, cloneProgressionWithStepConfigs, currentProgressionStepIndex, showToast]
  );

  const currentResolvedStepInfo = useMemo(() => {
    const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
    const cur = resolved[safeCurrentStepIndex];
    if (!cur) return null;
    return {
      index: safeCurrentStepIndex,
      chordName: cur.fullChordLabel,
      degreeLabel: cur.roman,
      isBorrowed: Boolean(cur.isBorrowed),
    };
  }, [activeProgression, cleanRootNote, safeCurrentStepIndex]);

  const matchingBorrowedStepIndex = useMemo(() => {
    if (!previewBorrowedChord) return -1;
    const norm = (d: string) => d.trim().replace(/^b/, '♭').toLowerCase();
    const target = norm(previewBorrowedChord.degreeLabel);
    const currentStep = activeProgression.steps[safeCurrentStepIndex];
    if (currentStep && norm(currentStep.roman) === target) return safeCurrentStepIndex;
    for (let i = activeProgression.steps.length - 1; i >= 0; i--) {
      if (norm(activeProgression.steps[i].roman) === target) return i;
    }
    return -1;
  }, [previewBorrowedChord, activeProgression, safeCurrentStepIndex]);

  const keyboardBadgeText = useMemo(() => {
    if (studyMode === 'chords') {
      const invShort = PIANO_INVERSIONS.find((i) => i.id === chordInversion)?.shortLabel || 'Fund.';
      const voicShort = PIANO_VOICINGS.find((v) => v.id === chordVoicing)?.shortLabel || 'Cerrado';
      return `${chordTabResult.chordSymbol} • ${invShort} • ${voicShort}`;
    }
    if (studyMode === 'scales') {
      return scaleTabResult.scaleName;
    }
    if (previewBorrowedChord) {
      return `🔀 ${previewBorrowedChord.chordName} (${previewBorrowedChord.degreeDisplay}) • ${previewBorrowedChord.suggestedScaleName}`;
    }
    if (currentImprovGuide) {
      return `${currentImprovGuide.chordName} (${currentImprovGuide.degreeRoman}) • ${currentImprovGuide.primaryMode.name}`;
    }
    return `${cleanRootNote} ${activeProgression.name}`;
  }, [
    studyMode,
    chordInversion,
    chordVoicing,
    chordTabResult.chordSymbol,
    scaleTabResult.scaleName,
    previewBorrowedChord,
    currentImprovGuide,
    cleanRootNote,
    activeProgression.name,
  ]);

  const activeChordGuideNotes = chordTabResult.guideNotes;
  const currentChordVoicingSpec = PIANO_VOICINGS.find((v) => v.id === chordVoicing);
  const currentChordInversionSpec = PIANO_INVERSIONS.find((i) => i.id === chordInversion);
  const currentScaleSpec = PIANO_SCALES_CATALOG[scaleKey];

  return (
    <div className="w-full max-w-full overflow-x-hidden min-h-screen bg-[#e5e9f0] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col transition-colors duration-200">
      <main className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 pt-2 pb-4 sm:py-3 flex flex-col gap-2 min-w-0 flex-1">
        {/* Barra de Herramientas Compacta (Tonalidad, Progresión/Escala, Pestañas) */}
        <PianoHarmonyToolbar
          studyMode={studyMode}
          onStudyModeChange={(mode) => {
            setProgressionPlaying(false);
            pianoPreviewSynth.releaseAll();
            setStudyMode(mode);
          }}
          rootNote={cleanRootNote}
          onRootNoteChange={(note) => {
            setRootNote(note);
          }}
          scaleKey={scaleKey}
          onScaleKeyChange={setScaleKey}
          progressionsList={allProgressions}
          selectedProgressionId={selectedProgressionId}
          onProgressionIdChange={(id) => {
            setPreviewBorrowedChord(null);
            setBorrowedPreviewConfig({});
            setSelectedProgressionId(id);
            setCurrentProgressionStepIndex(0);
          }}
          progressionPlaying={progressionPlaying}
          onToggleProgressionPlay={() => {
            setPreviewBorrowedChord(null);
            setBorrowedPreviewConfig({});
            setProgressionPlaying((prev) => {
              const next = !prev;
              if (next) playProgressionStepChord(activeProgression, safeCurrentStepIndex);
              else pianoPreviewSynth.releaseAll();
              return next;
            });
          }}
          onNextProgressionStep={() => {
            setPreviewBorrowedChord(null);
            setBorrowedPreviewConfig({});
            advanceProgressionStep();
          }}
          onPrevProgressionStep={() => {
            setPreviewBorrowedChord(null);
            setBorrowedPreviewConfig({});
            prevProgressionStep();
          }}
          onSelectProgressionStep={(idx) => {
            setPreviewBorrowedChord(null);
            setBorrowedPreviewConfig({});
            setCurrentProgressionStepIndex(idx);
            playProgressionStepChord(activeProgression, idx);
          }}
          currentProgressionStepIndex={safeCurrentStepIndex}
          bpm={bpm}
          onBpmChange={setBpm}
          onOpenCreateModal={() => {
            setEditingProgression(null);
            setIsCreateProgModalOpen(true);
          }}
          onEditProgression={(prog) => {
            setProgressionPlaying(false);
            setEditingProgression(prog);
            setIsCreateProgModalOpen(true);
          }}
          onDeleteProgression={handleDeleteProgression}
          onRemoveProgressionStep={handleRemoveProgressionStep}
          stepScaleOverrides={activeProgStepScaleOverrides}
        />

        {/* Panel Contextual Pestaña 1: Acordes para Piano (Calidad, Inversión, Voicing, MI Bajo) */}
        {studyMode === 'chords' && (
          <div className="w-full p-2.5 sm:p-3 bg-slate-900/95 border border-cyan-900/40 rounded-2xl flex flex-col gap-2 shadow-md select-none">
            {/* Fila Calidad */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <span className="text-[10px] font-mono text-slate-400 uppercase font-bold shrink-0">
                Calidad:
              </span>
              {PIANO_CHORD_QUALITY_LIST.map((q) => {
                const active = chordQuality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setChordQuality(q.id);
                      const nextBuilt = buildPianoChordNotes({
                        rootNote: cleanRootNote,
                        qualityOrChordKey: q.id,
                        inversion: chordInversion,
                        voicing: chordVoicing,
                        includeLeftHand,
                        octaveRange,
                      });
                      playMidisAsChord(nextBuilt.notes.map((n) => n.midi));
                    }}
                    className={`shrink-0 px-2.5 py-1 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black shadow-sm'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-cyan-500/40 hover:text-white'
                    }`}
                  >
                    {q.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Fila Inversiones + Voicings + Mano Izquierda */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">
                  Inversión:
                </span>
                <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px]">
                  {PIANO_INVERSIONS.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => {
                        setChordInversion(inv.id);
                        const nextBuilt = buildPianoChordNotes({
                          rootNote: cleanRootNote,
                          qualityOrChordKey: chordQuality,
                          inversion: inv.id,
                          voicing: chordVoicing,
                          includeLeftHand,
                          octaveRange,
                        });
                        playMidisAsChord(nextBuilt.notes.map((n) => n.midi));
                      }}
                      className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                        chordInversion === inv.id
                          ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {inv.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">
                  Voicing:
                </span>
                <div className="inline-flex p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px]">
                  {PIANO_VOICINGS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setChordVoicing(v.id);
                        const nextBuilt = buildPianoChordNotes({
                          rootNote: cleanRootNote,
                          qualityOrChordKey: chordQuality,
                          inversion: chordInversion,
                          voicing: v.id,
                          includeLeftHand,
                          octaveRange,
                        });
                        playMidisAsChord(nextBuilt.notes.map((n) => n.midi));
                      }}
                      className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                        chordVoicing === v.id
                          ? 'bg-cyan-500 text-slate-950 font-black shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                      title={v.description}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIncludeLeftHand((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-xl border text-[11px] font-mono font-bold transition-all cursor-pointer ${
                    includeLeftHand
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                  title="Mostrar y sonar tónica grave en Mano Izquierda (MI) junto al voicing de Mano Derecha (MD)"
                >
                  MI Bajo {includeLeftHand ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Panel Contextual Pestaña 2: Escalas para Piano */}
        {studyMode === 'scales' && (
          <div className="w-full p-2.5 sm:p-3 bg-slate-900/95 border border-cyan-900/40 rounded-2xl flex flex-wrap items-center justify-between gap-2 shadow-md select-none">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-black text-white mr-1">
                {scaleTabResult.scaleName}
              </span>
              {scaleTabResult.uniqueNotes.map((n, idx) => (
                <span
                  key={`${n.note}_${idx}`}
                  className={`px-2 py-0.5 rounded-lg border text-[11px] font-mono font-bold ${
                    n.isRoot
                      ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                      : 'bg-slate-950 text-cyan-300 border-slate-800'
                  }`}
                >
                  {n.note} <span className="opacity-75">({n.interval})</span>
                </span>
              ))}
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Cambia a etiqueta <strong className="text-amber-300">Dedo (1–5)</strong> arriba para estudiar la digitación estándar.
            </span>
          </div>
        )}

        {/* Panel Contextual Pestaña 3: Progresiones + Intercambio Modal */}
        {studyMode === 'progressions' && (
          <PianoProgressionPanel
            currentChord={currentImprovGuide}
            viewMode={activeStepConfig.viewMode}
            onViewModeChange={(vm) => updateActiveStepConfig({ viewMode: vm })}
            selectedResourceId={activeStepConfig.scaleId}
            onResourceIdChange={(resId) =>
              updateActiveStepConfig(
                { scaleId: normalizeScaleId(resId) },
                {
                  toast:
                    (activeProgression.isCustom || activeProgression.name.startsWith('★')) &&
                    !previewBorrowedChord
                      ? 'Escala guardada en la progresión'
                      : undefined,
                }
              )
            }
            inversion={activeStepConfig.inversion}
            onInversionChange={(inv) => {
              updateActiveStepConfig({ inversion: inv });
              const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
              const step = resolved[safeCurrentStepIndex];
              const targetRoot = previewBorrowedChord?.rootNote || step?.rootNote || cleanRootNote;
              const targetKey = previewBorrowedChord?.chordKey || step?.chordKey || 'major';
              const built = buildPianoChordNotes({
                rootNote: targetRoot,
                qualityOrChordKey: targetKey,
                inversion: inv,
                voicing: activeStepConfig.voicing,
                includeLeftHand: activeStepConfig.includeLeftHand,
                octaveRange,
              });
              playMidisAsChord(built.notes.map((n) => n.midi));
            }}
            voicing={activeStepConfig.voicing}
            onVoicingChange={(v) => {
              updateActiveStepConfig({ voicing: v });
              const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
              const step = resolved[safeCurrentStepIndex];
              const targetRoot = previewBorrowedChord?.rootNote || step?.rootNote || cleanRootNote;
              const targetKey = previewBorrowedChord?.chordKey || step?.chordKey || 'major';
              const built = buildPianoChordNotes({
                rootNote: targetRoot,
                qualityOrChordKey: targetKey,
                inversion: activeStepConfig.inversion,
                voicing: v,
                includeLeftHand: activeStepConfig.includeLeftHand,
                octaveRange,
              });
              playMidisAsChord(built.notes.map((n) => n.midi));
            }}
            includeLeftHand={activeStepConfig.includeLeftHand}
            onToggleLeftHand={() =>
              updateActiveStepConfig({ includeLeftHand: !activeStepConfig.includeLeftHand })
            }
            tonalityRoot={cleanRootNote}
            activeBorrowedChordId={previewBorrowedChord?.id}
            onSelectBorrowedChord={handleSelectBorrowedChord}
            onAddBorrowedChordToProgression={handleAddBorrowedChordToProgression}
            onReplaceCurrentProgressionChord={handleReplaceCurrentProgressionChord}
            currentProgressionStep={currentResolvedStepInfo}
            matchingBorrowedStepIndex={matchingBorrowedStepIndex}
            canRemoveProgressionStep={activeProgression.steps.length > 1}
            onRemoveProgressionStep={handleRemoveProgressionStep}
          />
        )}

        {/* Teclado Interactivo de Piano */}
        <PianoHarmonyKeyboard
          notes={effectiveKeyboardNotes}
          octaveRange={octaveRange}
          onOctaveRangeChange={setOctaveRange}
          labelMode={labelMode}
          onLabelModeChange={setLabelMode}
          midiPressedNotes={midiPressedNotes}
          isMidiConnected={midiState.isConnected}
          midiDeviceName={midiState.deviceName}
          playingMidi={playingScaleMidi}
          badgeText={keyboardBadgeText}
          isEditMode={isEditMode}
          onToggleEditMode={() => setIsEditMode((prev) => !prev)}
          onEditKeyToggle={handleEditKeyToggle}
          hasCustomEdits={hasCustomEditsForContext}
          onResetCustomEdits={handleResetCustomEdits}
          onPlayChord={
            studyMode === 'chords'
              ? () => playMidisAsChord(effectiveKeyboardNotes.map((n) => n.midi))
              : studyMode === 'progressions'
              ? () => playMidisAsChord(progressionTabResult.playMidis)
              : undefined
          }
          onPlayArpeggio={
            studyMode === 'chords'
              ? () => playMidisAsArpeggio(effectiveKeyboardNotes.map((n) => n.midi))
              : studyMode === 'progressions'
              ? () => playMidisAsArpeggio(progressionTabResult.playMidis)
              : undefined
          }
          onPlayScale={studyMode === 'scales' ? handlePlayScaleAscDesc : undefined}
          onStopScale={studyMode === 'scales' ? stopScalePlayback : undefined}
          isPlayingScale={isPlayingScale}
          scrollTriggerKey={
            studyMode === 'progressions'
              ? `piano_prog_${selectedProgressionId}_${safeCurrentStepIndex}_${previewBorrowedChord?.id || ''}`
              : `${studyMode}_${cleanRootNote}_${chordQuality}_${scaleKey}`
          }
        />

        {/* Análisis Armónico y Notas Guía */}
        {studyMode === 'progressions' ? (
          <ChordTheoryAccordion
            studyMode="progressions"
            instrument="guitar_6"
            rootNote={cleanRootNote}
            scaleKey="major"
            selectedProgressionId={selectedProgressionId}
            currentProgressionStepIndex={safeCurrentStepIndex}
            activeProgression={activeProgression}
            previewBorrowedChord={previewBorrowedChord}
            activeScaleName={currentImprovGuide?.primaryMode.name}
            activeScaleId={activeStepConfig.scaleId}
          />
        ) : (
          <div className="w-full max-w-full bg-white/95 dark:bg-slate-900/90 rounded-2xl border border-stone-200/90 dark:border-slate-800 shadow-sm overflow-hidden my-1 backdrop-blur-xl transition-all">
            <button
              type="button"
              onClick={() => setIsTheoryExpanded((prev) => !prev)}
              className="w-full flex items-center justify-between px-3.5 py-3 text-left hover:bg-stone-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 truncate">
                <BookOpen className="w-4 h-4 text-teal-700 dark:text-cyan-400 shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-stone-800 dark:text-slate-200">
                  {isTheoryExpanded ? '▴ Ocultar' : '▾ Ver'} Análisis Armónico y Notas Guía
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-800 dark:text-cyan-300 border border-teal-500/30 dark:border-cyan-500/30 shrink-0 font-bold">
                  {studyMode === 'chords' ? chordTabResult.chordSymbol : scaleTabResult.scaleName}
                </span>
              </div>
              {isTheoryExpanded ? (
                <ChevronUp className="w-4 h-4 text-teal-700 dark:text-cyan-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-stone-500 dark:text-slate-400 shrink-0" />
              )}
            </button>

            {isTheoryExpanded && (
              <div className="p-3 sm:p-5 pt-2 border-t border-stone-200/80 dark:border-slate-800/80 bg-stone-50/70 dark:bg-slate-950/40 grid grid-cols-1 md:grid-cols-3 gap-3">
                {studyMode === 'chords' ? (
                  <>
                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400 text-xs font-mono font-bold uppercase">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Acorde y Disposición</span>
                      </div>
                      <div className="text-lg font-black text-slate-900 dark:text-white">
                        {chordTabResult.chordSymbol}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {PIANO_CHORD_CATALOG[chordQuality].name} •{' '}
                        <strong className="text-amber-500">{currentChordInversionSpec?.label}</strong>
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        Voicing: <strong className="text-cyan-500">{currentChordVoicingSpec?.label}</strong>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs font-mono font-bold uppercase">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Notas Guía (Estructura)</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {activeChordGuideNotes.map((gn, idx) => (
                          <span
                            key={`${gn.note}_${idx}`}
                            className={`px-2 py-0.5 rounded-lg border text-xs font-mono font-bold ${
                              gn.role === 'root'
                                ? 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30'
                                : gn.role === 'third' || gn.role === 'seventh'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                : 'bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {gn.note} ({gn.interval})
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-bold uppercase">
                        <Award className="w-3.5 h-3.5" />
                        <span>Aplicación Pianística</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {currentChordVoicingSpec?.description} Mantén la conducción de voces moviendo el mínimo de dedos al cambiar de acorde.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="text-xs font-mono font-bold uppercase text-cyan-600 dark:text-cyan-400">
                        Modo / Escala
                      </div>
                      <div className="text-lg font-black text-slate-900 dark:text-white">
                        {scaleTabResult.scaleName}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {currentScaleSpec.category} • {scaleTabResult.uniqueNotes.length} notas
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="text-xs font-mono font-bold uppercase text-fuchsia-600 dark:text-fuchsia-400">
                        Grados e Intervalos
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {scaleTabResult.uniqueNotes.map((n, idx) => (
                          <span
                            key={`${n.note}_${idx}`}
                            className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold"
                          >
                            {n.note} ({n.interval})
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="text-xs font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400">
                        Color y Digitación
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {currentScaleSpec.description} Practica el paso de pulgar (dedo 1) con relajación de muñeca usando la vista Dedo.
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Modal Creador / Editor de Progresiones Compartido */}
        <CreateProgressionModal
          isOpen={isCreateProgModalOpen}
          editingProgression={editingProgression}
          onClose={() => {
            setIsCreateProgModalOpen(false);
            setEditingProgression(null);
          }}
          onCreated={(created) => {
            const def = convertCustomProgressionToDef(created);
            setCustomProgressions((prev) => [def, ...prev]);
            setSelectedProgressionId(def.id);
            setCurrentProgressionStepIndex(0);
          }}
          onUpdated={(updated) => {
            const def = convertCustomProgressionToDef(updated);
            setCustomProgressions((prev) => prev.map((p) => (p.id === def.id ? def : p)));
            setStepConfigsMap((prev) => {
              const prefix = `${def.id}_`;
              const next: Record<string, PianoProgressionStepConfig> = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (!k.startsWith(prefix)) next[k] = v;
              });
              return next;
            });
            setSelectedProgressionId(def.id);
            setCurrentProgressionStepIndex((prev) =>
              Math.min(prev, Math.max(0, def.steps.length - 1))
            );
            showToast('Progresión actualizada');
          }}
        />

        {progressionToast && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 border border-cyan-500/50 text-cyan-300 text-xs font-bold shadow-xl backdrop-blur-md pointer-events-none">
            💾 {progressionToast}
          </div>
        )}
      </main>
    </div>
  );
}
