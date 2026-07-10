import { db } from "@/db";
import { matches, players } from "@/db/schema";
import { BOT_NAMES, CLASS_INFO } from "@/lib/abilities";
import {
  calcCoinReward,
  calcEloChange,
  calcXpReward,
  chooseBotAbility,
  createFighter,
  executeTurn,
  type FighterState,
} from "@/lib/battle";
import { and, desc, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";

function randomBotClass(): string {
  const classes = Object.keys(CLASS_INFO);
  return classes[Math.floor(Math.random() * classes.length)];
}

function fighterFromMatch(
  side: "p1" | "p2",
  match: typeof matches.$inferSelect,
  name: string,
  isBot: boolean
): FighterState {
  if (side === "p1") {
    return {
      id: match.player1Id,
      name,
      fighterClass: match.player1Class ?? "striker",
      hp: match.player1Hp ?? 100,
      maxHp: match.player1MaxHp ?? 100,
      energy: match.player1Energy ?? 3,
      maxEnergy: CLASS_INFO[match.player1Class ?? "striker"]?.maxEnergy ?? 4,
      cooldowns: (match.player1Cooldowns as Record<string, number>) ?? {},
      effects: (match.player1Effects as FighterState["effects"]) ?? [],
      loadout: (match.player1Loadout as string[]) ?? [],
      isBot: false,
    };
  }
  return {
    id: match.player2Id,
    name,
    fighterClass: match.player2Class ?? "striker",
    hp: match.player2Hp ?? 100,
    maxHp: match.player2MaxHp ?? 100,
    energy: match.player2Energy ?? 3,
    maxEnergy: CLASS_INFO[match.player2Class ?? "striker"]?.maxEnergy ?? 4,
    cooldowns: (match.player2Cooldowns as Record<string, number>) ?? {},
    effects: (match.player2Effects as FighterState["effects"]) ?? [],
    loadout: (match.player2Loadout as string[]) ?? [],
    isBot,
  };
}

async function applyRewards(
  winnerId: number | null,
  loserId: number | null,
  turn: number,
  isBot: boolean
) {
  if (!winnerId) return { winnerReward: null, loserReward: null };

  const winnerRows = await db.select().from(players).where(eq(players.id, winnerId)).limit(1);
  const loserRows = loserId
    ? await db.select().from(players).where(eq(players.id, loserId)).limit(1)
    : [];

  const winner = winnerRows[0];
  if (!winner) return { winnerReward: null, loserReward: null };

  const loserElo = loserRows[0]?.elo ?? 1000;
  const eloGain = isBot ? 8 : calcEloChange(winner.elo ?? 1000, loserElo, true);
  const xpGain = calcXpReward(true, turn, (winner.elo ?? 1000) - loserElo);
  const coinGain = calcCoinReward(true, turn);
  const newXp = (winner.xp ?? 0) + xpGain;
  const newLevel = Math.floor(newXp / 100) + 1;

  await db
    .update(players)
    .set({
      wins: (winner.wins ?? 0) + 1,
      elo: Math.max(0, (winner.elo ?? 1000) + eloGain),
      xp: newXp,
      level: newLevel,
      coins: (winner.coins ?? 0) + coinGain,
      lastActive: new Date(),
    })
    .where(eq(players.id, winnerId));

  let loserReward = null;
  if (loserRows[0] && !isBot) {
    const loser = loserRows[0];
    const eloLoss = calcEloChange(loser.elo ?? 1000, winner.elo ?? 1000, false);
    const loserXp = calcXpReward(false, turn, 0);
    const loserCoins = calcCoinReward(false, turn);
    const loserNewXp = (loser.xp ?? 0) + loserXp;
    await db
      .update(players)
      .set({
        losses: (loser.losses ?? 0) + 1,
        elo: Math.max(0, (loser.elo ?? 1000) + eloLoss),
        xp: loserNewXp,
        level: Math.floor(loserNewXp / 100) + 1,
        coins: (loser.coins ?? 0) + loserCoins,
        lastActive: new Date(),
      })
      .where(eq(players.id, loser.id));
    loserReward = { elo: eloLoss, xp: loserXp, coins: loserCoins };
  } else if (loserRows[0] && isBot) {
    // Player lost to bot
  }

  // If player lost to bot, update their loss
  if (isBot && loserId && loserId === winnerId) {
    // no-op
  }

  return {
    winnerReward: { elo: eloGain, xp: xpGain, coins: coinGain, level: newLevel },
    loserReward,
  };
}

async function finishIfPlayerLostToBot(
  matchId: number,
  playerId: number,
  turn: number
) {
  const playerRows = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
  const player = playerRows[0];
  if (!player) return;

  const xpGain = calcXpReward(false, turn, 0);
  const coinGain = calcCoinReward(false, turn);
  const newXp = (player.xp ?? 0) + xpGain;

  await db
    .update(players)
    .set({
      losses: (player.losses ?? 0) + 1,
      elo: Math.max(0, (player.elo ?? 1000) - 5),
      xp: newXp,
      level: Math.floor(newXp / 100) + 1,
      coins: (player.coins ?? 0) + coinGain,
      lastActive: new Date(),
    })
    .where(eq(players.id, playerId));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const matchId = searchParams.get("id");
  const playerId = searchParams.get("playerId");

  if (matchId) {
    const rows = await db
      .select()
      .from(matches)
      .where(eq(matches.id, parseInt(matchId)))
      .limit(1);
    return NextResponse.json({ match: rows[0] ?? null });
  }

  if (playerId) {
    const pid = parseInt(playerId);
    const rows = await db
      .select()
      .from(matches)
      .where(
        and(
          or(eq(matches.player1Id, pid), eq(matches.player2Id, pid)),
          or(eq(matches.status, "active"), eq(matches.status, "waiting"))
        )
      )
      .orderBy(desc(matches.createdAt))
      .limit(1);
    return NextResponse.json({ match: rows[0] ?? null });
  }

  return NextResponse.json({ error: "id or playerId required" }, { status: 400 });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { playerId, mode } = body as { playerId?: number; mode?: string };

  if (!playerId) {
    return NextResponse.json({ error: "playerId required" }, { status: 400 });
  }

  const playerRows = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
  if (playerRows.length === 0) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }
  const player = playerRows[0];
  const pClass = player.fighterClass ?? "striker";
  const pInfo = CLASS_INFO[pClass];
  const pLoadout = (player.loadout as string[]) ?? pInfo.defaultLoadout;

  // Cancel any existing active matches for this player
  await db
    .update(matches)
    .set({ status: "abandoned" })
    .where(
      and(
        or(eq(matches.player1Id, playerId), eq(matches.player2Id, playerId)),
        or(eq(matches.status, "active"), eq(matches.status, "waiting"))
      )
    );

  // For now: bot matches (PvP queue can be added later)
  const botClass = randomBotClass();
  const botInfo = CLASS_INFO[botClass];
  const botName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  const botLoadout = botInfo.defaultLoadout;

  const fighter = createFighter(playerId, player.username, pClass, pLoadout, false);
  const bot = createFighter(null, botName, botClass, botLoadout, true);

  const created = await db
    .insert(matches)
    .values({
      matchType: mode === "ranked" ? "ranked" : "bot",
      status: "active",
      player1Id: playerId,
      player2Id: null,
      player1Hp: fighter.hp,
      player2Hp: bot.hp,
      player1Energy: fighter.energy,
      player2Energy: bot.energy,
      player1MaxHp: fighter.maxHp,
      player2MaxHp: bot.maxHp,
      turn: 1,
      currentTurnPlayerId: playerId,
      battleLog: [
        {
          turn: 0,
          actor: "SYSTEM",
          action: "start",
          ability: "",
          message: `⚔ Battle starts! ${player.username} (${pInfo.name}) vs ${botName} (${botInfo.name})`,
        },
      ],
      player1Cooldowns: {},
      player2Cooldowns: {},
      player1Effects: [],
      player2Effects: [],
      player1Class: pClass as "striker" | "tank" | "shadow" | "mystic",
      player2Class: botClass as "striker" | "tank" | "shadow" | "mystic",
      player1Loadout: pLoadout,
      player2Loadout: botLoadout,
      isBotMatch: true,
      botName,
    })
    .returning();

  return NextResponse.json({ match: created[0] });
}

export async function PATCH(request: Request) {
  const body = await request.json();
  const { matchId, playerId, abilityId } = body as {
    matchId?: number;
    playerId?: number;
    abilityId?: string;
  };

  if (!matchId || !playerId || !abilityId) {
    return NextResponse.json({ error: "matchId, playerId, abilityId required" }, { status: 400 });
  }

  const matchRows = await db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
  if (matchRows.length === 0) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const match = matchRows[0];
  if (match.status !== "active") {
    return NextResponse.json({ error: "Match is not active", match }, { status: 400 });
  }

  if (match.player1Id !== playerId) {
    return NextResponse.json({ error: "Not your match" }, { status: 403 });
  }

  if (match.currentTurnPlayerId !== playerId) {
    return NextResponse.json({ error: "Not your turn" }, { status: 400 });
  }

  const playerRows = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
  const playerName = playerRows[0]?.username ?? "Player";
  const botName = match.botName ?? "Bot";

  let p1 = fighterFromMatch("p1", match, playerName, false);
  let p2 = fighterFromMatch("p2", match, botName, true);
  const log = [...((match.battleLog as FighterState extends never ? never : typeof match.battleLog) ?? [])] as ReturnType<
    typeof executeTurn
  >["log"][];

  // Actually cast properly
  const battleLog = [...((match.battleLog as any[]) ?? [])];

  // Player turn
  const playerResult = executeTurn(abilityId, p1, p2, match.turn ?? 1);
  p1 = playerResult.attacker;
  p2 = playerResult.defender;
  battleLog.push(playerResult.log);

  if (playerResult.gameOver) {
    const winnerId = playerResult.winnerId;
    const rewards =
      winnerId === playerId
        ? await applyRewards(playerId, null, match.turn ?? 1, true)
        : null;

    if (winnerId !== playerId) {
      await finishIfPlayerLostToBot(matchId, playerId, match.turn ?? 1);
    }

    const finished = await db
      .update(matches)
      .set({
        status: "finished",
        player1Hp: p1.hp,
        player2Hp: p2.hp,
        player1Energy: p1.energy,
        player2Energy: p2.energy,
        player1Cooldowns: p1.cooldowns,
        player2Cooldowns: p2.cooldowns,
        player1Effects: p1.effects,
        player2Effects: p2.effects,
        battleLog,
        winnerId: winnerId,
        finishedAt: new Date(),
        currentTurnPlayerId: null,
      })
      .where(eq(matches.id, matchId))
      .returning();

    return NextResponse.json({
      match: finished[0],
      rewards:
        winnerId === playerId
          ? rewards?.winnerReward
          : { elo: -5, xp: calcXpReward(false, match.turn ?? 1, 0), coins: calcCoinReward(false, match.turn ?? 1) },
    });
  }

  // Bot turn
  const botAbility = chooseBotAbility(p2, p1);
  const botResult = executeTurn(botAbility, p2, p1, (match.turn ?? 1) + 0);
  // After bot acts, bot is attacker, player is defender
  p2 = botResult.attacker;
  p1 = botResult.defender;
  battleLog.push(botResult.log);

  if (botResult.gameOver) {
    const winnerId = botResult.winnerId === p2.id ? null : playerId;
    // botResult.winnerId is p2.id (null) if bot wins, or p1.id if player wins somehow
    const playerWon = p2.hp <= 0 && p1.hp > 0;
    const actualWinner = playerWon ? playerId : null;

    if (playerWon) {
      await applyRewards(playerId, null, match.turn ?? 1, true);
    } else {
      await finishIfPlayerLostToBot(matchId, playerId, match.turn ?? 1);
    }

    const finished = await db
      .update(matches)
      .set({
        status: "finished",
        player1Hp: p1.hp,
        player2Hp: p2.hp,
        player1Energy: p1.energy,
        player2Energy: p2.energy,
        player1Cooldowns: p1.cooldowns,
        player2Cooldowns: p2.cooldowns,
        player1Effects: p1.effects,
        player2Effects: p2.effects,
        battleLog,
        winnerId: actualWinner,
        finishedAt: new Date(),
        currentTurnPlayerId: null,
        turn: (match.turn ?? 1) + 1,
      })
      .where(eq(matches.id, matchId))
      .returning();

    return NextResponse.json({
      match: finished[0],
      rewards: playerWon
        ? {
            elo: 8,
            xp: calcXpReward(true, match.turn ?? 1, 0),
            coins: calcCoinReward(true, match.turn ?? 1),
          }
        : {
            elo: -5,
            xp: calcXpReward(false, match.turn ?? 1, 0),
            coins: calcCoinReward(false, match.turn ?? 1),
          },
    });
  }

  // Continue match
  const updated = await db
    .update(matches)
    .set({
      player1Hp: p1.hp,
      player2Hp: p2.hp,
      player1Energy: p1.energy,
      player2Energy: p2.energy,
      player1Cooldowns: p1.cooldowns,
      player2Cooldowns: p2.cooldowns,
      player1Effects: p1.effects,
      player2Effects: p2.effects,
      battleLog,
      turn: (match.turn ?? 1) + 1,
      currentTurnPlayerId: playerId,
    })
    .where(eq(matches.id, matchId))
    .returning();

  return NextResponse.json({ match: updated[0], rewards: null });
}
