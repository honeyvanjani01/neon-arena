import {
  ABILITIES,
  CLASS_INFO,
  getAbility,
  type Ability,
} from "./abilities";
import type { BattleLogEntry, StatusEffect } from "@/db/schema";

export type FighterState = {
  id: number | null;
  name: string;
  fighterClass: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  cooldowns: Record<string, number>;
  effects: StatusEffect[];
  loadout: string[];
  isBot: boolean;
};

export type BattleResult = {
  attacker: FighterState;
  defender: FighterState;
  log: BattleLogEntry;
  gameOver: boolean;
  winnerId: number | null;
};

function hasEffect(effects: StatusEffect[], type: string): StatusEffect | undefined {
  return effects.find((e) => e.type === type && e.duration > 0);
}

function tickEffects(effects: StatusEffect[]): {
  effects: StatusEffect[];
  damage: number;
  messages: string[];
} {
  let damage = 0;
  const messages: string[] = [];
  const next: StatusEffect[] = [];

  for (const e of effects) {
    if (e.type === "poison" || e.type === "burn") {
      damage += e.value;
      messages.push(`${e.type === "poison" ? "☠ Poison" : "🔥 Burn"} deals ${e.value} damage`);
    }
    if (e.duration > 1) {
      next.push({ ...e, duration: e.duration - 1 });
    }
  }
  return { effects: next, damage, messages };
}

function applyAbility(
  ability: Ability,
  attacker: FighterState,
  defender: FighterState
): {
  damage: number;
  heal: number;
  energyChange: number;
  energyStolen: number;
  messages: string[];
  attackerEffects: StatusEffect[];
  defenderEffects: StatusEffect[];
} {
  const messages: string[] = [];
  let damage = ability.baseDamage;
  let heal = ability.heal;
  let energyChange = ability.energyGain;
  let energyStolen = 0;

  // Power-up boost
  const powerUp = hasEffect(attacker.effects, "power_up");
  if (powerUp && damage > 0) {
    const boost = Math.round(damage * (powerUp.value / 100));
    damage += boost;
    messages.push(`🔥 Power-up: +${boost} damage`);
  }

  // Crit chance
  const crit = ability.effects.find((e) => e.type === "crit_chance");
  if (crit && Math.random() * 100 < crit.value) {
    damage = Math.round(damage * 1.5);
    messages.push("💥 CRITICAL HIT!");
  }

  // Execute bonus
  const execute = ability.effects.find((e) => e.type === "execute");
  if (execute && defender.hp / defender.maxHp < execute.value / 100) {
    damage = Math.round(damage * 1.8);
    messages.push("🗡 EXECUTE: Target below 40%!");
  }

  // Defender dodge
  const dodge = hasEffect(defender.effects, "dodge");
  if (dodge && damage > 0) {
    damage = 0;
    messages.push("👻 Attack DODGED!");
  }

  // Defender shield
  const shield = hasEffect(defender.effects, "shield");
  if (shield && damage > 0) {
    const blocked = Math.round(damage * (shield.value / 100));
    damage -= blocked;
    messages.push(`🛡 Shield blocked ${blocked} damage`);
  }

  // Reflect
  const reflect = hasEffect(defender.effects, "reflect");
  let reflectDmg = 0;
  if (reflect && damage > 0) {
    reflectDmg = Math.round(damage * (reflect.value / 100));
    messages.push(`↩ Reflect: ${reflectDmg} damage bounced`);
  }

  // Energy steal
  const steal = ability.effects.find((e) => e.type === "energy_steal");
  if (steal) {
    energyStolen = Math.min(steal.value, defender.energy);
    energyChange += energyStolen;
    messages.push(`⚡ Stole ${energyStolen} energy`);
  }

  // Apply new effects from ability
  const newAttackerEffects = [...attacker.effects];
  const newDefenderEffects = [...defender.effects];

  for (const e of ability.effects) {
    if (["shield", "power_up", "dodge", "reflect"].includes(e.type) && e.duration > 0) {
      // Self-buffs
      const existing = newAttackerEffects.findIndex((x) => x.type === e.type);
      if (existing >= 0) newAttackerEffects[existing] = { ...e, source: ability.id };
      else newAttackerEffects.push({ ...e, source: ability.id });
    }
    if (["poison", "burn", "stun"].includes(e.type) && e.duration > 0) {
      const existing = newDefenderEffects.findIndex((x) => x.type === e.type);
      if (existing >= 0) newDefenderEffects[existing] = { ...e, source: ability.id };
      else newDefenderEffects.push({ ...e, source: ability.id });
      messages.push(`Applied ${e.type} (${e.duration} turns)`);
    }
  }

  // Clear one-shot buffs after use
  const cleanedAttacker = newAttackerEffects.filter(
    (e) => !(e.type === "power_up" && e.duration <= 1 && damage > 0)
  );

  // Apply reflect to attacker
  if (reflectDmg > 0) {
    // handled outside
  }

  return {
    damage: Math.max(0, damage),
    heal,
    energyChange,
    energyStolen,
    messages,
    attackerEffects: cleanedAttacker,
    defenderEffects: newDefenderEffects,
  };
}

export function executeTurn(
  abilityId: string,
  attacker: FighterState,
  defender: FighterState,
  turn: number
): BattleResult {
  const ability = getAbility(abilityId);
  if (!ability) {
    return {
      attacker,
      defender,
      log: {
        turn,
        actor: attacker.name,
        action: "error",
        ability: abilityId,
        message: "Unknown ability",
      },
      gameOver: false,
      winnerId: null,
    };
  }

  // Check stun
  const stunned = hasEffect(attacker.effects, "stun");
  if (stunned) {
    const tick = tickEffects(attacker.effects);
    const newHp = Math.max(0, attacker.hp - tick.damage);
    const newAttacker = {
      ...attacker,
      hp: newHp,
      effects: tick.effects.filter((e) => e.type !== "stun"),
      cooldowns: decrementCooldowns(attacker.cooldowns),
    };
    // Tick defender effects too
    const defTick = tickEffects(defender.effects);
    const newDefender = {
      ...defender,
      hp: Math.max(0, defender.hp - defTick.damage),
      effects: defTick.effects,
    };

    return {
      attacker: newAttacker,
      defender: newDefender,
      log: {
        turn,
        actor: attacker.name,
        action: "stunned",
        ability: "stun",
        message: `${attacker.name} is STUNNED and skips their turn! ${tick.messages.join(" ")}`,
      },
      gameOver: newHp <= 0 || newDefender.hp <= 0,
      winnerId: newHp <= 0 ? defender.id : newDefender.hp <= 0 ? attacker.id : null,
    };
  }

  // Energy check
  if (attacker.energy < ability.energyCost) {
    return {
      attacker,
      defender,
      log: {
        turn,
        actor: attacker.name,
        action: "failed",
        ability: abilityId,
        message: `Not enough energy for ${ability.name}!`,
      },
      gameOver: false,
      winnerId: null,
    };
  }

  // Cooldown check
  if ((attacker.cooldowns[abilityId] ?? 0) > 0) {
    return {
      attacker,
      defender,
      log: {
        turn,
        actor: attacker.name,
        action: "failed",
        ability: abilityId,
        message: `${ability.name} is on cooldown!`,
      },
      gameOver: false,
      winnerId: null,
    };
  }

  const result = applyAbility(ability, attacker, defender);

  // Reflect damage
  const reflect = hasEffect(defender.effects, "reflect");
  let reflectDmg = 0;
  if (reflect && result.damage > 0) {
    reflectDmg = Math.round(result.damage * (reflect.value / 100));
  }

  // Tick start-of-turn DoT on attacker
  const atkTick = tickEffects(result.attackerEffects);
  const defTick = tickEffects(result.defenderEffects);

  const newAttackerHp = Math.min(
    attacker.maxHp,
    Math.max(0, attacker.hp - atkTick.damage - reflectDmg + result.heal)
  );
  const newDefenderHp = Math.max(0, defender.hp - result.damage - defTick.damage);
  const newAttackerEnergy = Math.min(
    attacker.maxEnergy,
    Math.max(0, attacker.energy - ability.energyCost + result.energyChange)
  );
  const newDefenderEnergy = Math.max(0, defender.energy - result.energyStolen);

  const newCooldowns = decrementCooldowns(attacker.cooldowns);
  if (ability.cooldown > 0) {
    newCooldowns[abilityId] = ability.cooldown;
  }

  const allMessages = [
    `${attacker.name} used ${ability.name}!`,
    ...result.messages,
    ...atkTick.messages,
    ...defTick.messages,
  ];

  if (result.damage > 0) allMessages.push(`Dealt ${result.damage} damage`);
  if (result.heal > 0) allMessages.push(`Healed ${result.heal} HP`);
  if (reflectDmg > 0) allMessages.push(`Took ${reflectDmg} reflect damage`);

  const newAttacker: FighterState = {
    ...attacker,
    hp: newAttackerHp,
    energy: newAttackerEnergy,
    cooldowns: newCooldowns,
    effects: atkTick.effects,
  };
  const newDefender: FighterState = {
    ...defender,
    hp: newDefenderHp,
    energy: newDefenderEnergy,
    effects: defTick.effects,
    cooldowns: decrementCooldowns(defender.cooldowns),
  };

  // Passive energy regen
  newAttacker.energy = Math.min(newAttacker.maxEnergy, newAttacker.energy + 1);

  const gameOver = newAttackerHp <= 0 || newDefenderHp <= 0;
  let winnerId: number | null = null;
  if (newDefenderHp <= 0) winnerId = attacker.id;
  else if (newAttackerHp <= 0) winnerId = defender.id;

  return {
    attacker: newAttacker,
    defender: newDefender,
    log: {
      turn,
      actor: attacker.name,
      action: "ability",
      ability: abilityId,
      damage: result.damage,
      heal: result.heal || undefined,
      energy: -ability.energyCost + result.energyChange,
      message: allMessages.join(" "),
      effects: result.messages,
    },
    gameOver,
    winnerId,
  };
}

function decrementCooldowns(cds: Record<string, number>): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(cds)) {
    if (v > 1) next[k] = v - 1;
  }
  return next;
}

export function chooseBotAbility(bot: FighterState, enemy: FighterState): string {
  const available = bot.loadout.filter((id) => {
    const ab = getAbility(id);
    if (!ab) return false;
    if (bot.energy < ab.energyCost) return false;
    if ((bot.cooldowns[id] ?? 0) > 0) return false;
    return true;
  });

  if (available.length === 0) return "strike";

  // Priority AI
  // 1. If low HP and has heal, use it
  if (bot.hp < bot.maxHp * 0.35) {
    const healAb = available.find((id) => {
      const a = getAbility(id);
      return a && a.heal > 15;
    });
    if (healAb) return healAb;
  }

  // 2. If enemy low HP, use ultimate/high damage
  if (enemy.hp < enemy.maxHp * 0.4) {
    const ult = available.find((id) => {
      const a = getAbility(id);
      return a && (a.type === "ultimate" || a.baseDamage >= 30);
    });
    if (ult) return ult;
  }

  // 3. Apply poison if not already
  if (!hasEffect(enemy.effects, "poison")) {
    const poison = available.find((id) => id === "poison");
    if (poison) return poison;
  }

  // 4. Shield if low HP
  if (bot.hp < bot.maxHp * 0.5) {
    const guard = available.find((id) => {
      const a = getAbility(id);
      return a && a.type === "defense";
    });
    if (guard && Math.random() > 0.4) return guard;
  }

  // 5. Prefer high damage if enough energy
  const attacks = available
    .map((id) => getAbility(id)!)
    .filter((a) => a.baseDamage > 0)
    .sort((a, b) => b.baseDamage - a.baseDamage);

  if (attacks.length > 0 && Math.random() > 0.3) {
    return attacks[0].id;
  }

  return available[Math.floor(Math.random() * available.length)];
}

export function createFighter(
  id: number | null,
  name: string,
  fighterClass: string,
  loadout: string[],
  isBot = false
): FighterState {
  const info = CLASS_INFO[fighterClass] ?? CLASS_INFO.striker;
  return {
    id,
    name,
    fighterClass,
    hp: info.maxHp,
    maxHp: info.maxHp,
    energy: Math.min(3, info.maxEnergy),
    maxEnergy: info.maxEnergy,
    cooldowns: {},
    effects: [],
    loadout: loadout.length > 0 ? loadout : info.defaultLoadout,
    isBot,
  };
}

export function calcXpReward(won: boolean, turn: number, eloDiff: number): number {
  const base = won ? 50 : 15;
  const turnBonus = Math.max(0, 20 - turn) * 2;
  const eloBonus = won ? Math.max(0, Math.round(eloDiff / 20)) : 0;
  return base + turnBonus + eloBonus;
}

export function calcCoinReward(won: boolean, turn: number): number {
  return won ? 30 + Math.max(0, 15 - turn) * 3 : 10;
}

export function calcEloChange(playerElo: number, opponentElo: number, won: boolean): number {
  const k = 32;
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const score = won ? 1 : 0;
  return Math.round(k * (score - expected));
}
