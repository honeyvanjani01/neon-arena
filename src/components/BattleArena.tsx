"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CLASS_INFO, getAbility, type Ability } from "@/lib/abilities";
import type { StatusEffect, BattleLogEntry } from "@/db/schema";
import { Swords, Zap, Flame, ChevronLeft } from "lucide-react";

export type MatchData = {
  id: number;
  status: string;
  player1Id: number;
  player2Id: number | null;
  player1Hp: number;
  player2Hp: number;
  player1Energy: number;
  player2Energy: number;
  player1MaxHp: number;
  player2MaxHp: number;
  turn: number;
  currentTurnPlayerId: number | null;
  winnerId: number | null;
  battleLog: BattleLogEntry[];
  player1Cooldowns: Record<string, number>;
  player2Cooldowns: Record<string, number>;
  player1Effects: StatusEffect[];
  player2Effects: StatusEffect[];
  player1Class: string;
  player2Class: string;
  player1Loadout: string[];
  player2Loadout: string[];
  isBotMatch: boolean;
  botName: string | null;
};

type Player = {
  id: number;
  username: string;
  fighterClass: string;
};

type Reward = {
  elo: number;
  xp: number;
  coins: number;
  level?: number;
} | null;

const EFFECT_ICONS: Record<string, { icon: string; color: string }> = {
  poison: { icon: "☠", color: "text-purple" },
  burn: { icon: "🔥", color: "text-hot" },
  shield: { icon: "🛡", color: "text-neon" },
  stun: { icon: "💫", color: "text-volt" },
  dodge: { icon: "👻", color: "text-shadow" },
  power_up: { icon: "💪", color: "text-striker" },
  reflect: { icon: "↩", color: "text-tank" },
};

function HpBar({
  hp,
  maxHp,
  color,
  shake,
}: {
  hp: number;
  maxHp: number;
  color: string;
  shake?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return (
    <div className={`w-full ${shake ? "animate-hp-shake" : ""}`}>
      <div className="flex justify-between text-xs mb-1 font-mono">
        <span className="text-gray-400">HP</span>
        <span className="font-bold" style={{ color }}>
          {hp}/{maxHp}
        </span>
      </div>
      <div className="h-3 rounded-full bg-void overflow-hidden border border-white/10">
        <motion.div
          className="h-full rounded-full"
          style={{
            background: `linear-gradient(90deg, ${color}, ${color}aa)`,
            boxShadow: `0 0 12px ${color}66`,
          }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
    </div>
  );
}

function EnergyPips({ energy, max }: { energy: number; max: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <Zap className="w-3.5 h-3.5 text-volt" />
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          className={`w-3 h-3 rounded-sm border ${
            i < energy
              ? "bg-volt border-volt shadow-[0_0_8px_rgba(255,229,102,0.5)]"
              : "bg-void border-white/15"
          }`}
        />
      ))}
    </div>
  );
}

function FighterCard({
  name,
  fighterClass,
  hp,
  maxHp,
  energy,
  maxEnergy,
  effects,
  isPlayer,
  damaged,
}: {
  name: string;
  fighterClass: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  effects: StatusEffect[];
  isPlayer: boolean;
  damaged?: boolean;
}) {
  const info = CLASS_INFO[fighterClass] ?? CLASS_INFO.striker;
  return (
    <motion.div
      className={`glass-panel neon-border rounded-2xl p-4 relative overflow-hidden ${
        damaged ? "animate-damage-flash" : ""
      }`}
      animate={damaged ? { x: [0, -6, 6, -3, 0] } : {}}
      transition={{ duration: 0.35 }}
    >
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          background: `radial-gradient(circle at ${isPlayer ? "20%" : "80%"} 0%, ${info.color}, transparent 55%)`,
        }}
      />
      <div className="relative space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-gray-500">
              {isPlayer ? "YOU" : "OPPONENT"}
            </div>
            <div className="text-lg font-bold tracking-wide">{name}</div>
            <div className="text-sm font-semibold" style={{ color: info.color }}>
              {info.icon} {info.name}
            </div>
          </div>
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl border"
            style={{
              borderColor: `${info.color}55`,
              background: `${info.color}15`,
              boxShadow: `0 0 20px ${info.glow}`,
            }}
          >
            {info.icon}
          </div>
        </div>

        <HpBar hp={hp} maxHp={maxHp} color={info.color} shake={damaged} />
        <EnergyPips energy={energy} max={maxEnergy} />

        {effects.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {effects.map((e, i) => {
              const meta = EFFECT_ICONS[e.type] ?? { icon: "•", color: "text-gray-400" };
              return (
                <span
                  key={`${e.type}-${i}`}
                  className={`text-xs px-2 py-0.5 rounded-full bg-void border border-white/10 ${meta.color}`}
                >
                  {meta.icon} {e.type} ({e.duration})
                </span>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function AbilityButton({
  ability,
  energy,
  cooldown,
  disabled,
  onClick,
}: {
  ability: Ability;
  energy: number;
  cooldown: number;
  disabled: boolean;
  onClick: () => void;
}) {
  const canUse = !disabled && energy >= ability.energyCost && cooldown <= 0;
  return (
    <button
      onClick={onClick}
      disabled={!canUse}
      className="ability-btn group relative text-left rounded-xl border p-3 transition-all hover:scale-[1.02] active:scale-[0.98]"
      style={{
        borderColor: canUse ? `${ability.color}66` : "rgba(255,255,255,0.08)",
        background: canUse ? `${ability.color}12` : "rgba(255,255,255,0.03)",
        boxShadow: canUse ? `0 0 16px ${ability.color}22` : "none",
      }}
    >
      <div className="flex items-start gap-2">
        <span className="text-xl leading-none">{ability.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sm truncate" style={{ color: ability.color }}>
              {ability.name}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-gray-500">
              {ability.type}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{ability.description}</p>
          <div className="flex items-center gap-3 mt-2 text-[11px] font-mono text-gray-400">
            <span className="text-volt">⚡{ability.energyCost}</span>
            {ability.baseDamage > 0 && <span className="text-hot">⚔{ability.baseDamage}</span>}
            {ability.heal > 0 && <span className="text-acid">♥{ability.heal}</span>}
            {cooldown > 0 && <span className="text-purple">CD {cooldown}</span>}
          </div>
        </div>
      </div>
    </button>
  );
}

export default function BattleArena({
  match,
  player,
  onAction,
  onExit,
  rewards,
  acting,
}: {
  match: MatchData;
  player: Player;
  onAction: (abilityId: string) => void;
  onExit: () => void;
  rewards: Reward;
  acting: boolean;
}) {
  const logRef = useRef<HTMLDivElement>(null);
  const [lastHp, setLastHp] = useState({ p1: match.player1Hp, p2: match.player2Hp });
  const [shakeP1, setShakeP1] = useState(false);
  const [shakeP2, setShakeP2] = useState(false);
  const [floatDmg, setFloatDmg] = useState<{ side: "p1" | "p2"; value: number; id: number }[]>([]);

  const p1MaxEnergy = CLASS_INFO[match.player1Class]?.maxEnergy ?? 4;
  const p2MaxEnergy = CLASS_INFO[match.player2Class]?.maxEnergy ?? 4;
  const loadout = match.player1Loadout?.length
    ? match.player1Loadout
    : CLASS_INFO[match.player1Class]?.defaultLoadout ?? ["strike", "guard", "burst"];

  const isFinished = match.status === "finished";
  const playerWon = match.winnerId === player.id;
  const yourTurn = !isFinished && match.currentTurnPlayerId === player.id && !acting;

  useEffect(() => {
    if (match.player1Hp < lastHp.p1) {
      const dmg = lastHp.p1 - match.player1Hp;
      setShakeP1(true);
      setFloatDmg((prev) => [...prev, { side: "p1", value: dmg, id: Date.now() }]);
      setTimeout(() => setShakeP1(false), 400);
    }
    if (match.player2Hp < lastHp.p2) {
      const dmg = lastHp.p2 - match.player2Hp;
      setShakeP2(true);
      setFloatDmg((prev) => [...prev, { side: "p2", value: dmg, id: Date.now() + 1 }]);
      setTimeout(() => setShakeP2(false), 400);
    }
    setLastHp({ p1: match.player1Hp, p2: match.player2Hp });
  }, [match.player1Hp, match.player2Hp]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [match.battleLog?.length]);

  const abilities = useMemo(
    () =>
      loadout
        .map((id) => getAbility(id))
        .filter((a): a is Ability => Boolean(a)),
    [loadout]
  );

  return (
    <div className="min-h-screen grid-floor px-3 py-4 md:px-6">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={onExit}
            className="flex items-center gap-1 text-sm text-gray-400 hover:text-neon transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Exit
          </button>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1 rounded-full border border-neon/30 bg-neon/10 text-neon text-xs font-mono">
              TURN {match.turn}
            </div>
            <div
              className={`px-3 py-1 rounded-full border text-xs font-bold ${
                isFinished
                  ? playerWon
                    ? "border-acid/40 text-acid bg-acid/10"
                    : "border-hot/40 text-hot bg-hot/10"
                  : yourTurn
                  ? "border-neon/40 text-neon bg-neon/10 animate-neon-pulse"
                  : "border-white/10 text-gray-400"
              }`}
            >
              {isFinished ? (playerWon ? "VICTORY" : "DEFEAT") : yourTurn ? "YOUR TURN" : "RESOLVING..."}
            </div>
          </div>
        </div>

        {/* Fighters */}
        <div className="grid md:grid-cols-2 gap-4 relative">
          <div className="relative">
            <FighterCard
              name={player.username}
              fighterClass={match.player1Class}
              hp={match.player1Hp}
              maxHp={match.player1MaxHp}
              energy={match.player1Energy}
              maxEnergy={p1MaxEnergy}
              effects={match.player1Effects ?? []}
              isPlayer
              damaged={shakeP1}
            />
            <AnimatePresence>
              {floatDmg
                .filter((d) => d.side === "p1")
                .map((d) => (
                  <motion.div
                    key={d.id}
                    initial={{ opacity: 1, y: 0 }}
                    animate={{ opacity: 0, y: -40 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.9 }}
                    className="absolute top-8 right-8 text-hot font-black text-2xl pointer-events-none"
                    onAnimationComplete={() =>
                      setFloatDmg((prev) => prev.filter((x) => x.id !== d.id))
                    }
                  >
                    -{d.value}
                  </motion.div>
                ))}
            </AnimatePresence>
          </div>

          <div className="relative">
            <FighterCard
              name={match.botName ?? "Rival"}
              fighterClass={match.player2Class}
              hp={match.player2Hp}
              maxHp={match.player2MaxHp}
              energy={match.player2Energy}
              maxEnergy={p2MaxEnergy}
              effects={match.player2Effects ?? []}
              isPlayer={false}
              damaged={shakeP2}
            />
            <AnimatePresence>
              {floatDmg
                .filter((d) => d.side === "p2")
                .map((d) => (
                  <motion.div
                    key={d.id}
                    initial={{ opacity: 1, y: 0 }}
                    animate={{ opacity: 0, y: -40 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.9 }}
                    className="absolute top-8 left-8 text-hot font-black text-2xl pointer-events-none"
                    onAnimationComplete={() =>
                      setFloatDmg((prev) => prev.filter((x) => x.id !== d.id))
                    }
                  >
                    -{d.value}
                  </motion.div>
                ))}
            </AnimatePresence>
          </div>

          <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-void border border-hot/40 items-center justify-center text-hot font-black shadow-[0_0_24px_rgba(255,45,106,0.35)] z-10">
            VS
          </div>
        </div>

        {/* Abilities + Log */}
        <div className="grid lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 glass-panel neon-border rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Swords className="w-4 h-4 text-neon" />
              <h3 className="font-bold text-sm tracking-wider text-neon">ABILITIES</h3>
            </div>
            {isFinished ? (
              <div className="text-center py-8 space-y-4">
                <div className={`text-3xl font-black ${playerWon ? "text-acid" : "text-hot"}`}>
                  {playerWon ? "🏆 VICTORY" : "💀 DEFEAT"}
                </div>
                {rewards && (
                  <div className="flex justify-center gap-4 text-sm font-mono">
                    <span className="text-neon">ELO {rewards.elo >= 0 ? "+" : ""}{rewards.elo}</span>
                    <span className="text-volt">XP +{rewards.xp}</span>
                    <span className="text-acid">💰 +{rewards.coins}</span>
                  </div>
                )}
                <button
                  onClick={onExit}
                  className="px-6 py-3 rounded-xl bg-neon text-void font-bold hover:bg-neon-dim transition-colors"
                >
                  Back to Hub
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                {abilities.map((ab) => (
                  <AbilityButton
                    key={ab.id}
                    ability={ab}
                    energy={match.player1Energy}
                    cooldown={match.player1Cooldowns?.[ab.id] ?? 0}
                    disabled={!yourTurn}
                    onClick={() => onAction(ab.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 glass-panel neon-border rounded-2xl p-4 flex flex-col">
            <div className="flex items-center gap-2 mb-3">
              <Flame className="w-4 h-4 text-hot" />
              <h3 className="font-bold text-sm tracking-wider text-hot">BATTLE LOG</h3>
            </div>
            <div
              ref={logRef}
              className="flex-1 max-h-72 overflow-y-auto space-y-2 scrollbar-thin pr-1"
            >
              {(match.battleLog ?? []).map((entry, i) => (
                <motion.div
                  key={`${entry.turn}-${i}-${entry.ability}`}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-xs leading-relaxed p-2 rounded-lg bg-void/60 border border-white/5"
                >
                  <span className="text-gray-500 font-mono mr-2">T{entry.turn}</span>
                  <span className="text-gray-200">{entry.message}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
