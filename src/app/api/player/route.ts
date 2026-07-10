import { db } from "@/db";
import { players } from "@/db/schema";
import { CLASS_INFO } from "@/lib/abilities";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const username = searchParams.get("username");
  const id = searchParams.get("id");

  if (id) {
    const rows = await db
      .select()
      .from(players)
      .where(eq(players.id, parseInt(id)))
      .limit(1);
    return NextResponse.json({ player: rows[0] ?? null });
  }

  if (!username) {
    return NextResponse.json({ error: "username or id required" }, { status: 400 });
  }

  const rows = await db
    .select()
    .from(players)
    .where(eq(players.username, username))
    .limit(1);

  return NextResponse.json({ player: rows[0] ?? null });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { username, fighterClass } = body as {
    username?: string;
    fighterClass?: string;
  };

  if (!username || username.trim().length < 2) {
    return NextResponse.json({ error: "Username must be at least 2 characters" }, { status: 400 });
  }

  const clean = username.trim().slice(0, 40);
  const cls = fighterClass && CLASS_INFO[fighterClass] ? fighterClass : "striker";
  const info = CLASS_INFO[cls];

  const existing = await db
    .select()
    .from(players)
    .where(eq(players.username, clean))
    .limit(1);

  if (existing.length > 0) {
    // Login existing
    const player = existing[0];
    if (fighterClass && CLASS_INFO[fighterClass] && fighterClass !== player.fighterClass) {
      const updated = await db
        .update(players)
        .set({
          fighterClass: fighterClass as "striker" | "tank" | "shadow" | "mystic",
          loadout: CLASS_INFO[fighterClass].defaultLoadout,
          lastActive: new Date(),
        })
        .where(eq(players.id, player.id))
        .returning();
      return NextResponse.json({ player: updated[0], created: false });
    }

    await db
      .update(players)
      .set({ lastActive: new Date() })
      .where(eq(players.id, player.id));

    return NextResponse.json({ player, created: false });
  }

  const created = await db
    .insert(players)
    .values({
      username: clean,
      fighterClass: cls as "striker" | "tank" | "shadow" | "mystic",
      loadout: info.defaultLoadout,
      coins: 500,
      elo: 1000,
    })
    .returning();

  return NextResponse.json({ player: created[0], created: true });
}

export async function PATCH(request: Request) {
  const body = await request.json();
  const { playerId, loadout, fighterClass } = body as {
    playerId?: number;
    loadout?: string[];
    fighterClass?: string;
  };

  if (!playerId) {
    return NextResponse.json({ error: "playerId required" }, { status: 400 });
  }

  const updates: Record<string, unknown> = { lastActive: new Date() };

  if (loadout && Array.isArray(loadout) && loadout.length > 0) {
    updates.loadout = loadout.slice(0, 5);
  }

  if (fighterClass && CLASS_INFO[fighterClass]) {
    updates.fighterClass = fighterClass;
    if (!loadout) {
      updates.loadout = CLASS_INFO[fighterClass].defaultLoadout;
    }
  }

  const updated = await db
    .update(players)
    .set(updates)
    .where(eq(players.id, playerId))
    .returning();

  if (updated.length === 0) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  return NextResponse.json({ player: updated[0] });
}
