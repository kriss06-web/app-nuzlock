import { BossEncounter, RouteEncounter } from '../types';

/**
 * Liste officielle des zones et routes de Pokémon Anil (ajout progressif)
 */
export const DEFAULT_ANIL_ROUTES: RouteEncounter[] = [
  { id: 'anil-1-pallet-town', name: 'Pallet Town', zone: 'Kanto', status: 'pending', order: 1 },
  { id: 'anil-2-route-1', name: 'Route 1', zone: 'Kanto', status: 'pending', order: 2 },
  { id: 'anil-3-viridian-city', name: 'Viridian City', zone: 'Kanto', status: 'pending', order: 3 },
  { id: 'anil-4-pallet-town', name: 'Pallet Town', zone: 'Kanto', status: 'pending', order: 4 },
  { id: 'anil-5-route-22', name: 'Route 22', zone: 'Kanto', status: 'pending', order: 5 },
  { id: 'anil-6-route-2-south', name: 'Route 2 (South)', zone: 'Kanto', status: 'pending', order: 6 },
  { id: 'anil-7-viridian-forest', name: 'Viridian Forest', zone: 'Kanto', status: 'pending', order: 7 },
  { id: 'anil-8-route-2-north', name: 'Route 2 (North)', zone: 'Kanto', status: 'pending', order: 8 },
  { id: 'anil-9-pewter-city', name: 'Pewter City', zone: 'Kanto', status: 'pending', order: 9 },
  { id: 'anil-10-route-3', name: 'Route 3', zone: 'Kanto', status: 'pending', order: 10 },
  {
    id: 'anil-10b-centre-pokemon-magicarpe',
    name: 'Centre Pokémon (Magicarpe)',
    zone: 'Kanto',
    status: 'pending',
    notes: 'achat magicarpe pour 500 pokédollars',
    order: 11,
  },
  { id: 'anil-11-mt-moon', name: 'Mt. Moon', zone: 'Kanto', status: 'pending', order: 12 },
  { id: 'anil-12-route-4', name: 'Route 4', zone: 'Kanto', status: 'pending', order: 13 },
  { id: 'anil-13-cerulean-city', name: 'Cerulean City', zone: 'Kanto', status: 'pending', order: 14 },
  { id: 'anil-14-route-24', name: 'Route 24', zone: 'Kanto', status: 'pending', order: 15 },
];

/**
 * Liste des Arènes / Boss de Pokémon Anil (ajout progressif)
 */
export const DEFAULT_ANIL_BOSSES: BossEncounter[] = [
  {
    id: 'anil-gym-1-pierre',
    title: '1er Champion — Pierre',
    category: 'gym',
    leaderName: 'Pierre',
    badgeName: 'Badge Roche',
    badgeIcon: '🪨',
    levelCap: 14,
    typeSpecialty: ['Roche'],
    location: 'Argenta',
    isDefeated: false,
    team: [],
  },
  {
    id: 'anil-gym-2-ondine',
    title: '2e Champion — Ondine',
    category: 'gym',
    leaderName: 'Ondine',
    badgeName: 'Badge Cascade',
    badgeIcon: '💧',
    levelCap: 23,
    typeSpecialty: ['Eau'],
    location: 'Azuria',
    isDefeated: false,
    team: [],
  },
];
