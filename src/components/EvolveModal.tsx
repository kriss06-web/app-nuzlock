import React, { useState, useEffect, useMemo } from 'react';
import { NuzlockePokemon, PokemonSpecies } from '../types';
import { findPokemonByNames, getPokemonSprite, searchPokemon } from '../data/pokemonData';
import { fetchNextEvolutions, EvolutionOption } from '../utils/evolutionApi';
import { TypeBadge } from './TypeBadge';
import {
  X,
  Sparkles,
  ArrowRight,
  Search,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Compass,
} from 'lucide-react';

export interface EvolutionConfirmOptions {
  updateNickname: boolean;
  updateStats: boolean;
}

interface EvolveModalProps {
  isOpen: boolean;
  pokemon: NuzlockePokemon | null;
  onClose: () => void;
  onConfirm: (pokemonId: string, targetSpecies: PokemonSpecies, options: EvolutionConfirmOptions) => void;
}

const GEN_FILTERS: { label: string; value: number | 'all' | 'z' }[] = [
  { label: 'Toutes', value: 'all' },
  { label: '1G', value: 1 },
  { label: '2G', value: 2 },
  { label: '3G', value: 3 },
  { label: '4G', value: 4 },
  { label: '5G', value: 5 },
  { label: '6G', value: 6 },
  { label: '7G', value: 7 },
  { label: '8G', value: 8 },
  { label: '9G', value: 9 },
  { label: 'Formes Z', value: 'z' },
];

export const EvolveModal: React.FC<EvolveModalProps> = ({
  isOpen,
  pokemon,
  onClose,
  onConfirm,
}) => {
  const [step, setStep] = useState<'select' | 'confirm'>('select');
  const [mode, setMode] = useState<'suggested' | 'any'>('suggested');
  const [evolutions, setEvolutions] = useState<EvolutionOption[]>([]);
  const [isLoadingEvos, setIsLoadingEvos] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [genFilter, setGenFilter] = useState<number | 'all' | 'z'>('all');
  const [selectedTarget, setSelectedTarget] = useState<PokemonSpecies | null>(null);
  const [selectedHint, setSelectedHint] = useState<string>('');
  const [updateNickname, setUpdateNickname] = useState(false);
  const [updateStats, setUpdateStats] = useState(false);

  const currentSpecies = useMemo(() => {
    if (!pokemon) return undefined;
    return findPokemonByNames(pokemon.speciesFrenchName || pokemon.speciesName);
  }, [pokemon]);

  useEffect(() => {
    if (!isOpen || !pokemon) return;

    setStep('select');
    setSelectedTarget(null);
    setSelectedHint('');
    setSearchQuery('');
    setGenFilter('all');
    setMode('suggested');

    if (!currentSpecies) {
      setEvolutions([]);
      setIsLoadingEvos(false);
      setMode('any');
      return;
    }

    let cancelled = false;
    setIsLoadingEvos(true);
    fetchNextEvolutions(currentSpecies.id)
      .then((opts) => {
        if (cancelled) return;
        setEvolutions(opts);
        if (opts.length === 0) {
          setMode('any');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingEvos(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, pokemon, currentSpecies]);

  const searchResults = useMemo(() => {
    if (!isOpen) return [];
    return searchPokemon(searchQuery, genFilter);
  }, [isOpen, searchQuery, genFilter]);

  if (!isOpen || !pokemon) return null;

  const currentSpriteUrl = getPokemonSprite(currentSpecies, pokemon.customSpriteUrl, pokemon.isShiny);

  const isDefaultNickname =
    !pokemon.nickname ||
    pokemon.nickname.trim().toLowerCase() === (pokemon.speciesFrenchName || '').trim().toLowerCase() ||
    pokemon.nickname.trim().toLowerCase() === (pokemon.speciesName || '').trim().toLowerCase();

  const statsMatchBase = (() => {
    if (!pokemon.stats) return true;
    if (!currentSpecies) return false;
    const b = currentSpecies.baseStats;
    const s = pokemon.stats;
    return s.hp === b.hp && s.atk === b.atk && s.def === b.def && s.spa === b.spa && s.spd === b.spd && s.spe === b.spe;
  })();

  const handleSelectTarget = (species: PokemonSpecies, hint: string) => {
    setSelectedTarget(species);
    setSelectedHint(hint);
    setUpdateNickname(isDefaultNickname);
    setUpdateStats(statsMatchBase);
    setStep('confirm');
  };

  const handleFinalConfirm = () => {
    if (!selectedTarget) return;
    onConfirm(pokemon.id, selectedTarget, {
      updateNickname,
      updateStats,
    });
    onClose();
  };

  const handleSpriteError = (e: React.SyntheticEvent<HTMLImageElement>, sp?: PokemonSpecies) => {
    const img = e.currentTarget;
    if (sp && !img.src.includes('PokeAPI/sprites')) {
      const targetId = sp.id <= 1025 || sp.id >= 10000 ? sp.id : currentSpecies?.id || 0;
      if (targetId > 0) {
        img.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${targetId}.png`;
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/30 bg-stone-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-tight">
                {step === 'select' ? 'Faire évoluer un Pokémon' : 'Confirmer l\'évolution'}
              </h2>
              <p className="text-xs text-stone-400">
                {step === 'select'
                  ? 'Choisissez une évolution suggérée ou n\'importe quel Pokémon du Pokédex.'
                  : 'Vérifiez les détails avant de valider la transformation.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 text-stone-400 transition-colors hover:border-stone-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {step === 'select' ? (
            <>
              {/* Current Pokémon summary */}
              <div className="flex items-center gap-3.5 rounded-xl border border-stone-800 bg-stone-950/60 p-3.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-1">
                  <img
                    src={currentSpriteUrl}
                    alt={pokemon.speciesName}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 object-contain"
                    onError={(e) => handleSpriteError(e, currentSpecies)}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white text-base truncate">
                      {pokemon.nickname || pokemon.speciesFrenchName}
                    </span>
                    {pokemon.nickname && pokemon.nickname !== pokemon.speciesFrenchName && (
                      <span className="text-xs text-stone-400">({pokemon.speciesFrenchName})</span>
                    )}
                    <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                      Niv. {pokemon.level}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(pokemon.types || currentSpecies?.types || ['Normal']).map((t) => (
                      <TypeBadge key={t} type={t} size="xs" />
                    ))}
                  </div>
                </div>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-stone-800 bg-stone-950/60 p-1">
                <button
                  onClick={() => setMode('suggested')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    mode === 'suggested'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'text-stone-400 hover:text-stone-200 border border-transparent'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Évolution(s) détectée(s)</span>
                  {!isLoadingEvos && (
                    <span className="rounded bg-stone-900/80 px-1.5 py-0.5 text-[10px] font-mono">
                      {evolutions.length}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setMode('any')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    mode === 'any'
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                      : 'text-stone-400 hover:text-stone-200 border border-transparent'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>N'importe quel Pokémon</span>
                </button>
              </div>

              {/* Suggested Evolutions View */}
              {mode === 'suggested' && (
                <div className="space-y-3">
                  {isLoadingEvos ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-stone-800 bg-stone-950/40 py-10 text-stone-400">
                      <Loader2 className="h-6 w-6 animate-spin text-amber-400 mb-2" />
                      <span className="text-xs">Recherche des évolutions officielles...</span>
                    </div>
                  ) : evolutions.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {evolutions.map(({ species, triggerHint }) => (
                        <button
                          key={species.id}
                          onClick={() => handleSelectTarget(species, triggerHint)}
                          className="group flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-950/70 p-3 text-left transition-all hover:border-amber-500/50 hover:bg-stone-800/70"
                        >
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-1">
                            <img
                              src={getPokemonSprite(species, undefined, pokemon.isShiny)}
                              alt={species.name}
                              referrerPolicy="no-referrer"
                              className="h-12 w-12 object-contain transition-transform group-hover:scale-110"
                              onError={(e) => handleSpriteError(e, species)}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-bold text-white text-sm group-hover:text-amber-200">
                                {species.frenchName}
                              </span>
                              <ArrowRight className="h-4 w-4 shrink-0 text-stone-500 group-hover:text-amber-300" />
                            </div>
                            <div className="text-[11px] text-stone-400 truncate">
                              #{species.id} • {species.name}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {species.types.map((t) => (
                                <TypeBadge key={t} type={t} size="xs" />
                              ))}
                              {triggerHint && (
                                <span className="ml-auto rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                                  {triggerHint}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-stone-800 bg-stone-950/40 px-4 py-8 text-center">
                      <AlertTriangle className="h-6 w-6 text-amber-400/80 mb-2" />
                      <p className="text-sm font-medium text-stone-200">
                        Aucune évolution automatique trouvée
                      </p>
                      <p className="mt-1 text-xs text-stone-400 max-w-sm">
                        Ce Pokémon est peut-être à son stade final, une forme spéciale ou vous êtes hors-ligne.
                      </p>
                      <button
                        onClick={() => setMode('any')}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        Choisir n'importe quel Pokémon
                      </button>
                    </div>
                  )}

                  {!isLoadingEvos && evolutions.length > 0 && (
                    <button
                      onClick={() => setMode('any')}
                      className="w-full rounded-xl border border-dashed border-stone-700 bg-stone-950/30 px-4 py-2.5 text-xs font-medium text-stone-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      Votre évolution n'apparaît pas (forme régionale, Méga, randomizer...) ? Choisir n'importe quel Pokémon
                    </button>
                  )}
                </div>
              )}

              {/* Manual Any-Pokémon Picker */}
              {mode === 'any' && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Rechercher par nom (FR/EN), numéro (#130) ou type..."
                      autoFocus
                      className="w-full rounded-xl border border-stone-700 bg-stone-950 py-2 pl-9 pr-3 text-xs text-white placeholder-stone-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  {/* Generation filter */}
                  <div className="flex flex-wrap gap-1.5">
                    {GEN_FILTERS.map((g) => (
                      <button
                        key={String(g.value)}
                        onClick={() => setGenFilter(g.value)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          genFilter === g.value
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>

                  {/* Results Grid */}
                  {searchResults.length === 0 ? (
                    <div className="rounded-xl border border-stone-800 bg-stone-950/40 py-8 text-center text-xs text-stone-400">
                      Aucun Pokémon trouvé pour « {searchQuery} ».
                    </div>
                  ) : (
                    <div className="grid max-h-[300px] grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto pr-1">
                      {searchResults.map((species) => (
                        <button
                          key={species.id}
                          onClick={() => handleSelectTarget(species, 'Choix libre')}
                          className="group flex items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-950/60 p-2.5 text-left transition-colors hover:border-emerald-500/40 hover:bg-stone-800/70"
                        >
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-stone-800 bg-stone-900 p-0.5">
                            <img
                              src={getPokemonSprite(species, undefined, pokemon.isShiny)}
                              alt={species.name}
                              referrerPolicy="no-referrer"
                              className="h-10 w-10 object-contain"
                              onError={(e) => handleSpriteError(e, species)}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-white group-hover:text-emerald-200">
                                {species.frenchName}
                              </span>
                              <span className="text-[10px] font-mono text-stone-500">
                                #{species.id}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {species.types.map((t) => (
                                <TypeBadge key={t} type={t} size="xs" />
                              ))}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            selectedTarget && (
              <div className="space-y-5">
                {/* Before -> After visual comparison */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
                  {/* Before */}
                  <div className="flex flex-col items-center rounded-xl border border-stone-800 bg-stone-950/70 p-4 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                      Avant
                    </span>
                    <img
                      src={currentSpriteUrl}
                      alt={pokemon.speciesName}
                      referrerPolicy="no-referrer"
                      className="my-2 h-20 w-20 object-contain drop-shadow"
                      onError={(e) => handleSpriteError(e, currentSpecies)}
                    />
                    <div className="font-bold text-stone-200 text-sm">
                      {pokemon.speciesFrenchName}
                    </div>
                    {pokemon.nickname && pokemon.nickname !== pokemon.speciesFrenchName && (
                      <div className="text-[11px] text-stone-400">
                        Surnom : « {pokemon.nickname} »
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap justify-center gap-1">
                      {(pokemon.types || currentSpecies?.types || ['Normal']).map((t) => (
                        <TypeBadge key={t} type={t} size="xs" />
                      ))}
                    </div>
                  </div>

                  {/* Arrow */}
                  <div className="flex items-center justify-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/15 text-amber-300 rotate-90 sm:rotate-0">
                      <ArrowRight className="h-5 w-5" />
                    </div>
                  </div>

                  {/* After */}
                  <div className="flex flex-col items-center rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                      Après {selectedHint ? `• ${selectedHint}` : ''}
                    </span>
                    <img
                      src={getPokemonSprite(selectedTarget, undefined, pokemon.isShiny)}
                      alt={selectedTarget.name}
                      referrerPolicy="no-referrer"
                      className="my-2 h-20 w-20 object-contain drop-shadow-md"
                      onError={(e) => handleSpriteError(e, selectedTarget)}
                    />
                    <div className="font-bold text-white text-sm">
                      {selectedTarget.frenchName}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      #{selectedTarget.id} • {selectedTarget.name}
                    </div>
                    <div className="mt-2 flex flex-wrap justify-center gap-1">
                      {selectedTarget.types.map((t) => (
                        <TypeBadge key={t} type={t} size="xs" />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Confirmation Notice */}
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-100">
                      Voulez-vous vraiment faire évoluer ce Pokémon ?
                    </p>
                    <p className="mt-0.5 text-amber-200/80">
                      Son niveau ({pokemon.level}), ses capacités, sa nature, son talent, son objet tenu et son lieu de capture seront conservés.
                    </p>
                  </div>
                </div>

                {/* Options */}
                <div className="space-y-2.5 rounded-xl border border-stone-800 bg-stone-950/60 p-3.5">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-200">
                    <input
                      type="checkbox"
                      checked={updateNickname}
                      onChange={(e) => setUpdateNickname(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-stone-600 bg-stone-900 text-amber-500 focus:ring-amber-500"
                    />
                    <span>
                      Mettre à jour le surnom :{' '}
                      <strong className="text-stone-300">« {pokemon.nickname || pokemon.speciesFrenchName} »</strong>
                      {' → '}
                      <strong className="text-amber-200">« {selectedTarget.frenchName} »</strong>
                      {!isDefaultNickname && (
                        <span className="block text-[11px] text-stone-400 mt-0.5">
                          Décochez pour conserver votre surnom personnalisé.
                        </span>
                      )}
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-200">
                    <input
                      type="checkbox"
                      checked={updateStats}
                      onChange={(e) => setUpdateStats(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-stone-600 bg-stone-900 text-amber-500 focus:ring-amber-500"
                    />
                    <span>
                      Mettre à jour les stats affichées avec les stats de base de{' '}
                      <strong className="text-amber-200">{selectedTarget.frenchName}</strong>
                      <span className="block text-[11px] text-stone-400 mt-0.5">
                        PV {selectedTarget.baseStats.hp} • Atk {selectedTarget.baseStats.atk} • Def {selectedTarget.baseStats.def} • SpA {selectedTarget.baseStats.spa} • SpD {selectedTarget.baseStats.spd} • Vit {selectedTarget.baseStats.spe}
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            )
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-stone-800 bg-stone-950/80 px-5 py-3.5">
          {step === 'confirm' ? (
            <button
              onClick={() => setStep('select')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-semibold text-stone-200 transition-colors hover:bg-stone-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-xl border border-stone-700 bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-300 transition-colors hover:bg-stone-800 hover:text-white"
            >
              Annuler
            </button>
            {step === 'confirm' && selectedTarget && (
              <button
                onClick={handleFinalConfirm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 shadow-md transition-colors hover:bg-amber-400"
              >
                <CheckCircle2 className="h-4 w-4" />
                Confirmer l'évolution
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
