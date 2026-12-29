import { PokemonSpecies } from '../types';
import { findPokemonById } from '../data/pokemonData';

export interface EvolutionOption {
  species: PokemonSpecies;
  triggerHint: string;
}

interface PokeApiEvolutionDetail {
  min_level?: number | null;
  trigger?: { name: string } | null;
  item?: { name: string } | null;
  held_item?: { name: string } | null;
  min_happiness?: number | null;
  min_affection?: number | null;
  min_beauty?: number | null;
  time_of_day?: string | null;
  known_move?: { name: string } | null;
  known_move_type?: { name: string } | null;
  location?: { name: string } | null;
  gender?: number | null;
  relative_physical_stats?: number | null;
  needs_overworld_rain?: boolean;
  turn_upside_down?: boolean;
}

interface PokeApiChainNode {
  species: { name: string; url: string };
  evolution_details?: PokeApiEvolutionDetail[];
  evolves_to: PokeApiChainNode[];
}

const CACHE_STORAGE_KEY = 'pokemon_evo_cache_v1';
const FETCH_TIMEOUT_MS = 6000;

// In-memory cache of speciesId -> serialized evolution entries
const memoryCache = new Map<number, { id: number; triggerHint: string }[]>();
let localCacheLoaded = false;

// Local evolution chains for Pokémon Z custom forms (not in PokéAPI)
const LOCAL_Z_EVOLUTIONS: Record<number, { id: number; triggerHint: string }[]> = {
  6569: [{ id: 6579, triggerHint: 'Niv. 16 (Forme Z)' }],
  6579: [{ id: 6589, triggerHint: 'Niv. 36 (Forme Z)' }],
  6539: [{ id: 6549, triggerHint: 'Niv. 16 (Forme Z)' }],
  6549: [{ id: 6559, triggerHint: 'Niv. 36 (Forme Z)' }],
  6509: [{ id: 6519, triggerHint: 'Niv. 16 (Forme Z)' }],
  6519: [{ id: 6529, triggerHint: 'Niv. 36 (Forme Z)' }],
  259: [{ id: 269, triggerHint: 'Pierre (Forme Z)' }],
  1049: [{ id: 1059, triggerHint: 'Niv. 28 (Forme Z)' }],
  3999: [{ id: 4009, triggerHint: 'Niv. 15 (Forme Z)' }],
  5779: [{ id: 5789, triggerHint: 'Niv. 32 (Forme Z)' }],
  5789: [{ id: 5799, triggerHint: 'Niv. 41 (Forme Z)' }],
};

const ITEM_NAMES_FR: Record<string, string> = {
  'fire-stone': 'Pierre Feu',
  'water-stone': 'Pierre Eau',
  'thunder-stone': 'Pierre Foudre',
  'leaf-stone': 'Pierre Plante',
  'moon-stone': 'Pierre Lune',
  'sun-stone': 'Pierre Soleil',
  'shiny-stone': 'Pierre Éclat',
  'dusk-stone': 'Pierre Nuit',
  'dawn-stone': 'Pierre Aube',
  'ice-stone': 'Pierre Glace',
  'oval-stone': 'Pierre Ovale',
  'kings-rock': 'Roche Royale',
  'metal-coat': 'Peau Métal',
  'dragon-scale': 'Écaille Draco',
  'upgrade': 'Améliorator',
  'dubious-disc': 'CD Douteux',
  'protector': 'Protecteur',
  'electirizer': 'Électiriseur',
  'magmarizer': 'Magmariseur',
  'reaper-cloth': 'Tissu Fauche',
  'prism-scale': 'Bel\'Écaille',
  'deep-sea-tooth': 'Dent Océan',
  'deep-sea-scale': 'Écaille Océan',
  'razor-claw': 'Griffe Rasoir',
  'razor-fang': 'Croc Rasoir',
  'sachet': 'Sachet Senteur',
  'whipped-dream': 'Chantibonbon',
  'tart-apple': 'Pomme Acidulée',
  'sweet-apple': 'Pomme Sucrée',
  'cracked-pot': 'Théière Fêlée',
  'chipped-pot': 'Théière Ébréchée',
  'galarica-cuff': 'Bracelet Galanoa',
  'galarica-wreath': 'Couronne Galanoa',
  'black-augurite': 'Obsidienne',
  'peat-block': 'Bloc de Tourbe',
  'auspicious-armor': 'Armure de la Fortune',
  'malicious-armor': 'Armure de la Rancune',
  'syrupy-apple': 'Pomme Nectar',
  'unremarkable-teacup': 'Tasse Simple',
  'masterpiece-teacup': 'Tasse Exceptionnelle',
  'metal-alloy': 'Métal Composite',
  'linking-cord': 'Fil de Liaison',
};

function loadPersistentCache(): void {
  if (localCacheLoaded) return;
  localCacheLoaded = true;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, { id: number; triggerHint: string }[]>;
    Object.entries(parsed).forEach(([k, v]) => {
      const id = Number(k);
      if (!Number.isNaN(id) && Array.isArray(v)) {
        memoryCache.set(id, v);
      }
    });
  } catch {
    // Ignore corrupted cache
  }
}

function savePersistentCache(): void {
  try {
    const obj: Record<string, { id: number; triggerHint: string }[]> = {};
    memoryCache.forEach((value, key) => {
      obj[String(key)] = value;
    });
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

function extractIdFromUrl(url: string): number | null {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? parseInt(match[1], 10) : null;
}

function formatItemFr(itemName: string): string {
  if (ITEM_NAMES_FR[itemName]) return ITEM_NAMES_FR[itemName];
  return itemName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatSingleDetail(d: PokeApiEvolutionDetail): string {
  const parts: string[] = [];
  const trigger = d.trigger?.name;

  if (trigger === 'use-item' && d.item?.name) {
    parts.push(formatItemFr(d.item.name));
  } else if (trigger === 'trade') {
    parts.push(d.held_item?.name ? `Échange (${formatItemFr(d.held_item.name)})` : 'Échange');
  } else if (d.min_level) {
    parts.push(`Niv. ${d.min_level}`);
  } else if (d.min_happiness) {
    parts.push('Bonheur');
  } else if (d.min_affection) {
    parts.push('Affection');
  } else if (d.min_beauty) {
    parts.push('Beauté');
  } else if (d.held_item?.name) {
    parts.push(`Objet : ${formatItemFr(d.held_item.name)}`);
  } else if (d.known_move?.name) {
    parts.push(`Capacité requise`);
  } else if (d.known_move_type?.name) {
    parts.push(`Capacité type ${d.known_move_type.name}`);
  } else if (d.location?.name) {
    parts.push('Lieu spécial');
  } else if (d.turn_upside_down) {
    parts.push('Console à l\'envers');
  } else if (trigger === 'shed') {
    parts.push('Niv. 20 (Place libre)');
  } else if (trigger === 'three-critical-hits') {
    parts.push('3 coups critiques');
  } else if (trigger === 'take-damage') {
    parts.push('Dégâts subis');
  } else {
    parts.push('Condition spéciale');
  }

  if (d.time_of_day === 'day') parts.push('(Jour)');
  if (d.time_of_day === 'night') parts.push('(Nuit)');
  if (d.time_of_day === 'dusk') parts.push('(Crépuscule)');
  if (d.gender === 1) parts.push('(♀)');
  if (d.gender === 2) parts.push('(♂)');
  if (d.needs_overworld_rain) parts.push('(Pluie)');

  return parts.join(' ');
}

function formatEvolutionDetails(details?: PokeApiEvolutionDetail[]): string {
  if (!details || details.length === 0) return 'Évolution';
  const labels = Array.from(new Set(details.map(formatSingleDetail).filter(Boolean)));
  return labels.slice(0, 2).join(' / ') || 'Évolution';
}

function indexChainNode(node: PokeApiChainNode): void {
  const currentId = extractIdFromUrl(node.species.url);
  if (currentId !== null) {
    const entries = node.evolves_to
      .map((child) => {
        const childId = extractIdFromUrl(child.species.url);
        if (childId === null) return null;
        return {
          id: childId,
          triggerHint: formatEvolutionDetails(child.evolution_details),
        };
      })
      .filter((e): e is { id: number; triggerHint: string } => e !== null);
    memoryCache.set(currentId, entries);
  }

  for (const child of node.evolves_to) {
    indexChainNode(child);
  }
}

function hydrateOptions(entries: { id: number; triggerHint: string }[]): EvolutionOption[] {
  const result: EvolutionOption[] = [];
  for (const entry of entries) {
    const sp = findPokemonById(entry.id);
    if (sp) {
      result.push({ species: sp, triggerHint: entry.triggerHint });
    }
  }
  return result;
}

async function fetchJsonWithTimeout<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Fetches direct next evolutions for a Pokémon species ID.
 * Uses local mappings for Pokémon Z forms and caches PokéAPI responses in localStorage.
 * Safely returns [] if offline, timed out, or for unsupported IDs (e.g. Megas).
 */
export async function fetchNextEvolutions(speciesId: number): Promise<EvolutionOption[]> {
  if (!speciesId || speciesId <= 0) return [];

  if (LOCAL_Z_EVOLUTIONS[speciesId]) {
    return hydrateOptions(LOCAL_Z_EVOLUTIONS[speciesId]);
  }

  if (speciesId > 1025) {
    return [];
  }

  loadPersistentCache();

  if (memoryCache.has(speciesId)) {
    return hydrateOptions(memoryCache.get(speciesId) || []);
  }

  try {
    const speciesData = await fetchJsonWithTimeout<{ evolution_chain?: { url?: string } }>(
      `https://pokeapi.co/api/v2/pokemon-species/${speciesId}/`
    );
    const chainUrl = speciesData?.evolution_chain?.url;
    if (!chainUrl) {
      memoryCache.set(speciesId, []);
      savePersistentCache();
      return [];
    }

    const chainData = await fetchJsonWithTimeout<{ chain?: PokeApiChainNode }>(chainUrl);
    if (chainData?.chain) {
      indexChainNode(chainData.chain);
      savePersistentCache();
      return hydrateOptions(memoryCache.get(speciesId) || []);
    }
  } catch {
    // Offline or API error — fallback gracefully to manual picker
  }

  return [];
}
