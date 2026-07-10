export type Ability = {
  id: string;
  name: string;
  description: string;
  energyCost: number;
  cooldown: number;
  classes: string[];
  type: "attack" | "defense" | "utility" | "ultimate";
  baseDamage: number;
  heal: number;
  energyGain: number;
  effects: Array<{ type: string; duration: number; value: number }>;
  icon: string;
  color: string;
};

export const ABILITIES: Record<string, Ability> = {
  strike: {
    id: "strike",
    name: "Neon Strike",
    description: "A swift energy slash. Reliable damage.",
    energyCost: 1,
    cooldown: 0,
    classes: ["striker", "tank", "shadow", "mystic"],
    type: "attack",
    baseDamage: 18,
    heal: 0,
    energyGain: 0,
    effects: [],
    icon: "⚡",
    color: "#00f0ff",
  },
  guard: {
    id: "guard",
    name: "Plasma Guard",
    description: "Raise a shield. Block 50% damage next hit.",
    energyCost: 1,
    cooldown: 1,
    classes: ["striker", "tank", "shadow", "mystic"],
    type: "defense",
    baseDamage: 0,
    heal: 0,
    energyGain: 1,
    effects: [{ type: "shield", duration: 1, value: 50 }],
    icon: "🛡",
    color: "#00ff88",
  },
  burst: {
    id: "burst",
    name: "Overdrive Burst",
    description: "Unleash raw power. High damage, short rest.",
    energyCost: 2,
    cooldown: 2,
    classes: ["striker", "tank", "shadow", "mystic"],
    type: "attack",
    baseDamage: 32,
    heal: 0,
    energyGain: 0,
    effects: [],
    icon: "💥",
    color: "#ff2d6a",
  },
  recharge: {
    id: "recharge",
    name: "Core Recharge",
    description: "Restore energy and a bit of HP.",
    energyCost: 0,
    cooldown: 2,
    classes: ["striker", "tank", "shadow", "mystic"],
    type: "utility",
    baseDamage: 0,
    heal: 12,
    energyGain: 2,
    effects: [],
    icon: "🔋",
    color: "#ffd700",
  },
  // Striker
  blitz: {
    id: "blitz",
    name: "Hyper Blitz",
    description: "Double-tap attack. Chance to crit for 1.5x.",
    energyCost: 2,
    cooldown: 2,
    classes: ["striker"],
    type: "attack",
    baseDamage: 24,
    heal: 0,
    energyGain: 0,
    effects: [{ type: "crit_chance", duration: 0, value: 40 }],
    icon: "🗡",
    color: "#ff6b35",
  },
  adrenaline: {
    id: "adrenaline",
    name: "Adrenaline Rush",
    description: "Boost next attack by 40%. Gain 1 energy.",
    energyCost: 1,
    cooldown: 3,
    classes: ["striker"],
    type: "utility",
    baseDamage: 0,
    heal: 0,
    energyGain: 1,
    effects: [{ type: "power_up", duration: 1, value: 40 }],
    icon: "🔥",
    color: "#ff4500",
  },
  // Tank
  fortress: {
    id: "fortress",
    name: "Iron Fortress",
    description: "Massive shield + reflect 15% damage for 2 turns.",
    energyCost: 2,
    cooldown: 3,
    classes: ["tank"],
    type: "defense",
    baseDamage: 0,
    heal: 10,
    energyGain: 0,
    effects: [
      { type: "shield", duration: 2, value: 70 },
      { type: "reflect", duration: 2, value: 15 },
    ],
    icon: "🏰",
    color: "#4a90d9",
  },
  smash: {
    id: "smash",
    name: "Seismic Smash",
    description: "Heavy blow that stuns the enemy for 1 turn.",
    energyCost: 3,
    cooldown: 3,
    classes: ["tank"],
    type: "attack",
    baseDamage: 28,
    heal: 0,
    energyGain: 0,
    effects: [{ type: "stun", duration: 1, value: 1 }],
    icon: "🔨",
    color: "#8b5cf6",
  },
  // Shadow
  poison: {
    id: "poison",
    name: "Venom Edge",
    description: "Slash and apply poison for 3 turns.",
    energyCost: 2,
    cooldown: 2,
    classes: ["shadow"],
    type: "attack",
    baseDamage: 14,
    heal: 0,
    energyGain: 0,
    effects: [{ type: "poison", duration: 3, value: 8 }],
    icon: "☠",
    color: "#a855f7",
  },
  vanish: {
    id: "vanish",
    name: "Shadow Vanish",
    description: "Dodge next attack completely. Steal 1 energy.",
    energyCost: 2,
    cooldown: 3,
    classes: ["shadow"],
    type: "utility",
    baseDamage: 0,
    heal: 0,
    energyGain: 0,
    effects: [
      { type: "dodge", duration: 1, value: 100 },
      { type: "energy_steal", duration: 0, value: 1 },
    ],
    icon: "👻",
    color: "#6366f1",
  },
  // Mystic
  heal: {
    id: "heal",
    name: "Photon Mend",
    description: "Channel light to restore significant HP.",
    energyCost: 2,
    cooldown: 2,
    classes: ["mystic"],
    type: "utility",
    baseDamage: 0,
    heal: 28,
    energyGain: 0,
    effects: [],
    icon: "✨",
    color: "#22d3ee",
  },
  drain: {
    id: "drain",
    name: "Soul Drain",
    description: "Siphon HP from the enemy.",
    energyCost: 2,
    cooldown: 2,
    classes: ["mystic"],
    type: "attack",
    baseDamage: 16,
    heal: 16,
    energyGain: 0,
    effects: [],
    icon: "🌀",
    color: "#e879f9",
  },
  // Ultimates
  nova: {
    id: "nova",
    name: "Supernova",
    description: "ULTIMATE: Devastating AoE blast. Striker exclusive.",
    energyCost: 4,
    cooldown: 5,
    classes: ["striker"],
    type: "ultimate",
    baseDamage: 55,
    heal: 0,
    energyGain: 0,
    effects: [{ type: "burn", duration: 2, value: 6 }],
    icon: "☀",
    color: "#fbbf24",
  },
  titan: {
    id: "titan",
    name: "Titan Form",
    description: "ULTIMATE: Become unkillable for 2 turns + heal.",
    energyCost: 4,
    cooldown: 5,
    classes: ["tank"],
    type: "ultimate",
    baseDamage: 0,
    heal: 30,
    energyGain: 1,
    effects: [
      { type: "shield", duration: 2, value: 90 },
      { type: "power_up", duration: 2, value: 25 },
    ],
    icon: "🦾",
    color: "#60a5fa",
  },
  assassination: {
    id: "assassination",
    name: "Assassination",
    description: "ULTIMATE: Massive damage if enemy is below 40% HP.",
    energyCost: 4,
    cooldown: 5,
    classes: ["shadow"],
    type: "ultimate",
    baseDamage: 40,
    heal: 0,
    energyGain: 0,
    effects: [{ type: "execute", duration: 0, value: 40 }],
    icon: "🗡",
    color: "#c084fc",
  },
  singularity: {
    id: "singularity",
    name: "Singularity",
    description: "ULTIMATE: Drain energy, damage, and heal.",
    energyCost: 4,
    cooldown: 5,
    classes: ["mystic"],
    type: "ultimate",
    baseDamage: 30,
    heal: 25,
    energyGain: 2,
    effects: [{ type: "energy_steal", duration: 0, value: 2 }],
    icon: "🌑",
    color: "#f0abfc",
  },
};

export const CLASS_INFO: Record<
  string,
  {
    name: string;
    description: string;
    color: string;
    glow: string;
    maxHp: number;
    maxEnergy: number;
    defaultLoadout: string[];
    icon: string;
  }
> = {
  striker: {
    name: "Striker",
    description: "Glass cannon. High damage, low defense. Master of combos.",
    color: "#ff6b35",
    glow: "rgba(255, 107, 53, 0.4)",
    maxHp: 90,
    maxEnergy: 4,
    defaultLoadout: ["strike", "blitz", "adrenaline", "burst", "nova"],
    icon: "⚔",
  },
  tank: {
    name: "Tank",
    description: "Walking fortress. Absorb hits, control the pace.",
    color: "#4a90d9",
    glow: "rgba(74, 144, 217, 0.4)",
    maxHp: 130,
    maxEnergy: 3,
    defaultLoadout: ["strike", "guard", "fortress", "smash", "titan"],
    icon: "🛡",
  },
  shadow: {
    name: "Shadow",
    description: "Poison and trickery. Outplay enemies with status effects.",
    color: "#a855f7",
    glow: "rgba(168, 85, 247, 0.4)",
    maxHp: 85,
    maxEnergy: 4,
    defaultLoadout: ["strike", "poison", "vanish", "burst", "assassination"],
    icon: "🗡",
  },
  mystic: {
    name: "Mystic",
    description: "Support mage. Heal, drain, and control energy flow.",
    color: "#22d3ee",
    glow: "rgba(34, 211, 238, 0.4)",
    maxHp: 100,
    maxEnergy: 5,
    defaultLoadout: ["strike", "heal", "drain", "recharge", "singularity"],
    icon: "✦",
  },
};

export const BOT_NAMES = [
  "Neon Phantom",
  "Cyber Ronin",
  "Void Runner",
  "Pulse Assassin",
  "Chrome Warden",
  "Glitch Blade",
  "Arc Reactor",
  "Shadow Protocol",
  "Zero Day",
  "Hex Breaker",
];

export function getAbilitiesForClass(fighterClass: string): Ability[] {
  return Object.values(ABILITIES).filter((a) => a.classes.includes(fighterClass));
}

export function getAbility(id: string): Ability | undefined {
  return ABILITIES[id];
}
