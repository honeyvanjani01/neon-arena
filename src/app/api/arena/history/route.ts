import { db } from "@/db";
import { matches } from "@/db/schema";
import { desc, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const playerId = searchParams.get("playerId");

  if (!playerId) {
    return NextResponse.json({ error: "playerId required" }, { status: 400 });
  }

  const pid = parseInt(playerId);
  const history = await db
    .select()
    .from(matches)
    .where(or(eq(matches.player1Id, pid), eq(matches.player2Id, pid)))
    .orderBy(desc(matches.createdAt))
    .limit(20);

  return NextResponse.json({ history });
}
