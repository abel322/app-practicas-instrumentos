'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  InstrumentType,
  INSTRUMENTS,
  CHROMATIC_NOTES,
  ChromaticNote,
  ChordKey,
  ScaleKey,
  SCALES_CATALOG,
  CHORDS_CATALOG,
  getChordVoicings,
  getScaleNoteList,
  getChordNoteList,
  getFretNote,
  ChordVoicing,
  NoteRole,
  PROGRESSIONS_CATALOG,
  ProgressionDef,
  ProgressionFretboardSystem,
  ProgressionStepConfig,
  ProgressionStepViewMode,
  resolveProgressionChords,
  convertCustomProgressionToDef,
  parseDegreeLabelToStep,
  serializeProgressionStepsForStorage,
  extractProgressionStepConfig,
  normalizeProgressionSystem,
  normalizeProgressionViewMode,
  normalizeCagedBoxId,
  normalizeNpsPatternId,
  normalizeThreeToTwoPattern,
} from '@/lib/music-theory/fretboard';
import { getFretboardAudioEngine } from '@/lib/music-theory/fretboardAudio';
import { InteractiveFretboard, ActiveFretNote } from '@/components/fretboard/InteractiveFretboard';
import { FretboardToolbar, StudyMode } from '@/components/fretboard/FretboardToolbar';
import { ChordTheoryAccordion } from '@/components/fretboard/ChordTheoryAccordion';
import { BorrowedChordInfo } from '@/lib/music-theory/modalInterchange';
import {
  CagedChordVoicing,
  CAGED_BOX_DEFINITIONS,
  getCagedDiatonicChords,
  getCagedBoxFretRange,
  ChordExtensionFamily,
  TonalityMode,
  TONALITY_MODE_LABELS,
  getFormulasForTonalityAndFamily,
  getIntervalLabel,
  HARMONIC_FAMILIES_CONFIG,
} from '@/lib/music-theory/cagedHarmonics';
import {
  ChordTensionVariation,
  getVariationsForDegree,
  applyChordTensionVariation,
} from '@/lib/music-theory/chordVariationsCatalog';
import {
  resolveCleanKeyRoot,
  getCleanNoteNameForTonality,
  getPitchClass,
  getCleanDiatonicScaleNotes,
} from '@/lib/music/diatonicSpelling';
import { CagedHarmonicChordsView } from '@/components/fretboard/CagedHarmonicChordsView';
import { PositionMapBrackets } from '@/components/fretboard/PositionMapBrackets';
import {
  ScaleSystemType,
  NoteDisplayMode,
  calculateScaleSystemNotes,
  calculateFullNeckScaleNotes,
  getScalePositionZones,
  CAGED_BOXES,
  CAGED_BASE_BOXES,
  THREE_NPS_PATTERNS,
  THREE_NPS_BASE_PATTERNS,
  assignFingersToString,
  ThreeToTwoLayoutMode,
  getPentatonicBoxNotesByString,
} from '@/lib/music-theory/scaleSystems';
import {
  THREE_TO_TWO_PATTERNS,
  getThreeToTwoPattern,
} from '@/lib/music-theory/threeToTwoSystem';
import { ScaleSystemControls } from '@/components/fretboard/ScaleSystemControls';
import { ScalePatternExportBar } from '@/components/fretboard/ScalePatternExportBar';
import { getImprovisationGuide } from '@/lib/music-theory/progressionImprovisationCatalog';
import { ProgressionImprovPanel } from '@/components/fretboard/ProgressionImprovPanel';
import { findImprovResourceById, normalizeScaleId } from '@/lib/music-theory/chordImprovOptions';
import { CreateProgressionModal } from '@/components/fretboard/CreateProgressionModal';
import {
  getCustomScalePatternAction,
  saveScalePatternAction,
  resetScalePatternAction,
  ScaleNotePayload,
} from '@/app/actions/scalePatternActions';
import {
  ChordNotePayload,
} from '@/app/actions/chordVoicingActions';

export interface EditableNote {
  fret: number;
  finger: number;
  isRoot?: boolean;
  isStretch?: boolean;
}

const FRET_EDITS_STORAGE_KEY = 'fretboard_custom_neck_edits_v1';
const CUSTOM_PROGS_CACHE_KEY = 'fretboard_custom_progressions_v1';
const LAST_STATE_STORAGE_KEY = 'fretboard_last_state_v1';
const STEP_CONFIGS_STORAGE_KEY = 'fretboard_progression_step_configs_v1';
const CUSTOM_VOICINGS_STORAGE_KEY = 'fretboard_custom_voicings_v1';

function getVoicingKey(params: {
  instrument: string;
  key: string;
  mode: string;
  cagedZone: string;
  degreeIndex: number;
  family: string;
  tension: string | null;
}): string {
  const normInst =
    params.instrument === 'guitar_6'
      ? 'guitar_6c'
      : params.instrument === 'bass_4'
      ? 'bass_4c'
      : params.instrument === 'bass_5'
      ? 'bass_5c'
      : params.instrument;
  return `${normInst}|${params.key}|${params.mode}|${params.cagedZone}|${params.degreeIndex}|${params.family}|${params.tension || 'none'}`;
}
const FIVE_BOX_SCALE_IDS = new Set([
  'minor_pentatonic',
  'major_pentatonic',
  'minor_blues',
  'major_blues',
]);
type FretEditAction = 'added' | 'diana' | 'hidden';
type CustomFretEditsMap = Record<string, Record<string, FretEditAction>>;

const SEMITONE_INTERVAL_MAP: Record<number, { label: string; role: NoteRole }> = {
  0: { label: 'R', role: 'root' },
  1: { label: 'b2', role: 'other' },
  2: { label: '2', role: 'other' },
  3: { label: 'b3', role: 'third' },
  4: { label: '3', role: 'third' },
  5: { label: '4', role: 'other' },
  6: { label: 'b5', role: 'fifth' },
  7: { label: '5', role: 'fifth' },
  8: { label: 'b6', role: 'fifth' },
  9: { label: '6', role: 'seventh' },
  10: { label: 'b7', role: 'seventh' },
  11: { label: '7', role: 'seventh' },
};

export default function FretboardPage() {
  // Estado General
  const [studyMode, setStudyMode] = useState<StudyMode>('chords');
  const [instrument, setInstrument] = useState<InstrumentType>('guitar_6');
  const [keysByTab, setKeysByTab] = useState<{
    chords: string;
    scales: string;
    progressions: string;
  }>({
    chords: 'C',
    scales: 'C',
    progressions: 'G',
  });
  const rootNote = keysByTab[studyMode];
  const [displayMode, setDisplayMode] = useState<NoteDisplayMode>('notes');
  const [fretboardViewMode, setFretboardViewMode] = useState<'scroll' | 'fit'>('scroll');

  // Estado Modo 1: Laboratorio de Armonía Diatónica CAGED
  const [tonalityMode, setTonalityMode] = useState<TonalityMode>('ionian');
  const [activeCagedBoxId, setActiveCagedBoxId] = useState<number>(1);
  const [activeChordDegreeIndex, setActiveChordDegreeIndex] = useState<number>(0);
  const [activeExtensionFamily, setActiveExtensionFamily] = useState<ChordExtensionFamily>('triad');
  const [activeVariationId, setActiveVariationId] = useState<string | null>(null);

  // Estado Modo Editor Visual y Persistencia de Acordes en PostgreSQL + localStorage
  const [isChordEditorActive, setIsChordEditorActive] = useState<boolean>(false);
  const [customChordNotes, setCustomChordNotes] = useState<ChordNotePayload[] | null>(null);
  const [isSavingChordDb, setIsSavingChordDb] = useState<boolean>(false);
  const [customVoicingsMap, setCustomVoicingsMap] = useState<Record<string, ChordNotePayload[]>>({});
  const hasHydratedCustomVoicingsRef = useRef(false);

  // Estado Modo 2: Escalas y Sistema Dual (CAGED vs 3NPS)
  const [scaleKey, setScaleKey] = useState<ScaleKey>('major');
  const [scaleSystem, setScaleSystem] = useState<ScaleSystemType>('caged');
  const [activePatternId, setActivePatternId] = useState<number>(1);
  const [scaleViewMode, setScaleViewMode] = useState<'single_box' | 'full_neck_map'>('single_box');
  const [threeToTwoLayout, setThreeToTwoLayout] = useState<ThreeToTwoLayoutMode>('vertical');

  // Normalización Diatónica Limpia según Círculo de Quintas (independiente por pestaña)
  const cleanRootNote = useMemo(
    () =>
      resolveCleanKeyRoot(
        rootNote,
        studyMode === 'chords'
          ? tonalityMode
          : studyMode === 'scales'
          ? scaleKey
          : 'major'
      ),
    [rootNote, studyMode, tonalityMode, scaleKey]
  );
  const handleRootNoteChange = useCallback(
    (newRoot: string) => {
      const spellingContext =
        studyMode === 'chords'
          ? tonalityMode
          : studyMode === 'scales'
          ? scaleKey
          : 'major';
      const cleaned = resolveCleanKeyRoot(newRoot, spellingContext);
      setKeysByTab((prev) => ({
        ...prev,
        [studyMode]: cleaned,
      }));
      if (studyMode === 'chords') {
        setCustomChordNotes(null);
      }
    },
    [studyMode, tonalityMode, scaleKey]
  );

  // Estado de Persistencia en Base de Datos PostgreSQL
  const [customDbPattern, setCustomDbPattern] = useState<{
    minFret: number;
    maxFret: number;
    notesData: ScaleNotePayload[];
  } | null>(null);
  const [isCustomFromDb, setIsCustomFromDb] = useState<boolean>(false);
  const [isSavingDb, setIsSavingDb] = useState<boolean>(false);

  // Estado Modo Editor Visual de Escalas / Patrones
  const [isEditorActive, setIsEditorActive] = useState<boolean>(false);
  const [editingGrid, setEditingGrid] = useState<Record<number, EditableNote[]>>({});
  const [editorTouchMode, setEditorTouchMode] = useState<'cycle' | 'root'>('cycle');

  // Estado Modo 3: Progresiones e Improvisación en Tiempo Real
  const [selectedProgressionId, setSelectedProgressionId] = useState<string>('ii_v_i');
  const [progressionPlaying, setProgressionPlaying] = useState<boolean>(false);
  const [currentProgressionStepIndex, setCurrentProgressionStepIndex] = useState<number>(0);
  const [bpm, setBpm] = useState<number>(85);
  const [customProgressions, setCustomProgressions] = useState<ProgressionDef[]>([]);
  const [progressionToast, setProgressionToast] = useState<{
    message: string;
    tone: 'cyan' | 'emerald' | 'amber';
  } | null>(null);
  const hasHydratedCustomProgsRef = useRef(false);
  const hasHydratedLastStateRef = useRef(false);
  const pendingSavedProgIdRef = useRef<string | null>(null);
  const pendingSavedStepIdxRef = useRef<number | null>(null);
  const [hasLoadedCustomProgsFromServer, setHasLoadedCustomProgsFromServer] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isCreateProgModalOpen, setIsCreateProgModalOpen] = useState<boolean>(false);
  const [editingProgression, setEditingProgression] = useState<ProgressionDef | null>(null);
  const [isQuickFretEditActive, setIsQuickFretEditActive] = useState<boolean>(false);
  const [customFretEdits, setCustomFretEdits] = useState<CustomFretEditsMap>({});
  const hasHydratedFretEditsRef = useRef(false);
  const [stepConfigsMap, setStepConfigsMap] = useState<Record<string, ProgressionStepConfig>>({});
  const hasHydratedStepConfigsRef = useRef(false);
  const [previewBorrowedChord, setPreviewBorrowedChord] = useState<BorrowedChordInfo | null>(null);
  const [borrowedPreviewConfig, setBorrowedPreviewConfig] = useState<ProgressionStepConfig>({});
  const pendingDbSaveRef = useRef<{
    id: string;
    payload: {
      name: string;
      category: string;
      chords: ReturnType<typeof serializeProgressionStepsForStorage>;
    };
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);

  // Restaurar la última sesión activa desde localStorage al montar
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LAST_STATE_STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') {
          if (s.activeTab === 'chords' || s.activeTab === 'scales' || s.activeTab === 'progressions') {
            setStudyMode(s.activeTab);
          }
          if (s.instrument === 'guitar_6' || s.instrument === 'bass_4' || s.instrument === 'bass_5') {
            setInstrument(s.instrument);
          }
          if (s.keysByTab && typeof s.keysByTab === 'object') {
            setKeysByTab((prev) => ({
              chords:
                typeof s.keysByTab.chords === 'string' && s.keysByTab.chords.trim()
                  ? s.keysByTab.chords
                  : prev.chords,
              scales:
                typeof s.keysByTab.scales === 'string' && s.keysByTab.scales.trim()
                  ? s.keysByTab.scales
                  : prev.scales,
              progressions:
                typeof s.keysByTab.progressions === 'string' && s.keysByTab.progressions.trim()
                  ? s.keysByTab.progressions
                  : prev.progressions,
            }));
          } else if (typeof s.selectedKey === 'string' && s.selectedKey.trim()) {
            const targetTab =
              s.activeTab === 'chords' || s.activeTab === 'scales' || s.activeTab === 'progressions'
                ? s.activeTab
                : 'chords';
            setKeysByTab((prev) => ({
              ...prev,
              [targetTab]: s.selectedKey,
            }));
          }
          if (typeof s.selectedProgressionId === 'string' && s.selectedProgressionId.trim()) {
            pendingSavedProgIdRef.current = s.selectedProgressionId;
            setSelectedProgressionId(s.selectedProgressionId);
          }
          if (typeof s.selectedChordIndex === 'number' && s.selectedChordIndex >= 0) {
            pendingSavedStepIdxRef.current = s.selectedChordIndex;
            setCurrentProgressionStepIndex(s.selectedChordIndex);
          }
          if (typeof s.selectedBox === 'number' && s.selectedBox >= 1 && s.selectedBox <= 5) {
            setActiveCagedBoxId(s.selectedBox);
          }
          if (typeof s.tonalityMode === 'string' && s.tonalityMode in TONALITY_MODE_LABELS) {
            setTonalityMode(s.tonalityMode as TonalityMode);
          }
          if (
            typeof s.activeChordDegreeIndex === 'number' &&
            s.activeChordDegreeIndex >= 0 &&
            s.activeChordDegreeIndex < 7
          ) {
            setActiveChordDegreeIndex(s.activeChordDegreeIndex);
          }
          if (
            s.activeExtensionFamily === 'triad' ||
            s.activeExtensionFamily === 'seventh' ||
            s.activeExtensionFamily === 'ninth' ||
            s.activeExtensionFamily === 'eleventh' ||
            s.activeExtensionFamily === 'thirteenth' ||
            s.activeExtensionFamily === 'added' ||
            s.activeExtensionFamily === 'suspended'
          ) {
            setActiveExtensionFamily(s.activeExtensionFamily);
          }
          if (typeof s.scaleKey === 'string' && s.scaleKey in SCALES_CATALOG) {
            setScaleKey(s.scaleKey as ScaleKey);
          }
          if (s.scaleSystem === 'caged' || s.scaleSystem === '3nps' || s.scaleSystem === 'three_to_two') {
            setScaleSystem(s.scaleSystem);
          }
          if (typeof s.activePatternId === 'number' && s.activePatternId >= 1) {
            setActivePatternId(s.activePatternId);
          }
          if (s.displayMode === 'notes' || s.displayMode === 'degrees' || s.displayMode === 'fingers') {
            setDisplayMode(s.displayMode);
          }
          if (typeof s.bpm === 'number' && s.bpm >= 40 && s.bpm <= 220) {
            setBpm(s.bpm);
          }
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible o el JSON es inválido
    } finally {
      hasHydratedLastStateRef.current = true;
    }
  }, []);

  // Guardar automáticamente el estado activo en localStorage ante cualquier cambio
  useEffect(() => {
    if (!hasHydratedLastStateRef.current) return;
    try {
      window.localStorage.setItem(
        LAST_STATE_STORAGE_KEY,
        JSON.stringify({
          activeTab: studyMode,
          instrument,
          keysByTab,
          selectedKey: rootNote,
          selectedProgressionId,
          selectedChordIndex: currentProgressionStepIndex,
          selectedBox: activeCagedBoxId,
          tonalityMode,
          activeChordDegreeIndex,
          activeExtensionFamily,
          scaleKey,
          scaleSystem,
          activePatternId,
          displayMode,
          bpm,
        })
      );
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [
    studyMode,
    instrument,
    keysByTab,
    rootNote,
    selectedProgressionId,
    currentProgressionStepIndex,
    activeCagedBoxId,
    tonalityMode,
    activeChordDegreeIndex,
    activeExtensionFamily,
    scaleKey,
    scaleSystem,
    activePatternId,
    displayMode,
    bpm,
  ]);

  // Restaurar y persistir configuraciones independientes por paso para progresiones del catálogo
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STEP_CONFIGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const sanitized: Record<string, ProgressionStepConfig> = {};
          Object.entries(parsed).forEach(([key, val]) => {
            const cfg = extractProgressionStepConfig(val);
            if (Object.keys(cfg).length > 0) {
              sanitized[key] = cfg;
            }
          });
          setStepConfigsMap(sanitized);
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible o el JSON es inválido
    } finally {
      hasHydratedStepConfigsRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedStepConfigsRef.current) return;
    try {
      window.localStorage.setItem(STEP_CONFIGS_STORAGE_KEY, JSON.stringify(stepConfigsMap));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [stepConfigsMap]);

  // Cargar ediciones directas de mástil desde localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FRET_EDITS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          setCustomFretEdits(parsed as CustomFretEditsMap);
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible o el JSON es inválido
    } finally {
      hasHydratedFretEditsRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedFretEditsRef.current) return;
    try {
      window.localStorage.setItem(FRET_EDITS_STORAGE_KEY, JSON.stringify(customFretEdits));
    } catch {
      // Ignorar errores de cuota de almacenamiento
    }
  }, [customFretEdits]);

  const showProgressionToast = useCallback(
    (message: string, tone: 'cyan' | 'emerald' | 'amber' = 'cyan') => {
      setProgressionToast({ message, tone });
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = setTimeout(() => {
        setProgressionToast(null);
      }, 2500);
    },
    []
  );

  const flushPendingDbSave = useCallback(() => {
    const pending = pendingDbSaveRef.current;
    if (!pending) return;
    if (pending.timer) {
      clearTimeout(pending.timer);
    }
    pendingDbSaveRef.current = null;
    fetch(`/api/progressions/${encodeURIComponent(pending.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pending.payload),
      keepalive: true,
    }).catch((err) => console.warn('Error auto-guardando configuración en BD:', err));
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
        if (pendingDbSaveRef.current?.id === prog.id) {
          flushPendingDbSave();
        }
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
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, [flushPendingDbSave]);

  // Cargar progresiones personalizadas de PostgreSQL al iniciar (con respaldo en localStorage)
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
          // Mantener también progresiones locales creadas offline (`custom_mod_` / `custom_`)
          const localOnly = localInitial.filter(
            (lp) => lp.id.startsWith('custom_') && !converted.some((cp) => cp.id === lp.id)
          );
          setCustomProgressions([...localOnly, ...converted]);
        }
      })
      .catch(() => {
        // Silencioso si no hay conexión a BD; se mantiene el respaldo local
      })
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

  // Sincronizar respaldo en localStorage cuando cambian las progresiones personalizadas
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
      // Ignorar errores de cuota de almacenamiento
    }
  }, [customProgressions]);

  const allProgressions = useMemo(() => {
    return [...customProgressions, ...PROGRESSIONS_CATALOG];
  }, [customProgressions]);

  // Validar la progresión y paso restaurados una vez que han cargado las progresiones personalizadas
  useEffect(() => {
    if (!hasLoadedCustomProgsFromServer) return;
    const targetId = pendingSavedProgIdRef.current || selectedProgressionId;
    const found = allProgressions.find((p) => p.id === targetId);
    if (found) {
      if (pendingSavedProgIdRef.current) {
        setSelectedProgressionId(found.id);
      }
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
    return allProgressions.find((p) => p.id === selectedProgressionId) || allProgressions[0] || PROGRESSIONS_CATALOG[0];
  }, [allProgressions, selectedProgressionId]);

  const handleOpenCreateModal = useCallback(() => {
    setEditingProgression(null);
    setIsCreateProgModalOpen(true);
  }, []);

  const handleEditProgression = useCallback((prog: ProgressionDef) => {
    setProgressionPlaying(false);
    setEditingProgression(prog);
    setIsCreateProgModalOpen(true);
  }, []);

  const handleDeleteProgression = useCallback(
    async (prog: ProgressionDef) => {
      const cleanName = prog.name.replace(/^★\s*/, '');
      if (!window.confirm(`¿Eliminar la progresión "${cleanName}"?`)) {
        return;
      }

      setProgressionPlaying(false);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});

      if (pendingDbSaveRef.current?.id === prog.id) {
        if (pendingDbSaveRef.current.timer) {
          clearTimeout(pendingDbSaveRef.current.timer);
        }
        pendingDbSaveRef.current = null;
      }

      try {
        await fetch(`/api/progressions/${encodeURIComponent(prog.id)}`, {
          method: 'DELETE',
        });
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
        const next: Record<string, ProgressionStepConfig> = {};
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

  const safeCurrentStepIndex = useMemo(() => {
    return Math.min(
      Math.max(0, currentProgressionStepIndex),
      Math.max(0, activeProgression.steps.length - 1)
    );
  }, [currentProgressionStepIndex, activeProgression.steps.length]);

  const activeStepConfig = useMemo((): {
    scaleId: string;
    system: ProgressionFretboardSystem;
    cagedBoxId: number;
    boxIndex: number;
    npsPatternId: number;
    threeToTwoPattern: string;
    viewMode: ProgressionStepViewMode;
  } => {
    let rawCfg: ProgressionStepConfig;
    let scaleId: string;

    if (previewBorrowedChord) {
      rawCfg = borrowedPreviewConfig;
      scaleId = normalizeScaleId(
        borrowedPreviewConfig.scaleId ?? previewBorrowedChord.suggestedResourceId
      );
    } else {
      const currentStep = activeProgression.steps[safeCurrentStepIndex];
      const isCustomProg = Boolean(
        activeProgression.isCustom || activeProgression.name.startsWith('★')
      );
      const override = stepConfigsMap[`${selectedProgressionId}_${safeCurrentStepIndex}`];
      const baseCfg = extractProgressionStepConfig(currentStep);
      rawCfg = isCustomProg ? baseCfg : { ...baseCfg, ...(override || {}) };
      scaleId = normalizeScaleId(rawCfg.scaleId ?? currentStep?.scaleId ?? currentStep?.assignedImprovResourceId);
    }

    const isFiveBox = FIVE_BOX_SCALE_IDS.has(scaleId);
    const defaultSystem: ProgressionFretboardSystem = isFiveBox ? 'caged' : 'three_to_two';
    const requestedSystem = rawCfg.system ?? defaultSystem;
    const system: ProgressionFretboardSystem =
      isFiveBox && (requestedSystem === '3nps' || requestedSystem === 'three_to_two')
        ? 'caged'
        : requestedSystem;

    const cagedBoxId = normalizeCagedBoxId(rawCfg.cagedBoxId, rawCfg.boxIndex) ?? 1;
    const npsPatternId = normalizeNpsPatternId(rawCfg.npsPatternId) ?? 1;
    const threeToTwoPattern = normalizeThreeToTwoPattern(rawCfg.threeToTwoPattern) ?? '32_p1';
    const viewMode: ProgressionStepViewMode = rawCfg.viewMode ?? 'both';

    return {
      scaleId,
      system,
      cagedBoxId,
      boxIndex: cagedBoxId - 1,
      npsPatternId,
      threeToTwoPattern,
      viewMode,
    };
  }, [
    previewBorrowedChord,
    borrowedPreviewConfig,
    activeProgression,
    safeCurrentStepIndex,
    stepConfigsMap,
    selectedProgressionId,
  ]);

  const activeStepResourceId = activeStepConfig.scaleId;

  const activeProgStepScaleOverrides = useMemo(() => {
    const result: Record<number, string> = {};
    const prefix = `${selectedProgressionId}_`;
    Object.entries(stepConfigsMap).forEach(([key, cfg]) => {
      if (key.startsWith(prefix) && cfg.scaleId) {
        const idx = Number(key.slice(prefix.length));
        if (!Number.isNaN(idx)) {
          result[idx] = cfg.scaleId;
        }
      }
    });
    return result;
  }, [stepConfigsMap, selectedProgressionId]);

  const isFiveBoxScaleInProgression =
    studyMode === 'progressions' && FIVE_BOX_SCALE_IDS.has(activeStepResourceId);

  const updateActiveStepConfig = useCallback(
    (patch: Partial<ProgressionStepConfig>, options?: { toast?: string }) => {
      const normalizedPatch: ProgressionStepConfig = {};
      if ('scaleId' in patch && patch.scaleId !== undefined) {
        normalizedPatch.scaleId = normalizeScaleId(patch.scaleId);
      }
      if ('system' in patch && patch.system !== undefined) {
        const sys = normalizeProgressionSystem(patch.system);
        if (sys) normalizedPatch.system = sys;
      }
      if ('cagedBoxId' in patch || 'boxIndex' in patch) {
        const boxId = normalizeCagedBoxId(patch.cagedBoxId, patch.boxIndex);
        if (boxId !== undefined) {
          normalizedPatch.cagedBoxId = boxId;
          normalizedPatch.boxIndex = boxId - 1;
        }
      }
      if ('npsPatternId' in patch && patch.npsPatternId !== undefined) {
        const patId = normalizeNpsPatternId(patch.npsPatternId);
        if (patId !== undefined) normalizedPatch.npsPatternId = patId;
      }
      if ('threeToTwoPattern' in patch && patch.threeToTwoPattern !== undefined) {
        const t2 = normalizeThreeToTwoPattern(patch.threeToTwoPattern);
        if (t2) normalizedPatch.threeToTwoPattern = t2;
      }
      if ('viewMode' in patch && patch.viewMode !== undefined) {
        const vm = normalizeProgressionViewMode(patch.viewMode);
        if (vm) normalizedPatch.viewMode = vm;
      }

      if (previewBorrowedChord) {
        setBorrowedPreviewConfig((prev) => ({ ...prev, ...normalizedPatch }));
        if (normalizedPatch.scaleId !== undefined) {
          setPreviewBorrowedChord((prev) =>
            prev ? { ...prev, suggestedResourceId: normalizedPatch.scaleId! } : null
          );
        }
        return;
      }

      const isCustomProg = Boolean(
        activeProgression.isCustom || activeProgression.name.startsWith('★')
      );

      if (isCustomProg) {
        const updatedSteps = activeProgression.steps.map((s, idx) => {
          if (idx !== safeCurrentStepIndex) return s;
          return {
            ...s,
            ...normalizedPatch,
            ...(normalizedPatch.scaleId !== undefined
              ? { assignedImprovResourceId: normalizedPatch.scaleId }
              : {}),
          };
        });

        const updatedProg: ProgressionDef = {
          ...activeProgression,
          steps: updatedSteps,
        };

        setCustomProgressions((prev) =>
          prev.map((p) => (p.id === activeProgression.id ? updatedProg : p))
        );

        scheduleSaveCustomProgressionToDb(updatedProg);

        if (options?.toast) {
          showProgressionToast(options.toast);
        }
        return;
      }

      const stepKey = `${selectedProgressionId}_${safeCurrentStepIndex}`;
      setStepConfigsMap((prev) => ({
        ...prev,
        [stepKey]: {
          ...(prev[stepKey] || {}),
          ...normalizedPatch,
        },
      }));
    },
    [
      previewBorrowedChord,
      activeProgression,
      safeCurrentStepIndex,
      selectedProgressionId,
      scheduleSaveCustomProgressionToDb,
      showProgressionToast,
    ]
  );

  const mergeCatalogStepConfigs = useCallback(
    (prog: ProgressionDef): ProgressionDef['steps'] => {
      const isCustomAlready = Boolean(
        prog.isCustom || prog.id.startsWith('custom_') || prog.name.startsWith('★')
      );
      if (isCustomAlready) return prog.steps;
      return prog.steps.map((step, idx) => {
        const override = stepConfigsMap[`${prog.id}_${idx}`];
        if (!override) return step;
        return {
          ...step,
          ...override,
          ...(override.scaleId !== undefined
            ? { assignedImprovResourceId: override.scaleId }
            : {}),
        };
      });
    },
    [stepConfigsMap]
  );

  const currentImprovGuide = useMemo(() => {
    let currentStep: {
      roman: string;
      stepName: string;
      rootNote: string;
      chordKey: ChordKey;
      chordName: string;
      fullChordLabel: string;
      bars: number;
      assignedImprovResourceId?: string;
    } | undefined;

    if (previewBorrowedChord) {
      currentStep = {
        roman: previewBorrowedChord.degreeDisplay,
        stepName: previewBorrowedChord.harmonicFunction,
        rootNote: previewBorrowedChord.rootNote,
        chordKey: previewBorrowedChord.chordKey,
        chordName: previewBorrowedChord.chordName,
        fullChordLabel: previewBorrowedChord.chordName,
        bars: 2,
        assignedImprovResourceId: previewBorrowedChord.suggestedResourceId,
      };
    } else {
      const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
      currentStep = resolved[currentProgressionStepIndex] || resolved[0];
    }

    if (!currentStep) return null;
    const baseGuide = getImprovisationGuide(cleanRootNote, currentStep.fullChordLabel, currentStep.roman);
    const customResource = findImprovResourceById(
      activeStepResourceId,
      currentStep.fullChordLabel || currentStep.roman
    );
    if (!customResource) return baseGuide;

    const rootIdx = getPitchClass(currentStep.rootNote);
    const safeRootIdx = rootIdx;

    const customNotes = customResource.intervals.map((intervalItem) => {
      const semitoneValue = typeof intervalItem === 'number' ? intervalItem : intervalItem.semitones;
      const intervalHint = typeof intervalItem === 'object' ? intervalItem.label : undefined;
      return getCleanNoteNameForTonality(
        (safeRootIdx + semitoneValue + 12) % 12,
        currentStep.rootNote,
        customResource.id,
        intervalHint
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
  }, [activeProgression, cleanRootNote, currentProgressionStepIndex, activeStepResourceId, previewBorrowedChord]);

  // Manejadores para Intercambio Modal (Acordes Prestados)
  const handleSelectBorrowedChord = useCallback((chord: BorrowedChordInfo) => {
    // 1. Tocar acorde con rasgueo limpio
    const chordNotes = getChordNoteList(chord.rootNote, chord.chordKey);
    const rootMidi = 40 + getPitchClass(chord.rootNote);
    const midis = chordNotes.map((cn) => rootMidi + cn.interval.semitones);
    getFretboardAudioEngine().playChord(midis, 'strum', 0.05);

    // 2. Proyectar en diapasón como acorde activo
    setBorrowedPreviewConfig({});
    setPreviewBorrowedChord(chord);
  }, []);

  const handleAddBorrowedChordToProgression = useCallback(
    (chord: BorrowedChordInfo) => {
      const newStep = parseDegreeLabelToStep(
        chord.degreeLabel,
        2,
        borrowedPreviewConfig.scaleId ?? chord.suggestedResourceId,
        true,
        borrowedPreviewConfig
      );
      const baseSteps = mergeCatalogStepConfigs(activeProgression);
      const updatedSteps = [...baseSteps, newStep];
      const isCustomAlready = Boolean(
        activeProgression.isCustom ||
          activeProgression.id.startsWith('custom_') ||
          activeProgression.name.startsWith('★')
      );
      const updatedProgId = isCustomAlready ? activeProgression.id : `custom_mod_${Date.now()}`;
      const updatedProgName = isCustomAlready
        ? activeProgression.name
        : `★ ${activeProgression.name.replace(/^★\s*/, '')} (Modificada)`;

      const updatedProg: ProgressionDef = {
        ...activeProgression,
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

      if (isCustomAlready && !updatedProg.id.startsWith('custom_')) {
        scheduleSaveCustomProgressionToDb(updatedProg);
      }

      setSelectedProgressionId(updatedProgId);
      setCurrentProgressionStepIndex(updatedSteps.length - 1);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});
      showProgressionToast('Acorde prestado guardado en la progresión');
    },
    [activeProgression, borrowedPreviewConfig, mergeCatalogStepConfigs, scheduleSaveCustomProgressionToDb, showProgressionToast]
  );

  const handleReplaceCurrentProgressionChord = useCallback(
    (chord: BorrowedChordInfo) => {
      const newStep = parseDegreeLabelToStep(
        chord.degreeLabel,
        2,
        borrowedPreviewConfig.scaleId ?? chord.suggestedResourceId,
        true,
        borrowedPreviewConfig
      );
      const updatedSteps = [...mergeCatalogStepConfigs(activeProgression)];
      updatedSteps[safeCurrentStepIndex] = newStep;
      const isCustomAlready = Boolean(
        activeProgression.isCustom ||
          activeProgression.id.startsWith('custom_') ||
          activeProgression.name.startsWith('★')
      );
      const updatedProgId = isCustomAlready ? activeProgression.id : `custom_mod_${Date.now()}`;
      const updatedProgName = isCustomAlready
        ? activeProgression.name
        : `★ ${activeProgression.name.replace(/^★\s*/, '')} (Modificada)`;

      const updatedProg: ProgressionDef = {
        ...activeProgression,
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

      if (isCustomAlready && !updatedProg.id.startsWith('custom_')) {
        scheduleSaveCustomProgressionToDb(updatedProg);
      }

      setSelectedProgressionId(updatedProgId);
      setPreviewBorrowedChord(null);
      setBorrowedPreviewConfig({});
      showProgressionToast('Acorde prestado guardado en la progresión');
    },
    [activeProgression, borrowedPreviewConfig, mergeCatalogStepConfigs, safeCurrentStepIndex, scheduleSaveCustomProgressionToDb, showProgressionToast]
  );

  const handleRemoveProgressionStep = useCallback(
    (stepIndex: number) => {
      if (activeProgression.steps.length <= 1) return;

      const baseSteps = mergeCatalogStepConfigs(activeProgression);
      const updatedSteps = baseSteps.filter((_, i) => i !== stepIndex);
      const isCustomAlready = Boolean(
        activeProgression.isCustom ||
          activeProgression.id.startsWith('custom_') ||
          activeProgression.name.startsWith('★')
      );
      const updatedProgId = isCustomAlready ? activeProgression.id : `custom_mod_${Date.now()}`;
      const updatedProgName = isCustomAlready
        ? activeProgression.name
        : `★ ${activeProgression.name.replace(/^★\s*/, '')} (Modificada)`;

      const updatedProg: ProgressionDef = {
        ...activeProgression,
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

      setStepConfigsMap((prev) => {
        const prefix = `${updatedProgId}_`;
        const next: Record<string, ProgressionStepConfig> = {};
        Object.entries(prev).forEach(([k, v]) => {
          if (!k.startsWith(prefix)) next[k] = v;
        });
        return next;
      });

      if (isCustomAlready && !updatedProg.id.startsWith('custom_')) {
        scheduleSaveCustomProgressionToDb(updatedProg);
      }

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
      showProgressionToast('Acorde eliminado de la progresión');
    },
    [activeProgression, currentProgressionStepIndex, mergeCatalogStepConfigs, scheduleSaveCustomProgressionToDb, showProgressionToast]
  );

  const currentResolvedStepInfo = useMemo(() => {
    const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
    const safeIdx = Math.min(
      Math.max(0, currentProgressionStepIndex),
      Math.max(0, resolved.length - 1)
    );
    const cur = resolved[safeIdx];
    if (!cur) return null;
    return {
      index: safeIdx,
      chordName: cur.fullChordLabel,
      degreeLabel: cur.roman,
      isBorrowed: Boolean(cur.isBorrowed),
    };
  }, [activeProgression, cleanRootNote, currentProgressionStepIndex]);

  const matchingBorrowedStepIndex = useMemo(() => {
    if (!previewBorrowedChord) return -1;
    const norm = (d: string) => d.trim().replace(/^b/, '♭').toLowerCase();
    const target = norm(previewBorrowedChord.degreeLabel);
    const currentStep = activeProgression.steps[currentProgressionStepIndex];
    if (currentStep && norm(currentStep.roman) === target) {
      return currentProgressionStepIndex;
    }
    for (let i = activeProgression.steps.length - 1; i >= 0; i--) {
      if (norm(activeProgression.steps[i].roman) === target) {
        return i;
      }
    }
    return -1;
  }, [previewBorrowedChord, activeProgression, currentProgressionStepIndex]);

  const config = INSTRUMENTS[instrument];

  // Voicings de los 7 Acordes Diatónicos en CAGED con Selector de Modo y Extensiones
  const cagedChords: CagedChordVoicing[] = useMemo(() => {
    if (studyMode !== 'chords') return [];
    return getCagedDiatonicChords(
      cleanRootNote,
      activeCagedBoxId,
      instrument,
      activeExtensionFamily,
      tonalityMode
    );
  }, [studyMode, cleanRootNote, activeCagedBoxId, instrument, activeExtensionFamily, tonalityMode]);

  // Si cambia la caja o tonalidad, asegurar índice de grado seguro
  useEffect(() => {
    if (activeChordDegreeIndex >= 7) {
      setActiveChordDegreeIndex(0);
    }
  }, [activeChordDegreeIndex]);

  // Lista de Variaciones Armónicas Contextuales para el grado y modo activos
  const degreeVariations = useMemo(() => {
    return getVariationsForDegree(activeChordDegreeIndex, cleanRootNote, tonalityMode);
  }, [activeChordDegreeIndex, cleanRootNote, tonalityMode]);

  // Resetear activeVariationId a null únicamente si la variación seleccionada deja de pertenecer al grado o modo actual
  useEffect(() => {
    if (activeVariationId !== null && !degreeVariations.some((v) => v.id === activeVariationId)) {
      setActiveVariationId(null);
    }
  }, [degreeVariations, activeVariationId]);

  const activeVariation = useMemo(() => {
    if (!activeVariationId) return null;
    return degreeVariations.find((v) => v.id === activeVariationId) || null;
  }, [degreeVariations, activeVariationId]);

  const activeZoneLetter =
    CAGED_BOX_DEFINITIONS.find((b) => b.id === activeCagedBoxId)?.shapeLetter || 'C';

  const activeVoicingKey = useMemo(
    () =>
      getVoicingKey({
        instrument,
        key: cleanRootNote,
        mode: tonalityMode,
        cagedZone: activeZoneLetter,
        degreeIndex: activeChordDegreeIndex,
        family: activeExtensionFamily,
        tension: activeVariationId,
      }),
    [
      instrument,
      cleanRootNote,
      tonalityMode,
      activeZoneLetter,
      activeChordDegreeIndex,
      activeExtensionFamily,
      activeVariationId,
    ]
  );

  const savedCustomVoicing = customVoicingsMap[activeVoicingKey];
  const isCustomChordFromDb = Boolean(savedCustomVoicing && savedCustomVoicing.length > 0);

  const activeCagedChord: CagedChordVoicing | undefined = useMemo(() => {
    const baseChord = cagedChords[activeChordDegreeIndex] || cagedChords[0];
    if (!baseChord) return undefined;

    const templateChord = activeVariation
      ? applyChordTensionVariation(
          baseChord,
          activeVariation,
          cleanRootNote,
          activeCagedBoxId,
          instrument
        )
      : baseChord;

    const overrideNotes =
      isChordEditorActive && customChordNotes !== null
        ? customChordNotes
        : savedCustomVoicing && savedCustomVoicing.length > 0
        ? savedCustomVoicing
        : null;

    if (overrideNotes !== null) {
      return {
        ...templateChord,
        notes: overrideNotes.map((n) => ({
          stringIndex: n.stringIndex,
          fret: n.fret,
          finger: n.finger,
          intervalLabel: n.intervalLabel,
          isRoot: n.isRoot,
        })),
      };
    }

    return templateChord;
  }, [
    cagedChords,
    activeChordDegreeIndex,
    activeVariation,
    cleanRootNote,
    activeCagedBoxId,
    instrument,
    isChordEditorActive,
    customChordNotes,
    savedCustomVoicing,
  ]);

  // Cálculo Teórico y Biomecánico del Sistema Dual de Escalas
  const scaleResult = useMemo(() => {
    if (studyMode !== 'scales') return null;
    return calculateScaleSystemNotes(
      instrument,
      cleanRootNote,
      scaleKey,
      scaleSystem,
      activePatternId,
      threeToTwoLayout
    );
  }, [studyMode, instrument, cleanRootNote, scaleKey, scaleSystem, activePatternId, threeToTwoLayout]);

  // Zonas / Brackets de Posición a lo largo de todo el mástil (0 a 24 trastes)
  const positionZones = useMemo(() => {
    return getScalePositionZones(scaleSystem, cleanRootNote, config.totalFrets);
  }, [scaleSystem, cleanRootNote, config.totalFrets]);

  // Todas las notas de la escala en el mástil completo (0 a 24 trastes)
  const fullNeckScaleNotes = useMemo(() => {
    if (studyMode !== 'scales' || scaleViewMode !== 'full_neck_map') return [];
    return calculateFullNeckScaleNotes(instrument, cleanRootNote, scaleKey);
  }, [studyMode, scaleViewMode, instrument, cleanRootNote, scaleKey]);

  // Carga automática del patrón personalizado desde la Base de Datos PostgreSQL
  useEffect(() => {
    let isCancelled = false;

    if (studyMode === 'scales') {
      getCustomScalePatternAction(instrument, scaleSystem, scaleKey, activePatternId).then(
        (res) => {
          if (isCancelled) return;
          if (res.success && res.data && Array.isArray(res.data.notesData)) {
            setCustomDbPattern({
              minFret: res.data.minFret,
              maxFret: res.data.maxFret,
              notesData: res.data.notesData as unknown as ScaleNotePayload[],
            });
            setIsCustomFromDb(true);
          } else {
            setCustomDbPattern(null);
            setIsCustomFromDb(false);
          }
        }
      );
    } else {
      setCustomDbPattern(null);
      setIsCustomFromDb(false);
    }

    return () => {
      isCancelled = true;
    };
  }, [studyMode, instrument, scaleSystem, scaleKey, activePatternId]);

  // Doble Hidratación Segura al montar: primero localStorage (inmediato) y luego fusión con BD
  useEffect(() => {
    let isCancelled = false;

    let localVoicings: Record<string, ChordNotePayload[]> = {};
    try {
      const raw = window.localStorage.getItem(CUSTOM_VOICINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          Object.entries(parsed).forEach(([k, v]) => {
            if (Array.isArray(v) && v.length > 0) {
              localVoicings[k] = v as ChordNotePayload[];
            }
          });
        }
      }
    } catch {
      localVoicings = {};
    }

    setCustomVoicingsMap(localVoicings);
    hasHydratedCustomVoicingsRef.current = true;

    const loadDbVoicings = async () => {
      try {
        const res = await fetch(`/api/chords/custom?instrument=${encodeURIComponent(instrument)}`);
        if (isCancelled || !res.ok) return;
        const data = await res.json();
        if (isCancelled || !Array.isArray(data?.voicings)) return;

        const dbVoicings: Record<string, ChordNotePayload[]> = {};
        for (const rec of data.voicings) {
          if (
            rec &&
            typeof rec.shape === 'string' &&
            rec.shape.includes('|') &&
            Array.isArray(rec.fretsJson) &&
            rec.fretsJson.length > 0
          ) {
            dbVoicings[rec.shape] = rec.fretsJson as ChordNotePayload[];
          }
        }

        if (Object.keys(dbVoicings).length > 0) {
          setCustomVoicingsMap((prev) => {
            const merged = { ...prev, ...dbVoicings };
            try {
              window.localStorage.setItem(CUSTOM_VOICINGS_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // Ignorar errores de cuota
            }
            return merged;
          });
        }
      } catch (e) {
        console.warn('No se pudieron cargar voicings personalizados desde BD, usando caché local:', e);
      }
    };

    void loadDbVoicings();

    return () => {
      isCancelled = true;
    };
  }, [instrument]);

  useEffect(() => {
    if (!hasHydratedCustomVoicingsRef.current) return;
    try {
      window.localStorage.setItem(CUSTOM_VOICINGS_STORAGE_KEY, JSON.stringify(customVoicingsMap));
    } catch {
      // Ignorar errores de cuota de almacenamiento
    }
  }, [customVoicingsMap]);

  useEffect(() => {
    if (studyMode !== 'chords') {
      setCustomChordNotes(null);
      setIsChordEditorActive(false);
    }
  }, [studyMode]);

  // Si se cambia de modo (ej. a acordes o progresiones), desactivar el editor de escalas
  useEffect(() => {
    if (studyMode !== 'scales' && isEditorActive) {
      setIsEditorActive(false);
    }
  }, [studyMode, isEditorActive]);

  // Si se cambia a Acordes, desactivar edición rápida de mástil (Acordes tiene su propio Editor Voicing)
  useEffect(() => {
    if (studyMode === 'chords' && isQuickFretEditActive) {
      setIsQuickFretEditActive(false);
    }
  }, [studyMode, isQuickFretEditActive]);

  // Si se cambia de modo (ej. a escalas o progresiones), desactivar el editor de acordes
  useEffect(() => {
    if (studyMode !== 'chords' && isChordEditorActive) {
      setIsChordEditorActive(false);
    }
  }, [studyMode, isChordEditorActive]);

  // Manejador para abrir/cerrar editor cargando las notas actuales de la caja
  const handleToggleEditor = useCallback(() => {
    setIsQuickFretEditActive(false);
    setIsEditorActive((prev) => {
      const next = !prev;
      if (next) {
        const initialGrid: Record<number, EditableNote[]> = {};

        // Si existe un patrón guardado en BD, cargar ese; si no, el patrón teórico calculado
        if (customDbPattern && customDbPattern.notesData.length > 0) {
          const targetRootIdx = getPitchClass(cleanRootNote);
          const shift = targetRootIdx;

          customDbPattern.notesData.forEach((n) => {
            if (!initialGrid[n.stringIndex]) {
              initialGrid[n.stringIndex] = [];
            }
            let transposedFret = n.fret + shift;
            if (transposedFret > config.totalFrets) transposedFret -= 12;
            if (transposedFret < 0) transposedFret += 12;

            initialGrid[n.stringIndex].push({
              fret: transposedFret,
              finger: n.finger > 0 ? n.finger : 1,
              isRoot: !!n.isRoot,
              isStretch: !!n.isStretch,
            });
          });
        } else if (scaleResult && scaleResult.notes.length > 0) {
          scaleResult.notes.forEach((n) => {
            if (!initialGrid[n.stringIndex]) {
              initialGrid[n.stringIndex] = [];
            }
            const fingerNum =
              n.fingerAssignment?.finger || (n.finger ? parseInt(n.finger, 10) : 1) || 1;
            initialGrid[n.stringIndex].push({
              fret: n.fret,
              finger: fingerNum > 0 ? fingerNum : 1,
              isRoot: n.role === 'root',
              isStretch: n.fingerAssignment?.isStretch || false,
            });
          });
        }

        Object.keys(initialGrid).forEach((str) => {
          initialGrid[Number(str)].sort((a, b) => a.fret - b.fret);
        });

        setEditingGrid(initialGrid);
      }
      return next;
    });
  }, [scaleResult, customDbPattern, rootNote, config.totalFrets]);

  // Restablecer la cuadrícula a las notas teóricas de la escala
  const handleResetEditorGrid = useCallback(() => {
    const initialGrid: Record<number, EditableNote[]> = {};
    if (scaleResult && scaleResult.notes.length > 0) {
      scaleResult.notes.forEach((n) => {
        if (!initialGrid[n.stringIndex]) {
          initialGrid[n.stringIndex] = [];
        }
        const fingerNum =
          n.fingerAssignment?.finger || (n.finger ? parseInt(n.finger, 10) : 1) || 1;
        initialGrid[n.stringIndex].push({
          fret: n.fret,
          finger: fingerNum > 0 ? fingerNum : 1,
          isRoot: n.role === 'root',
          isStretch: n.fingerAssignment?.isStretch || false,
        });
      });
      Object.keys(initialGrid).forEach((str) => {
        initialGrid[Number(str)].sort((a, b) => a.fret - b.fret);
      });
    }
    setEditingGrid(initialGrid);
  }, [scaleResult]);

  // Limpiar toda la cuadrícula para construir un patrón desde cero
  const handleClearEditorGrid = useCallback(() => {
    setEditingGrid({});
  }, []);

  // Guardar el patrón editado en PostgreSQL a través de Server Action
  const handleSaveToDb = useCallback(async () => {
    setIsSavingDb(true);
    try {
      const targetRootIdx = getPitchClass(cleanRootNote);
      const shift = targetRootIdx;

      const flatNotes: ScaleNotePayload[] = [];
      const allFrets: number[] = [];

      Object.entries(editingGrid).forEach(([strIdxStr, list]) => {
        const sIdx = Number(strIdxStr);
        list.forEach((n) => {
          let baseFret = n.fret - shift;
          if (baseFret < 0) baseFret += 12;
          allFrets.push(baseFret);

          flatNotes.push({
            stringIndex: sIdx,
            fret: baseFret,
            finger: n.finger,
            isRoot: !!n.isRoot,
            isStretch: !!n.isStretch,
          });
        });
      });

      const patternName =
        scaleSystem === 'caged'
          ? `${SCALES_CATALOG[scaleKey]?.name || ''} - Caja ${activePatternId}`
          : `${SCALES_CATALOG[scaleKey]?.name || ''} - Patrón ${activePatternId}`;

      const minFret = allFrets.length > 0 ? Math.min(...allFrets) : 0;
      const maxFret = allFrets.length > 0 ? Math.max(...allFrets) : 12;

      const res = await saveScalePatternAction({
        instrumentType: instrument,
        system: scaleSystem,
        scaleKey,
        patternId: activePatternId,
        name: patternName,
        minFret,
        maxFret,
        notesData: flatNotes,
      });

      if (res.success && res.data) {
        setCustomDbPattern({
          minFret,
          maxFret,
          notesData: flatNotes,
        });
        setIsCustomFromDb(true);
      }
    } finally {
      setIsSavingDb(false);
    }
  }, [editingGrid, instrument, scaleSystem, scaleKey, activePatternId, rootNote]);

  // Restablecer el patrón eliminando el registro de PostgreSQL
  const handleResetDb = useCallback(async () => {
    await resetScalePatternAction(instrument, scaleSystem, scaleKey, activePatternId);
    setCustomDbPattern(null);
    setIsCustomFromDb(false);

    // Restablecer inmediatamente editingGrid a las notas teóricas
    const initialGrid: Record<number, EditableNote[]> = {};
    if (scaleResult && scaleResult.notes.length > 0) {
      scaleResult.notes.forEach((n) => {
        if (!initialGrid[n.stringIndex]) {
          initialGrid[n.stringIndex] = [];
        }
        const fingerNum =
          n.fingerAssignment?.finger || (n.finger ? parseInt(n.finger, 10) : 1) || 1;
        initialGrid[n.stringIndex].push({
          fret: n.fret,
          finger: fingerNum > 0 ? fingerNum : 1,
          isRoot: n.role === 'root',
          isStretch: n.fingerAssignment?.isStretch || false,
        });
      });
      Object.keys(initialGrid).forEach((str) => {
        initialGrid[Number(str)].sort((a, b) => a.fret - b.fret);
      });
    }
    setEditingGrid(initialGrid);
  }, [instrument, scaleSystem, scaleKey, activePatternId, scaleResult]);

  // Clic en traste durante el modo editor: añadir / ciclar dedo (1->2->3->4->eliminar)
  const handleFretClickInEditor = useCallback(
    (stringIndex: number, fret: number) => {
      if (!isEditorActive) return;

      setEditingGrid((prev) => {
        const currentStringNotes = prev[stringIndex] || [];
        const existingIndex = currentStringNotes.findIndex((n) => n.fret === fret);

        // Si el modo táctil es 'root' (marcar tónica en móviles/pantallas táctiles):
        if (editorTouchMode === 'root') {
          if (existingIndex === -1) {
            return {
              ...prev,
              [stringIndex]: [...currentStringNotes, { fret, finger: 1, isRoot: true }].sort(
                (a, b) => a.fret - b.fret
              ),
            };
          }
          const existing = currentStringNotes[existingIndex];
          const updated = [...currentStringNotes];
          updated[existingIndex] = { ...existing, isRoot: !existing.isRoot };
          return { ...prev, [stringIndex]: updated };
        }

        // 1. Si no existe la nota en ese traste -> Se añade con Dedo 1 por defecto
        if (existingIndex === -1) {
          return {
            ...prev,
            [stringIndex]: [...currentStringNotes, { fret, finger: 1, isRoot: false }].sort(
              (a, b) => a.fret - b.fret
            ),
          };
        }

        // 2. Si ya existe -> Se cicla el dedo: 1 -> 2 -> 3 -> 4 -> Eliminar
        const existing = currentStringNotes[existingIndex];
        if (existing.finger < 4) {
          const updated = [...currentStringNotes];
          updated[existingIndex] = { ...existing, finger: existing.finger + 1 };
          return { ...prev, [stringIndex]: updated };
        } else {
          // Elimina la nota al pasar del dedo 4
          return {
            ...prev,
            [stringIndex]: currentStringNotes.filter((n) => n.fret !== fret),
          };
        }
      });
    },
    [isEditorActive, editorTouchMode]
  );

  // Clic secundario (derecho) en traste: marcar / desmarcar Tónica (Root)
  const handleToggleRootInEditor = useCallback(
    (e: React.MouseEvent, stringIndex: number, fret: number) => {
      e.preventDefault(); // Evita el menú contextual del navegador
      if (!isEditorActive) return;

      setEditingGrid((prev) => {
        const currentStringNotes = prev[stringIndex] || [];
        const existingIndex = currentStringNotes.findIndex((n) => n.fret === fret);

        if (existingIndex === -1) {
          return {
            ...prev,
            [stringIndex]: [...currentStringNotes, { fret, finger: 1, isRoot: true }].sort(
              (a, b) => a.fret - b.fret
            ),
          };
        }

        const updated = currentStringNotes.map((n) =>
          n.fret === fret ? { ...n, isRoot: !n.isRoot } : n
        );
        return { ...prev, [stringIndex]: updated };
      });
    },
    [isEditorActive]
  );

  // Manejador para abrir/cerrar editor de acordes
  const handleToggleChordEditor = useCallback(() => {
    setIsChordEditorActive((prev) => {
      const next = !prev;
      if (next && activeCagedChord) {
        setCustomChordNotes(
          activeCagedChord.notes.map((n) => ({
            stringIndex: n.stringIndex,
            fret: n.fret,
            finger: n.finger,
            intervalLabel: n.intervalLabel,
            isRoot: n.isRoot,
          }))
        );
      } else if (!next) {
        setCustomChordNotes(null);
      }
      return next;
    });
  }, [activeCagedChord]);

  // Clic en traste durante la edición de acordes: añadir / ciclar dedo (1->2->3->4->eliminar)
  const handleChordFretClick = useCallback(
    (stringIndex: number, fret: number) => {
      if (!isChordEditorActive) return;

      setCustomChordNotes((prev) => {
        const currentNotes: ChordNotePayload[] =
          prev !== null
            ? prev
            : (activeCagedChord?.notes.map((n) => ({
                stringIndex: n.stringIndex,
                fret: n.fret,
                finger: n.finger,
                intervalLabel: n.intervalLabel,
                isRoot: n.isRoot,
              })) || []);

        const existingSameFretIndex = currentNotes.findIndex(
          (n) => n.stringIndex === stringIndex && n.fret === fret
        );

        if (existingSameFretIndex !== -1) {
          const existing = currentNotes[existingSameFretIndex];
          if (existing.finger < 4) {
            const updated = [...currentNotes];
            updated[existingSameFretIndex] = { ...existing, finger: existing.finger + 1 };
            return updated;
          } else {
            return currentNotes.filter((_, idx) => idx !== existingSameFretIndex);
          }
        } else {
          // Reemplaza cualquier otra nota en la misma cuerda (en acorde cada cuerda pulsa un solo traste)
          const filtered = currentNotes.filter((n) => n.stringIndex !== stringIndex);
          const str = config.strings[stringIndex];
          const fn = getFretNote(str?.midi ?? 40, fret);
          const chordRoot = activeCagedChord ? activeCagedChord.rootNote : rootNote;
          const formulaDef = getFormulasForTonalityAndFamily(
            tonalityMode,
            activeExtensionFamily
          )?.[activeChordDegreeIndex];
          const interval = getIntervalLabel(fn.note, chordRoot, formulaDef?.intervals);
          const isRoot = interval === 'R';
          return [
            ...filtered,
            {
              stringIndex,
              fret,
              finger: 1,
              intervalLabel: interval,
              isRoot,
            },
          ].sort((a, b) => b.stringIndex - a.stringIndex);
        }
      });
    },
    [isChordEditorActive, activeCagedChord, config.strings, rootNote, tonalityMode, activeExtensionFamily, activeChordDegreeIndex]
  );

  // Clic secundario (derecho) en traste durante la edición de acordes: alternar Fundamental (Root)
  const handleChordToggleRoot = useCallback(
    (e: React.MouseEvent, stringIndex: number, fret: number) => {
      e.preventDefault();
      if (!isChordEditorActive) return;

      setCustomChordNotes((prev) => {
        const currentNotes: ChordNotePayload[] =
          prev !== null
            ? prev
            : (activeCagedChord?.notes.map((n) => ({
                stringIndex: n.stringIndex,
                fret: n.fret,
                finger: n.finger,
                intervalLabel: n.intervalLabel,
                isRoot: n.isRoot,
              })) || []);

        const idx = currentNotes.findIndex((n) => n.stringIndex === stringIndex && n.fret === fret);
        if (idx === -1) return prev;

        const updated = [...currentNotes];
        const target = updated[idx];
        const newIsRoot = !target.isRoot;

        const str = config.strings[stringIndex];
        const fn = getFretNote(str?.midi ?? 40, fret);
        const chordRoot = activeCagedChord ? activeCagedChord.rootNote : rootNote;
        const formulaDef = getFormulasForTonalityAndFamily(
          tonalityMode,
          activeExtensionFamily
        )?.[activeChordDegreeIndex];
        const interval = newIsRoot ? 'R' : getIntervalLabel(fn.note, chordRoot, formulaDef?.intervals);

        updated[idx] = {
          ...target,
          isRoot: newIsRoot,
          intervalLabel: interval,
        };
        return updated;
      });
    },
    [isChordEditorActive, activeCagedChord, config.strings, rootNote, tonalityMode, activeExtensionFamily, activeChordDegreeIndex]
  );

  // Guardar acorde editado con doble persistencia: localStorage inmediato + PostgreSQL
  const handleSaveChordToDb = useCallback(async () => {
    const notesToSave: ChordNotePayload[] = (
      customChordNotes !== null ? customChordNotes : activeCagedChord?.notes || []
    ).map((n) => ({
      stringIndex: n.stringIndex,
      fret: n.fret,
      finger: n.finger,
      intervalLabel: n.intervalLabel,
      isRoot: n.isRoot,
    }));

    if (notesToSave.length === 0) {
      showProgressionToast('Agrega al menos una nota en el diapasón antes de guardar', 'amber');
      return;
    }

    // 1. Guardar inmediatamente en localStorage y estado local para cero pérdida al recargar
    setCustomVoicingsMap((prev) => {
      const nextMap = { ...prev, [activeVoicingKey]: notesToSave };
      try {
        window.localStorage.setItem(CUSTOM_VOICINGS_STORAGE_KEY, JSON.stringify(nextMap));
      } catch {
        // Ignorar errores de cuota
      }
      return nextMap;
    });
    setIsChordEditorActive(false);
    setCustomChordNotes(null);

    // 2. Persistir en PostgreSQL mediante voicingKey unificado
    setIsSavingChordDb(true);
    try {
      const res = await fetch('/api/chords/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voicingKey: activeVoicingKey,
          instrument,
          frets: notesToSave,
        }),
      });

      if (res.ok) {
        showProgressionToast('Voicing guardado en la nube', 'emerald');
      } else {
        showProgressionToast('Guardado localmente en este dispositivo', 'amber');
      }
    } catch (err) {
      console.warn('Error al guardar voicing en BD, mantenido en localStorage:', err);
      showProgressionToast('Guardado localmente en este dispositivo', 'amber');
    } finally {
      setIsSavingChordDb(false);
    }
  }, [activeCagedChord, customChordNotes, activeVoicingKey, instrument, showProgressionToast]);

  // Restaurar acorde eliminando la clave de localStorage y PostgreSQL
  const handleResetChordDb = useCallback(async () => {
    setCustomVoicingsMap((prev) => {
      const nextMap = { ...prev };
      delete nextMap[activeVoicingKey];
      try {
        window.localStorage.setItem(CUSTOM_VOICINGS_STORAGE_KEY, JSON.stringify(nextMap));
      } catch {
        // Ignorar
      }
      return nextMap;
    });

    setCustomChordNotes(null);
    setIsChordEditorActive(false);

    setIsSavingChordDb(true);
    try {
      await fetch(
        `/api/chords/custom?instrument=${encodeURIComponent(
          instrument
        )}&voicingKey=${encodeURIComponent(activeVoicingKey)}`,
        { method: 'DELETE' }
      );
      showProgressionToast('Voicing original restaurado', 'cyan');
    } catch (err) {
      console.warn('Error al restablecer voicing en BD:', err);
      showProgressionToast('Voicing original restaurado localmente', 'amber');
    } finally {
      setIsSavingChordDb(false);
    }
  }, [activeVoicingKey, instrument, showProgressionToast]);

  // Rango mínimo y máximo del patrón actualmente editado
  const { editorMinFret, editorMaxFret } = useMemo(() => {
    const frets: number[] = [];
    Object.values(editingGrid).forEach((list) => {
      list.forEach((n) => frets.push(n.fret));
    });
    if (frets.length > 0) {
      return {
        editorMinFret: Math.min(...frets),
        editorMaxFret: Math.max(...frets),
      };
    }
    return {
      editorMinFret: scaleResult?.fretRange[0] ?? 0,
      editorMaxFret: scaleResult?.fretRange[1] ?? 12,
    };
  }, [editingGrid, scaleResult]);

  // Cálculo base de las notas activas según el modo
  const baseActiveNotes: ActiveFretNote[] = useMemo(() => {
    // -------------------------------------------------------------
    // MODO EDITOR DE PATRONES EN VIVO
    // -------------------------------------------------------------
    if (isEditorActive && studyMode === 'scales') {
      const notes: ActiveFretNote[] = [];
      Object.entries(editingGrid).forEach(([strIdxStr, noteList]) => {
        const sIdx = Number(strIdxStr);
        const str = config.strings[sIdx];
        if (!str) return;

        noteList.forEach((item) => {
          const fn = getFretNote(str.midi, item.fret);
          const isRoot = !!item.isRoot;
          notes.push({
            stringIndex: sIdx,
            fret: item.fret,
            note: fn.note,
            interval: isRoot ? 'R' : '',
            role: isRoot ? 'root' : 'other',
            finger: item.finger > 0 ? String(item.finger) : undefined,
            fingerAssignment: {
              finger: item.finger,
              isStretch: !!item.isStretch,
              stretchType: item.isStretch
                ? item.finger === 1
                  ? 'backward'
                  : 'forward'
                : undefined,
            },
            midi: fn.midi,
          });
        });
      });
      return notes;
    }

    // -------------------------------------------------------------
    // MODO 1: ACORDES Y POSICIONES (CAMPO ARMÓNICO DIATÓNICO CAGED)
    // -------------------------------------------------------------
    if (studyMode === 'chords') {
      if (!activeCagedChord) return [];
      return activeCagedChord.notes.map((cn) => {
        const str = config.strings[cn.stringIndex];
        const fn = getFretNote(str?.midi ?? 40, cn.fret);
        const isRoot = cn.isRoot;

        let role: NoteRole = 'other';
        if (isRoot) role = 'root';
        else if (cn.intervalLabel === '3' || cn.intervalLabel === 'b3') role = 'third';
        else if (
          cn.intervalLabel === '5' ||
          cn.intervalLabel === 'b5' ||
          cn.intervalLabel === '#5'
        )
          role = 'fifth';
        else if (
          cn.intervalLabel === '7' ||
          cn.intervalLabel === 'b7' ||
          cn.intervalLabel === 'bb7'
        )
          role = 'seventh';

        const noteName = isRoot
          ? (activeCagedChord.rootNote || cleanRootNote)
          : getCleanNoteNameForTonality(fn.midi % 12, cleanRootNote, tonalityMode);

        return {
          stringIndex: cn.stringIndex,
          fret: cn.fret,
          note: noteName,
          interval: cn.intervalLabel,
          role,
          finger: cn.finger > 0 ? String(cn.finger) : undefined,
          fingerAssignment: {
            finger: cn.finger,
            isStretch: false,
          },
          midi: fn.midi,
        };
      });
    }

    // -------------------------------------------------------------
    // MODO 2: ESCALAS Y MODOS (SISTEMA DUAL: CAGED vs 3NPS)
    // -------------------------------------------------------------
    if (studyMode === 'scales') {
      let activeBoxNotes: ActiveFretNote[] = [];

      if (customDbPattern && customDbPattern.notesData.length > 0) {
        const targetRootIdx = getPitchClass(cleanRootNote);
        const shift = targetRootIdx;

        customDbPattern.notesData.forEach((item) => {
          const str = config.strings[item.stringIndex];
          if (!str) return;

          let f = item.fret + shift;
          if (f > config.totalFrets) f -= 12;
          if (f < 0) f += 12;

          const fn = getFretNote(str.midi, f);
          const isRoot = !!item.isRoot;

          activeBoxNotes.push({
            stringIndex: item.stringIndex,
            fret: f,
            note: getCleanNoteNameForTonality(fn.midi % 12, cleanRootNote, scaleKey),
            interval: isRoot ? 'R' : '',
            role: isRoot ? 'root' : 'other',
            finger: item.finger > 0 ? String(item.finger) : undefined,
            fingerAssignment: {
              finger: item.finger,
              isStretch: !!item.isStretch,
              stretchType: item.isStretch
                ? item.finger === 1
                  ? 'backward'
                  : 'forward'
                : undefined,
            },
            midi: fn.midi,
          });
        });
      } else if (scaleResult) {
        activeBoxNotes = scaleResult.notes;
      }

      // Si la vista es por caja individual, devolvemos las notas de la caja
      if (scaleViewMode === 'single_box') {
        return activeBoxNotes;
      }

      // Si la vista es Mástil Completo (Mapa de Posiciones):
      const activeMap = new Map<string, ActiveFretNote>();
      activeBoxNotes.forEach((n) => {
        activeMap.set(`${n.stringIndex}_${n.fret}`, n);
        if (n.fret + 12 <= config.totalFrets) {
          activeMap.set(`${n.stringIndex}_${n.fret + 12}`, {
            ...n,
            fret: n.fret + 12,
            midi: n.midi + 12,
          });
        }
      });

      return fullNeckScaleNotes.map((fn) => {
        const key = `${fn.stringIndex}_${fn.fret}`;
        const activeItem = activeMap.get(key);
        if (activeItem) {
          return {
            ...fn,
            finger: activeItem.finger,
            fingerAssignment: activeItem.fingerAssignment,
            isDimmed: false,
          };
        }
        return {
          ...fn,
          finger: undefined,
          fingerAssignment: { finger: 0, isStretch: false },
          isDimmed: true,
        };
      });
    }

    // -------------------------------------------------------------
    // MODO 3: PROGRESIONES ARMÓNICAS + GUÍA DE IMPROVISACIÓN
    // -------------------------------------------------------------
    if (studyMode === 'progressions') {
      let currentStep: {
        roman: string;
        stepName: string;
        rootNote: string;
        chordKey: ChordKey;
        chordName: string;
        fullChordLabel: string;
        bars: number;
        assignedImprovResourceId?: string;
      };

      if (previewBorrowedChord) {
        currentStep = {
          roman: previewBorrowedChord.degreeDisplay,
          stepName: previewBorrowedChord.harmonicFunction,
          rootNote: previewBorrowedChord.rootNote,
          chordKey: previewBorrowedChord.chordKey,
          chordName: previewBorrowedChord.chordName,
          fullChordLabel: previewBorrowedChord.chordName,
          bars: 2,
          assignedImprovResourceId: previewBorrowedChord.suggestedResourceId,
        };
      } else {
        const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
        currentStep = resolved[currentProgressionStepIndex] || resolved[0];
      }

      const cleanStepRoot = resolveCleanKeyRoot(currentStep.rootNote);
      const guide = getImprovisationGuide(cleanRootNote, currentStep.fullChordLabel, currentStep.roman);
      const customResource = findImprovResourceById(
        activeStepResourceId,
        currentStep.fullChordLabel || currentStep.roman
      );

      const SEMITONE_INTERVAL_LABELS: Record<number, { label: string; role: NoteRole }> = {
        0: { label: 'R', role: 'root' },
        1: { label: 'b2', role: 'other' },
        2: { label: '2', role: 'other' },
        3: { label: 'b3', role: 'third' },
        4: { label: '3', role: 'third' },
        5: { label: '4', role: 'other' },
        6: { label: 'b5', role: 'fifth' },
        7: { label: '5', role: 'fifth' },
        8: { label: 'b6', role: 'fifth' },
        9: { label: '6', role: 'seventh' },
        10: { label: 'b7', role: 'seventh' },
        11: { label: '7', role: 'seventh' },
      };

      const chordNotes = getChordNoteList(cleanStepRoot, currentStep.chordKey);
      const chordNoteMap = new Map<number, { interval: string; role: NoteRole }>();

      if (customResource && customResource.type === 'arpeggio') {
        const safeRootIdx = getPitchClass(cleanStepRoot);
        customResource.intervals.forEach((intervalItem) => {
          const semitoneValue = typeof intervalItem === 'number' ? intervalItem : intervalItem.semitones;
          const pitch = (safeRootIdx + semitoneValue + 12) % 12;
          const meta = SEMITONE_INTERVAL_LABELS[((semitoneValue % 12) + 12) % 12] || { label: '', role: 'other' };
          const intervalLabel = typeof intervalItem === 'object' && intervalItem.label ? intervalItem.label : meta.label;
          chordNoteMap.set(pitch, {
            interval: intervalLabel,
            role: meta.role,
          });
        });
      } else {
        chordNotes.forEach((cn) => {
          chordNoteMap.set(getPitchClass(cn.note), {
            interval: cn.interval.label,
            role: cn.interval.role,
          });
        });
      }

      const scaleNoteMap = new Map<number, { interval: string; role: NoteRole }>();
      if (customResource && customResource.type !== 'arpeggio') {
        const safeRootIdx = getPitchClass(cleanStepRoot);
        customResource.intervals.forEach((intervalItem) => {
          const semitoneValue = typeof intervalItem === 'number' ? intervalItem : intervalItem.semitones;
          const pitch = (safeRootIdx + semitoneValue + 12) % 12;
          const meta = SEMITONE_INTERVAL_LABELS[((semitoneValue % 12) + 12) % 12] || { label: '', role: 'other' };
          const intervalLabel = typeof intervalItem === 'object' && intervalItem.label ? intervalItem.label : meta.label;
          scaleNoteMap.set(pitch, {
            interval: intervalLabel,
            role: meta.role,
          });
        });

        // Restringir Notas Diana a aquellas que pertenecen a la escala/pentatónica seleccionada
        for (const pitch of Array.from(chordNoteMap.keys())) {
          if (!scaleNoteMap.has(pitch)) {
            chordNoteMap.delete(pitch);
          }
        }
      } else {
        const scaleNotes = getScaleNoteList(cleanStepRoot, guide.primaryMode.scaleKey);
        scaleNotes.forEach((sn) => {
          scaleNoteMap.set(getPitchClass(sn.note), {
            interval: sn.interval.label,
            role: sn.interval.role,
          });
        });
      }

      const notes: ActiveFretNote[] = [];
      const cleanRootPitch = getPitchClass(cleanStepRoot);
      const activeSpellingMode = customResource ? customResource.id : guide.primaryMode.scaleKey;
      const isFiveBoxScale = Boolean(
        customResource && FIVE_BOX_SCALE_IDS.has(customResource.id)
      );

      // Flujo dedicado para Pentatónicas y Blues (5 y 6 notas) en 5 Cajas estándar
      if (isFiveBoxScale && activeStepConfig.system !== 'all' && customResource) {
        const scaleSemitones = customResource.intervals.map((i) =>
          typeof i === 'number' ? i : i.semitones
        );
        const blueNoteSemitone =
          customResource.id === 'major_blues'
            ? 3
            : customResource.id === 'minor_blues'
            ? 6
            : undefined;
        const pentatonicBox = getPentatonicBoxNotesByString(
          config.strings,
          cleanRootPitch,
          scaleSemitones,
          activeStepConfig.cagedBoxId,
          config.totalFrets,
          blueNoteSemitone
        );

        config.strings.forEach((str, sIdx) => {
          const boxFrets = pentatonicBox.notesByString.get(sIdx) || [];
          const keptFrets: number[] = [];
          const candidates: {
            fret: number;
            fn: { note: string; midi: number };
            interval: string;
            role: NoteRole;
            isTargetTone: boolean;
            isChordTone: boolean;
            isScaleTone: boolean;
          }[] = [];

          boxFrets.forEach((fret) => {
            const fn = getFretNote(str.midi, fret);
            const pitch = fn.midi % 12;
            const chordMatch = chordNoteMap.get(pitch);
            const scaleMatch = scaleNoteMap.get(pitch);

            if (activeStepConfig.viewMode === 'chord_tones') {
              if (!chordMatch) return;
              const isRoot = chordMatch.role === 'root' || pitch === cleanRootPitch;
              keptFrets.push(fret);
              candidates.push({
                fret,
                fn,
                interval: chordMatch.interval,
                role: isRoot ? 'root' : chordMatch.role,
                isTargetTone: true,
                isChordTone: !isRoot,
                isScaleTone: false,
              });
            } else {
              const match = chordMatch || scaleMatch;
              if (!match) return;
              const isRoot = pitch === cleanRootPitch || match.role === 'root';
              const isChord = Boolean(chordMatch) && !isRoot;
              keptFrets.push(fret);
              candidates.push({
                fret,
                fn,
                interval: (chordMatch || scaleMatch)!.interval,
                role: isRoot ? 'root' : isChord ? chordMatch!.role : 'other',
                isTargetTone: isRoot || isChord,
                isChordTone: isChord,
                isScaleTone: !isRoot && !isChord,
              });
            }
          });

          const fingerMap = assignFingersToString(keptFrets, pentatonicBox.baseFret, 'caged');
          candidates.forEach((cand) => {
            const fa = fingerMap.get(cand.fret) || { finger: 0, isStretch: false };
            notes.push({
              stringIndex: sIdx,
              fret: cand.fret,
              note: getCleanNoteNameForTonality(
                cand.fn.midi % 12,
                cleanStepRoot,
                activeSpellingMode,
                cand.interval
              ),
              interval: cand.interval,
              role: cand.role,
              isTargetTone: cand.isTargetTone,
              isChordTone: cand.isChordTone,
              isScaleTone: cand.isScaleTone,
              isDimmed: false,
              finger: fa.finger > 0 ? String(fa.finger) : undefined,
              fingerAssignment: fa,
              midi: cand.fn.midi,
            });
          });
        });

        return notes;
      }

      // Determinar límites de trastes y distribución de cuerdas según el sistema del paso activo
      let minFret = 0;
      let maxFret = config.totalFrets;
      let boxBaseFret = 1;
      let stringDistribution: (2 | 3)[] | null = null;

      if (activeStepConfig.system === 'three_to_two') {
        const pat = getThreeToTwoPattern(activeStepConfig.threeToTwoPattern);
        stringDistribution = pat.stringDistribution;
        const targetRootIdx = getPitchClass(cleanStepRoot);
        const shift = targetRootIdx;

        minFret = pat.baseMinFret + shift;
        maxFret = pat.baseMaxFret + shift;
        if (maxFret > config.totalFrets) {
          minFret -= 12;
          maxFret -= 12;
        } else if (minFret < 0) {
          minFret += 12;
          maxFret += 12;
        }
        minFret = Math.max(0, minFret);
        maxFret = Math.min(config.totalFrets, maxFret);
        boxBaseFret = minFret === 0 ? 1 : minFret + pat.baseFretOffset;
      } else if (activeStepConfig.system === 'caged') {
        const cagedBox = CAGED_BASE_BOXES.find((b) => b.id === activeStepConfig.cagedBoxId) || CAGED_BASE_BOXES[0];
        const targetRootIdx = getPitchClass(cleanStepRoot);
        const shift = targetRootIdx;

        minFret = cagedBox.baseMinFret + shift;
        maxFret = cagedBox.baseMaxFret + shift;
        if (maxFret > config.totalFrets) {
          minFret -= 12;
          maxFret -= 12;
        } else if (minFret < 0) {
          minFret += 12;
          maxFret += 12;
        }
        minFret = Math.max(0, minFret);
        maxFret = Math.min(config.totalFrets, maxFret);
        boxBaseFret = minFret === 0 ? 1 : minFret + cagedBox.baseFretOffset;
      } else if (activeStepConfig.system === '3nps') {
        const npsBox =
          THREE_NPS_BASE_PATTERNS.find((p) => p.id === activeStepConfig.npsPatternId) ||
          THREE_NPS_BASE_PATTERNS[0];
        const targetRootIdx = getPitchClass(cleanStepRoot);
        const shift = targetRootIdx;

        minFret = npsBox.baseMinFret + shift;
        maxFret = npsBox.baseMaxFret + shift;
        if (maxFret > config.totalFrets) {
          minFret -= 12;
          maxFret -= 12;
        } else if (minFret < 0) {
          minFret += 12;
          maxFret += 12;
        }
        minFret = Math.max(0, minFret);
        maxFret = Math.min(config.totalFrets, maxFret);
        boxBaseFret = minFret === 0 ? 1 : minFret;
      }

      config.strings.forEach((str, sIdx) => {
        const stringCandidates: {
          fret: number;
          fn: { note: string; midi: number };
          isTargetTone: boolean;
          isChordTone: boolean;
          isScaleTone: boolean;
          isDimmed: boolean;
          interval: string;
          role: NoteRole;
        }[] = [];

        for (let fret = minFret; fret <= maxFret; fret++) {
          const fn = getFretNote(str.midi, fret);
          const pitch = fn.midi % 12;
          const chordMatch = chordNoteMap.get(pitch);
          const scaleMatch = scaleNoteMap.get(pitch);

          if (activeStepConfig.viewMode === 'chord_tones' || (customResource && customResource.type === 'arpeggio')) {
            if (chordMatch) {
              const isRoot = chordMatch.role === 'root' || pitch === cleanRootPitch;
              stringCandidates.push({
                fret,
                fn,
                isTargetTone: true,
                isChordTone: !isRoot,
                isScaleTone: false,
                isDimmed: false,
                interval: chordMatch.interval,
                role: isRoot ? 'root' : chordMatch.role,
              });
            }
          } else {
            if (chordMatch) {
              const isRoot = chordMatch.role === 'root' || pitch === cleanRootPitch;
              stringCandidates.push({
                fret,
                fn,
                isTargetTone: true,
                isChordTone: !isRoot,
                isScaleTone: false,
                isDimmed: false,
                interval: chordMatch.interval,
                role: isRoot ? 'root' : chordMatch.role,
              });
            } else if (scaleMatch) {
              const isRoot = scaleMatch.role === 'root' || pitch === cleanRootPitch;
              stringCandidates.push({
                fret,
                fn,
                isTargetTone: isRoot,
                isChordTone: false,
                isScaleTone: !isRoot,
                isDimmed: false,
                interval: scaleMatch.interval,
                role: isRoot ? 'root' : scaleMatch.role,
              });
            }
          }
        }

        // Si estamos en sistema 3 a 2, aplicamos la distribución de 2 o 3 notas por cuerda
        let chosenCandidates = stringCandidates;
        if (stringDistribution) {
          const distIdx = (config.strings.length - 1) - sIdx;
          const targetCount = stringDistribution[distIdx % stringDistribution.length] || 2;

          if (stringCandidates.length > targetCount) {
            const scored = stringCandidates.map((cand) => {
              const priority = cand.isTargetTone ? 0 : 1;
              const distFromBase = Math.abs(cand.fret - (boxBaseFret + 1.5));
              return { cand, score: priority * 100 + distFromBase };
            });
            scored.sort((a, b) => a.score - b.score);
            chosenCandidates = scored
              .slice(0, targetCount)
              .map((s) => s.cand)
              .sort((a, b) => a.fret - b.fret);
          }
        }

        // Asignar digitaciones ergonómicas
        const frets = chosenCandidates.map((c) => c.fret);
        const fingerMap = assignFingersToString(
          frets,
          boxBaseFret,
          activeStepConfig.system === '3nps' ? '3nps' : 'caged'
        );

        chosenCandidates.forEach((cand) => {
          const fa = fingerMap.get(cand.fret) || { finger: 0, isStretch: false };
          notes.push({
            stringIndex: sIdx,
            fret: cand.fret,
            note: getCleanNoteNameForTonality(
              cand.fn.midi % 12,
              cleanStepRoot,
              activeSpellingMode,
              cand.interval
            ),
            interval: cand.interval,
            role: cand.role,
            isTargetTone: cand.isTargetTone,
            isChordTone: cand.isChordTone,
            isScaleTone: cand.isScaleTone,
            isDimmed: cand.isDimmed,
            finger: fa.finger > 0 ? String(fa.finger) : undefined,
            fingerAssignment: fa,
            midi: cand.fn.midi,
          });
        });
      });

      return notes;
    }

    return [];
  }, [
    isEditorActive,
    editingGrid,
    customDbPattern,
    studyMode,
    scaleViewMode,
    fullNeckScaleNotes,
    activeCagedChord,
    rootNote,
    scaleResult,
    config,
    activeProgression,
    currentProgressionStepIndex,
    activeStepConfig,
    activeStepResourceId,
    previewBorrowedChord,
    cleanRootNote,
    tonalityMode,
    scaleKey,
  ]);

  const activeProgressionContextRoot = useMemo(() => {
    if (studyMode !== 'progressions') return cleanRootNote;
    if (previewBorrowedChord) return resolveCleanKeyRoot(previewBorrowedChord.rootNote);
    const resolved = resolveProgressionChords(activeProgression, cleanRootNote);
    const step = resolved[currentProgressionStepIndex] || resolved[0];
    return step ? resolveCleanKeyRoot(step.rootNote) : cleanRootNote;
  }, [studyMode, previewBorrowedChord, activeProgression, cleanRootNote, currentProgressionStepIndex]);

  const quickFretEditContextKey = useMemo(() => {
    if (studyMode === 'progressions') {
      const stepKey = previewBorrowedChord
        ? `borrowed_${previewBorrowedChord.id}`
        : `${selectedProgressionId}_${currentProgressionStepIndex}`;
      const patternSuffix =
        activeStepConfig.system === 'caged'
          ? activeStepConfig.cagedBoxId
          : activeStepConfig.system === '3nps'
          ? activeStepConfig.npsPatternId
          : activeStepConfig.system === 'three_to_two'
          ? activeStepConfig.threeToTwoPattern
          : 'all';
      return `prog_${instrument}_${stepKey}_${cleanRootNote}_${activeStepResourceId}_${activeStepConfig.system}_${patternSuffix}`;
    }
    return `scale_${instrument}_${cleanRootNote}_${scaleKey}_${scaleSystem}_${
      scaleViewMode === 'full_neck_map' ? 'full' : activePatternId
    }`;
  }, [
    studyMode,
    instrument,
    previewBorrowedChord,
    selectedProgressionId,
    currentProgressionStepIndex,
    cleanRootNote,
    activeStepResourceId,
    activeStepConfig,
    scaleKey,
    scaleSystem,
    scaleViewMode,
    activePatternId,
  ]);

  // Aplicar ediciones directas en el mástil (añadir, Nota Diana, ocultar) en Progresiones y Escalas
  const activeNotes: ActiveFretNote[] = useMemo(() => {
    if (
      (studyMode !== 'progressions' && studyMode !== 'scales') ||
      (isEditorActive && studyMode === 'scales')
    ) {
      return baseActiveNotes;
    }

    const edits = customFretEdits[quickFretEditContextKey];
    if (!edits || Object.keys(edits).length === 0) {
      return baseActiveNotes;
    }

    const contextRoot = studyMode === 'progressions' ? activeProgressionContextRoot : cleanRootNote;
    const contextRootPitch = getPitchClass(contextRoot);
    const seenKeys = new Set<string>();
    const merged: ActiveFretNote[] = [];

    baseActiveNotes.forEach((n) => {
      const key = `${n.stringIndex}_${n.fret}`;
      const action = edits[key];
      if (action === 'hidden') return;
      seenKeys.add(key);
      if (action === 'diana') {
        merged.push({
          ...n,
          isTargetTone: true,
          isDimmed: false,
        });
      } else {
        merged.push(n);
      }
    });

    Object.entries(edits).forEach(([key, action]) => {
      if ((action !== 'added' && action !== 'diana') || seenKeys.has(key)) return;
      const [sIdxStr, fretStr] = key.split('_');
      const sIdx = Number(sIdxStr);
      const fret = Number(fretStr);
      const str = config.strings[sIdx];
      if (!str || Number.isNaN(fret) || fret < 0 || fret > config.totalFrets) return;

      const fn = getFretNote(str.midi, fret);
      const semitone = ((fn.midi % 12) - contextRootPitch + 12) % 12;
      const intervalMeta = SEMITONE_INTERVAL_MAP[semitone] || { label: '', role: 'other' as NoteRole };
      const isDiana = action === 'diana';

      merged.push({
        stringIndex: sIdx,
        fret,
        note: getCleanNoteNameForTonality(
          fn.midi % 12,
          contextRoot,
          studyMode === 'scales' ? scaleKey : undefined
        ),
        interval: intervalMeta.label,
        role: isDiana ? 'root' : intervalMeta.role,
        isTargetTone: isDiana,
        isDimmed: false,
        midi: fn.midi,
      });
    });

    return merged;
  }, [
    baseActiveNotes,
    studyMode,
    isEditorActive,
    customFretEdits,
    quickFretEditContextKey,
    activeProgressionContextRoot,
    cleanRootNote,
    config.strings,
    config.totalFrets,
    scaleKey,
  ]);

  const hasCustomQuickFretEdits = useMemo(() => {
    const edits = customFretEdits[quickFretEditContextKey];
    return Boolean(edits && Object.keys(edits).length > 0);
  }, [customFretEdits, quickFretEditContextKey]);

  const handleQuickFretClick = useCallback(
    (stringIndex: number, fret: number) => {
      if (!isQuickFretEditActive) return;
      const noteKey = `${stringIndex}_${fret}`;
      const baseNote = baseActiveNotes.find(
        (n) => n.stringIndex === stringIndex && n.fret === fret
      );

      setCustomFretEdits((prev) => {
        const contextEdits = { ...(prev[quickFretEditContextKey] || {}) };
        const currentAction = contextEdits[noteKey];
        const isVisible =
          currentAction === 'hidden'
            ? false
            : Boolean(baseNote) || currentAction === 'added' || currentAction === 'diana';

        if (!isVisible) {
          if (baseNote) {
            delete contextEdits[noteKey];
          } else {
            contextEdits[noteKey] = 'added';
          }
        } else {
          const isAlreadyDiana =
            currentAction === 'diana' ||
            (!currentAction &&
              Boolean(
                baseNote &&
                  (baseNote.role === 'root' ||
                    baseNote.interval === 'R' ||
                    baseNote.isTargetTone)
              ));

          if (!isAlreadyDiana) {
            contextEdits[noteKey] = 'diana';
          } else if (baseNote) {
            contextEdits[noteKey] = 'hidden';
          } else {
            delete contextEdits[noteKey];
          }
        }

        const nextMap = { ...prev };
        if (Object.keys(contextEdits).length === 0) {
          delete nextMap[quickFretEditContextKey];
        } else {
          nextMap[quickFretEditContextKey] = contextEdits;
        }
        return nextMap;
      });
    },
    [isQuickFretEditActive, baseActiveNotes, quickFretEditContextKey]
  );

  const handleResetQuickFretEdits = useCallback(() => {
    setCustomFretEdits((prev) => {
      if (!prev[quickFretEditContextKey]) return prev;
      const next = { ...prev };
      delete next[quickFretEditContextKey];
      return next;
    });
  }, [quickFretEditContextKey]);

  // Rango de trastes enfocado
  const fretFocusRange: [number, number] | null = useMemo(() => {
    if (isEditorActive && studyMode === 'scales') {
      const frets: number[] = [];
      Object.values(editingGrid).forEach((list) => {
        list.forEach((n) => frets.push(n.fret));
      });
      if (frets.length > 0) {
        return [Math.min(...frets), Math.max(...frets)];
      }
      return scaleResult ? scaleResult.fretRange : [0, 12];
    }
    if (studyMode === 'chords') {
      const chordFrets = (activeCagedChord?.notes || []).map((n) => n.fret);
      if (chordFrets.length > 0) {
        return [Math.min(...chordFrets), Math.max(...chordFrets)];
      }
      return getCagedBoxFretRange(activeCagedBoxId, cleanRootNote);
    }
    if (studyMode === 'progressions') {
      const chordRoot = previewBorrowedChord
        ? previewBorrowedChord.rootNote
        : (resolveProgressionChords(activeProgression, cleanRootNote)[currentProgressionStepIndex] ||
            resolveProgressionChords(activeProgression, cleanRootNote)[0])?.rootNote || cleanRootNote;

      if (isFiveBoxScaleInProgression && activeStepConfig.system !== 'all') {
        const semitones =
          activeStepResourceId === 'major_pentatonic'
            ? [0, 2, 4, 7, 9]
            : activeStepResourceId === 'major_blues'
            ? [0, 2, 3, 4, 7, 9]
            : activeStepResourceId === 'minor_blues'
            ? [0, 3, 5, 6, 7, 10]
            : [0, 3, 5, 7, 10];
        const blueNoteSemitone =
          activeStepResourceId === 'major_blues'
            ? 3
            : activeStepResourceId === 'minor_blues'
            ? 6
            : undefined;
        const pentatonicBox = getPentatonicBoxNotesByString(
          config.strings,
          getPitchClass(chordRoot),
          semitones,
          activeStepConfig.cagedBoxId,
          config.totalFrets,
          blueNoteSemitone
        );
        return [pentatonicBox.minFret, pentatonicBox.maxFret];
      }

      if (activeStepConfig.system === 'three_to_two') {
        const targetRootIdx = getPitchClass(chordRoot);
        const shift = targetRootIdx;
        const pat = getThreeToTwoPattern(activeStepConfig.threeToTwoPattern);
        let minF = pat.baseMinFret + shift;
        let maxF = pat.baseMaxFret + shift;
        if (maxF > config.totalFrets) {
          minF -= 12;
          maxF -= 12;
        } else if (minF < 0) {
          minF += 12;
          maxF += 12;
        }
        return [Math.max(0, minF), Math.min(config.totalFrets, maxF)];
      }
      if (activeStepConfig.system === 'caged') {
        return getCagedBoxFretRange(activeStepConfig.cagedBoxId, chordRoot);
      }
      if (activeStepConfig.system === '3nps') {
        const targetRootIdx = getPitchClass(chordRoot);
        const shift = targetRootIdx;
        const npsPat =
          THREE_NPS_BASE_PATTERNS.find((p) => p.id === activeStepConfig.npsPatternId) ||
          THREE_NPS_BASE_PATTERNS[0];
        let minF = npsPat.baseMinFret + shift;
        let maxF = npsPat.baseMaxFret + shift;
        if (maxF > config.totalFrets) {
          minF -= 12;
          maxF -= 12;
        } else if (minF < 0) {
          minF += 12;
          maxF += 12;
        }
        return [Math.max(0, minF), Math.min(config.totalFrets, maxF)];
      }
      return null;
    }
    if (studyMode === 'scales') {
      if (scaleViewMode === 'full_neck_map') {
        return scaleResult ? scaleResult.fretRange : [0, 24];
      }
      if (customDbPattern && customDbPattern.notesData.length > 0) {
        const targetRootIdx = getPitchClass(cleanRootNote);
        const shift = targetRootIdx;

        let minF = customDbPattern.minFret + shift;
        let maxF = customDbPattern.maxFret + shift;
        if (maxF > config.totalFrets) {
          minF -= 12;
          maxF -= 12;
        } else if (minF < 0) {
          minF += 12;
          maxF += 12;
        }
        return [minF, maxF];
      }
      return scaleResult ? scaleResult.fretRange : null;
    }
    return null;
  }, [
    isEditorActive,
    editingGrid,
    customDbPattern,
    studyMode,
    scaleViewMode,
    activeCagedBoxId,
    activeCagedChord,
    activeStepConfig,
    threeToTwoLayout,
    scaleSystem,
    activeProgression,
    currentProgressionStepIndex,
    scaleResult,
    cleanRootNote,
    config.totalFrets,
    config.strings,
    previewBorrowedChord,
    isFiveBoxScaleInProgression,
    activeStepResourceId,
  ]);

  // Audio: Rasguear Acorde CAGED (de grave a agudo)
  const handlePlayCagedStrum = useCallback(() => {
    if (!activeCagedChord || activeCagedChord.notes.length === 0) return;
    const sorted = [...activeCagedChord.notes].sort((a, b) => b.stringIndex - a.stringIndex);
    const midis = sorted.map((n) => {
      const str = config.strings[n.stringIndex];
      return (str?.midi ?? 40) + n.fret;
    });
    getFretboardAudioEngine().playChord(midis, 'strum');
  }, [activeCagedChord, config]);

  // Audio: Arpegiar Acorde CAGED
  const handlePlayCagedArpeggio = useCallback(() => {
    if (!activeCagedChord || activeCagedChord.notes.length === 0) return;
    const sorted = [...activeCagedChord.notes].sort((a, b) => b.stringIndex - a.stringIndex);
    const midis = sorted.map((n) => {
      const str = config.strings[n.stringIndex];
      return (str?.midi ?? 40) + n.fret;
    });
    getFretboardAudioEngine().playChord(midis, 'arpeggio');
  }, [activeCagedChord, config]);

  // Modo Progresiones: Secuenciador con reproducción continua
  const progTimerRef = useRef<NodeJS.Timeout | null>(null);

  const advanceProgressionStep = useCallback(() => {
    const prog = activeProgression;

    setCurrentProgressionStepIndex((prev) => {
      const nextIdx = (prev + 1) % prog.steps.length;

      const resolved = resolveProgressionChords(prog, cleanRootNote);
      const stepChord = resolved[nextIdx];
      if (stepChord) {
        const chordNotes = getChordNoteList(stepChord.rootNote, stepChord.chordKey);
        const rootMidi = 40 + getPitchClass(stepChord.rootNote);
        const midis = chordNotes.map((cn) => rootMidi + cn.interval.semitones);
        getFretboardAudioEngine().playChord(midis, 'strum', 0.05);
      }

      return nextIdx;
    });
  }, [activeProgression, cleanRootNote]);

  const prevProgressionStep = useCallback(() => {
    const prog = activeProgression;
    setCurrentProgressionStepIndex((prev) => (prev - 1 + prog.steps.length) % prog.steps.length);
  }, [activeProgression]);

  useEffect(() => {
    if (progressionPlaying && studyMode === 'progressions') {
      const barDurationMs = (60 / bpm) * 4 * 1000;
      progTimerRef.current = setInterval(() => {
        advanceProgressionStep();
      }, barDurationMs);
    } else {
      if (progTimerRef.current) {
        clearInterval(progTimerRef.current);
        progTimerRef.current = null;
      }
    }
    return () => {
      if (progTimerRef.current) {
        clearInterval(progTimerRef.current);
      }
    };
  }, [progressionPlaying, studyMode, bpm, advanceProgressionStep]);

  // Navegación bidireccional entre Cajas CAGED, Patrones de Escalas y Progresiones
  const handlePrevBox = useCallback(() => {
    if (studyMode === 'chords') {
      setActiveCagedBoxId((prev) => (prev === 1 ? 5 : prev - 1));
      setCustomChordNotes(null);
    } else if (studyMode === 'scales') {
      const maxPat = scaleSystem === 'caged' ? 5 : 7;
      setActivePatternId((prev) => (prev === 1 ? maxPat : prev - 1));
    } else if (studyMode === 'progressions') {
      setPreviewBorrowedChord(null);
      prevProgressionStep();
    }
  }, [studyMode, scaleSystem, prevProgressionStep]);

  const handleNextBox = useCallback(() => {
    if (studyMode === 'chords') {
      setActiveCagedBoxId((prev) => (prev === 5 ? 1 : prev + 1));
      setCustomChordNotes(null);
    } else if (studyMode === 'scales') {
      const maxPat = scaleSystem === 'caged' ? 5 : 7;
      setActivePatternId((prev) => (prev === maxPat ? 1 : prev + 1));
    } else if (studyMode === 'progressions') {
      setPreviewBorrowedChord(null);
      advanceProgressionStep();
    }
  }, [studyMode, scaleSystem, advanceProgressionStep]);

  // Badge Limpio y No Truncado para la Cabecera del Mástil
  const chordBadgeText = useMemo(() => {
    if (studyMode === 'chords') {
      const box = CAGED_BOX_DEFINITIONS.find((b) => b.id === activeCagedBoxId);
      const chordName = activeCagedChord?.chordName || cleanRootNote;
      const zoneLetter = activeCagedChord?.zoneShapeLetter || box?.shapeLetter || 'C';
      const actualLetter = activeCagedChord?.actualShapeLetter || zoneLetter;
      const chordFrets = (activeCagedChord?.notes || []).map((n) => n.fret);
      let rangeStr = '';
      if (chordFrets.length > 0) {
        const minF = Math.min(...chordFrets);
        const maxF = Math.max(...chordFrets);
        rangeStr = minF === maxF ? `Tr. ${minF}` : `Tr. ${minF}–${maxF}`;
      } else if (fretFocusRange) {
        rangeStr = `Tr. ${fretFocusRange[0]}–${fretFocusRange[1]}`;
      }
      return `${chordName} • Forma ${actualLetter} (Zona ${zoneLetter}${rangeStr ? ` • ${rangeStr}` : ''})`;
    }
    if (studyMode === 'scales') {
      const patLabel = (scaleSystem === 'caged' ? CAGED_BOXES : THREE_NPS_PATTERNS).find(
        (p) => p.id === activePatternId
      )?.shortLabel;
      const rangeStr = fretFocusRange ? `Tr. ${fretFocusRange[0]}–${fretFocusRange[1]}` : '';
      return `${cleanRootNote} ${SCALES_CATALOG[scaleKey]?.name || ''} • ${patLabel || ''}${rangeStr ? ` (${rangeStr})` : ''}`;
    }
    if (studyMode === 'progressions') {
      if (previewBorrowedChord) {
        return `🔀 ${previewBorrowedChord.chordName} (${previewBorrowedChord.degreeDisplay}) • ${previewBorrowedChord.suggestedScaleName}`;
      }
      if (currentImprovGuide) {
        return `${currentImprovGuide.chordName} (${currentImprovGuide.degreeRoman}) • ${currentImprovGuide.primaryMode.name}`;
      }
      return `${cleanRootNote} ${activeProgression?.name || ''}`;
    }
    return '';
  }, [
    studyMode,
    activeCagedBoxId,
    activeCagedChord,
    cleanRootNote,
    fretFocusRange,
    scaleSystem,
    activePatternId,
    scaleKey,
    currentImprovGuide,
    activeProgression,
    previewBorrowedChord,
  ]);

  return (
    // 1. Contenedor Raíz Blindado contra Desbordamiento Horizontal
    <div className="w-full max-w-full overflow-x-hidden min-h-screen bg-[#e5e9f0] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col transition-colors duration-200">
      <main className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 pt-2 pb-4 sm:py-3 flex flex-col gap-2 min-w-0 flex-1">
        {/* Barra de Herramientas Compacta (Controles Arriba) */}
        <FretboardToolbar
          studyMode={studyMode}
          onStudyModeChange={setStudyMode}
          instrument={instrument}
          onInstrumentChange={setInstrument}
          rootNote={cleanRootNote}
          onRootNoteChange={handleRootNoteChange}
          tonalityMode={tonalityMode}
          onTonalityModeChange={(mode) => {
            setTonalityMode(mode);
            setActiveVariationId(null);
            setCustomChordNotes(null);
          }}
          scaleKey={scaleKey}
          onScaleKeyChange={setScaleKey}
          displayMode={displayMode}
          onDisplayModeChange={setDisplayMode}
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
            setProgressionPlaying((prev) => !prev);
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
          }}
          currentProgressionStepIndex={currentProgressionStepIndex}
          bpm={bpm}
          onBpmChange={setBpm}
          progressionsList={allProgressions}
          onOpenCreateModal={handleOpenCreateModal}
          onEditProgression={handleEditProgression}
          onDeleteProgression={handleDeleteProgression}
          onRemoveProgressionStep={handleRemoveProgressionStep}
          stepScaleOverrides={activeProgStepScaleOverrides}
        />

        {/* 3.0.1 Panel Unificado de Guía de Improvisación + Intercambio Modal (Pestaña Progresiones) */}
        {studyMode === 'progressions' && (
          <ProgressionImprovPanel
            currentChord={currentImprovGuide}
            improvMode={activeStepConfig.viewMode}
            onImprovModeChange={(mode) =>
              updateActiveStepConfig({
                viewMode: mode === 'chord_tones' ? 'chord_tones' : 'both',
              })
            }
            selectedResourceId={activeStepResourceId}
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
            progressionSystem={activeStepConfig.system}
            onProgressionSystemChange={(sys) => updateActiveStepConfig({ system: sys })}
            activeCagedBoxId={activeStepConfig.cagedBoxId}
            onSelectCagedBoxId={(boxId) =>
              updateActiveStepConfig({
                system: 'caged',
                cagedBoxId: boxId,
                boxIndex: boxId - 1,
              })
            }
            activeNpsPatternId={activeStepConfig.npsPatternId}
            onSelectNpsPatternId={(patId) =>
              updateActiveStepConfig({
                system: '3nps',
                npsPatternId: patId,
              })
            }
            selectedThreeToTwoPattern={activeStepConfig.threeToTwoPattern}
            onSelectThreeToTwoPattern={(patId) =>
              updateActiveStepConfig({
                system: 'three_to_two',
                threeToTwoPattern: patId,
              })
            }
            tonalityRoot={cleanRootNote}
            activeBorrowedChordId={previewBorrowedChord?.id}
            onSelectBorrowedChord={handleSelectBorrowedChord}
            onAddBorrowedChordToProgression={handleAddBorrowedChordToProgression}
            onReplaceCurrentProgressionChord={handleReplaceCurrentProgressionChord}
            isPentatonicScale={isFiveBoxScaleInProgression}
            currentProgressionStep={currentResolvedStepInfo}
            matchingBorrowedStepIndex={matchingBorrowedStepIndex}
            canRemoveProgressionStep={activeProgression.steps.length > 1}
            onRemoveProgressionStep={handleRemoveProgressionStep}
          />
        )}

        {/* 3.0 Laboratorio de Armonía Diatónica CAGED (Pestaña Acordes) */}
        {studyMode === 'chords' && (
          <CagedHarmonicChordsView
            selectedKeyRoot={cleanRootNote}
            onKeyRootChange={handleRootNoteChange}
            tonalityMode={tonalityMode}
            onTonalityModeChange={(mode) => {
              setTonalityMode(mode);
              setActiveVariationId(null);
              setCustomChordNotes(null);
            }}
            activeCagedBoxId={activeCagedBoxId}
            onSelectCagedBoxId={(boxId) => {
              setActiveCagedBoxId(boxId);
              setCustomChordNotes(null);
            }}
            activeChordDegreeIndex={activeChordDegreeIndex}
            onSelectChordDegreeIndex={(degIdx) => {
              setActiveChordDegreeIndex(degIdx);
              setActiveVariationId(null);
              setCustomChordNotes(null);
            }}
            activeExtensionFamily={activeExtensionFamily}
            onSelectExtensionFamily={(fam) => {
              setActiveExtensionFamily(fam);
              setActiveVariationId(null);
              setCustomChordNotes(null);
            }}
            onPlayStrum={handlePlayCagedStrum}
            onPlayArpeggio={handlePlayCagedArpeggio}
            displayMode={displayMode}
            onDisplayModeChange={setDisplayMode}
            instrumentType={instrument}
            isEditing={isChordEditorActive}
            onToggleEditing={handleToggleChordEditor}
            onSaveToDB={handleSaveChordToDb}
            onResetFactory={handleResetChordDb}
            isSaving={isSavingChordDb}
            isCustom={isCustomChordFromDb}
            activeVariationId={activeVariationId}
            onSelectVariation={(v) => {
              setActiveVariationId((prev) => (prev === v.id ? null : v.id));
              setCustomChordNotes(null);
            }}
            activeChordOverride={activeCagedChord}
          />
        )}

        {/* 3.1 Controles Biomecánicos del Sistema Dual de Escalas (CAGED vs 3NPS) */}
        {studyMode === 'scales' && (
          <ScaleSystemControls
            system={scaleSystem}
            onSystemChange={(sys) => {
              setScaleSystem(sys);
              setActivePatternId(1);
            }}
            activePatternId={activePatternId}
            onSelectPatternId={setActivePatternId}
            displayMode={displayMode}
            onDisplayModeChange={setDisplayMode}
            scaleViewMode={scaleViewMode}
            onScaleViewModeChange={setScaleViewMode}
            threeToTwoLayout={threeToTwoLayout}
            onThreeToTwoLayoutChange={setThreeToTwoLayout}
          />
        )}

        {/* 3.2 Barra del Editor Visual de Patrones y Generador de Código TS/JSON (solo en vista por caja) */}
        {studyMode === 'scales' && scaleViewMode === 'single_box' && (
          <ScalePatternExportBar
            isEditorActive={isEditorActive}
            onToggleEditor={handleToggleEditor}
            patternName={
              scaleSystem === 'caged'
                ? `${rootNote} ${SCALES_CATALOG[scaleKey]?.name || ''} - Caja ${activePatternId} (${CAGED_BOXES.find((p) => p.id === activePatternId)?.shortLabel || ''})`
                : `${rootNote} ${SCALES_CATALOG[scaleKey]?.name || ''} - Patrón ${activePatternId} (${THREE_NPS_PATTERNS.find((p) => p.id === activePatternId)?.shortLabel || ''})`
            }
            minFret={editorMinFret}
            maxFret={editorMaxFret}
            stringsFrets={editingGrid}
            onClearGrid={handleClearEditorGrid}
            onResetGrid={handleResetEditorGrid}
            touchMode={editorTouchMode}
            onTouchModeChange={setEditorTouchMode}
            isCustomFromDb={isCustomFromDb}
            isSavingDb={isSavingDb}
            onSaveToDb={handleSaveToDb}
            onResetDb={handleResetDb}
          />
        )}

        {/* 4. El Diapasón como Protagonista Central (Visible Inmediatamente) */}
        <InteractiveFretboard
          instrument={instrument}
          activeNotes={activeNotes}
          displayMode={displayMode}
          onDisplayModeChange={setDisplayMode}
          fretFocusRange={fretFocusRange}
          viewMode={fretboardViewMode}
          onViewModeChange={setFretboardViewMode}
          studyMode={studyMode}
          onPlayStrum={studyMode === 'chords' ? handlePlayCagedStrum : undefined}
          onPlayArpeggio={studyMode === 'chords' ? handlePlayCagedArpeggio : undefined}
          onToggleEditing={
            studyMode === 'chords'
              ? handleToggleChordEditor
              : () => {
                  setIsEditorActive(false);
                  setIsQuickFretEditActive((prev) => !prev);
                }
          }
          isEditingVoicing={studyMode === 'chords' ? isChordEditorActive : isQuickFretEditActive}
          editButtonLabel={studyMode === 'chords' ? 'Editar Voicing' : 'Editar'}
          onResetCustomEdits={studyMode !== 'chords' ? handleResetQuickFretEdits : undefined}
          hasCustomEdits={studyMode !== 'chords' ? hasCustomQuickFretEdits : false}
          editorHintText={
            isQuickFretEditActive && studyMode !== 'chords'
              ? '✏️ Editar Mástil: toca vacío para añadir • 1er toque = Nota Diana dorada • 2º toque = ocultar'
              : undefined
          }
          onPrevBox={handlePrevBox}
          onNextBox={handleNextBox}
          chordBadge={chordBadgeText}
          scrollTriggerKey={
            studyMode === 'progressions'
              ? `prog_${selectedProgressionId}_${currentProgressionStepIndex}_${previewBorrowedChord?.id || ''}`
              : studyMode === 'chords'
              ? `chords_${cleanRootNote}_${tonalityMode}_${activeCagedBoxId}_${activeChordDegreeIndex}_${activeExtensionFamily}_${activeVariationId || ''}`
              : undefined
          }
          isEditorActive={
            (isEditorActive && studyMode === 'scales' && scaleViewMode === 'single_box') ||
            (isChordEditorActive && studyMode === 'chords') ||
            (isQuickFretEditActive && (studyMode === 'progressions' || studyMode === 'scales'))
          }
          onFretClickInEditor={
            studyMode === 'chords'
              ? handleChordFretClick
              : isQuickFretEditActive
              ? handleQuickFretClick
              : handleFretClickInEditor
          }
          onToggleRootInEditor={studyMode === 'chords' ? handleChordToggleRoot : handleToggleRootInEditor}
          topBanner={
            studyMode === 'scales' && scaleViewMode === 'full_neck_map' ? (
              <PositionMapBrackets
                zones={positionZones}
                activeZoneId={activePatternId}
                onSelectZone={setActivePatternId}
                totalFrets={config.totalFrets}
              />
            ) : undefined
          }
          title={
            studyMode === 'chords'
              ? `${cleanRootNote} ${TONALITY_MODE_LABELS[tonalityMode]} • ${activeCagedChord?.fullName || ''} (Forma ${activeCagedChord?.actualShapeLetter || CAGED_BOX_DEFINITIONS.find((b) => b.id === activeCagedBoxId)?.shapeLetter || 'C'} • Zona ${activeCagedChord?.zoneShapeLetter || CAGED_BOX_DEFINITIONS.find((b) => b.id === activeCagedBoxId)?.shapeLetter || 'C'})`
              : studyMode === 'scales'
              ? `${scaleViewMode === 'full_neck_map' ? '🌐 [MÁSTIL COMPLETO] ' : ''}${isEditorActive ? '🛠️ [MODO EDITOR ACTIVO] ' : isCustomFromDb ? '☁️ [PERSONALIZADO EN NUBE] ' : ''}${cleanRootNote} ${SCALES_CATALOG[scaleKey]?.name || ''} • ${scaleSystem === 'caged' ? 'CAGED' : '3NPS'} (${(scaleSystem === 'caged' ? CAGED_BOXES : THREE_NPS_PATTERNS).find((p) => p.id === activePatternId)?.shortLabel || ''})`
              : currentImprovGuide ? `${currentImprovGuide.chordName} (${currentImprovGuide.degreeRoman}) • ${currentImprovGuide.primaryMode.name}` : `${cleanRootNote} ${activeProgression?.name || ''}`
          }
        />

        {/* 5. Información Teórica en Acordeón Colapsable Abajo */}
        <ChordTheoryAccordion
          studyMode={studyMode}
          instrument={instrument}
          rootNote={cleanRootNote}
          scaleKey={scaleKey}
          selectedProgressionId={selectedProgressionId}
          currentProgressionStepIndex={safeCurrentStepIndex}
          cagedChord={activeCagedChord}
          cagedBoxName={`Forma ${activeCagedChord?.actualShapeLetter || CAGED_BOX_DEFINITIONS.find((b) => b.id === activeCagedBoxId)?.shapeLetter || 'C'} (Zona ${activeCagedChord?.zoneShapeLetter || CAGED_BOX_DEFINITIONS.find((b) => b.id === activeCagedBoxId)?.shapeLetter || 'C'})`}
          activeProgression={activeProgression}
          previewBorrowedChord={previewBorrowedChord}
          activeScaleName={currentImprovGuide?.primaryMode.name}
          activeScaleId={activeStepResourceId}
        />

        {/* Modal Creador / Editor de Progresiones con Grados Táctiles */}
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
              const next: Record<string, ProgressionStepConfig> = {};
              Object.entries(prev).forEach(([k, v]) => {
                if (!k.startsWith(prefix)) next[k] = v;
              });
              return next;
            });
            setSelectedProgressionId(def.id);
            setCurrentProgressionStepIndex((prev) =>
              Math.min(prev, Math.max(0, def.steps.length - 1))
            );
            showProgressionToast('Progresión actualizada');
          }}
        />

        {progressionToast && (
          <div
            className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 border text-xs font-bold shadow-xl backdrop-blur-md pointer-events-none ${
              progressionToast.tone === 'emerald'
                ? 'border-emerald-500/60 text-emerald-300'
                : progressionToast.tone === 'amber'
                ? 'border-amber-500/60 text-amber-300'
                : 'border-cyan-500/50 text-cyan-300'
            }`}
          >
            💾 {progressionToast.message}
          </div>
        )}
      </main>
    </div>
  );
}
