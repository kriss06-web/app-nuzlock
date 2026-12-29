import React, { useState, useMemo } from 'react';
import { BossEncounter, NuzlockePokemon, PokemonType } from '../types';
import { getPokemonSprite } from '../data/pokemonData';
import {
  OPTIMIZER_PRESETS,
  OptimizerCandidate,
  OptimizerWeights,
  SwapSuggestion,
  TeamEvaluation,
  analyzeTeamImprovements,
  findBestTeams,
  generateRandomTestPool,
  pokemonToCandidate,
} from '../utils/teamOptimizer';
import { TypeBadge } from './TypeBadge';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Crown,
  FlaskConical,
  Lightbulb,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Undo2,
  Unlock,
  Users,
  X,
  Zap,
} from 'lucide-react';

interface BestTeamOptimizerProps {
  party: NuzlockePokemon[];
  pcBox: NuzlockePokemon[];
  upcomingBoss?: BossEncounter;
  onApplyTeam: (selectedPartyIds: string[]) => void;
}

export const BestTeamOptimizer: React.FC<BestTeamOptimizerProps> = ({
  party,
  pcBox,
  upcomingBoss,
  onApplyTeam,
}) => {
  const realCandidates = useMemo(
    () => [...party, ...pcBox].filter((p) => p.status !== 'dead').map(pokemonToCandidate),
    [party, pcBox]
  );

  // Default to the 15 random test pool when the user has fewer than 6 living Pokémon
  // so they can test the optimizer immediately without modifying their real save.
  const [sourceMode, setSourceMode] = useState<'test' | 'real'>(() =>
    realCandidates.length >= 6 ? 'real' : 'test'
  );
  const [testPool, setTestPool] = useState<OptimizerCandidate[]>(() =>
    generateRandomTestPool(15)
  );

  const [teamSize, setTeamSize] = useState<number>(6);
  const [activePreset, setActivePreset] = useState<keyof typeof OPTIMIZER_PRESETS | 'custom'>('balanced');
  const [showSliders, setShowSliders] = useState(false);
  const [weights, setWeights] = useState<OptimizerWeights>({
    ...OPTIMIZER_PRESETS.balanced.weights,
    enablePhySpeBalance: false,
    prioritizeBoss: false,
    anchorBestBst: true,
  });

  const [viewMode, setViewMode] = useState<'optimize' | 'simulate'>('optimize');
  const [lockedIds, setLockedIds] = useState<string[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [confirmApplyIdx, setConfirmApplyIdx] = useState<number | null>(null);
  const [simConfirmApply, setSimConfirmApply] = useState(false);
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  const [simulatedIds, setSimulatedIds] = useState<string[]>(() => {
    const isRealInitial = realCandidates.length >= 6;
    if (isRealInitial) {
      return party.filter((p) => p.status !== 'dead').slice(0, 6).map((p) => p.id);
    }
    return [];
  });
  const [simHistory, setSimHistory] = useState<string[][]>([]);

  const activePool = sourceMode === 'test' ? testPool : realCandidates;
  const bossTypes: PokemonType[] = upcomingBoss?.typeSpecialty || [];

  const effectiveTeamSize = Math.min(teamSize, Math.max(1, activePool.length));

  const optimizationResult = useMemo(() => {
    if (activePool.length === 0) {
      return { teams: [], method: 'exact' as const, evaluatedCount: 0 };
    }
    return findBestTeams(activePool, {
      teamSize: effectiveTeamSize,
      lockedIds,
      excludedIds,
      weights,
      bossTypes,
      topN: 3,
    });
  }, [activePool, effectiveTeamSize, lockedIds, excludedIds, weights, bossTypes]);

  const simulatedTeam = useMemo(() => {
    const byId = new Map(activePool.map((c) => [c.id, c]));
    return simulatedIds
      .map((id) => byId.get(id))
      .filter((c): c is OptimizerCandidate => Boolean(c))
      .slice(0, effectiveTeamSize);
  }, [activePool, simulatedIds, effectiveTeamSize]);

  const simulationAnalysis = useMemo(() => {
    return analyzeTeamImprovements(
      simulatedTeam,
      activePool,
      weights,
      bossTypes,
      upcomingBoss?.leaderName,
      effectiveTeamSize
    );
  }, [simulatedTeam, activePool, weights, bossTypes, upcomingBoss?.leaderName, effectiveTeamSize]);

  const getDefaultSimIds = (mode: 'test' | 'real', pool: OptimizerCandidate[], size: number) => {
    if (mode === 'real') {
      const partyIds = party.filter((p) => p.status !== 'dead').map((p) => p.id);
      if (partyIds.length > 0) return partyIds.slice(0, size);
    }
    return pool.slice(0, size).map((c) => c.id);
  };

  const handleSwitchViewMode = (mode: 'optimize' | 'simulate') => {
    setViewMode(mode);
    setConfirmApplyIdx(null);
    setSimConfirmApply(false);
    if (mode === 'simulate') {
      const validIds = simulatedIds.filter((id) => activePool.some((c) => c.id === id));
      if (validIds.length === 0 && activePool.length > 0) {
        setSimulatedIds(getDefaultSimIds(sourceMode, activePool, effectiveTeamSize));
      } else if (validIds.length !== simulatedIds.length) {
        setSimulatedIds(validIds);
      }
    }
  };

  const handleSwitchSource = (mode: 'test' | 'real') => {
    setSourceMode(mode);
    setLockedIds([]);
    setExcludedIds([]);
    setConfirmApplyIdx(null);
    setSimConfirmApply(false);
    setSimHistory([]);
    setAppliedMessage(null);
    const nextPool = mode === 'test' ? testPool : realCandidates;
    const nextSize = Math.min(teamSize, Math.max(1, nextPool.length));
    setSimulatedIds(getDefaultSimIds(mode, nextPool, nextSize));
  };

  const handleRerollTestPool = () => {
    const fresh = generateRandomTestPool(15);
    setTestPool(fresh);
    setLockedIds([]);
    setExcludedIds([]);
    setConfirmApplyIdx(null);
    setSimConfirmApply(false);
    setSimHistory([]);
    if (sourceMode === 'test') {
      setSimulatedIds(fresh.slice(0, Math.min(teamSize, fresh.length)).map((c) => c.id));
    }
  };

  const toggleSimulatedMember = (id: string) => {
    setSimConfirmApply(false);
    setSimulatedIds((prev) => {
      if (prev.includes(id)) {
        setSimHistory((h) => [...h.slice(-9), prev]);
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= effectiveTeamSize) return prev;
      setSimHistory((h) => [...h.slice(-9), prev]);
      return [...prev, id];
    });
  };

  const handleApplySuggestion = (suggestion: SwapSuggestion) => {
    setSimConfirmApply(false);
    setSimHistory((h) => [...h.slice(-9), simulatedIds]);
    if (suggestion.kind === 'add') {
      setSimulatedIds((prev) =>
        prev.includes(suggestion.inMember.id) || prev.length >= effectiveTeamSize
          ? prev
          : [...prev, suggestion.inMember.id]
      );
    } else if (suggestion.outMember) {
      const outId = suggestion.outMember.id;
      const inId = suggestion.inMember.id;
      setSimulatedIds((prev) => prev.map((id) => (id === outId ? inId : id)));
    }
  };

  const handleUndoSimulation = () => {
    setSimConfirmApply(false);
    setSimHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setSimulatedIds(last);
      return prev.slice(0, -1);
    });
  };

  const handleApplyPreset = (presetKey: keyof typeof OPTIMIZER_PRESETS) => {
    setActivePreset(presetKey);
    setWeights((prev) => ({
      ...OPTIMIZER_PRESETS[presetKey].weights,
      enablePhySpeBalance: prev.enablePhySpeBalance,
      prioritizeBoss: prev.prioritizeBoss,
      anchorBestBst: prev.anchorBestBst,
    }));
  };

  const handleSliderChange = (key: keyof Omit<OptimizerWeights, 'prioritizeBoss' | 'enablePhySpeBalance' | 'anchorBestBst'>, value: number) => {
    setActivePreset('custom');
    setWeights((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'phySpeBalance' && value > 0 ? { enablePhySpeBalance: true } : {}),
    }));
  };

  const toggleLock = (id: string) => {
    setExcludedIds((prev) => prev.filter((x) => x !== id));
    setLockedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= effectiveTeamSize) return prev;
      return [...prev, id];
    });
  };

  const toggleExclude = (id: string) => {
    setLockedIds((prev) => prev.filter((x) => x !== id));
    setExcludedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirmApply = (ev: TeamEvaluation) => {
    if (sourceMode !== 'real') return;
    onApplyTeam(ev.team.map((m) => m.id));
    setConfirmApplyIdx(null);
    setSimConfirmApply(false);
    setAppliedMessage(`Équipe de ${ev.team.length} Pokémon appliquée à votre Équipe active !`);
    window.setTimeout(() => setAppliedMessage(null), 4000);
  };

  const handleSpriteError = (e: React.SyntheticEvent<HTMLImageElement>, c: OptimizerCandidate) => {
    const img = e.currentTarget;
    if (c.species && !img.src.includes('PokeAPI/sprites')) {
      img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${c.species.id}.png`;
    }
  };

  const roleBadgeClass = (role: OptimizerCandidate['role']) => {
    if (role === 'Physique') return 'border-orange-500/30 bg-orange-500/15 text-orange-300';
    if (role === 'Spécial') return 'border-sky-500/30 bg-sky-500/15 text-sky-300';
    return 'border-purple-500/30 bg-purple-500/15 text-purple-300';
  };

  const renderEvaluationCard = (
    ev: TeamEvaluation,
    opts: {
      key: string;
      badge?: React.ReactNode;
      title: string;
      highlight?: boolean;
      applyConfirmOpen: boolean;
      onOpenApply: () => void;
      onCancelApply: () => void;
      showLockBadges?: boolean;
      showApply?: boolean;
    }
  ) => (
    <div
      key={opts.key}
      className={`rounded-2xl border p-4 sm:p-5 shadow-lg space-y-4 ${
        opts.highlight
          ? 'border-amber-500/50 bg-stone-900/95 ring-1 ring-amber-500/20'
          : 'border-stone-800 bg-stone-900/85'
      }`}
    >
      {/* Header & Score */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {opts.badge}
          <div>
            <div className="text-sm font-bold text-white">{opts.title}</div>
            <div className="text-[11px] text-stone-400 font-mono">
              BST moyen : <strong className="text-indigo-300">{ev.avgBst}</strong> •{' '}
              {ev.physicalCount} Phy / {ev.specialCount} Spé / {ev.mixedCount} Mix
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-center">
            <div className="text-[10px] uppercase font-bold text-emerald-300">Score</div>
            <div className="font-mono text-base font-black text-white">{ev.totalScore}</div>
          </div>

          {opts.showApply && sourceMode === 'real' && ev.team.length > 0 && (
            opts.applyConfirmOpen ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleConfirmApply(ev)}
                  className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-stone-950 hover:bg-emerald-400"
                >
                  Confirmer
                </button>
                <button
                  onClick={opts.onCancelApply}
                  className="rounded-xl border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-300 hover:text-white"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                onClick={opts.onOpenApply}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
              >
                Appliquer à mon Équipe
              </button>
            )
          )}
        </div>
      </div>

      {/* Team Members */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {ev.team.map((member) => {
          const assigned = ev.bossRoles[member.id];
          const isDefNeutral = assigned?.role === 'defender' && assigned.defVsBoss === 'neutral';
          const isDefWeak = assigned?.role === 'defender' && assigned.defVsBoss === 'weak';
          const isJokerWeak = assigned?.role === 'joker' && assigned.defVsBoss === 'weak';

          const roleLabel =
            assigned?.role === 'attacker'
              ? 'ATT'
              : assigned?.role === 'defender'
              ? isDefWeak
                ? 'FAIBLE'
                : isDefNeutral
                ? 'NEUTRE'
                : 'DÉF'
              : assigned?.role === 'joker'
              ? isJokerWeak
                ? 'JOKER !'
                : 'JOKER'
              : null;
          const roleTitle =
            assigned?.role === 'attacker'
              ? 'Attaquant (STAB super efficace contre le boss)'
              : assigned?.role === 'defender'
              ? isDefWeak
                ? 'Place Défenseur — faible au boss (aucune meilleure option disponible)'
                : isDefNeutral
                ? 'Place Défenseur — neutre défensivement (aucune vraie résistance au boss dans ce pool)'
                : 'Défenseur (résistant/immunisé au boss + neutre min.)'
              : isJokerWeak
              ? 'Joker — attention, faible au type du boss'
              : 'Joker (couvre les faiblesses communes sans être faible au boss)';
          const cardBorder =
            isDefWeak || isJokerWeak
              ? 'border-rose-500/45 bg-rose-950/15'
              : assigned?.role === 'joker'
              ? 'border-cyan-500/50 bg-cyan-950/20'
              : assigned?.role === 'defender'
              ? isDefNeutral
                ? 'border-stone-600/60 bg-stone-900/70'
                : 'border-emerald-500/40 bg-emerald-950/15'
              : assigned?.role === 'attacker'
              ? 'border-amber-500/40 bg-amber-950/15'
              : 'border-stone-800 bg-stone-950/75';
          const badgeStyle =
            isDefWeak || isJokerWeak
              ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
              : assigned?.role === 'joker'
              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
              : assigned?.role === 'defender'
              ? isDefNeutral
                ? 'border-stone-500/50 bg-stone-700/40 text-stone-200'
                : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              : 'border-amber-400/50 bg-amber-500/20 text-amber-200';

          return (
            <div
              key={member.id}
              className={`relative flex flex-col items-center rounded-xl border p-2.5 text-center ${cardBorder}`}
            >
              {roleLabel && (
                <span
                  className={`absolute top-1.5 left-1.5 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${badgeStyle}`}
                  title={
                    assigned?.isFreeSlot
                      ? `Place Libre assignée en ${roleTitle}`
                      : roleTitle
                  }
                >
                  {roleLabel}{assigned?.isFreeSlot ? ' ★' : ''}
                </span>
              )}
              {!roleLabel && ev.anchorId === member.id && (
                <span
                  className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 rounded border border-indigo-400/50 bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-200"
                  title="Pilier : meilleur BST disponible, équipe construite autour de lui"
                >
                  <Crown className="h-2.5 w-2.5" />
                  Pilier
                </span>
              )}
              {opts.showLockBadges && lockedIds.includes(member.id) && (
                <span
                  className="absolute top-1.5 right-1.5 text-amber-400"
                  title="Pokémon imposé"
                >
                  <Lock className="h-3 w-3" />
                </span>
              )}
              {roleLabel && ev.anchorId === member.id && !(opts.showLockBadges && lockedIds.includes(member.id)) && (
                <span
                  className="absolute top-1.5 right-1.5 text-indigo-300"
                  title="Pilier : meilleur BST disponible"
                >
                  <Crown className="h-3 w-3" />
                </span>
              )}
              <img
                src={getPokemonSprite(member.species, member.customSpriteUrl, member.isShiny)}
                alt={member.speciesName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 object-contain"
                onError={(e) => handleSpriteError(e, member)}
              />
              <div className="mt-1 w-full truncate text-xs font-bold text-white">
                {member.name}
              </div>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {member.types.map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
              </div>
              <div className="mt-1.5 flex items-center gap-1 text-[10px] font-mono text-stone-400">
                <span>{member.bst}</span>
                <span>•</span>
                <span className={`rounded border px-1 ${roleBadgeClass(member.role)}`}>
                  {member.role === 'Physique' ? 'Phy' : member.role === 'Spécial' ? 'Spé' : 'Mix'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Score Breakdown Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: 'Défense', score: ev.defenseScore, color: 'bg-emerald-500', active: true },
          { label: 'Couverture STAB', score: ev.offenseScore, color: 'bg-amber-500', active: true },
          { label: 'Puissance BST', score: ev.bstScore, color: 'bg-indigo-500', active: true },
          { label: 'Équilibre Phy/Spé', score: ev.balanceScore, color: 'bg-sky-500', active: weights.enablePhySpeBalance },
        ].map((bar) => (
          <div
            key={bar.label}
            className={`rounded-lg border border-stone-800/80 bg-stone-950/60 p-2 ${bar.active ? '' : 'opacity-45'}`}
          >
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-stone-400">
                {bar.label}
                {!bar.active && <span className="ml-1 text-[9px] text-stone-500">(off)</span>}
              </span>
              <span className="font-mono font-bold text-white">{bar.score}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
              <div
                className={`h-full rounded-full ${bar.color}`}
                style={{ width: `${Math.max(4, Math.min(100, bar.score))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Defense & Offense Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Bilan Défensif
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-indigo-200">
                Imm: {ev.immunityCount}
              </span>
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">
                ×0,25: {ev.resistQuarterCount}
              </span>
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-200">
                ×0,5: {ev.resistHalfCount}
              </span>
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
                ×2: {ev.weak2Count}
              </span>
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">
                ×4: {ev.weak4Count}
              </span>
            </div>
          </div>

          {ev.sharedWeaknesses.length === 0 ? (
            <p className="text-[11px] text-emerald-300/90">
              Aucune faiblesse partagée par 2 Pokémon ou plus !
            </p>
          ) : (
            <div className="space-y-1">
              <span className="text-[11px] text-stone-400">Faiblesses partagées :</span>
              <div className="flex flex-wrap gap-1.5">
                {ev.sharedWeaknesses.map((w) => (
                  <span
                    key={w.type}
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] ${
                      w.count >= 3 || w.coveredByCount === 0
                        ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                        : 'border-stone-700/70 bg-stone-900/70 text-stone-300'
                    }`}
                  >
                    {w.count >= 3 && <AlertTriangle className="h-3 w-3 text-rose-400" />}
                    <TypeBadge type={w.type} size="xs" />
                    <span className="font-mono font-bold">
                      {w.count}x{w.hasDoubleWeak ? ' (×4)' : ''}
                    </span>
                    <span className="text-stone-400">
                      • {w.coveredByCount} rés.
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {ev.jokerIds.length > 0 && ev.jokerCoveredTypes.length > 0 && (
            <div className="pt-1.5 border-t border-stone-800/70 space-y-1">
              <span className="text-[11px] text-cyan-300 font-semibold">
                Faiblesse(s) commune(s) couverte(s) par {ev.jokerIds.length} Joker{ev.jokerIds.length > 1 ? 's' : ''} :
              </span>
              <div className="flex flex-wrap gap-1">
                {ev.jokerCoveredTypes.map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-300 flex items-center gap-1.5">
              <Swords className="h-3.5 w-3.5" />
              Couverture STAB
            </span>
            <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
              {ev.stabCoveredTypes.length} / 18 types (×2)
            </span>
          </div>

          {ev.stabUncoveredTypes.length === 0 ? (
            <p className="text-[11px] text-emerald-300/90 flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" /> Couverture STAB totale sur les 18 types !
            </p>
          ) : (
            <div className="space-y-1">
              <span className="text-[11px] text-stone-400">Non couverts en super efficace :</span>
              <div className="flex flex-wrap gap-1">
                {ev.stabUncoveredTypes.map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
              </div>
            </div>
          )}

          {weights.prioritizeBoss && upcomingBoss && bossTypes.length > 0 && (
            <div className="pt-1.5 border-t border-stone-800/70 flex items-center justify-between text-[11px]">
              <span className="text-stone-400 flex items-center gap-1">
                <Trophy className="h-3 w-3 text-amber-400" />
                Matchup {upcomingBoss.leaderName} :
              </span>
              <span
                className={`font-mono font-bold ${
                  ev.bossScore >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {ev.bossScore >= 0 ? `+${ev.bossScore}` : ev.bossScore}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/20 text-amber-300">
                <Crown className="h-4 w-4" />
              </span>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Optimiseur — Meilleure Équipe
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-400">
              Analyse défensive (×2, ×4, ×0,5, ×0,25, immunités), évitement des faiblesses communes, couverture offensive STAB, BST et équilibre Physique / Spécial.
            </p>
          </div>

          {/* Data Source Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-stone-800 bg-stone-950/70 p-1">
              <button
                onClick={() => handleSwitchSource('test')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sourceMode === 'test'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                    : 'text-stone-400 hover:text-stone-200 border border-transparent'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Test (15 aléatoires)</span>
              </button>
              <button
                onClick={() => handleSwitchSource('real')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sourceMode === 'real'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : 'text-stone-400 hover:text-stone-200 border border-transparent'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Mes Pokémon ({realCandidates.length})</span>
              </button>
            </div>

            {sourceMode === 'test' && (
              <button
                onClick={handleRerollTestPool}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Nouveau tirage (15)</span>
              </button>
            )}
          </div>
        </div>

        {sourceMode === 'test' && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            <FlaskConical className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Mode aperçu actif avec <strong>15 Pokémon aléatoires</strong> : testez librement les verrous, exclusions, styles et curseurs sans modifier votre sauvegarde.
            </span>
          </div>
        )}

        {/* Mode Switcher: Auto Optimizer vs Team Simulator & Advisor */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-800/80">
          <div className="grid grid-cols-1 sm:grid-cols-2 w-full sm:w-auto rounded-xl border border-stone-800 bg-stone-950/80 p-1 gap-1">
            <button
              onClick={() => handleSwitchViewMode('optimize')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                viewMode === 'optimize'
                  ? 'border border-amber-500/40 bg-amber-500/20 text-amber-200'
                  : 'border border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Optimiseur auto (Top 3)</span>
            </button>
            <button
              onClick={() => handleSwitchViewMode('simulate')}
              className={`flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                viewMode === 'simulate'
                  ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-200'
                  : 'border border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5 shrink-0" />
              <span>Simuler mon équipe &amp; Conseils</span>
            </button>
          </div>
          {viewMode === 'simulate' && (
            <span className="text-[11px] text-stone-400">
              Composez librement une équipe pour voir son score en direct et les meilleurs remplacements.
            </span>
          )}
        </div>

        {appliedMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{appliedMessage}</span>
          </div>
        )}

        {/* Controls Bar: Size + Presets + Boss Priority */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-stone-800/80">
          {/* Team Size */}
          <div className="lg:col-span-3 flex items-center gap-2">
            <span className="text-[11px] font-semibold text-stone-400 shrink-0">Taille :</span>
            <div className="flex items-center gap-1">
              {[3, 4, 5, 6].map((sz) => (
                <button
                  key={sz}
                  onClick={() => {
                    setTeamSize(sz);
                    setLockedIds((prev) => prev.slice(0, sz));
                  }}
                  className={`h-8 w-8 rounded-lg border font-mono text-xs font-bold transition-colors ${
                    teamSize === sz
                      ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-white'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Presets */}
          <div className="lg:col-span-9 flex flex-wrap items-center lg:justify-end gap-1.5">
            {(Object.keys(OPTIMIZER_PRESETS) as (keyof typeof OPTIMIZER_PRESETS)[]).map((key) => {
              const preset = OPTIMIZER_PRESETS[key];
              return (
                <button
                  key={key}
                  onClick={() => handleApplyPreset(key)}
                  title={preset.description}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    activePreset === key
                      ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200'
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              onClick={() => setShowSliders((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                showSliders || activePreset === 'custom'
                  ? 'border-stone-600 bg-stone-800 text-white'
                  : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Réglages</span>
            </button>
          </div>

          {/* Option toggles: Pilier BST, Phy/Spe & Upcoming Boss */}
          <div className="lg:col-span-12 flex flex-wrap items-center gap-2 pt-2 border-t border-stone-800/60">
            <label
              className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/70 px-3 py-1.5 text-xs text-stone-200 cursor-pointer hover:border-indigo-500/40"
              title="L'équipe se construit obligatoirement autour du Pokémon avec la meilleure base stat (BST) disponible"
            >
              <input
                type="checkbox"
                checked={weights.anchorBestBst}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, anchorBestBst: e.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-stone-600 bg-stone-900 text-indigo-500 focus:ring-indigo-500"
              />
              <Crown className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
              <span className="truncate">Pilier (meilleur BST)</span>
            </label>

            <label className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/70 px-3 py-1.5 text-xs text-stone-200 cursor-pointer hover:border-sky-500/40">
              <input
                type="checkbox"
                checked={weights.enablePhySpeBalance}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, enablePhySpeBalance: e.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-stone-600 bg-stone-900 text-sky-500 focus:ring-sky-500"
              />
              <span className="truncate">Équilibre Phy/Spé</span>
            </label>

            {upcomingBoss && bossTypes.length > 0 ? (
              <label className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/70 px-3 py-1.5 text-xs text-stone-200 cursor-pointer hover:border-amber-500/40">
                <input
                  type="checkbox"
                  checked={weights.prioritizeBoss}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, prioritizeBoss: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 rounded border-stone-600 bg-stone-900 text-amber-500 focus:ring-amber-500"
                />
                <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="truncate">Contre {upcomingBoss.leaderName}</span>
              </label>
            ) : (
              <span className="text-[11px] text-stone-500">Aucun boss à venir</span>
            )}
          </div>
        </div>

        {/* Boss tactical blueprint banner when prioritizing upcoming boss */}
        {weights.prioritizeBoss && upcomingBoss && bossTypes.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-cyan-500/30 bg-cyan-950/20 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-cyan-100">
              <span className="font-bold">Schéma contre {upcomingBoss.leaderName}</span>
              {bossTypes.map((t) => (
                <TypeBadge key={t} type={t} size="xs" />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                2 Attaquants (STAB ×2)
              </span>
              <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                2 Défenseurs (Rés. + neutre min.)
              </span>
              <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-cyan-200">
                1 Joker (faiblesses)
              </span>
              <span className="rounded border border-purple-400/40 bg-purple-500/15 px-2 py-0.5 text-purple-200">
                1 Libre (optimal)
              </span>
            </div>
          </div>
        )}

        {/* Fine-tuning Sliders */}
        {showSliders && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl border border-stone-800 bg-stone-950/60 p-3.5 text-xs">
            {[
              { key: 'defense' as const, label: 'Défense & Faiblesses', value: weights.defense, color: 'accent-emerald-500', inactive: false },
              { key: 'offense' as const, label: 'Couverture STAB', value: weights.offense, color: 'accent-amber-500', inactive: false },
              { key: 'bst' as const, label: 'Puissance (BST)', value: weights.bst, color: 'accent-indigo-500', inactive: false },
              { key: 'phySpeBalance' as const, label: 'Équilibre Phy / Spé', value: weights.phySpeBalance, color: 'accent-sky-500', inactive: !weights.enablePhySpeBalance },
            ].map((item) => (
              <label key={item.key} className={`space-y-1 ${item.inactive ? 'opacity-50' : ''}`}>
                <div className="flex items-center justify-between text-stone-300">
                  <span>
                    {item.label}
                    {item.inactive && <span className="ml-1 text-[10px] text-stone-500">(off)</span>}
                  </span>
                  <span className="font-mono font-bold text-white">{item.value}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={item.value}
                  onChange={(e) => handleSliderChange(item.key, Number(e.target.value))}
                  className={`w-full ${item.color}`}
                />
              </label>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'optimize' ? (
        <>
          {/* Candidate Pool Grid (Lock / Exclude) */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Pokémon disponibles ({activePool.length - excludedIds.length} actifs / {activePool.length})
                </h3>
                <p className="text-[11px] text-stone-400">
                  Cliquez sur le cadenas pour imposer un Pokémon ({lockedIds.length}/{effectiveTeamSize}) ou sur l'icône d'exclusion pour l'ignorer.
                </p>
              </div>
              {(lockedIds.length > 0 || excludedIds.length > 0) && (
                <button
                  onClick={() => {
                    setLockedIds([]);
                    setExcludedIds([]);
                  }}
                  className="text-xs font-semibold text-stone-400 hover:text-white self-start sm:self-auto"
                >
                  Réinitialiser verrous / exclusions
                </button>
              )}
            </div>

            {activePool.length === 0 ? (
              <div className="rounded-xl border border-stone-800 bg-stone-950/40 py-8 text-center text-xs text-stone-400">
                Aucun Pokémon vivant dans votre run actuelle. Passez sur <strong>« Test (15 aléatoires) »</strong> pour essayer l'optimiseur.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                {activePool.map((c) => {
                  const isLocked = lockedIds.includes(c.id);
                  const isExcluded = excludedIds.includes(c.id);
                  return (
                    <div
                      key={c.id}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 transition-all ${
                        isLocked
                          ? 'border-amber-500/60 bg-amber-500/10'
                          : isExcluded
                          ? 'border-stone-800/80 bg-stone-950/30 opacity-45'
                          : 'border-stone-800 bg-stone-950/70 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={getPokemonSprite(c.species, c.customSpriteUrl, c.isShiny)}
                          alt={c.speciesName}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 shrink-0 object-contain"
                          onError={(e) => handleSpriteError(e, c)}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-white">{c.name}</div>
                          <div className="flex items-center gap-1 text-[10px] text-stone-400 font-mono">
                            <span>N.{c.level}</span>
                            <span>•</span>
                            <span className="text-indigo-300">BST {c.bst}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1">
                        <div className="flex flex-wrap gap-1 min-w-0">
                          {c.types.map((t) => (
                            <TypeBadge key={t} type={t} size="xs" />
                          ))}
                        </div>
                        <span className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-semibold ${roleBadgeClass(c.role)}`}>
                          {c.role === 'Physique' ? 'Phy' : c.role === 'Spécial' ? 'Spé' : 'Mix'}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-1 pt-1.5 border-t border-stone-800/70">
                        <button
                          onClick={() => toggleLock(c.id)}
                          title={isLocked ? 'Retirer le verrou' : 'Verrouiller dans l\'équipe'}
                          className={`flex flex-1 items-center justify-center gap-1 rounded-md border py-1 text-[10px] font-semibold transition-colors ${
                            isLocked
                              ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                              : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-amber-500/40 hover:text-amber-300'
                          }`}
                        >
                          {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          <span>{isLocked ? 'Imposé' : 'Garder'}</span>
                        </button>
                        <button
                          onClick={() => toggleExclude(c.id)}
                          title={isExcluded ? 'Réinclure' : 'Exclure du calcul'}
                          className={`flex items-center justify-center rounded-md border px-2 py-1 text-[10px] transition-colors ${
                            isExcluded
                              ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                              : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-rose-500/40 hover:text-rose-300'
                          }`}
                        >
                          <Ban className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Top 3 Recommended Teams */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <span>Top {optimizationResult.teams.length} des meilleures équipes</span>
              </h3>
              {optimizationResult.evaluatedCount > 0 && (
                <span className="text-[11px] font-mono text-stone-400">
                  {optimizationResult.evaluatedCount.toLocaleString('fr-FR')} combinaisons analysées (
                  {optimizationResult.method === 'exact' ? 'recherche exacte' : 'optimisation rapide'})
                </span>
              )}
            </div>

            {optimizationResult.teams.map((ev, idx) =>
              renderEvaluationCard(ev, {
                key: ev.signature,
                highlight: idx === 0,
                title: idx === 0 ? 'Meilleure combinaison trouvée' : `Alternative #${idx + 1}`,
                badge: (
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono font-black text-sm border ${
                      idx === 0
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                        : idx === 1
                        ? 'border-stone-500/50 bg-stone-700/40 text-stone-200'
                        : 'border-orange-700/50 bg-orange-950/50 text-orange-300'
                    }`}
                  >
                    #{idx + 1}
                  </div>
                ),
                applyConfirmOpen: confirmApplyIdx === idx,
                onOpenApply: () => setConfirmApplyIdx(idx),
                onCancelApply: () => setConfirmApplyIdx(null),
                showLockBadges: true,
                showApply: true,
              })
            )}
          </div>
        </>
      ) : (
        <div className="space-y-6">
          {/* Team Slot Builder */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Équipe simulée ({simulatedTeam.length} / {effectiveTeamSize})
                </h3>
                <p className="text-[11px] text-stone-400">
                  Cliquez sur les Pokémon ci-dessous pour composer votre équipe sans modifier votre sauvegarde.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {sourceMode === 'real' && party.some((p) => p.status !== 'dead') && (
                  <button
                    onClick={() => {
                      setSimConfirmApply(false);
                      setSimHistory((h) => [...h.slice(-9), simulatedIds]);
                      setSimulatedIds(
                        party
                          .filter((p) => p.status !== 'dead')
                          .slice(0, effectiveTeamSize)
                          .map((p) => p.id)
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Charger mon équipe actuelle</span>
                  </button>
                )}
                {optimizationResult.teams[0] && (
                  <button
                    onClick={() => {
                      setSimConfirmApply(false);
                      setSimHistory((h) => [...h.slice(-9), simulatedIds]);
                      setSimulatedIds(optimizationResult.teams[0].team.map((m) => m.id));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Charger Top #1</span>
                  </button>
                )}
                {simHistory.length > 0 && (
                  <button
                    onClick={handleUndoSimulation}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 transition-colors"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Annuler</span>
                  </button>
                )}
                {simulatedTeam.length > 0 && (
                  <button
                    onClick={() => {
                      setSimConfirmApply(false);
                      setSimHistory((h) => [...h.slice(-9), simulatedIds]);
                      setSimulatedIds([]);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-1.5 text-[11px] font-semibold text-stone-400 hover:text-rose-300 hover:border-rose-500/40 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Vider</span>
                  </button>
                )}
              </div>
            </div>

            {/* Selected Slots Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {Array.from({ length: effectiveTeamSize }).map((_, slotIdx) => {
                const member = simulatedTeam[slotIdx];
                if (!member) {
                  return (
                    <div
                      key={`empty-${slotIdx}`}
                      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-700 bg-stone-950/40 py-5 px-2 text-center text-[10px] text-stone-500"
                    >
                      <Plus className="h-4 w-4 mb-1 opacity-50" />
                      <span>Emplacement {slotIdx + 1}</span>
                    </div>
                  );
                }
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggleSimulatedMember(member.id)}
                    title="Retirer de la simulation"
                    className="group relative flex flex-col items-center rounded-xl border border-cyan-500/45 bg-cyan-950/20 p-2 text-center hover:border-rose-500/60 hover:bg-rose-950/20 transition-colors"
                  >
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-stone-900/90 p-0.5 text-stone-400 group-hover:text-rose-300">
                      <X className="h-3 w-3" />
                    </span>
                    <img
                      src={getPokemonSprite(member.species, member.customSpriteUrl, member.isShiny)}
                      alt={member.speciesName}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 object-contain"
                      onError={(e) => handleSpriteError(e, member)}
                    />
                    <span className="mt-1 w-full truncate text-[11px] font-bold text-white">
                      {member.name}
                    </span>
                    <span className="font-mono text-[10px] text-indigo-300">BST {member.bst}</span>
                  </button>
                );
              })}
            </div>

            {/* Pool Picker */}
            {activePool.length === 0 ? (
              <div className="rounded-xl border border-stone-800 bg-stone-950/40 py-8 text-center text-xs text-stone-400">
                Aucun Pokémon vivant dans votre run actuelle. Passez sur <strong>« Test (15 aléatoires) »</strong> pour essayer la simulation.
              </div>
            ) : (
              <div className="pt-2 border-t border-stone-800/80 space-y-2">
                <div className="text-[11px] font-semibold text-stone-400">
                  Choisir depuis le pool ({activePool.length} Pokémon) :
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                  {activePool.map((c) => {
                    const isSelected = simulatedTeam.some((m) => m.id === c.id);
                    const isFull = simulatedTeam.length >= effectiveTeamSize;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleSimulatedMember(c.id)}
                        disabled={!isSelected && isFull}
                        className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                          isSelected
                            ? 'border-cyan-500/60 bg-cyan-500/15'
                            : isFull
                            ? 'border-stone-800/70 bg-stone-950/30 opacity-45 cursor-not-allowed'
                            : 'border-stone-800 bg-stone-950/70 hover:border-cyan-500/40 hover:bg-stone-900'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={getPokemonSprite(c.species, c.customSpriteUrl, c.isShiny)}
                            alt={c.speciesName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 shrink-0 object-contain"
                            onError={(e) => handleSpriteError(e, c)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-white">{c.name}</div>
                            <div className="flex items-center gap-1 text-[10px] text-stone-400 font-mono">
                              <span>N.{c.level}</span>
                              <span>•</span>
                              <span className="text-indigo-300">BST {c.bst}</span>
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-1">
                          <div className="flex flex-wrap gap-1 min-w-0">
                            {c.types.map((t) => (
                              <TypeBadge key={t} type={t} size="xs" />
                            ))}
                          </div>
                          <span className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-semibold ${roleBadgeClass(c.role)}`}>
                            {c.role === 'Physique' ? 'Phy' : c.role === 'Spécial' ? 'Spé' : 'Mix'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Live Evaluation Card */}
          {simulatedTeam.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Évaluation de votre équipe simulée</span>
                </h3>
                {optimizationResult.teams[0] && simulatedTeam.length === effectiveTeamSize && (
                  <span className="text-[11px] font-mono text-stone-400">
                    Top #1 possible :{' '}
                    <strong className="text-amber-300">{optimizationResult.teams[0].totalScore}</strong>{' '}
                    (
                    <span
                      className={
                        simulationAnalysis.evaluation.totalScore >= optimizationResult.teams[0].totalScore - 0.1
                          ? 'text-emerald-300 font-bold'
                          : 'text-rose-300 font-bold'
                      }
                    >
                      {simulationAnalysis.evaluation.totalScore - optimizationResult.teams[0].totalScore >= 0
                        ? `+${Math.round((simulationAnalysis.evaluation.totalScore - optimizationResult.teams[0].totalScore) * 10) / 10}`
                        : Math.round((simulationAnalysis.evaluation.totalScore - optimizationResult.teams[0].totalScore) * 10) / 10}{' '}
                      pts
                    </span>
                    )
                  </span>
                )}
              </div>

              {renderEvaluationCard(simulationAnalysis.evaluation, {
                key: `sim-${simulationAnalysis.evaluation.signature}`,
                highlight: false,
                title: `Votre équipe (${simulatedTeam.length}/${effectiveTeamSize})`,
                badge: (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-500/50 bg-cyan-500/20 text-cyan-200">
                    <FlaskConical className="h-4 w-4" />
                  </div>
                ),
                applyConfirmOpen: simConfirmApply,
                onOpenApply: () => setSimConfirmApply(true),
                onCancelApply: () => setSimConfirmApply(false),
                showLockBadges: false,
                showApply: true,
              })}
            </div>
          )}

          {/* Diagnostic & Improvement Assistant */}
          <div className="rounded-2xl border border-cyan-500/35 bg-stone-900/95 p-4 sm:p-5 shadow-lg space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/20 text-cyan-300">
                  <Lightbulb className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Assistant d'amélioration
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    Diagnostic instantané selon vos réglages actifs et suggestions de remplacements depuis le pool.
                  </p>
                </div>
              </div>
              {simHistory.length > 0 && (
                <button
                  onClick={handleUndoSimulation}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:border-cyan-500/50 hover:text-cyan-200 self-start sm:self-auto transition-colors"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Annuler le dernier test</span>
                </button>
              )}
            </div>

            {/* Strengths & Warnings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 space-y-2">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Points forts ({simulationAnalysis.strengths.length})</span>
                </div>
                {simulationAnalysis.strengths.length === 0 ? (
                  <p className="text-[11px] text-stone-400">
                    Aucun point fort majeur détecté pour l'instant avec cette composition.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[11px] text-emerald-100/90">
                    {simulationAnalysis.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-3.5 space-y-2">
                <div className="font-bold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Points à améliorer ({simulationAnalysis.warnings.length})</span>
                </div>
                {simulationAnalysis.warnings.length === 0 ? (
                  <p className="text-[11px] text-emerald-300/90">
                    Aucun point faible majeur détecté selon vos critères actuels !
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-[11px] text-amber-100/90">
                    {simulationAnalysis.warnings.map((w, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Suggested Swaps / Additions */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wide text-stone-300 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                <span>
                  {simulatedTeam.length < effectiveTeamSize
                    ? 'Meilleurs ajouts recommandés'
                    : 'Meilleurs ajustements suggérés (1 pour 1)'}
                </span>
              </h4>

              {simulationAnalysis.suggestions.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>
                    {simulationAnalysis.hasBenchOptions
                      ? 'Excellente équipe ! Aucun remplacement 1-pour-1 dans votre pool actuel n\'améliore ce score selon vos réglages.'
                      : 'Tout votre pool est déjà dans l\'équipe simulée : capturez d\'autres Pokémon pour tester des remplacements.'}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  {simulationAnalysis.suggestions.map((sw, idx) => (
                    <div
                      key={`${sw.kind}-${sw.outMember?.id || 'add'}-${sw.inMember.id}`}
                      className="flex flex-col justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-3.5 space-y-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-stone-400">
                            Option #{idx + 1} • {sw.kind === 'add' ? 'Ajout' : 'Remplacement'}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${
                              sw.deltaScore >= 0
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-stone-700 bg-stone-800 text-stone-300'
                            }`}
                          >
                            {sw.deltaScore >= 0 ? `+${sw.deltaScore}` : sw.deltaScore} pts
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 rounded-lg border border-stone-800/80 bg-stone-900/60 p-2">
                          {sw.outMember ? (
                            <div className="flex flex-col items-center text-center min-w-0 flex-1 opacity-75">
                              <img
                                src={getPokemonSprite(sw.outMember.species, sw.outMember.customSpriteUrl, sw.outMember.isShiny)}
                                alt={sw.outMember.speciesName}
                                referrerPolicy="no-referrer"
                                className="h-10 w-10 object-contain"
                                onError={(e) => handleSpriteError(e, sw.outMember!)}
                              />
                              <span className="w-full truncate text-[11px] font-semibold text-rose-200 line-through">
                                {sw.outMember.name}
                              </span>
                              <span className="font-mono text-[9px] text-stone-400">
                                BST {sw.outMember.bst}
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center text-center flex-1 text-[10px] text-stone-500">
                              <Plus className="h-5 w-5 mb-0.5" />
                              <span>Slot libre</span>
                            </div>
                          )}

                          <ArrowRight className="h-4 w-4 shrink-0 text-cyan-400" />

                          <div className="flex flex-col items-center text-center min-w-0 flex-1">
                            <img
                              src={getPokemonSprite(sw.inMember.species, sw.inMember.customSpriteUrl, sw.inMember.isShiny)}
                              alt={sw.inMember.speciesName}
                              referrerPolicy="no-referrer"
                              className="h-10 w-10 object-contain"
                              onError={(e) => handleSpriteError(e, sw.inMember)}
                            />
                            <span className="w-full truncate text-[11px] font-bold text-emerald-200">
                              {sw.inMember.name}
                            </span>
                            <span className="font-mono text-[9px] text-indigo-300">
                              BST {sw.inMember.bst}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          {sw.reasons.map((r, rIdx) => (
                            <div
                              key={rIdx}
                              className="rounded-md border border-stone-800 bg-stone-900/70 px-2 py-1 text-[10px] text-stone-300"
                            >
                              {r}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1 border-t border-stone-800/70">
                        <div className="flex items-center justify-between text-[10px] font-mono text-stone-400">
                          <span>Nouveau score estimé :</span>
                          <strong className="text-white">{sw.newScore}</strong>
                        </div>
                        <button
                          onClick={() => handleApplySuggestion(sw)}
                          className="w-full rounded-lg border border-cyan-500/40 bg-cyan-500/15 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                        >
                          {sw.kind === 'add' ? 'Ajouter à la simulation' : 'Tester ce remplacement'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
