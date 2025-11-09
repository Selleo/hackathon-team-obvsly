import { DUNGEON_COMBAT } from "@repo/shared";
import { motion, AnimatePresence } from "framer-motion";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import GoblinSprite from "~/assets/game/goblin.png";
import OrkSprite from "~/assets/game/ork.png";
import RatSprite from "~/assets/game/szczur.png";
import WolfSprite from "~/assets/game/wilk.png";
import MinoSprite from "~/assets/game/mino.png";
import DragonSprite from "~/assets/game/smok.png";
import PlayerShield from "~/assets/game/shield.png";
import PlayerSword from "~/assets/game/miecz.png";
import { cn } from "~/lib/utils";

import type { DungeonEnemy } from "~/types/dungeon";

const MOB_SPRITES = [GoblinSprite, OrkSprite, RatSprite, WolfSprite] as const;
const BOSS_SPRITES = [MinoSprite, DragonSprite] as const;

export type BattlefieldProps = {
  enemy?: DungeonEnemy;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyBeingHit: boolean;
  playerBeingHit: boolean;
  enemyLabel: string;
};

export const Battlefield = ({
  enemy,
  playerHp,
  playerMaxHp,
  enemyHp,
  enemyMaxHp,
  enemyBeingHit,
  playerBeingHit,
  enemyLabel,
}: BattlefieldProps) => {
  const { t } = useTranslation();
  const sprite = useMemo(() => getSpriteForEnemy(enemy), [enemy]);
  const playerDamage = Math.max(1, enemy?.damageOnFail ?? 1);

  return (
    <motion.div
      className="relative flex h-full min-h-[520px] flex-col overflow-hidden bg-gradient-to-b from-neutral-950/90 via-neutral-900/60 to-neutral-950/90 p-6 text-white shadow-2xl"
      animate={
        enemyBeingHit ? { x: [6, -6, 2, -2, 0] } : playerBeingHit ? { x: [-6, 6, -2, 2, 0] } : { x: 0 }
      }
      transition={{ duration: 0.6 }}
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.12),_transparent_60%)]" />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(120deg, rgba(255,255,255,0.05) 10%, transparent 10%), linear-gradient(-120deg, rgba(255,255,255,0.05) 10%, transparent 10%)",
            backgroundSize: "120px 120px",
          }}
        />
      </div>
      <div className="relative z-10 flex h-full flex-col">
        <div className="mt-6 flex justify-center">
          <div className="w-full max-w-2xl">
            <HealthBar variant="dark" label={t("gamePage.labels.enemyHp")} current={enemyHp} max={enemyMaxHp} />
          </div>
        </div>
        <div className="relative mt-6 flex flex-1 items-center justify-center">
          {sprite ? (
            <motion.img
              key={sprite}
              src={sprite}
              alt={enemyLabel}
              className="max-h-[360px] w-auto object-contain drop-shadow-[0_25px_45px_rgba(0,0,0,0.7)]"
              animate={
                playerBeingHit
                  ? {
                      scale: [1, 1.08, 1.12, 0.99, 1],
                      y: [0, -18, 8, -4, 0],
                      rotate: [0, 2, -1, 1, 0],
                    }
                  : enemyBeingHit
                    ? { scale: [1, 0.96, 1.02, 1], y: [0, 12, -6, 0] }
                    : { scale: 1, y: [0, -2, 0] }
              }
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
          ) : (
            <FallbackEnemyAvatar variant={enemy?.kind} />
          )}
          <DamageIndicator
            visible={enemyBeingHit}
            amount={DUNGEON_COMBAT.questionDamage}
            variant="enemy"
            className="absolute -top-6 right-10 shadow-lg"
          />
        </div>
        <div className="relative mt-auto flex flex-col items-center gap-4 pb-0">
          <div className="w-full max-w-sm">
            <HealthBar variant="danger" label={t("gamePage.labels.playerHp")} current={playerHp} max={playerMaxHp} />
          </div>
          <DamageIndicator visible={playerBeingHit} amount={playerDamage} variant="player" className="shadow-lg" />
        </div>
      </div>
      <img
        src={PlayerShield}
        alt=""
        aria-hidden
        className="pointer-events-none absolute -bottom-6 left-[-40px] w-1/3 max-w-[260px] opacity-90 drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
      />
      <img
        src={PlayerSword}
        alt=""
        aria-hidden
        className="pointer-events-none absolute -bottom-10 right-[-50px] w-1/3 max-w-[230px] opacity-90 drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
      />
    </motion.div>
  );
};

const getSpriteForEnemy = (enemy?: DungeonEnemy) => {
  if (!enemy) return undefined;
  const pool = enemy.kind === "boss" ? BOSS_SPRITES : MOB_SPRITES;
  if (!pool.length) return undefined;
  const hash = Array.from(enemy.id ?? enemy.courseId ?? "")
    .map((char) => char.charCodeAt(0))
    .reduce((acc, code) => acc + code, 0);
  return pool[Math.abs(hash) % pool.length];
};

const HealthBar = ({
  label,
  current,
  max,
  variant = "default",
}: {
  label: string;
  current: number;
  max: number;
  variant?: "default" | "dark" | "danger";
}) => {
  const percent = max <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((current / max) * 100)));
  const variantClasses = {
    default: {
      label: "text-muted-foreground",
      track: "bg-neutral-200",
      fill: "bg-primary-600",
      value: "text-muted-foreground",
      height: "h-3",
    },
    dark: {
      label: "text-neutral-200",
      track: "bg-neutral-800",
      fill: "bg-emerald-400",
      value: "text-neutral-300",
      height: "h-3",
    },
    danger: {
      label: "text-red-200",
      track: "bg-red-900/40",
      fill: "bg-red-500",
      value: "text-red-100",
      height: "h-4",
    },
  } as const;
  const classes = variantClasses[variant];
  return (
    <div>
      <p className={cn("text-sm", classes.label)}>{label}</p>
      <div className={cn("mt-1 rounded-full", classes.track, classes.height)}>
        <div
          className={cn("rounded-full transition-[width] duration-500", classes.fill, classes.height)}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className={cn("mt-1 text-xs", classes.value)}>
        {current}/{max}
      </p>
    </div>
  );
};

const DamageIndicator = ({
  visible,
  amount,
  variant,
  className,
}: {
  visible: boolean;
  amount: number;
  variant: "player" | "enemy";
  className?: string;
}) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
        className={cn(
          "inline-flex rounded-full px-3 py-1 text-sm font-semibold",
          variant === "player" ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700",
          className,
        )}
      >
        -{amount} HP
      </motion.div>
    )}
  </AnimatePresence>
);

const FallbackEnemyAvatar = ({ variant }: { variant?: DungeonEnemy["kind"] }) => (
  <svg width="80" height="80" viewBox="0 0 80 80" className="text-white">
    <circle cx="40" cy="45" r="25" fill={variant === "boss" ? "#f97316" : "#6366f1"} />
    <circle cx="30" cy="40" r="4" fill="white" />
    <circle cx="50" cy="40" r="4" fill="white" />
    <path d="M28 25 L35 15" stroke="#94a3b8" strokeWidth="4" />
    <path d="M52 25 L45 15" stroke="#94a3b8" strokeWidth="4" />
  </svg>
);
