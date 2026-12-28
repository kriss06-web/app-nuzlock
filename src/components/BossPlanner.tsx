import React, { useState } from 'react';
import { BossEncounter, NuzlockePokemon, PokemonType, POKEMON_TYPES } from '../types';
import { TypeBadge } from './TypeBadge';
import { analyzeDefensiveWeaknesses, getDefensiveMultiplier } from '../data/typeChart';
import confetti from 'canvas-confetti';
import {
  Trophy,
  CheckCircle,
  Swords,
  ChevronDown,
  ChevronUp,
  MapPin,
  Sparkles,
  Plus,
  Edit2,
  Trash2,
  X,
} from 'lucide-react';

interface BossPlannerProps {
  bosses: BossEncounter[];
  party: NuzlockePokemon[];
  gameTitle?: string;
  isCustomGame?: boolean;
  onToggleBossDefeated: (bossId: string, defeated: boolean) => void;
  onAddBoss?: (boss: BossEncounter) => void;
  onUpdateBoss?: (bossId: string, updated: Partial<BossEncounter>) => void;
  onDeleteBoss?: (bossId: string) => void;
}

const BADGE_EMOJIS = ['🏅', '🔥', '💧', '🌿', '⚡', '🪨', '❄️', '🥊', '☠️', '🦅', '🔮', '🪲', '👻', '🐉', '🌑', '⚙️', '✨', '👑'];

export const BossPlanner: React.FC<BossPlannerProps> = ({
  bosses,
  party,
  gameTitle,
  isCustomGame = false,
  onToggleBossDefeated,
  onAddBoss,
  onUpdateBoss,
  onDeleteBoss,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [expandedBossId, setExpandedBossId] = useState<string | null>(null);

  // Add / Edit modal state (for custom games)
  const [showBossModal, setShowBossModal] = useState(false);
  const [editingBoss, setEditingBoss] = useState<BossEncounter | null>(null);
  const [bossTitle, setBossTitle] = useState('');
  const [bossLeader, setBossLeader] = useState('');
  const [bossLocation, setBossLocation] = useState('');
  const [bossBadgeName, setBossBadgeName] = useState('');
  const [bossBadgeIcon, setBossBadgeIcon] = useState('🏅');
  const [bossLevelCap, setBossLevelCap] = useState<string>('');
  const [bossTypes, setBossTypes] = useState<PokemonType[]>(['Normal']);
  const [bossNotes, setBossNotes] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const nextBoss = bosses.find((b) => !b.isDefeated);
  const defeatedCount = bosses.filter((b) => b.isDefeated).length;

  const handleToggleDefeat = (boss: BossEncounter) => {
    const nextState = !boss.isDefeated;
    if (nextState) {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#10b981', '#38bdf8', '#f59e0b', '#ec4899'],
      });
    }
    onToggleBossDefeated(boss.id, nextState);
  };

  const openAddModal = () => {
    setEditingBoss(null);
    setBossTitle('');
    setBossLeader('');
    setBossLocation('');
    setBossBadgeName('');
    setBossBadgeIcon('🏅');
    setBossLevelCap('');
    setBossTypes(['Normal']);
    setBossNotes('');
    setShowBossModal(true);
  };

  const openEditModal = (boss: BossEncounter) => {
    setEditingBoss(boss);
    setBossTitle(boss.title);
    setBossLeader(boss.leaderName);
    setBossLocation(boss.location);
    setBossBadgeName(boss.badgeName);
    setBossBadgeIcon(boss.badgeIcon);
    setBossLevelCap(boss.levelCap ? String(boss.levelCap) : '');
    setBossTypes(boss.typeSpecialty.length > 0 ? boss.typeSpecialty : ['Normal']);
    setBossNotes(boss.notes || '');
    setShowBossModal(true);
  };

  const toggleType = (type: PokemonType) => {
    setBossTypes((prev) => {
      if (prev.includes(type)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== type);
      }
      if (prev.length >= 3) return prev;
      return [...prev, type];
    });
  };

  const handleSaveBoss = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bossTitle.trim()) return;

    const parsedLevel = bossLevelCap.trim() ? Math.max(1, Math.min(100, parseInt(bossLevelCap, 10) || 0)) : undefined;

    if (editingBoss && onUpdateBoss) {
      onUpdateBoss(editingBoss.id, {
        title: bossTitle.trim(),
        leaderName: bossLeader.trim() || bossTitle.trim(),
        location: bossLocation.trim() || 'Inconnu',
        badgeName: bossBadgeName.trim() || 'Badge',
        badgeIcon: bossBadgeIcon || '🏅',
        levelCap: parsedLevel,
        typeSpecialty: bossTypes,
        notes: bossNotes.trim() || undefined,
      });
    } else if (onAddBoss) {
      onAddBoss({
        id: `boss-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: bossTitle.trim(),
        category: 'gym',
        leaderName: bossLeader.trim() || bossTitle.trim(),
        badgeName: bossBadgeName.trim() || 'Badge',
        badgeIcon: bossBadgeIcon || '🏅',
        levelCap: parsedLevel,
        typeSpecialty: bossTypes,
        location: bossLocation.trim() || 'Inconnu',
        isDefeated: false,
        notes: bossNotes.trim() || undefined,
        team: [],
      });
    }

    setShowBossModal(false);
  };

  const filteredBosses = bosses.filter((b) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'linear') return b.category === 'gym';
    if (categoryFilter === 'free_order') return b.category === 'special' || b.notes?.includes('Ordre libre');
    if (categoryFilter === 'pending') return !b.isDefeated;
    if (categoryFilter === 'defeated') return b.isDefeated;
    return true;
  });

  const filters = isCustomGame
    ? [
        { id: 'ALL', label: `Tous (${bosses.length})` },
        { id: 'pending', label: `À vaincre (${bosses.length - defeatedCount})` },
        { id: 'defeated', label: `Vaincus (${defeatedCount})` },
      ]
    : [
        { id: 'ALL', label: `Tous (${bosses.length})` },
        { id: 'linear', label: 'Régents 1 à 10' },
        { id: 'free_order', label: 'Régents 11 & 12 (Ordre libre)' },
        { id: 'pending', label: `À vaincre (${bosses.length - defeatedCount})` },
        { id: 'defeated', label: `Vaincus (${defeatedCount})` },
      ];

  return (
    <div className="space-y-6">
      {/* Top Banner & Next Boss Alert */}
      <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-5 shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30 text-lg">
                👑
              </span>
              <h2 className="text-xl font-bold text-white tracking-tight">
                {isCustomGame
                  ? `Arènes & Boss — ${gameTitle || 'Mon Jeu'} (${defeatedCount} / ${bosses.length} Vaincus)`
                  : `Les 12 Régents & Bastions de Pokémon Z (${defeatedCount} / ${bosses.length} Vaincus)`}
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-400">
              {isCustomGame
                ? 'Ajoutez, modifiez et suivez les arènes, rivaux, conseils et boss de votre jeu avec analyse tactique automatique.'
                : 'Suivez votre progression contre les 12 Régents de Kalos Antique, leurs bastions et leurs spécialités de types.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isCustomGame && onAddBoss && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 shadow-md cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter une Arène / Boss</span>
              </button>
            )}

            {/* Next Target Card */}
            {nextBoss && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 flex items-center gap-3">
                <div className="text-3xl">{nextBoss.badgeIcon}</div>
                <div>
                  <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                    {isCustomGame ? 'Prochain Boss à Affronter' : 'Prochain Régent à Affronter'}
                  </div>
                  <div className="text-sm font-bold text-white truncate">{nextBoss.title}</div>
                  <div className="text-xs text-stone-300">
                    Lieu : <strong className="text-stone-200">{nextBoss.location}</strong>
                    {nextBoss.levelCap ? ` • Cap Niv. ${nextBoss.levelCap}` : ''}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-800">
          {filters.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-emerald-500 text-stone-950 font-bold'
                  : 'bg-stone-950 text-stone-400 hover:text-white border border-stone-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State for custom games */}
      {filteredBosses.length === 0 ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-10 text-center space-y-3">
          <Trophy className="w-10 h-10 text-stone-600 mx-auto" />
          <h3 className="text-base font-bold text-stone-300">
            {bosses.length === 0 ? 'Aucune arène ou boss enregistré' : 'Aucun boss ne correspond au filtre'}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {isCustomGame
              ? `Ajoutez les champions d'arène, le Conseil 4 ou les boss de ${gameTitle || 'votre jeu'} pour suivre vos victoires et analyser vos matchups.`
              : 'Changez de filtre pour voir les autres Régents.'}
          </p>
          {isCustomGame && onAddBoss && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Ajouter le premier boss
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredBosses.map((boss) => {
            const isExpanded = expandedBossId === boss.id;
            const isCurrentTarget = nextBoss?.id === boss.id;
            const isConfirmingDelete = confirmDeleteId === boss.id;

            const weaknesses = analyzeDefensiveWeaknesses(boss.typeSpecialty);
            const effectiveTypes = weaknesses.weaknesses;

            return (
              <div
                key={boss.id}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  boss.isDefeated
                    ? 'border-stone-800/80 bg-stone-950/60 opacity-90'
                    : isCurrentTarget
                    ? 'border-emerald-500/60 bg-stone-900 shadow-xl ring-1 ring-emerald-500/30'
                    : 'border-stone-800 bg-stone-900/90'
                }`}
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl border ${
                        boss.isDefeated
                          ? 'border-stone-800 bg-stone-900 text-stone-500'
                          : 'border-emerald-500/30 bg-emerald-500/10 text-white'
                      }`}
                    >
                      {boss.badgeIcon}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-white">{boss.title}</h3>

                        {boss.levelCap && (
                          <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] font-mono font-semibold text-sky-300 border border-sky-500/30">
                            Cap Niv. {boss.levelCap}
                          </span>
                        )}

                        {boss.notes && (
                          <span className="rounded-md bg-purple-500/20 px-2 py-0.5 text-[11px] font-semibold text-purple-300 border border-purple-500/30">
                            {boss.notes}
                          </span>
                        )}

                        {boss.isDefeated && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-300 border border-emerald-500/30">
                            <CheckCircle className="w-3.5 h-3.5" /> Vaincu
                          </span>
                        )}

                        {isCurrentTarget && !boss.isDefeated && (
                          <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300 border border-amber-500/30 animate-pulse">
                            Objectif Actuel
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex items-center gap-3 text-xs text-stone-400 flex-wrap">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-stone-500" />
                          <span>Lieu : <strong className="text-stone-200">{boss.location}</strong></span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-stone-400">Spécialité :</span>
                          {boss.typeSpecialty.map((t) => (
                            <TypeBadge key={t} type={t} size="xs" />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions & Buttons */}
                  <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                    {isConfirmingDelete && onDeleteBoss ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs text-stone-300 cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBoss(boss.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleToggleDefeat(boss)}
                          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                            boss.isDefeated
                              ? 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-md'
                          }`}
                        >
                          <Trophy className="w-3.5 h-3.5" />
                          <span>{boss.isDefeated ? 'Déjà Vaincu' : 'Marquer Vaincu'}</span>
                        </button>

                        {isCustomGame && onUpdateBoss && (
                          <button
                            type="button"
                            onClick={() => openEditModal(boss)}
                            className="rounded-xl border border-stone-800 bg-stone-950 p-2 text-stone-400 hover:text-white hover:border-stone-700 cursor-pointer"
                            title="Modifier ce boss"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}

                        {isCustomGame && onDeleteBoss && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(boss.id)}
                            className="rounded-xl border border-stone-800 bg-stone-950 p-2 text-stone-400 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                            title="Supprimer ce boss"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={() => setExpandedBossId(isExpanded ? null : boss.id)}
                          className="rounded-xl border border-stone-800 bg-stone-950 p-2 text-stone-400 hover:text-white hover:border-stone-700 cursor-pointer"
                          title={isExpanded ? 'Réduire' : 'Voir les conseils tactiques'}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Expanded Tactical Advice vs this Boss */}
                {isExpanded && (
                  <div className="border-t border-stone-800 bg-stone-950/70 p-4 sm:p-5 space-y-4">
                    <div className="rounded-xl border border-stone-800/80 bg-stone-900/60 p-3.5 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-stone-300">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <span>Types Super Efficaces conseillés contre {boss.leaderName} :</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {effectiveTypes.length > 0 ? (
                          effectiveTypes.map((t) => (
                            <TypeBadge key={t} type={t} size="sm" />
                          ))
                        ) : (
                          <span className="text-xs text-stone-400">Aucune faiblesse directe</span>
                        )}
                      </div>
                    </div>

                    {party.length > 0 && (
                      <div className="rounded-xl border border-stone-800/80 bg-stone-900/60 p-3.5 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-stone-300">
                          <Swords className="w-4 h-4 text-emerald-400" />
                          <span>Avantages & Vulnérabilités de votre Équipe Active :</span>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs">
                          {party.map((p) => {
                            const hasAdvantage = boss.typeSpecialty.some((bossType) =>
                              p.types.some((myType) => getDefensiveMultiplier([bossType], myType) >= 2)
                            );
                            const isVulnerable = p.types.some((myType) =>
                              boss.typeSpecialty.some((bossType) => getDefensiveMultiplier([myType], bossType) >= 2)
                            );

                            return (
                              <span
                                key={p.id}
                                className={`rounded-lg px-2.5 py-1 text-xs border flex items-center gap-1.5 ${
                                  hasAdvantage && !isVulnerable
                                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 font-semibold'
                                    : isVulnerable
                                    ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                                    : 'border-stone-800 bg-stone-950 text-stone-400'
                                }`}
                              >
                                <span>{p.nickname} (Niv. {p.level})</span>
                                {hasAdvantage && !isVulnerable && <span className="text-emerald-400">✓ Super Efficace</span>}
                                {isVulnerable && <span className="text-rose-400 font-medium">⚠ Vulnérable</span>}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Boss Modal for custom games */}
      {showBossModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-stone-800 bg-stone-900 text-stone-100 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4 bg-stone-950/80">
              <h3 className="text-base font-bold text-white">
                {editingBoss ? 'Modifier cette Arène / Boss' : 'Ajouter une Arène / un Boss'}
              </h3>
              <button
                type="button"
                onClick={() => setShowBossModal(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBoss} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Titre *</label>
                  <input
                    type="text"
                    required
                    value={bossTitle}
                    onChange={(e) => setBossTitle(e.target.value)}
                    placeholder="Ex: Arène 1 - Pierre"
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Nom du Champion / Boss</label>
                  <input
                    type="text"
                    value={bossLeader}
                    onChange={(e) => setBossLeader(e.target.value)}
                    placeholder="Ex: Pierre"
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Lieu / Ville</label>
                  <input
                    type="text"
                    value={bossLocation}
                    onChange={(e) => setBossLocation(e.target.value)}
                    placeholder="Ex: Argenta"
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Cap Niveau</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={bossLevelCap}
                    onChange={(e) => setBossLevelCap(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Nom du Badge / Sceau</label>
                  <input
                    type="text"
                    value={bossBadgeName}
                    onChange={(e) => setBossBadgeName(e.target.value)}
                    placeholder="Ex: Badge Roche"
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1">Note courte</label>
                  <input
                    type="text"
                    value={bossNotes}
                    onChange={(e) => setBossNotes(e.target.value)}
                    placeholder="Ex: Ordre libre, Combat duo..."
                    className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Icon selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300 block">Icône du badge</label>
                <div className="flex flex-wrap gap-1.5">
                  {BADGE_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setBossBadgeIcon(emoji)}
                      className={`h-8 w-8 rounded-lg border text-base flex items-center justify-center cursor-pointer transition-colors ${
                        bossBadgeIcon === emoji
                          ? 'border-emerald-500 bg-emerald-500/20'
                          : 'border-stone-800 bg-stone-950 hover:border-stone-600'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Types multi-select */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-300 block">
                  Spécialité de type (1 à 3 types)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {POKEMON_TYPES.map((t) => {
                    const selected = bossTypes.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleType(t)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                            : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowBossModal(false)}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-medium text-stone-300 hover:bg-stone-700 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  {editingBoss ? 'Enregistrer' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
