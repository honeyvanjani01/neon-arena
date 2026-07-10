"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Swords,
  Trophy,
  Zap,
  Coins,
  History,
  Play,
  Shield,
  Sparkles,
  Target,
  Skull,
} from "lucide-react";
import { CLASS_INFO, getAbilitiesForClass, getAbility, type Ability } from "@/lib/abilities";
import BattleArena, { type MatchData } from "@/components/BattleArena";

type Player = {
  id: number;
  username: string;
  fighterClass: string;
  level: number;
  xp: number;
  elo: number;
  wins: number;
  losses: number;
  coins: number;
  loadout: string[];
};

type LeaderboardEntry = {
  id: number;
  username: string;
  fighterClass: string;
  level: number;
  elo: number;
  wins: number;
  losses: number;
};

type HistoryEntry = {
  id: number;
  status: string;
  winnerId: number | null;
  botName: string | null;
  player1Class: string;
  player2Class: string;
  turn: number;
  isBotMatch: boolean;
  createdAt: string;
};

type View = "login" | "class" | "hub" | "battle" | "loadout" | "leaderboard" | "history";

const CLASS_ORDER = ["striker", "tank", "shadow", "mystic"] as const;

function resolveAbility(id: string, fighterClass: string): Ability | undefined {
  return (
    getAbility(id) ??
    getAbilitiesForClass(fighterClass).find((a) => a.id === id)
  );
}

export default function Home() {
  const [view, setView] = useState<View>("login");
  const [username, setUsername] = useState("");
  const [player, setPlayer] = useState<Player | null>(null);
  const [match, setMatch] = useState<MatchData | null>(null);
  const [rewards, setRewards] = useState<{
    elo: number;
    xp: number;
    coins: number;
    level?: number;
  } | null>(null);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selectedLoadout, setSelectedLoadout] = useState<string[]>([]);

  // Restore session
  useEffect(() => {
    const saved = localStorage.getItem("neon_arena_user");
    if (saved) {
      try {
        const { username: u } = JSON.parse(saved);
        if (u) login(u, true);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const login = async (name: string, silent = false, fighterClass?: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/player", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: name, fighterClass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        return;
      }
      setPlayer(data.player);
      setSelectedLoadout(data.player.loadout || []);
      localStorage.setItem("neon_arena_user", JSON.stringify({ username: data.player.username }));
      if (data.created && !fighterClass) {
        setView("class");
      } else {
        setView("hub");
      }
    } catch {
      if (!silent) setError("Connection failed");
    } finally {
      setLoading(false);
    }
  };

  const refreshPlayer = useCallback(async () => {
    if (!player) return;
    const res = await fetch(`/api/player?id=${player.id}`);
    const data = await res.json();
    if (data.player) {
      setPlayer(data.player);
      setSelectedLoadout(data.player.loadout || []);
    }
  }, [player]);

  const selectClass = async (cls: string) => {
    if (!player && !username) return;
    const name = player?.username || username;
    await login(name, false, cls);
  };

  const startMatch = async () => {
    if (!player) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/arena/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: player.id, mode: "bot" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start match");
        return;
      }
      setMatch(data.match);
      setRewards(null);
      setView("battle");
    } catch {
      setError("Failed to start battle");
    } finally {
      setLoading(false);
    }
  };

  const doAction = async (abilityId: string) => {
    if (!player || !match || acting) return;
    setActing(true);
    try {
      const res = await fetch("/api/arena/match", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: match.id,
          playerId: player.id,
          abilityId,
        }),
      });
      const data = await res.json();
      if (data.match) {
        setMatch(data.match);
        if (data.rewards) setRewards(data.rewards);
      }
      if (data.error) setError(data.error);
    } catch {
      setError("Action failed");
    } finally {
      setActing(false);
    }
  };

  const exitBattle = async () => {
    setMatch(null);
    setRewards(null);
    setView("hub");
    await refreshPlayer();
  };

  const saveLoadout = async () => {
    if (!player || selectedLoadout.length === 0) return;
    setLoading(true);
    try {
      const res = await fetch("/api/player", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: player.id, loadout: selectedLoadout }),
      });
      const data = await res.json();
      if (data.player) {
        setPlayer(data.player);
        setView("hub");
      }
    } finally {
      setLoading(false);
    }
  };

  const loadLeaderboard = async () => {
    const res = await fetch("/api/arena/leaderboard");
    const data = await res.json();
    setLeaderboard(data.leaderboard || []);
    setView("leaderboard");
  };

  const loadHistory = async () => {
    if (!player) return;
    const res = await fetch(`/api/arena/history?playerId=${player.id}`);
    const data = await res.json();
    setHistory(data.history || []);
    setView("history");
  };

  const toggleLoadoutAbility = (id: string) => {
    setSelectedLoadout((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  // ─── LOGIN ───
  if (view === "login") {
    return (
      <div className="min-h-screen grid-floor flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-hot/10 border border-hot/40 mb-4 animate-neon-pulse">
              <Swords className="w-10 h-10 text-hot" />
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter">
              <span className="text-neon">NEON</span>{" "}
              <span className="text-hot">ARENA</span>
            </h1>
            <p className="text-gray-500 mt-2 text-sm">
              Turn-based cyberpunk combat. Pick a class. Climb the ladder.
            </p>
          </div>

          <div className="glass-panel neon-border rounded-2xl p-6 space-y-4">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && username.trim() && login(username.trim())}
              placeholder="Enter callsign..."
              maxLength={40}
              className="w-full bg-void border border-white/10 rounded-xl px-4 py-3 text-center text-lg focus:outline-none focus:border-neon/50 font-bold tracking-wide"
            />
            {error && <p className="text-hot text-sm text-center">{error}</p>}
            <button
              onClick={() => username.trim() && login(username.trim())}
              disabled={loading || !username.trim()}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-neon to-hot text-void font-black text-sm tracking-widest hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {loading ? "CONNECTING..." : "ENTER THE ARENA"}
            </button>
            <div className="grid grid-cols-3 gap-2 pt-2 text-center text-[10px] uppercase tracking-wider text-gray-600">
              <div>
                <Swords className="w-4 h-4 mx-auto mb-1 text-striker" /> 4 Classes
              </div>
              <div>
                <Zap className="w-4 h-4 mx-auto mb-1 text-volt" /> 15+ Abilities
              </div>
              <div>
                <Trophy className="w-4 h-4 mx-auto mb-1 text-neon" /> Ranked Ladder
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─── CLASS SELECT ───
  if (view === "class") {
    return (
      <div className="min-h-screen grid-floor px-4 py-10">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-black text-neon tracking-tight">CHOOSE YOUR CLASS</h2>
            <p className="text-gray-500 mt-2">Each class has unique abilities, HP, and energy.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CLASS_ORDER.map((key) => {
              const c = CLASS_INFO[key];
              return (
                <motion.button
                  key={key}
                  whileHover={{ y: -4, scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => selectClass(key)}
                  className="glass-panel rounded-2xl p-5 text-left border transition-all"
                  style={{
                    borderColor: `${c.color}44`,
                    boxShadow: `0 0 30px ${c.glow}`,
                  }}
                >
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center text-3xl mb-4 border"
                    style={{ borderColor: `${c.color}55`, background: `${c.color}18` }}
                  >
                    {c.icon}
                  </div>
                  <h3 className="text-xl font-black" style={{ color: c.color }}>
                    {c.name}
                  </h3>
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed">{c.description}</p>
                  <div className="flex gap-3 mt-4 text-[11px] font-mono text-gray-500">
                    <span>HP {c.maxHp}</span>
                    <span>NRG {c.maxEnergy}</span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ─── BATTLE ───
  if (view === "battle" && match && player) {
    return (
      <BattleArena
        match={match}
        player={player}
        onAction={doAction}
        onExit={exitBattle}
        rewards={rewards}
        acting={acting}
      />
    );
  }

  if (!player) return null;

  const classInfo = CLASS_INFO[player.fighterClass] ?? CLASS_INFO.striker;
  const winRate =
    (player.wins ?? 0) + (player.losses ?? 0) > 0
      ? Math.round(((player.wins ?? 0) / ((player.wins ?? 0) + (player.losses ?? 0))) * 100)
      : 0;
  const xpInLevel = (player.xp ?? 0) % 100;

  // ─── HUB ───
  if (view === "hub") {
    return (
      <div className="min-h-screen grid-floor">
        <header className="border-b border-white/5 bg-void/80 backdrop-blur-md sticky top-0 z-30">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Swords className="w-5 h-5 text-hot" />
              <span className="font-black tracking-tight">
                <span className="text-neon">NEON</span> <span className="text-hot">ARENA</span>
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-volt flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" /> {player.coins}
              </span>
              <span className="text-neon">ELO {player.elo}</span>
              <span className="text-gray-400">LV {player.level}</span>
            </div>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
          {/* Profile card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-panel neon-border rounded-2xl p-6 relative overflow-hidden"
          >
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 10% 0%, ${classInfo.color}, transparent 50%)`,
              }}
            />
            <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl border shrink-0"
                style={{
                  borderColor: `${classInfo.color}55`,
                  background: `${classInfo.color}15`,
                  boxShadow: `0 0 28px ${classInfo.glow}`,
                }}
              >
                {classInfo.icon}
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-black">{player.username}</h2>
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-full border"
                    style={{ color: classInfo.color, borderColor: `${classInfo.color}55` }}
                  >
                    {classInfo.name}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 mt-2 text-sm text-gray-400 font-mono">
                  <span>
                    {player.wins}W / {player.losses}L ({winRate}%)
                  </span>
                  <span className="text-neon">ELO {player.elo}</span>
                  <span className="text-volt">💰 {player.coins}</span>
                </div>
                <div className="mt-3 max-w-xs">
                  <div className="flex justify-between text-[10px] text-gray-500 mb-1">
                    <span>Level {player.level}</span>
                    <span>{xpInLevel}/100 XP</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-void border border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-neon to-purple"
                      style={{ width: `${xpInLevel}%` }}
                    />
                  </div>
                </div>
              </div>
              <button
                onClick={startMatch}
                disabled={loading}
                className="shrink-0 px-8 py-4 rounded-2xl bg-gradient-to-r from-hot to-striker text-white font-black text-sm tracking-widest flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 shadow-[0_0_30px_rgba(255,45,106,0.3)]"
              >
                <Play className="w-5 h-5" fill="currentColor" />
                {loading ? "MATCHING..." : "FIGHT"}
              </button>
            </div>
            {error && <p className="text-hot text-sm mt-3 relative">{error}</p>}
          </motion.div>

          {/* Quick actions */}
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              {
                label: "Loadout",
                desc: "Configure abilities",
                icon: Target,
                color: "text-neon",
                action: () => {
                  setSelectedLoadout(player.loadout || classInfo.defaultLoadout);
                  setView("loadout");
                },
              },
              {
                label: "Leaderboard",
                desc: "Top fighters",
                icon: Trophy,
                color: "text-volt",
                action: loadLeaderboard,
              },
              {
                label: "History",
                desc: "Past battles",
                icon: History,
                color: "text-purple",
                action: loadHistory,
              },
            ].map((item) => (
              <button
                key={item.label}
                onClick={item.action}
                className="glass-panel neon-border rounded-xl p-4 text-left hover:border-neon/40 transition-colors group"
              >
                <item.icon className={`w-5 h-5 ${item.color} mb-2 group-hover:scale-110 transition-transform`} />
                <div className="font-bold text-sm">{item.label}</div>
                <div className="text-xs text-gray-500">{item.desc}</div>
              </button>
            ))}
          </div>

          {/* Class switch */}
          <div className="glass-panel neon-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-purple" />
              <h3 className="font-bold text-sm tracking-wider text-purple">SWITCH CLASS</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {CLASS_ORDER.map((key) => {
                const c = CLASS_INFO[key];
                const active = player.fighterClass === key;
                return (
                  <button
                    key={key}
                    onClick={() => !active && selectClass(key)}
                    className={`rounded-xl p-3 border text-left transition-all ${
                      active ? "opacity-100" : "opacity-60 hover:opacity-100"
                    }`}
                    style={{
                      borderColor: active ? c.color : "rgba(255,255,255,0.08)",
                      background: active ? `${c.color}18` : "transparent",
                    }}
                  >
                    <div className="text-lg">{c.icon}</div>
                    <div className="text-sm font-bold" style={{ color: c.color }}>
                      {c.name}
                    </div>
                    {active && <div className="text-[10px] text-gray-500 mt-0.5">ACTIVE</div>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ability preview */}
          <div className="glass-panel neon-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-volt" />
              <h3 className="font-bold text-sm tracking-wider text-volt">YOUR LOADOUT</h3>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(player.loadout || classInfo.defaultLoadout).map((id) => {
                const ab = resolveAbility(id, player.fighterClass);
                if (!ab) return null;
                return (
                  <div
                    key={id}
                    className="rounded-xl border p-3"
                    style={{ borderColor: `${ab.color}33`, background: `${ab.color}08` }}
                  >
                    <div className="flex items-center gap-2">
                      <span>{ab.icon}</span>
                      <span className="font-bold text-sm" style={{ color: ab.color }}>
                        {ab.name}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{ab.description}</p>
                    <div className="flex gap-2 mt-2 text-[10px] font-mono text-gray-500">
                      <span>⚡{ab.energyCost}</span>
                      {ab.baseDamage > 0 && <span>⚔{ab.baseDamage}</span>}
                      {ab.heal > 0 && <span>♥{ab.heal}</span>}
                      {ab.cooldown > 0 && <span>CD{ab.cooldown}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ─── LOADOUT ───
  if (view === "loadout") {
    const available = getAbilitiesForClass(player.fighterClass);
    return (
      <div className="min-h-screen grid-floor px-4 py-8">
        <div className="max-w-3xl mx-auto space-y-4">
          <button
            onClick={() => setView("hub")}
            className="text-sm text-gray-400 hover:text-neon"
          >
            ← Back
          </button>
          <h2 className="text-2xl font-black text-neon">CONFIGURE LOADOUT</h2>
          <p className="text-sm text-gray-500">
            Select up to 5 abilities for battle. Selected: {selectedLoadout.length}/5
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {available.map((ab) => {
              const selected = selectedLoadout.includes(ab.id);
              return (
                <button
                  key={ab.id}
                  onClick={() => toggleLoadoutAbility(ab.id)}
                  className="text-left rounded-xl border p-3 transition-all"
                  style={{
                    borderColor: selected ? ab.color : "rgba(255,255,255,0.08)",
                    background: selected ? `${ab.color}18` : "rgba(255,255,255,0.02)",
                    boxShadow: selected ? `0 0 16px ${ab.color}22` : "none",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{ab.icon}</span>
                      <span className="font-bold text-sm" style={{ color: ab.color }}>
                        {ab.name}
                      </span>
                    </div>
                    {selected && (
                      <span className="text-[10px] font-bold text-acid">EQUIPPED</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{ab.description}</p>
                  <div className="flex gap-2 mt-2 text-[10px] font-mono text-gray-500">
                    <span>⚡{ab.energyCost}</span>
                    {ab.baseDamage > 0 && <span>⚔{ab.baseDamage}</span>}
                    {ab.heal > 0 && <span>♥{ab.heal}</span>}
                    <span className="uppercase">{ab.type}</span>
                  </div>
                </button>
              );
            })}
          </div>
          <button
            onClick={saveLoadout}
            disabled={loading || selectedLoadout.length === 0}
            className="w-full py-3 rounded-xl bg-neon text-void font-black hover:bg-neon-dim disabled:opacity-40"
          >
            SAVE LOADOUT
          </button>
        </div>
      </div>
    );
  }

  // ─── LEADERBOARD ───
  if (view === "leaderboard") {
    return (
      <div className="min-h-screen grid-floor px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-4">
          <button onClick={() => setView("hub")} className="text-sm text-gray-400 hover:text-neon">
            ← Back
          </button>
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-volt" />
            <h2 className="text-2xl font-black text-volt">LEADERBOARD</h2>
          </div>
          <div className="space-y-2">
            {leaderboard.length === 0 && (
              <p className="text-gray-500 text-sm text-center py-8">No fighters ranked yet.</p>
            )}
            {leaderboard.map((entry, i) => {
              const c = CLASS_INFO[entry.fighterClass] ?? CLASS_INFO.striker;
              const isYou = entry.id === player.id;
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className={`glass-panel rounded-xl p-3 flex items-center gap-3 border ${
                    isYou ? "border-neon/40" : "border-white/5"
                  }`}
                >
                  <span
                    className={`w-8 text-center font-black ${
                      i === 0
                        ? "text-volt"
                        : i === 1
                        ? "text-gray-300"
                        : i === 2
                        ? "text-striker"
                        : "text-gray-600"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="text-xl">{c.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm truncate">
                      {entry.username} {isYou && <span className="text-neon text-xs">(YOU)</span>}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {c.name} · LV {entry.level} · {entry.wins}W/{entry.losses}L
                    </div>
                  </div>
                  <span className="font-mono text-neon font-bold">{entry.elo}</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ─── HISTORY ───
  if (view === "history") {
    return (
      <div className="min-h-screen grid-floor px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-4">
          <button onClick={() => setView("hub")} className="text-sm text-gray-400 hover:text-neon">
            ← Back
          </button>
          <div className="flex items-center gap-2">
            <History className="w-6 h-6 text-purple" />
            <h2 className="text-2xl font-black text-purple">BATTLE HISTORY</h2>
          </div>
          <div className="space-y-2">
            {history.length === 0 && (
              <p className="text-gray-500 text-sm text-center py-8">No battles yet. Go fight!</p>
            )}
            {history.map((h) => {
              const won = h.winnerId === player.id;
              const finished = h.status === "finished";
              return (
                <div
                  key={h.id}
                  className={`glass-panel rounded-xl p-3 border flex items-center gap-3 ${
                    finished
                      ? won
                        ? "border-acid/20"
                        : "border-hot/20"
                      : "border-white/5"
                  }`}
                >
                  {finished ? (
                    won ? (
                      <Sparkles className="w-5 h-5 text-acid shrink-0" />
                    ) : (
                      <Skull className="w-5 h-5 text-hot shrink-0" />
                    )
                  ) : (
                    <Shield className="w-5 h-5 text-gray-500 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold">
                      vs {h.botName ?? "Rival"}{" "}
                      <span className="text-gray-500 font-normal">
                        ({CLASS_INFO[h.player2Class]?.name ?? "Unknown"})
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {finished ? (won ? "Victory" : "Defeat") : h.status} · {h.turn} turns
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      finished ? (won ? "text-acid" : "text-hot") : "text-gray-500"
                    }`}
                  >
                    {finished ? (won ? "WIN" : "LOSS") : h.status.toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
