import { db } from "@/db";
import { players } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  const leaderboard = await db
    .select({
      id: players.id,
      username: players.username,
      fighterClass: players.fighterClass,
      level: players.level,
      elo: players.elo,
      wins: players.wins,
      losses: players.losses,
      xp: players.xp,
    })
    .from(players)
    .orderBy(desc(players.elo), desc(players.wins))
    .limit(50);

  return NextResponse.json({ leaderboard });
}
