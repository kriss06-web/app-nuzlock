import React, { useState, useMemo, useEffect } from 'react';
import { DonProdigoTrade, NuzlockePokemon, PokemonSpecies } from '../types';
import { findPokemonByNames, getPokemonSprite } from '../data/pokemonData';
import { NATURES } from '../data/natures';
import {
  getBaseStatTotal,
  getDonProdigoCandidates,
  searchNonMegaPokemon,
} from '../utils/bst';
import { TypeBadge } from './TypeBadge';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Compass,
  History,
  Info,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';

export interface DonProdigoConfirmOptions {
  nickname: string;
  nature: string;
  ability: string;
  gender: 'M' | 'F' | 'N';
  isShiny: boolean;
}

interface DonProdigoPanelProps {
  party: NuzlockePokemon[];
  pcBox: NuzlockePokemon[];
  history?: DonProdigoTrade[];
  fixedPokemon?: NuzlockePokemon | null;
  isModal?: boolean;
  onCancel?: () => void;
  onConfirmTrade: (
    givenPokemonId: string,
    targetSpecies: PokemonSpecies,
    options: DonProdigoConfirmOptions
  ) => void;
}

const MARGIN_OPTIONS = [20, 30, 50, 100];

export const DonProdigoPanel: React.FC<DonProdigoPanelProps> = ({
  party,
  pcBox,
  history = [],
  fixedPokemon = null,
  isModal = false,
  onCancel,
  onConfirmTrade,
}) => {
  const livingPokemon = useMemo(
    () => [...party, ...pcBox].filter((p) => p.status !== 'dead'),
    [party, pcBox]
  );

  // Tab mode when rendered as dedicated page
  const [section, setSection] = useState<'trade' | 'simulate' | 'history'>('trade');

  // Selected source Pokémon (owned or pure simulation species)
  const [selectedOwnedId, setSelectedOwnedId] = useState<string>(fixedPokemon?.id || '');
  const [simSpecies, setSimSpecies] = useState<PokemonSpecies | null>(null);
  const [simSourceQuery, setSimSourceQuery] = useState('');

  // Estimation & selection controls
  const [margin, setMargin] = useState<number>(30);
  const [includeLegendaries, setIncludeLegendaries] = useState(false);
  const [selectionMode, setSelectionMode] = useState<'estimate' | 'any'>('estimate');
  const [candidateQuery, setCandidateQuery] = useState('');

  // Confirmation step state (only for actual trades of owned Pokémon)
  const [targetSpecies, setTargetSpecies] = useState<PokemonSpecies | null>(null);
  const [nickname, setNickname] = useState('');
  const [nature, setNature] = useState('Docile');
  const [ability, setAbility] = useState('');
  const [gender, setGender] = useState<'M' | 'F' | 'N'>('M');
  const [isShiny, setIsShiny] = useState(false);

  useEffect(() => {
    if (fixedPokemon) {
      setSelectedOwnedId(fixedPokemon.id);
      setSection('trade');
      setTargetSpecies(null);
      setSelectionMode('estimate');
      setCandidateQuery('');
      setMargin(30);
    }
  }, [fixedPokemon]);

  const activeOwnedPokemon = useMemo(() => {
    if (fixedPokemon) return fixedPokemon;
    if (section !== 'trade') return null;
    return livingPokemon.find((p) => p.id === selectedOwnedId) || null;
  }, [fixedPokemon, section, livingPokemon, selectedOwnedId]);

  const activeSourceSpecies = useMemo(() => {
    if (section === 'simulate' && !isModal) return simSpecies;
    if (!activeOwnedPokemon) return null;
    return findPokemonByNames(activeOwnedPokemon.speciesFrenchName || activeOwnedPokemon.speciesName) || null;
  }, [section, isModal, simSpecies, activeOwnedPokemon]);

  const sourceBst = getBaseStatTotal(activeSourceSpecies || undefined);

  const estimatedCandidates = useMemo(() => {
    if (!activeSourceSpecies) return [];
    return getDonProdigoCandidates(activeSourceSpecies, margin, {
      includeLegendaries,
      query: candidateQuery,
    });
  }, [activeSourceSpecies, margin, includeLegendaries, candidateQuery]);

  const freeChoiceResults = useMemo(() => {
    return searchNonMegaPokemon(candidateQuery, includeLegendaries);
  }, [candidateQuery, includeLegendaries]);

  const simSourceResults = useMemo(() => {
    return searchNonMegaPokemon(simSourceQuery, true);
  }, [simSourceQuery]);

  const handleSpriteError = (
    e: React.SyntheticEvent<HTMLImageElement>,
    species?: PokemonSpecies | null
  ) => {
    const img = e.currentTarget;
    if (species && !img.src.includes('PokeAPI/sprites')) {
      const targetId = species.id <= 1025 ? species.id : 0;
      if (targetId > 0) {
        img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${targetId}.png`;
      }
    }
  };

  const handlePickCandidate = (species: PokemonSpecies) => {
    if (!activeOwnedPokemon) return;
    setTargetSpecies(species);
    setNickname(species.frenchName);
    setNature('Docile');
    setAbility('');
    setGender(activeOwnedPokemon.gender || 'M');
    setIsShiny(false);
  };

  const handleResetToSourceList = () => {
    setTargetSpecies(null);
    setSelectedOwnedId('');
    setCandidateQuery('');
  };

  const handleFinalConfirm = () => {
    if (!activeOwnedPokemon || !targetSpecies) return;
    onConfirmTrade(activeOwnedPokemon.id, targetSpecies, {
      nickname: nickname.trim() || targetSpecies.frenchName,
      nature: nature || 'Docile',
      ability: ability.trim(),
      gender,
      isShiny,
    });
    setTargetSpecies(null);
    if (!isModal) {
      setSelectedOwnedId('');
      setSection('history');
    } else if (onCancel) {
      onCancel();
    }
  };

  const formatDiffBadge = (diff: number) => {
    if (diff === 0) return '±0';
    return diff > 0 ? `+${diff}` : `${diff}`;
  };

  const renderEstimationArea = (canTrade: boolean) => {
    if (!activeSourceSpecies) return null;
    const minBst = Math.max(0, sourceBst - margin);
    const maxBst = sourceBst + margin;

    return (
      <div className="space-y-4">
        {/* Source Summary Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-1">
              <img
                src={getPokemonSprite(
                  activeSourceSpecies,
                  activeOwnedPokemon?.customSpriteUrl,
                  activeOwnedPokemon?.isShiny
                )}
                alt={activeSourceSpecies.name}
                referrerPolicy="no-referrer"
                className="h-14 w-14 object-contain"
                onError={(e) => handleSpriteError(e, activeSourceSpecies)}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-white text-base truncate">
                  {activeOwnedPokemon
                    ? activeOwnedPokemon.nickname || activeSourceSpecies.frenchName
                    : activeSourceSpecies.frenchName}
                </span>
                {activeOwnedPokemon &&
                  activeOwnedPokemon.nickname &&
                  activeOwnedPokemon.nickname !== activeSourceSpecies.frenchName && (
                    <span className="text-xs text-stone-400">
                      ({activeSourceSpecies.frenchName})
                    </span>
                  )}
                {activeOwnedPokemon && (
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                    Niv. {activeOwnedPokemon.level}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {activeSourceSpecies.types.map((t) => (
                  <TypeBadge key={t} type={t} size="xs" />
                ))}
                {activeOwnedPokemon && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 ml-1">
                    <MapPin className="h-3 w-3 text-emerald-400" />
                    {activeOwnedPokemon.encounterRouteName || 'Origine inconnue'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl border border-indigo-500/30 bg-stone-950/80 px-3.5 py-2 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
                BST Pokédex
              </div>
              <div className="text-lg font-mono font-bold text-white">{sourceBst}</div>
            </div>
            {!isModal && (
              <button
                onClick={() => {
                  if (section === 'simulate') setSimSpecies(null);
                  else handleResetToSourceList();
                }}
                className="rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-2 text-xs font-medium text-stone-300 hover:bg-stone-800 hover:text-white"
              >
                Changer
              </button>
            )}
          </div>
        </div>

        {/* Mode Toggle: Estimation vs Free Choice (only needed when trading; in simulate, margin filter is main view) */}
        {canTrade && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-stone-800 bg-stone-950/60 p-1">
            <button
              onClick={() => setSelectionMode('estimate')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                selectionMode === 'estimate'
                  ? 'border border-indigo-500/40 bg-indigo-500/20 text-indigo-200'
                  : 'border border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Estimation BST (±{margin})</span>
            </button>
            <button
              onClick={() => setSelectionMode('any')}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                selectionMode === 'any'
                  ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-200'
                  : 'border border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Choisir librement</span>
            </button>
          </div>
        )}

        {/* Controls Bar */}
        <div className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/50 p-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {(!canTrade || selectionMode === 'estimate') ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-stone-400 mr-1">Marge BST :</span>
                {MARGIN_OPTIONS.map((m) => (
                  <button
                    key={m}
                    onClick={() => setMargin(m)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-mono font-bold transition-colors ${
                      margin === m
                        ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200'
                        : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                    }`}
                  >
                    ±{m}
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-stone-400">
                Recherche libre sur tout le Pokédex (hors Méga-évolutions)
              </span>
            )}

            <label className="flex items-center gap-2 text-[11px] text-stone-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={includeLegendaries}
                onChange={(e) => setIncludeLegendaries(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-stone-600 bg-stone-900 text-indigo-500 focus:ring-indigo-500"
              />
              <span>Inclure légendaires</span>
            </label>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={candidateQuery}
              onChange={(e) => setCandidateQuery(e.target.value)}
              placeholder={
                !canTrade || selectionMode === 'estimate'
                  ? 'Filtrer les résultats (nom, #numéro ou type)...'
                  : 'Rechercher n\'importe quel Pokémon (nom, #numéro ou type)...'
              }
              className="w-full rounded-lg border border-stone-700 bg-stone-950 py-2 pl-9 pr-3 text-xs text-white placeholder-stone-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {(!canTrade || selectionMode === 'estimate') && (
            <div className="flex items-center justify-between text-[11px] text-stone-400">
              <span>
                Tranche de stats de base :{' '}
                <strong className="font-mono text-indigo-200">
                  {minBst} – {maxBst}
                </strong>
              </span>
              <span className="font-mono text-stone-300">
                {estimatedCandidates.length} Pokémon trouvé{estimatedCandidates.length > 1 ? 's' : ''}
              </span>
            </div>
          )}
        </div>

        {/* Candidate List */}
        {(!canTrade || selectionMode === 'estimate') ? (
          estimatedCandidates.length === 0 ? (
            <div className="rounded-xl border border-stone-800 bg-stone-950/40 px-4 py-8 text-center text-xs text-stone-400">
              <p>Aucun Pokémon trouvé dans la tranche {minBst} – {maxBst} BST.</p>
              <button
                onClick={() => setMargin((prev) => (prev < 50 ? 50 : 100))}
                className="mt-3 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25"
              >
                Élargir la marge
              </button>
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                isModal ? 'max-h-[300px]' : 'lg:grid-cols-3 max-h-[460px]'
              } gap-2 overflow-y-auto pr-1`}
            >
              {estimatedCandidates.map(({ species, bst, diff }) => {
                const cardContent = (
                  <>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-0.5">
                      <img
                        src={getPokemonSprite(species)}
                        alt={species.name}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 object-contain"
                        onError={(e) => handleSpriteError(e, species)}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-bold text-white">
                          {species.frenchName}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            diff === 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : Math.abs(diff) <= 15
                              ? 'bg-indigo-500/20 text-indigo-200'
                              : 'bg-stone-800 text-stone-300'
                          }`}
                        >
                          {bst} ({formatDiffBadge(diff)})
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {species.types.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" />
                        ))}
                        <span className="ml-auto text-[10px] font-mono text-stone-500">
                          #{species.id}
                        </span>
                      </div>
                    </div>
                  </>
                );

                if (canTrade) {
                  return (
                    <button
                      key={species.id}
                      onClick={() => handlePickCandidate(species)}
                      className="flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-left transition-colors hover:border-indigo-500/50 hover:bg-stone-800/70"
                    >
                      {cardContent}
                    </button>
                  );
                }

                return (
                  <div
                    key={species.id}
                    className="flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-left"
                  >
                    {cardContent}
                  </div>
                );
              })}
            </div>
          )
        ) : freeChoiceResults.length === 0 ? (
          <div className="rounded-xl border border-stone-800 bg-stone-950/40 px-4 py-8 text-center text-xs text-stone-400">
            Aucun Pokémon trouvé pour « {candidateQuery} ».
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              isModal ? 'max-h-[300px]' : 'lg:grid-cols-3 max-h-[460px]'
            } gap-2 overflow-y-auto pr-1`}
          >
            {freeChoiceResults.map((species) => {
              const bst = getBaseStatTotal(species);
              const diff = bst - sourceBst;
              return (
                <button
                  key={species.id}
                  onClick={() => handlePickCandidate(species)}
                  className="flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-left transition-colors hover:border-emerald-500/40 hover:bg-stone-800/70"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-0.5">
                    <img
                      src={getPokemonSprite(species)}
                      alt={species.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 object-contain"
                      onError={(e) => handleSpriteError(e, species)}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-bold text-white">
                        {species.frenchName}
                      </span>
                      <span className="shrink-0 rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-300">
                        {bst} ({formatDiffBadge(diff)})
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {species.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" />
                      ))}
                      <span className="ml-auto text-[10px] font-mono text-stone-500">
                        #{species.id}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // Confirmation view (Avant -> Après)
  if (activeOwnedPokemon && targetSpecies) {
    const targetBst = getBaseStatTotal(targetSpecies);
    const diff = targetBst - sourceBst;
    const slotLabel = activeOwnedPokemon.status === 'party' ? 'Équipe active' : 'Boîte PC';

    return (
      <div className="space-y-5">
        {/* Before -> After cards */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Given */}
          <div className="flex flex-col items-center rounded-xl border border-stone-800 bg-stone-950/70 p-4 text-center">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
              Pokémon donné
            </span>
            <img
              src={getPokemonSprite(
                activeSourceSpecies || undefined,
                activeOwnedPokemon.customSpriteUrl,
                activeOwnedPokemon.isShiny
              )}
              alt={activeOwnedPokemon.speciesName}
              referrerPolicy="no-referrer"
              className="my-2 h-20 w-20 object-contain drop-shadow"
              onError={(e) => handleSpriteError(e, activeSourceSpecies)}
            />
            <div className="font-bold text-stone-200 text-sm">
              {activeOwnedPokemon.speciesFrenchName}
            </div>
            {activeOwnedPokemon.nickname &&
              activeOwnedPokemon.nickname !== activeOwnedPokemon.speciesFrenchName && (
                <div className="text-[11px] text-stone-400">
                  Surnom : « {activeOwnedPokemon.nickname} »
                </div>
              )}
            <div className="mt-1.5 flex flex-wrap justify-center gap-1">
              {(activeSourceSpecies?.types || activeOwnedPokemon.types || ['Normal']).map((t) => (
                <TypeBadge key={t} type={t} size="xs" />
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-stone-400 font-mono">
              <span>Niv. {activeOwnedPokemon.level}</span>
              <span>•</span>
              <span>BST {sourceBst}</span>
            </div>
            <div className="mt-1 text-[11px] text-emerald-300/90 flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {activeOwnedPokemon.encounterRouteName || 'Origine inconnue'} (conservée)
            </div>
          </div>

          {/* Swap icon */}
          <div className="flex items-center justify-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-500/40 bg-indigo-500/15 text-indigo-300">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
          </div>

          {/* Received */}
          <div className="flex flex-col items-center rounded-xl border border-indigo-500/40 bg-indigo-500/5 p-4 text-center">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
              Pokémon reçu
            </span>
            <img
              src={getPokemonSprite(targetSpecies, undefined, isShiny)}
              alt={targetSpecies.name}
              referrerPolicy="no-referrer"
              className="my-2 h-20 w-20 object-contain drop-shadow-md"
              onError={(e) => handleSpriteError(e, targetSpecies)}
            />
            <div className="font-bold text-white text-sm">{targetSpecies.frenchName}</div>
            <div className="mt-1.5 flex flex-wrap justify-center gap-1">
              {targetSpecies.types.map((t) => (
                <TypeBadge key={t} type={t} size="xs" />
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] font-mono">
              <span className="text-emerald-300 font-bold">Niv. {activeOwnedPokemon.level}</span>
              <span className="text-stone-500">•</span>
              <span className="text-indigo-200 font-bold">
                BST {targetBst} ({formatDiffBadge(diff)})
              </span>
            </div>
            <div className="mt-1 text-[11px] text-indigo-300 flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Lieu : Don Prodigo
            </div>
          </div>
        </div>

        {/* Details form for received Pokémon */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-stone-800 bg-stone-950/60 p-4 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-stone-400 mb-1">
              Surnom du Pokémon reçu
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={targetSpecies.frenchName}
              className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-stone-400 mb-1">
              Nature
            </label>
            <select
              value={nature}
              onChange={(e) => setNature(e.target.value)}
              className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {NATURES.map((n) => (
                <option key={n.name} value={n.frenchName}>
                  {n.frenchName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-stone-400 mb-1">
              Talent (optionnel)
            </label>
            <input
              type="text"
              value={ability}
              onChange={(e) => setAbility(e.target.value)}
              placeholder="Modifiable plus tard dans Fiche"
              className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <span className="block text-[11px] font-semibold text-stone-400 mb-1">Sexe</span>
              <div className="flex items-center gap-1">
                {(['M', 'F', 'N'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      gender === g
                        ? 'border-indigo-500/50 bg-indigo-500/20 text-indigo-200'
                        : 'border-stone-700 bg-stone-900 text-stone-400 hover:text-white'
                    }`}
                  >
                    {g === 'M' ? '♂' : g === 'F' ? '♀' : '—'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 pb-1.5 cursor-pointer text-xs text-amber-300">
              <input
                type="checkbox"
                checked={isShiny}
                onChange={(e) => setIsShiny(e.target.checked)}
                className="h-4 w-4 rounded border-stone-600 bg-stone-900 text-amber-400 focus:ring-amber-400"
              />
              <span>Chromatique</span>
            </label>
          </div>
        </div>

        {/* Notice */}
        <div className="flex items-start gap-2 rounded-xl border border-indigo-500/25 bg-indigo-950/25 p-3 text-xs text-indigo-200/90">
          <Info className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" />
          <p>
            La route d'origine de <strong>{activeOwnedPokemon.speciesFrenchName}</strong> (
            {activeOwnedPokemon.encounterRouteName || 'Origine inconnue'}) reste marquée comme utilisée et enregistrée dans l'historique.{' '}
            <strong>{targetSpecies.frenchName}</strong> gardera le niveau{' '}
            <strong>{activeOwnedPokemon.level}</strong>, aura pour lieu <strong>« Don Prodigo »</strong> et prendra la place dans <strong>{slotLabel}</strong>.
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-800">
          <button
            onClick={() => setTargetSpecies(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-semibold text-stone-200 hover:bg-stone-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour
          </button>

          <div className="flex items-center gap-2">
            {onCancel && (
              <button
                onClick={onCancel}
                className="rounded-xl border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-800 hover:text-white"
              >
                Annuler
              </button>
            )}
            <button
              onClick={handleFinalConfirm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-md transition-colors hover:bg-indigo-400"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirmer l'échange
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Modal mode goes straight to estimation/selection
  if (isModal && activeOwnedPokemon) {
    return (
      <div className="space-y-4">
        {renderEstimationArea(true)}
        {onCancel && (
          <div className="flex justify-end pt-3 border-t border-stone-800">
            <button
              onClick={onCancel}
              className="rounded-xl border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-800 hover:text-white"
            >
              Fermer
            </button>
          </div>
        )}
      </div>
    );
  }

  // Full Dedicated Tab Mode
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/20 text-indigo-300">
                <ArrowLeftRight className="h-4 w-4" />
              </span>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Don Prodigo — Estimation & Échanges
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-400">
              Estimez les Pokémon de stats de base équivalentes (BST Pokédex, marge ±30 par défaut, hors Méga) et enregistrez vos échanges sans perdre la zone d'origine.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/80 px-3.5 py-2">
            <History className="h-4 w-4 text-indigo-400" />
            <div className="text-xs">
              <span className="font-mono font-bold text-white">{history.length}</span>{' '}
              <span className="text-stone-400">échange{history.length > 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-stone-800/80">
          <button
            onClick={() => {
              setSection('trade');
              setTargetSpecies(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              section === 'trade'
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:text-stone-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Échanger un de mes Pokémon</span>
          </button>

          <button
            onClick={() => {
              setSection('simulate');
              setTargetSpecies(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              section === 'simulate'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:text-stone-200'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span>Estimer depuis le Pokédex</span>
          </button>

          <button
            onClick={() => {
              setSection('history');
              setTargetSpecies(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              section === 'history'
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:text-stone-200'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Historique ({history.length})</span>
          </button>
        </div>
      </div>

      {/* Section: Trade owned Pokémon */}
      {section === 'trade' && (
        <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-4">
          {!activeOwnedPokemon ? (
            livingPokemon.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-400">
                Aucun Pokémon vivant dans votre Équipe ou votre Boîte PC pour le moment.
              </div>
            ) : (
              <>
                <h3 className="text-sm font-bold text-white">
                  Sélectionnez le Pokémon à donner à Don Prodigo :
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {livingPokemon.map((p) => {
                    const sp = findPokemonByNames(p.speciesFrenchName || p.speciesName);
                    const bst = getBaseStatTotal(sp);
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedOwnedId(p.id);
                          setSelectionMode('estimate');
                          setCandidateQuery('');
                        }}
                        className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-950/70 p-3 text-left transition-colors hover:border-indigo-500/50 hover:bg-stone-800/70"
                      >
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-1">
                          <img
                            src={getPokemonSprite(sp, p.customSpriteUrl, p.isShiny)}
                            alt={p.speciesName}
                            referrerPolicy="no-referrer"
                            className="h-12 w-12 object-contain"
                            onError={(e) => handleSpriteError(e, sp)}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate font-bold text-white text-sm">
                              {p.nickname || p.speciesFrenchName}
                            </span>
                            <span className="shrink-0 rounded border border-stone-700 bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] text-stone-300">
                              {p.status === 'party' ? 'Équipe' : 'PC'}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-400 truncate">
                            {p.speciesFrenchName} • Niv. {p.level} •{' '}
                            <span className="font-mono text-indigo-300 font-semibold">BST {bst}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[10px] text-stone-500 truncate">
                            <MapPin className="h-3 w-3 text-emerald-500/80 shrink-0" />
                            <span className="truncate">{p.encounterRouteName || 'Origine inconnue'}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )
          ) : (
            renderEstimationArea(true)
          )}
        </div>
      )}

      {/* Section: Simulate / Preview from Pokédex */}
      {section === 'simulate' && (
        <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-4">
          {!simSpecies ? (
            <>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Aperçu sans échange : choisissez n'importe quel Pokémon du Pokédex
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Permet d'estimer quelles espèces ont des stats de base équivalentes (sans modifier votre équipe).
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={simSourceQuery}
                  onChange={(e) => setSimSourceQuery(e.target.value)}
                  placeholder="Rechercher un Pokémon (ex. Poichigeon, #519, Normal)..."
                  className="w-full rounded-xl border border-stone-700 bg-stone-950 py-2 pl-9 pr-3 text-xs text-white placeholder-stone-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-h-[420px] gap-2 overflow-y-auto pr-1">
                {simSourceResults.map((sp) => (
                  <button
                    key={sp.id}
                    onClick={() => {
                      setSimSpecies(sp);
                      setCandidateQuery('');
                    }}
                    className="flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-left transition-colors hover:border-emerald-500/40 hover:bg-stone-800/70"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-0.5">
                      <img
                        src={getPokemonSprite(sp)}
                        alt={sp.name}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 object-contain"
                        onError={(e) => handleSpriteError(e, sp)}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-bold text-white">{sp.frenchName}</span>
                        <span className="shrink-0 font-mono text-[10px] text-indigo-300 font-semibold">
                          BST {getBaseStatTotal(sp)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {sp.types.map((t) => (
                          <TypeBadge key={t} type={t} size="xs" />
                        ))}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            renderEstimationArea(false)
          )}
        </div>
      )}

      {/* Section: History */}
      {section === 'history' && (
        <div className="rounded-2xl border border-stone-800 bg-stone-900/90 p-4 sm:p-5 shadow-lg space-y-4">
          <h3 className="text-sm font-bold text-white">
            Historique des échanges Don Prodigo ({history.length})
          </h3>
          {history.length === 0 ? (
            <div className="rounded-xl border border-stone-800 bg-stone-950/40 py-10 text-center text-xs text-stone-400">
              Aucun échange Don Prodigo enregistré dans cette run pour l'instant.
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((entry) => {
                const givenSp = findPokemonByNames(entry.givenPokemonName);
                const receivedSp = findPokemonByNames(entry.receivedPokemonName);
                const diff = entry.receivedBst - entry.givenBst;
                return (
                  <div
                    key={entry.id}
                    className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-stone-800 bg-stone-950/70 p-3.5 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={getPokemonSprite(givenSp)}
                        alt={entry.givenPokemonName}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 object-contain"
                        onError={(e) => handleSpriteError(e, givenSp)}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-stone-200 truncate">
                          {entry.givenPokemonNickname || entry.givenPokemonName}{' '}
                          {entry.givenPokemonNickname &&
                            entry.givenPokemonNickname !== entry.givenPokemonName && (
                              <span className="font-normal text-stone-400">
                                ({entry.givenPokemonName})
                              </span>
                            )}
                        </div>
                        <div className="text-[11px] text-stone-400 font-mono">
                          Niv. {entry.givenLevel} • BST {entry.givenBst}
                        </div>
                        <div className="text-[11px] text-emerald-400/90 flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{entry.givenPokemonOriginRoute}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-1 text-indigo-300">
                      <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
                      <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {formatDiffBadge(diff)} BST
                      </span>
                      <span className="text-[10px] text-stone-500">{entry.date}</span>
                    </div>

                    <div className="flex items-center gap-3 min-w-0 md:justify-end">
                      <div className="min-w-0 md:text-right order-2 md:order-1">
                        <div className="font-bold text-white truncate">
                          {entry.receivedPokemonNickname || entry.receivedPokemonName}{' '}
                          {entry.receivedPokemonNickname &&
                            entry.receivedPokemonNickname !== entry.receivedPokemonName && (
                              <span className="font-normal text-stone-400">
                                ({entry.receivedPokemonName})
                              </span>
                            )}
                        </div>
                        <div className="text-[11px] text-stone-400 font-mono">
                          Niv. {entry.receivedLevel} • BST {entry.receivedBst}
                        </div>
                        <div className="text-[11px] text-indigo-300 flex items-center md:justify-end gap-1">
                          <Sparkles className="h-3 w-3 shrink-0" />
                          <span>Don Prodigo</span>
                        </div>
                      </div>
                      <img
                        src={getPokemonSprite(receivedSp)}
                        alt={entry.receivedPokemonName}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 object-contain order-1 md:order-2"
                        onError={(e) => handleSpriteError(e, receivedSp)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
