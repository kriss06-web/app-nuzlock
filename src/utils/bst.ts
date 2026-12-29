import { PokemonSpecies } from '../types';
import { POKEMON_DATABASE } from '../data/pokemonData';
import { normalizeSearchTerm } from '../data/pokedex';

export interface BstCandidate {
  species: PokemonSpecies;
  bst: number;
  diff: number; // candidate bst - source bst
}

export function getBaseStatTotal(species: PokemonSpecies | undefined): number {
  if (!species) return 0;
  const s = species.baseStats;
  return s.hp + s.atk + s.def + s.spa + s.spd + s.spe;
}

export function isNonMegaSpecies(species: PokemonSpecies): boolean {
  return !species.isMega && species.id < 10000;
}

export function getDonProdigoCandidates(
  sourceSpecies: PokemonSpecies,
  margin: number = 30,
  options?: {
    includeLegendaries?: boolean;
    query?: string;
  }
): BstCandidate[] {
  const sourceBst = getBaseStatTotal(sourceSpecies);
  const includeLegendaries = options?.includeLegendaries ?? false;
  const rawQuery = options?.query?.trim().toLowerCase() || '';
  const normQuery = rawQuery ? normalizeSearchTerm(rawQuery) : '';
  const isNumQuery = /^\d+$/.test(rawQuery);

  const results: BstCandidate[] = [];

  for (const species of POKEMON_DATABASE) {
    if (!isNonMegaSpecies(species)) continue;
    if (species.id === sourceSpecies.id) continue;
    if (!includeLegendaries && species.isLegendary) continue;

    const bst = getBaseStatTotal(species);
    const diff = bst - sourceBst;
    if (Math.abs(diff) > margin) continue;

    if (rawQuery) {
      const matches = isNumQuery
        ? species.id === parseInt(rawQuery, 10) || species.id.toString().startsWith(rawQuery)
        : normalizeSearchTerm(species.frenchName).includes(normQuery) ||
          normalizeSearchTerm(species.name).includes(normQuery) ||
          species.types.some((t) => normalizeSearchTerm(t).includes(normQuery));
      if (!matches) continue;
    }

    results.push({ species, bst, diff });
  }

  results.sort((a, b) => {
    const absDiff = Math.abs(a.diff) - Math.abs(b.diff);
    if (absDiff !== 0) return absDiff;
    return a.species.frenchName.localeCompare(b.species.frenchName, 'fr');
  });

  return results;
}

export function searchNonMegaPokemon(query: string, includeLegendaries: boolean = true): PokemonSpecies[] {
  const rawQuery = query.trim().toLowerCase();
  const normQuery = rawQuery ? normalizeSearchTerm(rawQuery) : '';
  const isNumQuery = /^\d+$/.test(rawQuery);

  const pool = POKEMON_DATABASE.filter((species) => {
    if (!isNonMegaSpecies(species)) return false;
    if (!includeLegendaries && species.isLegendary) return false;
    return true;
  });

  if (!rawQuery) {
    return pool.slice(0, 60);
  }

  return pool
    .filter((species) => {
      if (isNumQuery) {
        return species.id === parseInt(rawQuery, 10) || species.id.toString().startsWith(rawQuery);
      }
      return (
        normalizeSearchTerm(species.frenchName).includes(normQuery) ||
        normalizeSearchTerm(species.name).includes(normQuery) ||
        species.types.some((t) => normalizeSearchTerm(t).includes(normQuery)) ||
        species.spriteKey.toLowerCase().includes(rawQuery)
      );
    })
    .slice(0, 60);
}
