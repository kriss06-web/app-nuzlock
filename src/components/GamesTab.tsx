import React, { useState } from 'react';
import { NuzlockeRun } from '../types';
import { createCustomGameRun, getGameShortCode, isPokemonZRun, isPokemonAnilRun } from '../utils/storage';
import { GAME_THEMES, getGameTheme } from '../utils/gameTheme';
import {
  Gamepad2,
  Plus,
  CheckCircle2,
  Swords,
  Trophy,
  Skull,
  MapPin,
  Trash2,
  Edit2,
  Copy,
  X,
  ArrowRight,
  Archive,
  ShieldCheck,
  FileText,
  Sparkles,
} from 'lucide-react';

interface GamesTabProps {
  runs: NuzlockeRun[];
  activeRunId: string;
  onSelectRun: (runId: string, goToParty?: boolean) => void;
  onCreateRun: (newRun: NuzlockeRun) => void;
  onUpdateRunMeta: (
    runId: string,
    updates: Partial<Pick<NuzlockeRun, 'gameTitle' | 'gameShortCode' | 'title' | 'trainerName' | 'theme'>>
  ) => void;
  onDuplicateRun: (run: NuzlockeRun) => void;
  onDeleteRun: (runId: string) => void;
}

interface GamePreset {
  label: string;
  gameTitle: string;
  shortCode: string;
  theme: NuzlockeRun['theme'];
}

const GAME_PRESETS: GamePreset[] = [
  { label: 'Pokémon Anil', gameTitle: 'Pokémon Anil', shortCode: 'AN', theme: 'kalos-blue' },
  { label: 'Rouge Feu', gameTitle: 'Pokémon Rouge Feu', shortCode: 'RF', theme: 'dark-yveltal' },
  { label: 'Émeraude', gameTitle: 'Pokémon Émeraude', shortCode: 'E', theme: 'zygarde-green' },
  { label: 'Platine', gameTitle: 'Pokémon Platine', shortCode: 'PL', theme: 'kalos-blue' },
  { label: 'Noir 2', gameTitle: 'Pokémon Noir 2', shortCode: 'N2', theme: 'dark-yveltal' },
  { label: 'X / Y', gameTitle: 'Pokémon X / Y', shortCode: 'XY', theme: 'kalos-blue' },
  { label: 'Écarlate / Violet', gameTitle: 'Pokémon Écarlate / Violet', shortCode: 'EV', theme: 'fairy-xerneas' },
  { label: 'Légendes Arceus', gameTitle: 'Légendes Pokémon : Arceus', shortCode: 'LA', theme: 'fairy-xerneas' },
  { label: 'Autre Fangame', gameTitle: '', shortCode: '', theme: 'kalos-blue' },
];

export const GamesTab: React.FC<GamesTabProps> = ({
  runs,
  activeRunId,
  onSelectRun,
  onCreateRun,
  onUpdateRunMeta,
  onDuplicateRun,
  onDeleteRun,
}) => {
  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [gameTitle, setGameTitle] = useState('');
  const [gameShortCode, setGameShortCode] = useState('');
  const [runTitle, setRunTitle] = useState('');
  const [trainerName, setTrainerName] = useState('');
  const [theme, setTheme] = useState<NuzlockeRun['theme']>('kalos-blue');
  const [template, setTemplate] = useState<'blank' | 'import' | 'copy_z' | 'copy_anil'>('blank');
  const [rawZonesText, setRawZonesText] = useState('');

  // Edit modal state
  const [editingRun, setEditingRun] = useState<NuzlockeRun | null>(null);
  const [editGameTitle, setEditGameTitle] = useState('');
  const [editShortCode, setEditShortCode] = useState('');
  const [editRunTitle, setEditRunTitle] = useState('');
  const [editTrainer, setEditTrainer] = useState('');
  const [editTheme, setEditTheme] = useState<NuzlockeRun['theme']>('zygarde-green');

  // Inline delete confirmation (never window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreateModal = () => {
    setGameTitle('');
    setGameShortCode('');
    setRunTitle('');
    setTrainerName('');
    setTheme('kalos-blue');
    setTemplate('blank');
    setRawZonesText('');
    setShowCreateModal(true);
  };

  const applyPreset = (preset: GamePreset) => {
    setGameTitle(preset.gameTitle);
    setGameShortCode(preset.shortCode);
    setTheme(preset.theme);
    if (preset.gameTitle) {
      setRunTitle(`Nuzlocke ${preset.gameTitle}`);
    }
    if (preset.gameTitle === 'Pokémon Anil') {
      setTemplate('copy_anil');
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gameTitle.trim()) return;

    const newGameRun = createCustomGameRun({
      gameTitle: gameTitle.trim(),
      gameShortCode: gameShortCode.trim() || undefined,
      title: runTitle.trim() || `Nuzlocke ${gameTitle.trim()}`,
      trainerName: trainerName.trim() || 'Dresseur',
      theme,
      template,
      rawZonesText,
    });

    onCreateRun(newGameRun);
    setShowCreateModal(false);
  };

  const openEditModal = (run: NuzlockeRun) => {
    setEditingRun(run);
    setEditGameTitle(run.gameTitle || 'Pokémon Z');
    setEditShortCode(run.gameShortCode || (isPokemonZRun(run) ? 'Z' : getGameShortCode(run.gameTitle)));
    setEditRunTitle(run.title);
    setEditTrainer(run.trainerName);
    setEditTheme(run.theme || 'zygarde-green');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRun || !editGameTitle.trim()) return;

    onUpdateRunMeta(editingRun.id, {
      gameTitle: editGameTitle.trim(),
      gameShortCode: editShortCode.trim() || getGameShortCode(editGameTitle.trim()),
      title: editRunTitle.trim() || editingRun.title,
      trainerName: editTrainer.trim() || 'Dresseur',
      theme: editTheme,
    });
    setEditingRun(null);
  };

  const pokemonZCount = runs.filter(isPokemonZRun).length;
  const customGamesCount = runs.length - pokemonZCount;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-5 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
                <Gamepad2 className="w-4 h-4" />
              </span>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Autres Jeux & Sauvegardes Indépendantes
              </h2>
            </div>
            <p className="text-xs text-stone-400 max-w-2xl">
              Ajoutez un autre jeu Pokémon (jeu officiel, ROM hack ou fangame) tout en gardant votre base{' '}
              <strong className="text-emerald-400">Pokémon Z</strong> intacte. Chaque jeu possède sa propre équipe, boîte PC, routes, arènes/boss, cimetière, règles et journal. Le Pokédex 1-9G, l'analyseur de types et le calculateur restent partagés.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 shadow-md transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter un autre jeu</span>
          </button>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 gap-2 pt-4 mt-4 border-t border-stone-800/80">
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-center">
            <span className="text-[10px] uppercase font-bold text-stone-400 block">Total Jeux</span>
            <span className="text-base font-bold text-white font-mono">{runs.length}</span>
          </div>
          <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-2.5 text-center">
            <span className="text-[10px] uppercase font-bold text-emerald-400 block">Base Pokémon Z</span>
            <span className="text-base font-bold text-white font-mono">{pokemonZCount}</span>
          </div>
          <div className="rounded-xl border border-sky-900/40 bg-sky-950/20 p-2.5 text-center">
            <span className="text-[10px] uppercase font-bold text-sky-400 block">Autres Jeux</span>
            <span className="text-base font-bold text-white font-mono">{customGamesCount}</span>
          </div>
        </div>
      </div>

      {/* Games Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {runs.map((run) => {
          const isActive = run.id === activeRunId;
          const isBaseZ = isPokemonZRun(run);
          const themeStyle = getGameTheme(run.theme);
          const shortCode = run.gameShortCode || (isBaseZ ? 'Z' : getGameShortCode(run.gameTitle));
          const defeatedBosses = run.bosses.filter((b) => b.isDefeated).length;
          const caughtRoutes = run.routes.filter((r) => r.status === 'caught' || r.status === 'gift' || r.status === 'static').length;
          const totalCaught = run.party.length + run.pcBox.length + run.graveyard.length;
          const isConfirmingDelete = confirmDeleteId === run.id;

          return (
            <div
              key={run.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                isActive
                  ? `${themeStyle.cardActiveBorder} bg-stone-900 shadow-xl ring-1 ${themeStyle.cardActiveRing}`
                  : 'border-stone-800 bg-stone-900/70 hover:border-stone-700'
              }`}
            >
              <div className="space-y-4">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${themeStyle.logoGradient} shadow-md ${themeStyle.logoShadow} text-white font-black text-base tracking-tight`}
                    >
                      {shortCode}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-[10px] font-bold uppercase tracking-wider truncate ${themeStyle.accentText}`}>
                        {run.gameTitle || 'Pokémon Z'}
                      </div>
                      <h3 className="text-sm font-bold text-white truncate" title={run.title}>
                        {run.title}
                      </h3>
                      <div className="text-[11px] text-stone-400 truncate">
                        Dresseur : <span className="text-stone-300 font-medium">{run.trainerName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Active / Base status */}
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {isActive && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                        <CheckCircle2 className="w-3 h-3" /> Actif
                      </span>
                    )}
                    {isBaseZ && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-stone-800 px-2 py-0.5 text-[10px] font-semibold text-stone-300 border border-stone-700">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" /> Base Z
                      </span>
                    )}
                    {!isBaseZ && isPokemonAnilRun(run) && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-950/60 px-2 py-0.5 text-[10px] font-semibold text-sky-300 border border-sky-700/50">
                        <ShieldCheck className="w-3 h-3 text-sky-400" /> Base Anil
                      </span>
                    )}
                  </div>
                </div>

                {/* Stats Mini Grid */}
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="rounded-lg border border-stone-800 bg-stone-950/80 py-2 px-1">
                    <Swords className="w-3 h-3 text-emerald-400 mx-auto mb-0.5" />
                    <div className="text-xs font-mono font-bold text-white">{run.party.length}/6</div>
                    <div className="text-[9px] text-stone-500">Équipe</div>
                  </div>
                  <div className="rounded-lg border border-stone-800 bg-stone-950/80 py-2 px-1">
                    <Archive className="w-3 h-3 text-sky-400 mx-auto mb-0.5" />
                    <div className="text-xs font-mono font-bold text-white">{totalCaught}</div>
                    <div className="text-[9px] text-stone-500">Capturés</div>
                  </div>
                  <div className="rounded-lg border border-stone-800 bg-stone-950/80 py-2 px-1">
                    <Trophy className="w-3 h-3 text-amber-400 mx-auto mb-0.5" />
                    <div className="text-xs font-mono font-bold text-white">
                      {defeatedBosses}/{run.bosses.length}
                    </div>
                    <div className="text-[9px] text-stone-500">Boss</div>
                  </div>
                  <div className="rounded-lg border border-stone-800 bg-stone-950/80 py-2 px-1">
                    <Skull className="w-3 h-3 text-rose-400 mx-auto mb-0.5" />
                    <div className="text-xs font-mono font-bold text-white">{run.graveyard.length}</div>
                    <div className="text-[9px] text-stone-500">Pertes</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <MapPin className="w-3 h-3 text-stone-500" />
                  <span>
                    Zones : <strong className="text-stone-200">{caughtRoutes}</strong> / {run.routes.length} capturées
                  </span>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between gap-2">
                {isConfirmingDelete ? (
                  <div className="flex w-full items-center justify-between gap-2 text-xs">
                    <span className="text-rose-300 font-semibold truncate">Supprimer ce jeu ?</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-[11px] text-stone-300 hover:bg-stone-700 cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRun(run.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                      >
                        Confirmer
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectRun(run.id, true)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-stone-800 text-emerald-300 hover:bg-stone-700'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      <span>{isActive ? 'Ouvrir l\'Équipe' : 'Basculer sur ce jeu'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(run)}
                        className="rounded-lg border border-stone-800 bg-stone-950 p-2 text-stone-400 hover:text-white hover:border-stone-700 cursor-pointer"
                        title="Modifier le nom ou la couleur"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateRun(run)}
                        className="rounded-lg border border-stone-800 bg-stone-950 p-2 text-stone-400 hover:text-sky-400 hover:border-sky-500/40 cursor-pointer"
                        title="Dupliquer cette sauvegarde"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {runs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(run.id)}
                          className="rounded-lg border border-stone-800 bg-stone-950 p-2 text-stone-400 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                          title="Supprimer ce jeu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}

        {/* Add New Game Card */}
        <button
          type="button"
          onClick={openCreateModal}
          className="group flex min-h-[220px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-800 bg-stone-950/40 p-6 text-center transition-all hover:border-emerald-500/50 hover:bg-stone-900/50 cursor-pointer"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-stone-800 bg-stone-900 text-stone-400 transition-colors group-hover:border-emerald-500/40 group-hover:bg-emerald-500/10 group-hover:text-emerald-400">
            <Plus className="w-6 h-6" />
          </div>
          <div className="mt-3 text-sm font-bold text-stone-300 group-hover:text-white">
            Ajouter un autre jeu
          </div>
          <p className="mt-1 text-xs text-stone-500 group-hover:text-stone-400 max-w-[220px]">
            Créez une nouvelle base indépendante sans toucher à Pokémon Z
          </p>
        </button>
      </div>

      {/* CREATE NEW GAME MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-stone-800 bg-stone-900 text-stone-100 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4 bg-stone-950/80">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">Ajouter un autre jeu</h3>
                  <p className="text-[11px] text-stone-400">Votre base Pokémon Z actuelle est conservée intacte</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Quick Presets */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                  Raccourcis rapides (optionnel)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {GAME_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        gameTitle === preset.gameTitle && preset.gameTitle !== ''
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                          : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Title + Short Code */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="text-xs font-semibold text-stone-300 block mb-1">
                    Nom du jeu *
                  </label>
                  <input
                    type="text"
                    required
                    value={gameTitle}
                    onChange={(e) => setGameTitle(e.target.value)}
                    placeholder="Ex: Pokémon Émeraude, Pokémon Uranium..."
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">
                    Badge (2 car.)
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={gameShortCode}
                    onChange={(e) => setGameShortCode(e.target.value.toUpperCase())}
                    placeholder={gameTitle ? getGameShortCode(gameTitle) : 'EX'}
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white font-mono text-center uppercase focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Run Title & Trainer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">
                    Nom de la partie
                  </label>
                  <input
                    type="text"
                    value={runTitle}
                    onChange={(e) => setRunTitle(e.target.value)}
                    placeholder={gameTitle ? `Nuzlocke ${gameTitle}` : 'Ex: Nuzlocke #1'}
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">
                    Nom du Dresseur
                  </label>
                  <input
                    type="text"
                    value={trainerName}
                    onChange={(e) => setTrainerName(e.target.value)}
                    placeholder="Ex: Red, Brice, Flora..."
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Theme Color Picker */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300 block">
                  Couleur du badge
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.values(GAME_THEMES).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-xs transition-colors cursor-pointer ${
                        theme === t.id
                          ? 'border-white/70 bg-stone-800 text-white font-bold'
                          : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-white'
                      }`}
                    >
                      <span className={`h-4 w-4 shrink-0 rounded ${t.swatchClass}`} />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Initial Data Template */}
              <div className="space-y-2 pt-1">
                <label className="text-xs font-semibold text-stone-300 block">
                  Base de zones & boss au départ
                </label>
                <div className="space-y-2 text-xs">
                  <label
                    className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                      template === 'blank'
                        ? 'border-emerald-500/60 bg-emerald-950/20 text-white'
                        : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="template"
                      checked={template === 'blank'}
                      onChange={() => setTemplate('blank')}
                      className="mt-0.5 accent-emerald-500"
                    />
                    <div>
                      <div className="font-bold">Base vierge (Recommandé)</div>
                      <div className="text-[11px] text-stone-400">
                        Démarre vide : ajoutez ou importez les zones et les arènes/boss exacts de votre nouveau jeu.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                      template === 'import'
                        ? 'border-sky-500/60 bg-sky-950/20 text-white'
                        : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="template"
                      checked={template === 'import'}
                      onChange={() => setTemplate('import')}
                      className="mt-0.5 accent-sky-500"
                    />
                    <div className="w-full">
                      <div className="font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-sky-400" />
                        Coller une liste de zones (1 par ligne)
                      </div>
                      <div className="text-[11px] text-stone-400">
                        Pré-remplissez immédiatement les zones de votre nouveau jeu.
                      </div>
                      {template === 'import' && (
                        <textarea
                          rows={4}
                          value={rawZonesText}
                          onChange={(e) => setRawZonesText(e.target.value)}
                          placeholder={`Bourg-en-Vol\nRoute 101\nRoute 103\nRoute 102\nBois Clémenti\n...`}
                          className="mt-2 w-full rounded-lg border border-stone-700 bg-stone-950 p-2 text-xs text-white font-mono placeholder-stone-600 focus:border-sky-500 focus:outline-none"
                        />
                      )}
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                      template === 'copy_anil'
                        ? 'border-sky-500/60 bg-sky-950/20 text-white'
                        : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="template"
                      checked={template === 'copy_anil'}
                      onChange={() => setTemplate('copy_anil')}
                      className="mt-0.5 accent-sky-500"
                    />
                    <div>
                      <div className="font-bold">Utiliser la base Pokémon Anil</div>
                      <div className="text-[11px] text-stone-400">
                        Pré-charge la liste des zones configurées pour Pokémon Anil.
                      </div>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors ${
                      template === 'copy_z'
                        ? 'border-amber-500/60 bg-amber-950/20 text-white'
                        : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="template"
                      checked={template === 'copy_z'}
                      onChange={() => setTemplate('copy_z')}
                      className="mt-0.5 accent-amber-500"
                    />
                    <div>
                      <div className="font-bold">Copier la structure Pokémon Z</div>
                      <div className="text-[11px] text-stone-400">
                        Crée une copie indépendante des 31 zones et 12 régents (sans modifier l'originale).
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-medium text-stone-300 hover:bg-stone-700 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Créer et ouvrir ce jeu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT GAME MODAL */}
      {editingRun && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-stone-800 bg-stone-900 text-stone-100 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white">Modifier ce jeu</h3>
              <button
                type="button"
                onClick={() => setEditingRun(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-3">
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Nom du jeu</label>
                  <input
                    type="text"
                    required
                    value={editGameTitle}
                    onChange={(e) => setEditGameTitle(e.target.value)}
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Badge</label>
                  <input
                    type="text"
                    maxLength={2}
                    value={editShortCode}
                    onChange={(e) => setEditShortCode(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white font-mono text-center uppercase focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">Nom de la partie</label>
                <input
                  type="text"
                  required
                  value={editRunTitle}
                  onChange={(e) => setEditRunTitle(e.target.value)}
                  className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">Nom du Dresseur</label>
                <input
                  type="text"
                  value={editTrainer}
                  onChange={(e) => setEditTrainer(e.target.value)}
                  className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300 block">Couleur du badge</label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(GAME_THEMES).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEditTheme(t.id)}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-xs transition-colors cursor-pointer ${
                        editTheme === t.id
                          ? 'border-white/70 bg-stone-800 text-white font-bold'
                          : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-white'
                      }`}
                    >
                      <span className={`h-4 w-4 shrink-0 rounded ${t.swatchClass}`} />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditingRun(null)}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-medium text-stone-300 hover:bg-stone-700 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
