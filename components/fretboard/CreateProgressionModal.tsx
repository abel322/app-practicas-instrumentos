'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Save, Music2 } from 'lucide-react';
import {
  getImprovOptionsForChord,
  findImprovResourceById,
  normalizeScaleId,
} from '@/lib/music-theory/chordImprovOptions';
import {
  ProgressionDef,
  ProgressionFretboardSystem,
  ProgressionStepViewMode,
} from '@/lib/music-theory/fretboard';

export interface CustomChordStep {
  degreeLabel: string;
  bars: number;
  scaleId?: string;
  assignedImprovResourceId?: string;
  isBorrowed?: boolean;
  system?: ProgressionFretboardSystem;
  cagedBoxId?: number;
  boxIndex?: number;
  npsPatternId?: number;
  threeToTwoPattern?: string;
  viewMode?: ProgressionStepViewMode;
}

const AVAILABLE_DEGREES = [
  { label: 'I', category: 'Diatónico' },
  { label: 'ii', category: 'Diatónico' },
  { label: 'iii', category: 'Diatónico' },
  { label: 'IV', category: 'Diatónico' },
  { label: 'V', category: 'Diatónico' },
  { label: 'vi', category: 'Diatónico' },
  { label: 'vii°', category: 'Diatónico' },
  { label: 'Imaj7', category: 'Séptimas' },
  { label: 'ii7', category: 'Séptimas' },
  { label: 'iii7', category: 'Séptimas' },
  { label: 'IVmaj7', category: 'Séptimas' },
  { label: 'V7', category: 'Séptimas' },
  { label: 'vi7', category: 'Séptimas' },
  { label: 'viiø7', category: 'Séptimas' },
  { label: 'iv', category: 'Intercambio' },
  { label: 'iv7', category: 'Intercambio' },
  { label: '♭VI', category: 'Intercambio' },
  { label: '♭VImaj7', category: 'Intercambio' },
  { label: '♭VII', category: 'Intercambio' },
  { label: '♭VII7', category: 'Intercambio' },
  { label: '♭III', category: 'Intercambio' },
  { label: '♭II', category: 'Intercambio' },
];

interface CreateProgressionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newProgression: any) => void;
  editingProgression?: ProgressionDef | null;
  onUpdated?: (updatedProgression: any) => void;
}

const FIXED_CATEGORIES = ['Personalizada', 'Jazz / Blues', 'Pop / Worship', 'Rock / Alternativo'];

export function CreateProgressionModal({
  isOpen,
  onClose,
  onCreated,
  editingProgression,
  onUpdated,
}: CreateProgressionModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Personalizada');
  const [chords, setChords] = useState<CustomChordStep[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProgression) {
      setName(editingProgression.name.replace(/^★\s*/, ''));
      setCategory(editingProgression.genre || 'Personalizada');
      setChords(
        editingProgression.steps.map((s) => {
          const scaleId = normalizeScaleId(s.scaleId ?? s.assignedImprovResourceId);
          return {
            degreeLabel: s.roman,
            bars: s.bars || 2,
            scaleId,
            assignedImprovResourceId: scaleId,
            ...(s.isBorrowed ? { isBorrowed: true } : {}),
            ...(s.system !== undefined ? { system: s.system } : {}),
            ...(s.cagedBoxId !== undefined ? { cagedBoxId: s.cagedBoxId, boxIndex: s.cagedBoxId - 1 } : s.boxIndex !== undefined ? { boxIndex: s.boxIndex, cagedBoxId: s.boxIndex + 1 } : {}),
            ...(s.npsPatternId !== undefined ? { npsPatternId: s.npsPatternId } : {}),
            ...(s.threeToTwoPattern !== undefined ? { threeToTwoPattern: s.threeToTwoPattern } : {}),
            ...(s.viewMode !== undefined ? { viewMode: s.viewMode } : {}),
          };
        })
      );
    } else {
      setName('');
      setCategory('Personalizada');
      setChords([]);
    }
  }, [isOpen, editingProgression]);

  if (!isOpen) return null;

  const handleAddDegree = (degreeLabel: string) => {
    setChords([
      ...chords,
      {
        degreeLabel,
        bars: 2,
        scaleId: 'auto',
        assignedImprovResourceId: 'auto',
      },
    ]);
  };

  const handleRemoveChord = (index: number) => {
    setChords(chords.filter((_, i) => i !== index));
  };

  const handleUpdateBars = (index: number, bars: number) => {
    const updated = [...chords];
    updated[index] = { ...updated[index], bars };
    setChords(updated);
  };

  const handleUpdateImprov = (index: number, resourceId: string) => {
    const normalizedId = normalizeScaleId(resourceId);
    const updated = [...chords];
    updated[index] = {
      ...updated[index],
      scaleId: normalizedId,
      assignedImprovResourceId: normalizedId,
    };
    setChords(updated);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || chords.length === 0) return;

    const chordsPayload = chords.map((c) => {
      const scaleId = normalizeScaleId(c.scaleId ?? c.assignedImprovResourceId);
      return {
        degreeLabel: c.degreeLabel,
        degree: c.degreeLabel,
        bars: c.bars || 2,
        scaleId,
        assignedImprovResourceId: scaleId,
        ...(c.isBorrowed ? { isBorrowed: true } : {}),
        ...(c.system !== undefined ? { system: c.system } : {}),
        ...(c.cagedBoxId !== undefined ? { cagedBoxId: c.cagedBoxId, boxIndex: c.cagedBoxId - 1 } : c.boxIndex !== undefined ? { boxIndex: c.boxIndex, cagedBoxId: c.boxIndex + 1 } : {}),
        ...(c.npsPatternId !== undefined ? { npsPatternId: c.npsPatternId } : {}),
        ...(c.threeToTwoPattern !== undefined ? { threeToTwoPattern: c.threeToTwoPattern } : {}),
        ...(c.viewMode !== undefined ? { viewMode: c.viewMode } : {}),
      };
    });

    setIsSubmitting(true);
    try {
      if (editingProgression) {
        const res = await fetch(`/api/progressions/${encodeURIComponent(editingProgression.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name.trim(), category, chords: chordsPayload }),
        });

        if (res.ok) {
          const updated = await res.json();
          onUpdated?.(updated);
          onClose();
        } else {
          const fallbackUpdated = {
            id: editingProgression.id,
            name: name.trim(),
            category,
            chordsJson: chordsPayload,
          };
          onUpdated?.(fallbackUpdated);
          onClose();
        }
        return;
      }

      const res = await fetch('/api/progressions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), category, chords: chordsPayload }),
      });

      if (res.ok) {
        const created = await res.json();
        onCreated(created);
        onClose();
        setName('');
        setChords([]);
      } else {
        // Fallback local en caso de que la BD remota no esté conectada en ese instante
        const fallbackCreated = {
          id: `custom_${Date.now()}`,
          name: name.trim(),
          category,
          chordsJson: chordsPayload,
          createdAt: new Date().toISOString(),
        };
        onCreated(fallbackCreated);
        onClose();
        setName('');
        setChords([]);
      }
    } catch (err) {
      console.error(err);
      if (editingProgression) {
        const fallbackUpdated = {
          id: editingProgression.id,
          name: name.trim(),
          category,
          chordsJson: chordsPayload,
        };
        onUpdated?.(fallbackUpdated);
        onClose();
      } else {
        const fallbackCreated = {
          id: `custom_${Date.now()}`,
          name: name.trim(),
          category,
          chordsJson: chordsPayload,
          createdAt: new Date().toISOString(),
        };
        onCreated(fallbackCreated);
        onClose();
        setName('');
        setChords([]);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 select-none">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
            <Music2 className="w-4 h-4" />
            <span>
              {editingProgression
                ? 'Editar Progresión & Asignar Improvisación'
                : 'Crear Progresión & Asignar Improvisación'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Nombre:</label>
              <input
                type="text"
                placeholder="Ej. Balada Neo-Soul, Jazz Turnaround..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Categoría:</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
              >
                {!FIXED_CATEGORIES.includes(category) && (
                  <option value={category}>{category}</option>
                )}
                <option value="Personalizada">Personalizada</option>
                <option value="Jazz / Blues">Jazz / Blues</option>
                <option value="Pop / Worship">Pop / Worship</option>
                <option value="Rock / Alternativo">Rock / Alternativo</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1.5">
              Secuencia Armónica ({chords.length} acordes):
            </label>
            {chords.length === 0 ? (
              <div className="p-4 rounded-2xl border border-dashed border-slate-800 text-center text-slate-500 text-xs">
                Toca las etiquetas de grados abajo para agregar acordes a la progresión
              </div>
            ) : (
              <div className="flex items-center gap-2 overflow-x-auto p-2 bg-slate-950 rounded-2xl border border-slate-800/80 min-h-[72px]">
                {chords.map((chord, idx) => {
                  const options = getImprovOptionsForChord(chord.degreeLabel);
                  const currentScaleId = normalizeScaleId(chord.scaleId ?? chord.assignedImprovResourceId);
                  const scalesList = options.filter(
                    (o) => o.type === 'scale' && !o.id.includes('blues')
                  );
                  const pentatonicsList = options.filter(
                    (o) => o.type === 'pentatonic' || o.id.includes('blues')
                  );
                  const arpeggiosList = options.filter((o) => o.type === 'arpeggio');
                  const isMissingFromOptions =
                    currentScaleId !== 'auto' && !options.some((o) => o.id === currentScaleId);
                  const fallbackOption = isMissingFromOptions
                    ? findImprovResourceById(currentScaleId, chord.degreeLabel)
                    : null;

                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center gap-1.5 bg-slate-900 border border-cyan-800/60 p-2 rounded-xl shrink-0"
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-sm font-black text-cyan-300 font-mono">
                          {chord.degreeLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveChord(idx)}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <select
                        value={chord.bars}
                        onChange={(e) => handleUpdateBars(idx, Number(e.target.value))}
                        className="bg-slate-950 border border-slate-800 text-[10px] text-amber-400 font-mono rounded px-1.5 py-0.5 w-full"
                      >
                        <option value={1}>1 compás</option>
                        <option value={2}>2 compases</option>
                        <option value={4}>4 compases</option>
                      </select>

                      <select
                        value={currentScaleId}
                        onChange={(e) => handleUpdateImprov(idx, e.target.value)}
                        className="bg-slate-950 border border-cyan-900/60 text-[10px] text-cyan-300 font-bold rounded px-1.5 py-0.5 max-w-[140px] w-full truncate"
                        title="Escala o modo asignado para improvisar sobre este acorde"
                      >
                        <option value="auto">💡 Auto (Modo del grado)</option>
                        {fallbackOption && (
                          <option value={currentScaleId}>🎼 {fallbackOption.name}</option>
                        )}
                        {scalesList.length > 0 && (
                          <optgroup label="🎼 Modos y Escalas">
                            {scalesList.map((res) => (
                              <option key={res.id} value={res.id}>
                                🎼 {res.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {pentatonicsList.length > 0 && (
                          <optgroup label="🎸 Pentatónicas y Blues">
                            {pentatonicsList.map((res) => (
                              <option key={res.id} value={res.id}>
                                🎸 {res.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {arpeggiosList.length > 0 && (
                          <optgroup label="🎯 Arpegios">
                            {arpeggiosList.map((res) => (
                              <option key={res.id} value={res.id}>
                                🎯 {res.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 pt-1 border-t border-slate-800/60">
            <label className="text-xs font-bold text-slate-400">
              Toca para agregar a la secuencia:
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
              {AVAILABLE_DEGREES.map((deg) => (
                <button
                  key={deg.label}
                  type="button"
                  onClick={() => handleAddDegree(deg.label)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold font-mono border transition-all active:scale-95 flex items-center gap-1 ${
                    deg.category === 'Intercambio'
                      ? 'bg-indigo-950/50 hover:bg-indigo-900 text-indigo-300 border-indigo-800/50'
                      : deg.category === 'Séptimas'
                      ? 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-slate-700'
                      : 'bg-slate-800/80 hover:bg-slate-700 text-amber-300 border-slate-700'
                  }`}
                >
                  <Plus className="w-3 h-3 opacity-60" />
                  <span>{deg.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2 mt-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || chords.length === 0 || !name.trim()}
              className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-cyan-950/50"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Guardando...'
                  : editingProgression
                  ? 'Guardar Cambios'
                  : 'Guardar Progresión'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateProgressionModal;

