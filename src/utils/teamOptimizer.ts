import { NuzlockePokemon, PokemonSpecies, PokemonType } from '../types';
import { ALL_TYPES, TYPE_CHART, getDefensiveMultiplier } from '../data/typeChart';
import { POKEMON_DATABASE, findPokemonByNames } from '../data/pokemonData';
import { getBaseStatTotal } from './bst';

export interface OptimizerCandidate {
  id: string;
  name: string;
  speciesName: string;
  speciesFrenchName: string;
  types: PokemonType[];
  level: number;
  bst: number;
  atk: number;
  spa: number;
  def: number;
  spd: number;
  spe: number;
  role: 'Physique' | 'Spécial' | 'Mixte';
  species?: PokemonSpecies;
  customSpriteUrl?: string;
  isShiny?: boolean;
  source?: 'party' | 'boxed' | 'test';
}

export type BossMemberRole = 'attacker' | 'defender' | 'joker';

export interface OptimizerWeights {
  defense: number;      // 0..100
  offense: number;      // 0..100
  bst: number;          // 0..100
  phySpeBalance: number; // 0..100
  enablePhySpeBalance: boolean;
  prioritizeBoss: boolean;
  anchorBestBst: boolean;
}

export const OPTIMIZER_PRESETS: Record<
  'balanced' | 'defensive' | 'offensive' | 'power',
  { label: string; description: string; weights: Omit<OptimizerWeights, 'prioritizeBoss' | 'enablePhySpeBalance' | 'anchorBestBst'> }
> = {
  balanced: {
    label: 'Équilibré',
    description: 'Bon compromis défense, STAB, et puissance BST (autour du plus fort)',
    weights: { defense: 75, offense: 65, bst: 65, phySpeBalance: 40 },
  },
  defensive: {
    label: 'Défensif',
    description: 'Maximise résistances, immunités et zéro faiblesse commune',
    weights: { defense: 100, offense: 40, bst: 45, phySpeBalance: 25 },
  },
  offensive: {
    label: 'Offensif (STAB)',
    description: 'Couvre un maximum des 18 types super efficacement',
    weights: { defense: 45, offense: 100, bst: 55, phySpeBalance: 60 },
  },
  power: {
    label: 'Puissance (BST)',
    description: 'Privilégie les stats de base élevées tout en restant solide',
    weights: { defense: 50, offense: 50, bst: 100, phySpeBalance: 40 },
  },
};

export interface SharedWeaknessInfo {
  type: PokemonType;
  count: number;
  hasDoubleWeak: boolean;
  coveredByCount: number; // teammates that resist or are immune
}

export interface TeamEvaluation {
  team: OptimizerCandidate[];
  totalScore: number;
  defenseScore: number;
  offenseScore: number;
  bstScore: number;
  balanceScore: number;
  bossScore: number;
  weak2Count: number;
  weak4Count: number;
  resistHalfCount: number;
  resistQuarterCount: number;
  immunityCount: number;
  sharedWeaknesses: SharedWeaknessInfo[];
  criticalWeaknesses: SharedWeaknessInfo[];
  uncoveredDefenseTypes: PokemonType[];
  stabCoveredTypes: PokemonType[];
  stabUncoveredTypes: PokemonType[];
  avgBst: number;
  physicalCount: number;
  specialCount: number;
  mixedCount: number;
  bossRoles: Record<string, { role: BossMemberRole; isFreeSlot: boolean; defVsBoss: 'resist' | 'neutral' | 'weak' }>;
  bossFreeRole: BossMemberRole | null;
  jokerIds: string[];
  jokerCoveredTypes: PokemonType[];
  anchorId?: string;
  signature: string;
}

function getRole(atk: number, spa: number): 'Physique' | 'Spécial' | 'Mixte' {
  if (atk - spa >= 12) return 'Physique';
  if (spa - atk >= 12) return 'Spécial';
  return 'Mixte';
}

export function pokemonToCandidate(p: NuzlockePokemon): OptimizerCandidate {
  const species = findPokemonByNames(p.speciesFrenchName || p.speciesName);
  const base = species?.baseStats || { hp: 60, atk: 60, def: 60, spa: 60, spd: 60, spe: 60 };
  const types = (p.types && p.types.length > 0 ? p.types : species?.types || ['Normal']) as PokemonType[];
  return {
    id: p.id,
    name: p.nickname || p.speciesFrenchName || p.speciesName,
    speciesName: p.speciesName,
    speciesFrenchName: p.speciesFrenchName || p.speciesName,
    types,
    level: p.level,
    bst: species ? getBaseStatTotal(species) : 360,
    atk: base.atk,
    spa: base.spa,
    def: base.def,
    spd: base.spd,
    spe: base.spe,
    role: getRole(base.atk, base.spa),
    species,
    customSpriteUrl: p.customSpriteUrl,
    isShiny: p.isShiny,
    source: p.status === 'party' ? 'party' : 'boxed',
  };
}

export function generateRandomTestPool(count: number = 15): OptimizerCandidate[] {
  const eligible = POKEMON_DATABASE.filter(
    (s) => !s.isMega && s.id <= 1025 && !s.isLegendary
  );
  // Fisher-Yates partial shuffle for clean diversity
  const pool = [...eligible];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool.slice(0, count).map((species, idx) => {
    const base = species.baseStats;
    const bst = getBaseStatTotal(species);
    // Keep realistic Nuzlocke levels around 18-38 for preview readability
    const level = Math.min(48, Math.max(12, Math.round(bst / 14)));
    return {
      id: `test-${species.id}-${idx}`,
      name: species.frenchName,
      speciesName: species.name,
      speciesFrenchName: species.frenchName,
      types: [...species.types],
      level,
      bst,
      atk: base.atk,
      spa: base.spa,
      def: base.def,
      spd: base.spd,
      spe: base.spe,
      role: getRole(base.atk, base.spa),
      species,
      source: 'test',
    };
  });
}

export function evaluateTeam(
  team: OptimizerCandidate[],
  weights: OptimizerWeights,
  bossTypes: PokemonType[] = []
): TeamEvaluation {
  if (team.length === 0) {
    return {
      team: [],
      totalScore: 0,
      defenseScore: 0,
      offenseScore: 0,
      bstScore: 0,
      balanceScore: 0,
      bossScore: 0,
      weak2Count: 0,
      weak4Count: 0,
      resistHalfCount: 0,
      resistQuarterCount: 0,
      immunityCount: 0,
      sharedWeaknesses: [],
      criticalWeaknesses: [],
      uncoveredDefenseTypes: [],
      stabCoveredTypes: [],
      stabUncoveredTypes: [...ALL_TYPES],
      avgBst: 0,
      physicalCount: 0,
      specialCount: 0,
      mixedCount: 0,
      bossRoles: {},
      bossFreeRole: null,
      jokerIds: [],
      jokerCoveredTypes: [],
      signature: '',
    };
  }

  const size = team.length;

  let weak2Count = 0;
  let weak4Count = 0;
  let resistHalfCount = 0;
  let resistQuarterCount = 0;
  let immunityCount = 0;

  let rawIndividualDef = 0;
  let sharedPenalty = 0;
  let coverageBonus = 0;

  const sharedWeaknesses: SharedWeaknessInfo[] = [];
  const criticalWeaknesses: SharedWeaknessInfo[] = [];
  const uncoveredDefenseTypes: PokemonType[] = [];

  // Defensive evaluation across all 18 attacking types
  for (const atkType of ALL_TYPES) {
    let weakCount = 0;
    let hasDoubleWeak = false;
    let resistOrImmuneCount = 0;

    for (const member of team) {
      const mult = getDefensiveMultiplier(member.types, atkType);
      if (mult === 0) {
        immunityCount++;
        resistOrImmuneCount++;
        rawIndividualDef += 3.5;
      } else if (mult <= 0.25) {
        resistQuarterCount++;
        resistOrImmuneCount++;
        rawIndividualDef += 2.6;
      } else if (mult < 1) {
        resistHalfCount++;
        resistOrImmuneCount++;
        rawIndividualDef += 1.25;
      } else if (mult >= 4) {
        weak4Count++;
        weakCount++;
        hasDoubleWeak = true;
        rawIndividualDef -= 3.4;
      } else if (mult > 1) {
        weak2Count++;
        weakCount++;
        rawIndividualDef -= 1.65;
      }
    }

    if (resistOrImmuneCount > 0) {
      coverageBonus += 1.2;
    }

    if (weakCount >= 2) {
      const info: SharedWeaknessInfo = {
        type: atkType,
        count: weakCount,
        hasDoubleWeak,
        coveredByCount: resistOrImmuneCount,
      };
      sharedWeaknesses.push(info);
      if (weakCount >= 3 || (weakCount >= 2 && resistOrImmuneCount === 0)) {
        criticalWeaknesses.push(info);
      }
      if (weakCount >= 3) {
        sharedPenalty += 4.8 * (weakCount - 2) + (resistOrImmuneCount === 0 ? 3.2 : 0);
        if (hasDoubleWeak) {
          sharedPenalty += 1.2;
        }
      } else if (resistOrImmuneCount === 0) {
        // 2x shared weakness is only penalized when nothing on the team resists or is immune
        sharedPenalty += 2.8;
        if (hasDoubleWeak) {
          sharedPenalty += 1.2;
        }
      }
    } else if (weakCount === 1 && resistOrImmuneCount === 0) {
      uncoveredDefenseTypes.push(atkType);
      sharedPenalty += 1.15;
    }
  }

  // Offensive STAB coverage across all 18 defending types
  const stabTypes = Array.from(new Set(team.flatMap((m) => m.types)));
  const stabCoveredTypes: PokemonType[] = [];
  const stabUncoveredTypes: PokemonType[] = [];

  for (const defType of ALL_TYPES) {
    const isSuperEffective = stabTypes.some((sType) => (TYPE_CHART[sType]?.[defType] ?? 1) >= 2);
    if (isSuperEffective) {
      stabCoveredTypes.push(defType);
    } else {
      stabUncoveredTypes.push(defType);
    }
  }

  // Diversity bonus (discourage repeating identical type combinations / monotypes)
  const uniqueTypeCount = stabTypes.length;
  const maxPossibleTypes = Math.min(12, size * 2);
  const typeDiversityScore = (uniqueTypeCount / Math.max(1, maxPossibleTypes)) * 10;

  // BST score
  const avgBst = Math.round(team.reduce((acc, m) => acc + m.bst, 0) / size);
  const bstScore = Math.max(0, Math.min(100, ((avgBst - 200) / 400) * 100));

  // Physical / Special balance
  let physicalCount = 0;
  let specialCount = 0;
  let mixedCount = 0;
  for (const m of team) {
    if (m.role === 'Physique') physicalCount++;
    else if (m.role === 'Spécial') specialCount++;
    else mixedCount++;
  }
  const phyTotal = physicalCount + mixedCount * 0.5;
  const spaTotal = specialCount + mixedCount * 0.5;
  const skew = Math.abs(phyTotal - spaTotal) / size; // 0 = perfect balance, 1 = completely skewed
  const balanceScore = Math.round((1 - skew) * 100);

  // Boss matchup score: 2 Attaquants (STAB SE) + 2 Défenseurs (rés. + STAB neutre min.) + 1 Joker (pivot) + 1 Libre (optimal)
  let bossScore = 0;
  const bossRoles: Record<string, { role: BossMemberRole; isFreeSlot: boolean; defVsBoss: 'resist' | 'neutral' | 'weak' }> = {};
  let bossFreeRole: BossMemberRole | null = null;
  let jokerIds: string[] = [];
  const jokerCoveredSet = new Set<PokemonType>();
  const bossActive = weights.prioritizeBoss && bossTypes.length > 0;

  if (bossActive) {
    // Score each member for each of the 3 tactical roles
    const roleScores = team.map((member) => {
      // Offensive STAB effectiveness against boss types
      let bestStabMult = 0;
      let seBossTypeCount = 0;
      for (const bType of bossTypes) {
        let typeBest = 0;
        for (const sType of member.types) {
          const eff = TYPE_CHART[sType]?.[bType] ?? 1;
          if (eff > typeBest) typeBest = eff;
        }
        if (typeBest > bestStabMult) bestStabMult = typeBest;
        if (typeBest >= 2) seBossTypeCount++;
      }

      // Defensive matchup against boss types
      let defSum = 0;
      let bestDefMult = Infinity;
      let worstDefMult = 0;
      for (const bType of bossTypes) {
        const mult = getDefensiveMultiplier(member.types, bType);
        if (mult < bestDefMult) bestDefMult = mult;
        if (mult > worstDefMult) worstDefMult = mult;
        if (mult === 0) defSum += 8.0;
        else if (mult <= 0.25) defSum += 7.0;
        else if (mult < 1) defSum += 5.0;
        else if (mult === 1) defSum -= 0.5;
        else if (mult >= 4) defSum -= 8.0;
        else defSum -= 5.0;
      }
      const avgDefBoss = defSum / bossTypes.length;
      const defVsBoss: 'resist' | 'neutral' | 'weak' =
        worstDefMult > 1 ? 'weak' : bestDefMult < 1 ? 'resist' : 'neutral';

      // Attacker role score: prioritizes STAB super-effective against boss
      let attackerScore = 0;
      if (seBossTypeCount > 0) {
        attackerScore += 9.0 + (seBossTypeCount === bossTypes.length ? 2.0 : 0);
      } else if (bestStabMult >= 1) {
        attackerScore += 1.5;
      } else {
        attackerScore -= 3.5;
      }
      // Mild defensive consideration for attackers
      if (bestDefMult === 0) attackerScore += 2.5;
      else if (bestDefMult < 1) attackerScore += 1.5;
      else if (bestDefMult >= 4) attackerScore -= 2.5;
      else if (bestDefMult > 1) attackerScore -= 1.0;

      // Defender role score: resists/immune to boss + ideally hits at least neutral with STAB
      let defenderScore = avgDefBoss;
      if (bestStabMult >= 2) defenderScore += 3.5;
      else if (bestStabMult >= 1) defenderScore += 2.5;
      else defenderScore -= 2.5;

      // Joker role score: covers shared weaknesses proportionally (capped so creating extra weaknesses never inflates score)
      let jokerScore = 0;
      const covered: PokemonType[] = [];
      if (sharedWeaknesses.length > 0) {
        let totalWeakWeight = 0;
        let coveredWeight = 0;
        for (const w of sharedWeaknesses) {
          const wFactor = w.count >= 3 || w.hasDoubleWeak ? 1.4 : 1.0;
          totalWeakWeight += wFactor;
          const mult = getDefensiveMultiplier(member.types, w.type);
          if (mult === 0) {
            coveredWeight += wFactor * 1.0;
            covered.push(w.type);
          } else if (mult <= 0.25) {
            coveredWeight += wFactor * 0.9;
            covered.push(w.type);
          } else if (mult < 1) {
            coveredWeight += wFactor * 0.75;
            covered.push(w.type);
          }
        }
        jokerScore = Math.min(5.5, (coveredWeight / Math.max(0.1, totalWeakWeight)) * 5.5);
      } else {
        // Clean team with 0 shared weaknesses still rewards a resilient pivot (never penalized vs messy teams)
        let pivotPts = 0;
        for (const atkType of ALL_TYPES) {
          const mult = getDefensiveMultiplier(member.types, atkType);
          if (mult === 0) pivotPts += 1.4;
          else if (mult <= 0.25) pivotPts += 1.0;
          else if (mult < 1) pivotPts += 0.4;
        }
        jokerScore = Math.min(5.5, pivotPts);
      }
      // Strongly penalize Jokers that are weak to the boss's main type(s)
      if (worstDefMult >= 4) jokerScore -= 14.0;
      else if (worstDefMult > 1) jokerScore -= 8.5;
      else if (bestDefMult < 1) jokerScore += 1.5;

      return { id: member.id, attacker: attackerScore, defender: defenderScore, joker: jokerScore, covered, defVsBoss };
    });

    // Target blueprint based on team size (for 6: 2 Att + 2 Déf + 1 Joker + 1 Libre)
    let baseAtt = 2;
    let baseDef = 2;
    let baseJok = 1;
    let hasFreeSlot = size >= 6;
    if (size === 5) {
      baseAtt = 2;
      baseDef = 2;
      baseJok = 1;
      hasFreeSlot = false;
    } else if (size === 4) {
      baseAtt = 2;
      baseDef = 1;
      baseJok = 1;
      hasFreeSlot = false;
    } else if (size === 3) {
      baseAtt = 1;
      baseDef = 1;
      baseJok = 1;
      hasFreeSlot = false;
    } else if (size < 3) {
      baseAtt = Math.min(1, size);
      baseDef = Math.max(0, size - baseAtt);
      baseJok = 0;
      hasFreeSlot = false;
    }

    // Helper: greedily/optimally assign exact counts of roles to members (exact for small teams)
    const solveRoleCounts = (attCount: number, defCount: number, jokCount: number) => {
      const assignment: BossMemberRole[] = new Array(size).fill('attacker');
      let bestScore = -Infinity;
      let bestAssign: BossMemberRole[] = [...assignment];

      const dfs = (idx: number, aLeft: number, dLeft: number, jLeft: number, sum: number) => {
        if (idx === size) {
          if (sum > bestScore) {
            bestScore = sum;
            bestAssign = [...assignment];
          }
          return;
        }
        const rs = roleScores[idx];
        if (aLeft > 0) {
          assignment[idx] = 'attacker';
          dfs(idx + 1, aLeft - 1, dLeft, jLeft, sum + rs.attacker);
        }
        if (dLeft > 0) {
          assignment[idx] = 'defender';
          dfs(idx + 1, aLeft, dLeft - 1, jLeft, sum + rs.defender);
        }
        if (jLeft > 0) {
          assignment[idx] = 'joker';
          dfs(idx + 1, aLeft, dLeft, jLeft - 1, sum + rs.joker);
        }
      };

      dfs(0, attCount, defCount, jokCount, 0);
      return { bestScore, bestAssign };
    };

    let chosenScore = -Infinity;
    let chosenAssign: BossMemberRole[] = [];
    let chosenFreeRole: BossMemberRole | null = null;

    if (hasFreeSlot) {
      // Extra slots beyond 6 (shouldn't happen) go to free pool
      const extraSlots = Math.max(1, size - (baseAtt + baseDef + baseJok));
      const freeRoleOptions: BossMemberRole[] = ['attacker', 'defender', 'joker'];
      for (const option of freeRoleOptions) {
        const aC = baseAtt + (option === 'attacker' ? extraSlots : 0);
        const dC = baseDef + (option === 'defender' ? extraSlots : 0);
        const jC = baseJok + (option === 'joker' ? extraSlots : 0);
        const res = solveRoleCounts(aC, dC, jC);
        if (res.bestScore > chosenScore) {
          chosenScore = res.bestScore;
          chosenAssign = res.bestAssign;
          chosenFreeRole = option;
        }
      }
    } else {
      const res = solveRoleCounts(baseAtt, baseDef, baseJok);
      chosenScore = res.bestScore;
      chosenAssign = res.bestAssign;
    }

    // Mark which single member of the chosenFreeRole is the "Libre" slot (the lowest role score among that role)
    let freeMemberIdx = -1;
    if (chosenFreeRole) {
      let lowestInRole = Infinity;
      chosenAssign.forEach((role, i) => {
        if (role === chosenFreeRole && roleScores[i][role] < lowestInRole) {
          lowestInRole = roleScores[i][role];
          freeMemberIdx = i;
        }
      });
    }

    chosenAssign.forEach((role, i) => {
      const rs = roleScores[i];
      bossRoles[rs.id] = { role, isFreeSlot: i === freeMemberIdx, defVsBoss: rs.defVsBoss };
      if (role === 'joker') {
        jokerIds.push(rs.id);
        rs.covered.forEach((t) => jokerCoveredSet.add(t));
      }
    });
    bossFreeRole = chosenFreeRole;

    // Give modest penalty relief for shared weaknesses covered by Joker(s) (never fully erases 3x/4x weaknesses)
    if (jokerIds.length > 0 && sharedWeaknesses.length > 0) {
      let coveredCount = 0;
      let relaxedPenalty = 0;
      for (const w of sharedWeaknesses) {
        if (jokerCoveredSet.has(w.type)) {
          coveredCount++;
          if (w.count >= 3) {
            relaxedPenalty += 1.5;
          }
        }
      }
      const maxRelief = sharedPenalty * 0.35;
      sharedPenalty = Math.max(0, sharedPenalty - Math.min(maxRelief, relaxedPenalty));
      const coverRatio = coveredCount / sharedWeaknesses.length;
      const jokerCoverBonus = (coverRatio * 2 - 1) * 1.5; // bounded in [-1.5, +1.5]
      chosenScore += jokerCoverBonus;
    }

    bossScore = chosenScore / size;
  }

  // Normalize subscores roughly to 0..100 for readable breakdown
  const defenseScore = Math.max(
    0,
    Math.min(100, Math.round(55 + ((rawIndividualDef + coverageBonus - sharedPenalty) / size) * 4.5))
  );
  const offenseScore = Math.max(
    0,
    Math.min(100, Math.round((stabCoveredTypes.length / 18) * 85 + typeDiversityScore * 1.5))
  );

  // Weighted total score
  const wDef = weights.defense / 100;
  const wOff = weights.offense / 100;
  const wBst = weights.bst / 100;
  const wBal = weights.enablePhySpeBalance ? weights.phySpeBalance / 100 : 0;
  const totalWeight = Math.max(0.1, wDef + wOff + wBst + wBal);

  const weightedCore =
    (defenseScore * wDef + offenseScore * wOff + bstScore * wBst + balanceScore * wBal) /
    totalWeight;

  const totalScore = Math.round(
    (weightedCore + (bossActive ? bossScore * 3.0 : 0)) * 10
  ) / 10;

  const signature = [...team]
    .map((m) => m.id)
    .sort()
    .join('|');

  sharedWeaknesses.sort((a, b) => b.count - a.count || (b.hasDoubleWeak ? 1 : 0) - (a.hasDoubleWeak ? 1 : 0));

  return {
    team,
    totalScore,
    defenseScore,
    offenseScore,
    bstScore: Math.round(bstScore),
    balanceScore,
    bossScore: Math.round(bossScore * 10) / 10,
    weak2Count,
    weak4Count,
    resistHalfCount,
    resistQuarterCount,
    immunityCount,
    sharedWeaknesses,
    criticalWeaknesses,
    uncoveredDefenseTypes,
    stabCoveredTypes,
    stabUncoveredTypes,
    avgBst,
    physicalCount,
    specialCount,
    mixedCount,
    bossRoles,
    bossFreeRole,
    jokerIds,
    jokerCoveredTypes: Array.from(jokerCoveredSet),
    signature,
  };
}

function nChooseK(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let result = 1;
  const r = Math.min(k, n - k);
  for (let i = 1; i <= r; i++) {
    result = (result * (n - r + i)) / i;
    if (result > 1e7) return result;
  }
  return Math.round(result);
}

export interface FindBestTeamsOptions {
  teamSize: number;
  lockedIds: string[];
  excludedIds: string[];
  weights: OptimizerWeights;
  bossTypes?: PokemonType[];
  topN?: number;
}

export interface FindBestTeamsResult {
  teams: TeamEvaluation[];
  method: 'exact' | 'heuristic';
  evaluatedCount: number;
}

export function findBestTeams(
  pool: OptimizerCandidate[],
  options: FindBestTeamsOptions
): FindBestTeamsResult {
  const { teamSize, lockedIds, excludedIds, weights, bossTypes = [], topN = 3 } = options;

  const lockedSet = new Set(lockedIds);
  const excludedSet = new Set(excludedIds);

  const available = pool.filter((c) => !excludedSet.has(c.id));
  const locked = available.filter((c) => lockedSet.has(c.id)).slice(0, teamSize);
  const free = available.filter((c) => !lockedSet.has(c.id));

  const targetSize = Math.min(teamSize, locked.length + free.length);
  const slotsLeft = Math.max(0, targetSize - locked.length);

  if (targetSize === 0) {
    return { teams: [], method: 'exact', evaluatedCount: 0 };
  }

  if (slotsLeft === 0) {
    return {
      teams: [evaluateTeam(locked, weights, bossTypes)],
      method: 'exact',
      evaluatedCount: 1,
    };
  }

  // Anchor around highest-BST available Pokémon when enabled (unless user locked all slots already)
  const maxAvailableBst = Math.max(...available.map((c) => c.bst));
  const topBstIds = new Set(available.filter((c) => c.bst === maxAvailableBst).map((c) => c.id));
  const lockedHasAnchor = locked.some((c) => topBstIds.has(c.id));
  const mustIncludeAnchor = Boolean(weights.anchorBestBst && !lockedHasAnchor && topBstIds.size > 0);
  const freeAnchors = free.filter((c) => topBstIds.has(c.id));

  const tagAnchor = (ev: TeamEvaluation): TeamEvaluation => {
    if (!weights.anchorBestBst) return ev;
    const anchorMember = ev.team.find((m) => topBstIds.has(m.id));
    return anchorMember ? { ...ev, anchorId: anchorMember.id } : ev;
  };

  const totalCombos = nChooseK(free.length, slotsLeft);
  const MAX_EXACT = 12000;

  const topMap = new Map<string, TeamEvaluation>();
  let minTopScore = -Infinity;
  let evaluatedCount = 0;

  const recordTeam = (ev: TeamEvaluation) => {
    if (mustIncludeAnchor && !ev.team.some((m) => topBstIds.has(m.id))) return;
    const tagged = tagAnchor(ev);
    if (topMap.has(tagged.signature)) return;
    if (topMap.size < topN * 4) {
      topMap.set(tagged.signature, tagged);
      if (topMap.size === topN * 4) {
        minTopScore = Math.min(...Array.from(topMap.values()).map((t) => t.totalScore));
      }
      return;
    }
    if (tagged.totalScore > minTopScore) {
      let worstKey = '';
      let worstVal = Infinity;
      topMap.forEach((v, k) => {
        if (v.totalScore < worstVal) {
          worstVal = v.totalScore;
          worstKey = k;
        }
      });
      if (worstKey) {
        topMap.delete(worstKey);
        topMap.set(tagged.signature, tagged);
        minTopScore = Math.min(...Array.from(topMap.values()).map((t) => t.totalScore));
      }
    }
  };

  if (totalCombos <= MAX_EXACT) {
    // Exact combinatorial search
    const chosen: OptimizerCandidate[] = [...locked];
    const recurse = (startIdx: number, remaining: number) => {
      if (remaining === 0) {
        if (mustIncludeAnchor && !chosen.some((m) => topBstIds.has(m.id))) return;
        evaluatedCount++;
        recordTeam(evaluateTeam([...chosen], weights, bossTypes));
        return;
      }
      for (let i = startIdx; i <= free.length - remaining; i++) {
        chosen.push(free[i]);
        recurse(i + 1, remaining - 1);
        chosen.pop();
      }
    };
    recurse(0, slotsLeft);

    const sorted = Array.from(topMap.values()).sort((a, b) => b.totalScore - a.totalScore);
    return {
      teams: pickDiverseTop(sorted, topN),
      method: 'exact',
      evaluatedCount,
    };
  }

  // Fast multi-start hill climbing for large PC boxes
  const restarts = 45;
  const nonAnchorFree = mustIncludeAnchor ? free.filter((c) => !topBstIds.has(c.id)) : free;
  for (let r = 0; r < restarts; r++) {
    let baseLocked = [...locked];
    let candidatePool = free;
    if (mustIncludeAnchor && freeAnchors.length > 0) {
      const pickedAnchor = freeAnchors[r % freeAnchors.length];
      baseLocked = [...locked, pickedAnchor];
      candidatePool = nonAnchorFree;
    }
    const localSlotsLeft = Math.max(0, targetSize - baseLocked.length);
    const shuffled = [...candidatePool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }
    let current = [...baseLocked, ...shuffled.slice(0, localSlotsLeft)];
    let currentEv = evaluateTeam(current, weights, bossTypes);
    evaluatedCount++;
    recordTeam(currentEv);

    let improved = true;
    let steps = 0;
    while (improved && steps < 25) {
      improved = false;
      steps++;
      const currentIds = new Set(current.map((m) => m.id));
      for (let slot = baseLocked.length; slot < current.length; slot++) {
        const original = current[slot];
        for (const cand of free) {
          if (currentIds.has(cand.id)) continue;
          current[slot] = cand;
          const nextEv = evaluateTeam(current, weights, bossTypes);
          evaluatedCount++;
          recordTeam(nextEv);
          if (nextEv.totalScore > currentEv.totalScore) {
            currentIds.delete(original.id);
            currentIds.add(cand.id);
            currentEv = nextEv;
            improved = true;
            break;
          } else {
            current[slot] = original;
          }
        }
        if (improved) break;
      }
    }
  }

  const sorted = Array.from(topMap.values()).sort((a, b) => b.totalScore - a.totalScore);
  return {
    teams: pickDiverseTop(sorted, topN),
    method: 'heuristic',
    evaluatedCount,
  };
}

function pickDiverseTop(sorted: TeamEvaluation[], topN: number): TeamEvaluation[] {
  const picked: TeamEvaluation[] = [];
  for (const ev of sorted) {
    if (picked.length === 0) {
      picked.push(ev);
      continue;
    }
    const isDifferent = picked.every((p) => p.signature !== ev.signature);
    if (isDifferent) {
      picked.push(ev);
    }
    if (picked.length >= topN) break;
  }
  return picked;
}

export interface SwapSuggestion {
  kind: 'swap' | 'add';
  outMember?: OptimizerCandidate;
  inMember: OptimizerCandidate;
  newScore: number;
  deltaScore: number;
  newEvaluation: TeamEvaluation;
  reasons: string[];
}

export interface TeamImprovementAnalysis {
  evaluation: TeamEvaluation;
  strengths: string[];
  warnings: string[];
  suggestions: SwapSuggestion[];
  topPoolBst: number;
  hasBenchOptions: boolean;
}

function getBestStabMultAgainstBoss(member: OptimizerCandidate, bossTypes: PokemonType[]): number {
  let best = 0;
  for (const bType of bossTypes) {
    for (const sType of member.types) {
      const eff = TYPE_CHART[sType]?.[bType] ?? 1;
      if (eff > best) best = eff;
    }
  }
  return best;
}

function getDefStatusVsBoss(member: OptimizerCandidate, bossTypes: PokemonType[]): 'resist' | 'neutral' | 'weak' {
  let bestDef = Infinity;
  let worstDef = 0;
  for (const bType of bossTypes) {
    const mult = getDefensiveMultiplier(member.types, bType);
    if (mult < bestDef) bestDef = mult;
    if (mult > worstDef) worstDef = mult;
  }
  if (worstDef > 1) return 'weak';
  if (bestDef < 1) return 'resist';
  return 'neutral';
}

function buildSwapReasons(
  oldEv: TeamEvaluation,
  newEv: TeamEvaluation,
  inMember: OptimizerCandidate,
  outMember: OptimizerCandidate | undefined,
  weights: OptimizerWeights,
  bossTypes: PokemonType[],
  bossName: string | undefined,
  topPoolBst: number
): string[] {
  const reasons: string[] = [];
  const bossActive = weights.prioritizeBoss && bossTypes.length > 0;
  const bossLabel = bossName || 'le boss';

  // BST delta
  if (outMember) {
    const bstDiff = inMember.bst - outMember.bst;
    if (bstDiff >= 25) {
      reasons.push(`+${bstDiff} BST (${outMember.bst} → ${inMember.bst})`);
    } else if (bstDiff <= -40) {
      reasons.push(`${bstDiff} BST (sacrifice de stats pour la synergie)`);
    }
  } else if (inMember.bst >= topPoolBst - 10) {
    reasons.push(`Gros apport en stats (BST ${inMember.bst})`);
  }

  // Anchor / Pilier
  if (weights.anchorBestBst && !oldEv.anchorId && newEv.anchorId === inMember.id) {
    reasons.push('Devient le Pilier (meilleur BST)');
  }

  // Critical / shared weaknesses eliminated
  const oldCritSet = new Set(oldEv.criticalWeaknesses.map((w) => w.type));
  const newCritSet = new Set(newEv.criticalWeaknesses.map((w) => w.type));
  const fixedCrit = Array.from(oldCritSet).filter((t) => !newCritSet.has(t));
  if (fixedCrit.length > 0) {
    reasons.push(`Corrige faiblesse commune : ${fixedCrit.slice(0, 3).join(', ')}`);
  }

  // Uncovered single weaknesses covered
  const oldUncov = new Set(oldEv.uncoveredDefenseTypes);
  const newUncov = new Set(newEv.uncoveredDefenseTypes);
  const newlyCoveredDef = Array.from(oldUncov).filter((t) => !newUncov.has(t));
  if (newlyCoveredDef.length > 0 && fixedCrit.length === 0) {
    reasons.push(`Couvre défensivement : ${newlyCoveredDef.slice(0, 3).join(', ')}`);
  }

  // New STAB coverage
  const oldStab = new Set(oldEv.stabCoveredTypes);
  const newStab = newEv.stabCoveredTypes.filter((t) => !oldStab.has(t));
  if (newStab.length >= 2) {
    reasons.push(`+${newStab.length} types STAB (${newStab.slice(0, 3).join(', ')})`);
  } else if (newStab.length === 1) {
    reasons.push(`Ajoute STAB ×2 sur ${newStab[0]}`);
  }

  // Boss matchup improvements
  if (bossActive) {
    const inOff = getBestStabMultAgainstBoss(inMember, bossTypes);
    const outOff = outMember ? getBestStabMultAgainstBoss(outMember, bossTypes) : 1;
    const inDef = getDefStatusVsBoss(inMember, bossTypes);
    const outDef = outMember ? getDefStatusVsBoss(outMember, bossTypes) : 'neutral';

    if (inOff >= 2 && outOff < 2) {
      reasons.push(`STAB ×2 contre ${bossLabel}`);
    }
    if (inDef === 'resist' && outDef !== 'resist') {
      reasons.push(`Résiste à ${bossLabel}`);
    } else if (outDef === 'weak' && inDef !== 'weak') {
      reasons.push(`Enlève une faiblesse à ${bossLabel}`);
    }
    if (outMember) {
      const oldRole = oldEv.bossRoles[outMember.id];
      if (oldRole?.role === 'joker' && oldRole.defVsBoss === 'weak' && inDef !== 'weak') {
        reasons.push(`Remplace un Joker faible à ${bossLabel}`);
      }
    }
  }

  // Type redundancy reduction (e.g. 3× Électrik -> 2×)
  if (outMember) {
    const oldCounts = new Map<PokemonType, number>();
    const newCounts = new Map<PokemonType, number>();
    for (const m of oldEv.team) for (const t of new Set(m.types)) oldCounts.set(t, (oldCounts.get(t) || 0) + 1);
    for (const m of newEv.team) for (const t of new Set(m.types)) newCounts.set(t, (newCounts.get(t) || 0) + 1);
    for (const [t, oldC] of oldCounts.entries()) {
      const newC = newCounts.get(t) || 0;
      if (oldC >= 3 && newC < oldC) {
        reasons.push(`Réduit le doublon ${t} (${oldC} → ${newC})`);
        break;
      }
    }
  }

  // Boss matchup score improvement
  if (bossActive) {
    const bossDelta = Math.round((newEv.bossScore - oldEv.bossScore) * 10) / 10;
    if (bossDelta >= 0.5) {
      reasons.push(`Meilleur matchup ${bossLabel} (+${bossDelta})`);
    }
  }

  // Physical / Special balance (only when enabled)
  if (weights.enablePhySpeBalance && newEv.balanceScore - oldEv.balanceScore >= 12) {
    reasons.push(`Meilleur équilibre Phy/Spé (+${newEv.balanceScore - oldEv.balanceScore})`);
  }

  if (reasons.length === 0) {
    const delta = Math.round((newEv.totalScore - oldEv.totalScore) * 10) / 10;
    if (newEv.defenseScore - oldEv.defenseScore >= 3) {
      reasons.push(`Meilleure solidité globale (+${newEv.defenseScore - oldEv.defenseScore} Déf)`);
    } else if (newEv.offenseScore - oldEv.offenseScore >= 3) {
      reasons.push(`Meilleure pression offensive (+${newEv.offenseScore - oldEv.offenseScore} STAB)`);
    } else {
      reasons.push(`Synergie globale supérieure (${delta >= 0 ? '+' : ''}${delta} pts)`);
    }
  }

  return reasons.slice(0, 3);
}

export function analyzeTeamImprovements(
  team: OptimizerCandidate[],
  fullPool: OptimizerCandidate[],
  weights: OptimizerWeights,
  bossTypes: PokemonType[] = [],
  bossName?: string,
  targetSize: number = 6
): TeamImprovementAnalysis {
  const rawEv = evaluateTeam(team, weights, bossTypes);
  const topPoolBst = fullPool.length > 0 ? Math.max(...fullPool.map((c) => c.bst)) : 0;
  const topBstIds = new Set(fullPool.filter((c) => c.bst === topPoolBst).map((c) => c.id));

  const tagAnchor = (ev: TeamEvaluation): TeamEvaluation => {
    if (!weights.anchorBestBst || fullPool.length === 0) return ev;
    const anchorMember = ev.team.find((m) => topBstIds.has(m.id));
    return anchorMember ? { ...ev, anchorId: anchorMember.id } : ev;
  };

  const evaluation = tagAnchor(rawEv);
  const teamIds = new Set(team.map((m) => m.id));
  const bench = fullPool.filter((c) => !teamIds.has(c.id));

  const strengths: string[] = [];
  const warnings: string[] = [];

  if (team.length === 0) {
    return {
      evaluation,
      strengths,
      warnings: ['Ajoutez jusqu\'à 6 Pokémon ci-dessus pour obtenir un diagnostic et des conseils.'],
      suggestions: bench
        .slice()
        .sort((a, b) => b.bst - a.bst)
        .slice(0, 3)
        .map((inMember) => {
          const newEv = tagAnchor(evaluateTeam([inMember], weights, bossTypes));
          return {
            kind: 'add' as const,
            inMember,
            newScore: newEv.totalScore,
            deltaScore: newEv.totalScore,
            newEvaluation: newEv,
            reasons: [`Base solide (BST ${inMember.bst})`],
          };
        }),
      topPoolBst,
      hasBenchOptions: bench.length > 0,
    };
  }

  const bossActive = weights.prioritizeBoss && bossTypes.length > 0;
  const bossLabel = bossName || 'le boss';

  // --- STRENGTHS ---
  if (evaluation.criticalWeaknesses.length === 0) {
    strengths.push('Aucune faiblesse commune critique (3×+ ou 2× non couverte).');
  }
  if (evaluation.immunityCount >= 2 || evaluation.resistQuarterCount >= 2) {
    const parts: string[] = [];
    if (evaluation.immunityCount > 0) parts.push(`${evaluation.immunityCount} immunité${evaluation.immunityCount > 1 ? 's' : ''}`);
    if (evaluation.resistQuarterCount > 0) parts.push(`${evaluation.resistQuarterCount} résistance${evaluation.resistQuarterCount > 1 ? 's' : ''} ×0,25`);
    strengths.push(`Pivot défensif solide (${parts.join(', ')}).`);
  }
  if (evaluation.stabCoveredTypes.length === 18) {
    strengths.push('Couverture STAB totale (18/18 types super efficaces) !');
  } else if (evaluation.stabCoveredTypes.length >= 12) {
    strengths.push(`Excellente couverture STAB (${evaluation.stabCoveredTypes.length}/18 types).`);
  }
  if (weights.anchorBestBst && evaluation.anchorId) {
    const anchor = team.find((m) => m.id === evaluation.anchorId);
    if (anchor) {
      strengths.push(`Pilier inclus : ${anchor.name} (BST ${anchor.bst}, meilleur disponible).`);
    }
  } else if (evaluation.avgBst >= 420) {
    strengths.push(`Puissance moyenne élevée (BST moyen ${evaluation.avgBst}).`);
  }
  if (weights.enablePhySpeBalance && evaluation.balanceScore >= 75 && team.length >= 3) {
    strengths.push(`Bon équilibre Physique / Spécial (${evaluation.physicalCount} Phy / ${evaluation.specialCount} Spé / ${evaluation.mixedCount} Mix).`);
  }
  if (bossActive) {
    const seAttackers = team.filter((m) => getBestStabMultAgainstBoss(m, bossTypes) >= 2);
    const trueDefenders = team.filter((m) => getDefStatusVsBoss(m, bossTypes) === 'resist');
    const weakJokers = evaluation.jokerIds.filter((id) => evaluation.bossRoles[id]?.defVsBoss === 'weak');
    if (seAttackers.length >= 2) {
      strengths.push(`${seAttackers.length} attaquants STAB super efficaces contre ${bossLabel}.`);
    }
    if (trueDefenders.length >= 2) {
      strengths.push(`${trueDefenders.length} vraies résistances/immunités face à ${bossLabel}.`);
    }
    if (evaluation.jokerIds.length > 0 && weakJokers.length === 0 && evaluation.jokerCoveredTypes.length > 0) {
      strengths.push(`Joker fiable qui couvre ${evaluation.jokerCoveredTypes.join(', ')} sans faiblesse face à ${bossLabel}.`);
    }
  }

  // --- WARNINGS ---
  if (team.length < targetSize) {
    const missing = targetSize - team.length;
    warnings.push(`Équipe incomplète : il manque ${missing} Pokémon (${team.length}/${targetSize}).`);
  }

  if (evaluation.criticalWeaknesses.length > 0) {
    const critLabels = evaluation.criticalWeaknesses
      .slice(0, 4)
      .map((w) => `${w.type} (${w.count}×, ${w.coveredByCount} rés.)`);
    warnings.push(`Faiblesses communes critiques : ${critLabels.join(', ')}.`);
  }

  // Detect exposed x4 weaknesses (0 resist/immune) not already listed as critical
  const critTypes = new Set(evaluation.criticalWeaknesses.map((w) => w.type));
  const exposedX4Types: PokemonType[] = [];
  for (const atkType of ALL_TYPES) {
    if (critTypes.has(atkType)) continue;
    const hasX4 = team.some((m) => getDefensiveMultiplier(m.types, atkType) >= 4);
    const hasRes = team.some((m) => getDefensiveMultiplier(m.types, atkType) < 1);
    if (hasX4 && !hasRes) exposedX4Types.push(atkType);
  }
  if (exposedX4Types.length > 0) {
    warnings.push(`Faiblesse ×4 sans aucun switch résistant : ${exposedX4Types.join(', ')}.`);
  }

  if (evaluation.uncoveredDefenseTypes.length >= 4) {
    warnings.push(`${evaluation.uncoveredDefenseTypes.length} types frappent au moins un membre en ×2 sans aucune résistance dans l'équipe.`);
  }

  if (evaluation.stabCoveredTypes.length <= 9 && team.length >= 4) {
    warnings.push(`Couverture STAB limitée (${evaluation.stabCoveredTypes.length}/18 types super efficaces).`);
  }

  // Type redundancy warning (3+ members sharing the same type)
  const typeCounts = new Map<PokemonType, number>();
  for (const m of team) {
    for (const t of new Set(m.types)) {
      typeCounts.set(t, (typeCounts.get(t) || 0) + 1);
    }
  }
  const overRep = Array.from(typeCounts.entries()).filter(([, cnt]) => cnt >= 3);
  if (overRep.length > 0) {
    warnings.push(`Doublon de type marqué : ${overRep.map(([t, c]) => `${c}× ${t}`).join(', ')}.`);
  }

  // Missing anchor Pilier
  if (weights.anchorBestBst && !evaluation.anchorId && fullPool.length > 0) {
    const bestNames = fullPool
      .filter((c) => topBstIds.has(c.id))
      .slice(0, 2)
      .map((c) => c.name)
      .join(' ou ');
    warnings.push(`Option Pilier active mais aucun meilleur BST (${topPoolBst}) inclus (${bestNames}).`);
  }

  // Weak member dragged along when stronger bench exists
  if (bench.length > 0 && team.length >= 2) {
    const maxBenchBst = Math.max(...bench.map((b) => b.bst));
    const weakest = team.reduce((min, m) => (m.bst < min.bst ? m : min), team[0]);
    if (maxBenchBst - weakest.bst >= 75) {
      warnings.push(`${weakest.name} (BST ${weakest.bst}) est nettement en dessous des options disponibles (jusqu'à ${maxBenchBst}).`);
    }
  }

  if (weights.enablePhySpeBalance && evaluation.balanceScore < 60 && team.length >= 3) {
    warnings.push(`Répartition Physique / Spécial déséquilibrée (${evaluation.physicalCount} Phy / ${evaluation.specialCount} Spé / ${evaluation.mixedCount} Mix).`);
  }

  if (bossActive) {
    const seAttackers = team.filter((m) => getBestStabMultAgainstBoss(m, bossTypes) >= 2);
    const trueDefenders = team.filter((m) => getDefStatusVsBoss(m, bossTypes) === 'resist');
    const weakDefSlots = Object.values(evaluation.bossRoles).filter((r) => r.role === 'defender' && r.defVsBoss === 'weak').length;
    const weakJokers = evaluation.jokerIds.filter((id) => evaluation.bossRoles[id]?.defVsBoss === 'weak');

    if (seAttackers.length < 2) {
      warnings.push(`Seulement ${seAttackers.length}/2 attaquant(s) STAB super efficace(s) contre ${bossLabel}.`);
    }
    if (trueDefenders.length === 0) {
      warnings.push(`Aucune vraie résistance ou immunité face à ${bossLabel}.`);
    } else if (weakDefSlots > 0) {
      warnings.push(`${weakDefSlots} emplacement(s) Défenseur occupé(s) par un Pokémon faible à ${bossLabel}.`);
    }
    if (weakJokers.length > 0) {
      const names = weakJokers
        .map((id) => team.find((m) => m.id === id)?.name)
        .filter(Boolean)
        .join(', ');
      warnings.push(`Le Joker (${names}) est faible face à ${bossLabel}.`);
    }
  }

  // --- SUGGESTIONS (ADD or 1-FOR-1 SWAP) ---
  const suggestions: SwapSuggestion[] = [];

  if (bench.length > 0 && team.length < targetSize) {
    const addCandidates: SwapSuggestion[] = bench.map((inMember) => {
      const newEv = tagAnchor(evaluateTeam([...team, inMember], weights, bossTypes));
      const deltaScore = Math.round((newEv.totalScore - evaluation.totalScore) * 10) / 10;
      return {
        kind: 'add',
        inMember,
        newScore: newEv.totalScore,
        deltaScore,
        newEvaluation: newEv,
        reasons: buildSwapReasons(evaluation, newEv, inMember, undefined, weights, bossTypes, bossName, topPoolBst),
      };
    });
    addCandidates.sort((a, b) => b.newScore - a.newScore);
    suggestions.push(...addCandidates.slice(0, 3));
  } else if (bench.length > 0) {
    const allSwaps: SwapSuggestion[] = [];
    for (let i = 0; i < team.length; i++) {
      const outMember = team[i];
      for (const inMember of bench) {
        const nextTeam = [...team];
        nextTeam[i] = inMember;
        const newEv = tagAnchor(evaluateTeam(nextTeam, weights, bossTypes));
        const deltaScore = Math.round((newEv.totalScore - evaluation.totalScore) * 10) / 10;
        if (deltaScore > 0.1) {
          allSwaps.push({
            kind: 'swap',
            outMember,
            inMember,
            newScore: newEv.totalScore,
            deltaScore,
            newEvaluation: newEv,
            reasons: buildSwapReasons(evaluation, newEv, inMember, outMember, weights, bossTypes, bossName, topPoolBst),
          });
        }
      }
    }

    allSwaps.sort((a, b) => b.deltaScore - a.deltaScore);

    // Pick top 3 diverse suggestions (distinct incoming Pokémon first)
    const usedIn = new Set<string>();
    const usedOut = new Set<string>();
    for (const sw of allSwaps) {
      if (suggestions.length >= 3) break;
      if (!usedIn.has(sw.inMember.id) && !(sw.outMember && usedOut.has(sw.outMember.id))) {
        suggestions.push(sw);
        usedIn.add(sw.inMember.id);
        if (sw.outMember) usedOut.add(sw.outMember.id);
      }
    }
    if (suggestions.length < 3) {
      for (const sw of allSwaps) {
        if (suggestions.length >= 3) break;
        if (!usedIn.has(sw.inMember.id)) {
          suggestions.push(sw);
          usedIn.add(sw.inMember.id);
        }
      }
    }
  }

  return {
    evaluation,
    strengths,
    warnings,
    suggestions,
    topPoolBst,
    hasBenchOptions: bench.length > 0,
  };
}

