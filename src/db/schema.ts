import {
  pgTable,
  serial,
  integer,
  text,
  timestamp,
  boolean,
  jsonb,
  varchar,
  pgEnum,
} from "drizzle-orm/pg-core";

export const classEnum = pgEnum("fighter_class", [
  "striker",
  "tank",
  "shadow",
  "mystic",
]);

export const matchStatusEnum = pgEnum("match_status", [
  "waiting",
  "active",
  "finished",
  "abandoned",
]);

export const matchTypeEnum = pgEnum("match_type", [
  "ranked",
  "casual",
  "bot",
  "challenge",
]);

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 40 }).notNull().unique(),
  fighterClass: classEnum("fighter_class").default("striker"),
  level: integer("level").default(1),
  xp: integer("xp").default(0),
  elo: integer("elo").default(1000),
  wins: integer("wins").default(0),
  losses: integer("losses").default(0),
  coins: integer("coins").default(500),
  loadout: jsonb("loadout").$type<string[]>().default(["strike", "guard", "burst"]),
  cosmetics: jsonb("cosmetics").$type<Record<string, string>>().default({}),
  createdAt: timestamp("created_at").defaultNow(),
  lastActive: timestamp("last_active").defaultNow(),
});

export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  matchType: matchTypeEnum("match_type").default("bot"),
  status: matchStatusEnum("status").default("waiting"),
  player1Id: integer("player1_id").notNull().references(() => players.id),
  player2Id: integer("player2_id"),
  player1Hp: integer("player1_hp").default(100),
  player2Hp: integer("player2_hp").default(100),
  player1Energy: integer("player1_energy").default(3),
  player2Energy: integer("player2_energy").default(3),
  player1MaxHp: integer("player1_max_hp").default(100),
  player2MaxHp: integer("player2_max_hp").default(100),
  turn: integer("turn").default(1),
  currentTurnPlayerId: integer("current_turn_player_id"),
  winnerId: integer("winner_id"),
  battleLog: jsonb("battle_log").$type<BattleLogEntry[]>().default([]),
  player1Cooldowns: jsonb("player1_cooldowns")
    .$type<Record<string, number>>()
    .default({}),
  player2Cooldowns: jsonb("player2_cooldowns")
    .$type<Record<string, number>>()
    .default({}),
  player1Effects: jsonb("player1_effects").$type<StatusEffect[]>().default([]),
  player2Effects: jsonb("player2_effects").$type<StatusEffect[]>().default([]),
  player1Class: classEnum("player1_class").default("striker"),
  player2Class: classEnum("player2_class").default("striker"),
  player1Loadout: jsonb("player1_loadout").$type<string[]>().default([]),
  player2Loadout: jsonb("player2_loadout").$type<string[]>().default([]),
  isBotMatch: boolean("is_bot_match").default(true),
  botName: varchar("bot_name", { length: 40 }),
  createdAt: timestamp("created_at").defaultNow(),
  finishedAt: timestamp("finished_at"),
});

export const challenges = pgTable("challenges", {
  id: serial("id").primaryKey(),
  challengerId: integer("challenger_id")
    .notNull()
    .references(() => players.id),
  challengedId: integer("challenged_id")
    .notNull()
    .references(() => players.id),
  status: varchar("status", { length: 20 }).default("pending"),
  matchId: integer("match_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const shopItems = pgTable("shop_items", {
  id: serial("id").primaryKey(),
  itemKey: varchar("item_key", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 30 }).notNull(),
  price: integer("price").notNull(),
  rarity: varchar("rarity", { length: 20 }).default("common"),
  effect: jsonb("effect").$type<Record<string, number>>().default({}),
});

export const playerInventory = pgTable("player_inventory", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id),
  itemKey: varchar("item_key", { length: 50 }).notNull(),
  quantity: integer("quantity").default(1),
  equipped: boolean("equipped").default(false),
});

export type BattleLogEntry = {
  turn: number;
  actor: string;
  action: string;
  ability: string;
  damage?: number;
  heal?: number;
  energy?: number;
  message: string;
  effects?: string[];
};

export type StatusEffect = {
  type: string;
  duration: number;
  value: number;
  source: string;
};
