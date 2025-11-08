import { useQueryClient } from "@tanstack/react-query";
import { useMachine } from "@xstate/react";
import { isAxiosError } from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { assign, setup } from "xstate";

import {
  dungeonQueryOptions,
  useDungeon,
  useGenerateDungeon,
  useRegenerateDungeon,
} from "~/api/queries/useDungeon";
import { PageWrapper } from "~/components/PageWrapper";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { cn } from "~/lib/utils";
import { setPageTitle } from "~/utils/setPageTitle";

import type { MetaFunction } from "@remix-run/react";
import type { DungeonData, DungeonEnemy, DungeonQuestion } from "~/types/dungeon";

type DungeonErrorShape = { message?: string | string[] };

const formatErrorMessage = (payload?: DungeonErrorShape, fallback?: string) => {
  if (!payload) return fallback;
  if (typeof payload.message === "string") return payload.message;
  if (Array.isArray(payload.message)) return payload.message.join("\n");
  return fallback;
};

export const meta: MetaFunction = ({ matches }) => setPageTitle(matches, "pages.play");

export default function GamePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const dungeonQuery = useDungeon();
  const autoGenerateAttempted = useRef(false);

  const handleDungeonUpdate = useCallback(
    (data: DungeonData) => {
      queryClient.setQueryData(dungeonQueryOptions().queryKey, data);
    },
    [queryClient],
  );

  const generateMutation = useGenerateDungeon({
    onSuccess: handleDungeonUpdate,
  });

  const regenerateMutation = useRegenerateDungeon({
    onSuccess: (data) => {
      autoGenerateAttempted.current = true;
      handleDungeonUpdate(data);
    },
  });

  const isLoadingState =
    dungeonQuery.isLoading || generateMutation.isPending || regenerateMutation.isPending;

  const dungeon = dungeonQuery.data;

  const shouldAutoGenerate = useMemo(() => {
    if (!dungeonQuery.isError) return false;
    if (autoGenerateAttempted.current) return false;
    const error = dungeonQuery.error;

    if (isAxiosError(error) && error.response?.status === 400) {
      const message = (formatErrorMessage(error.response?.data, "") ?? "").toLowerCase();
      return message.includes("dungeon") || message.includes("wygenerowany");
    }

    if (isAxiosError(error) && error.response?.status === 404) {
      return true;
    }

    return false;
  }, [dungeonQuery.error, dungeonQuery.isError]);

  useEffect(() => {
    if (shouldAutoGenerate) {
      autoGenerateAttempted.current = true;
      generateMutation.mutate();
    }
  }, [generateMutation, shouldAutoGenerate]);

  const handleManualGenerate = () => {
    autoGenerateAttempted.current = true;
    generateMutation.mutate();
  };

  const handleRegenerate = () => {
    regenerateMutation.mutate();
  };

  const errorContent = dungeonQuery.error;
  const showError = dungeonQuery.isError && !shouldAutoGenerate;

  const renderMainCard = () => {
    if (isLoadingState) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>{t("gamePage.loading.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{t("gamePage.loading.description")}</p>
          </CardContent>
        </Card>
      );
    }

    if (showError) {
      return (
        <Alert variant="destructive">
          <AlertTitle>{t("gamePage.error.title")}</AlertTitle>
          <AlertDescription>
            {isAxiosError(errorContent)
              ? formatErrorMessage(errorContent.response?.data, t("gamePage.error.description"))
              : t("gamePage.error.description")}
          </AlertDescription>
        </Alert>
      );
    }

    if (!dungeon) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>{t("gamePage.empty.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{t("gamePage.empty.description")}</p>
          </CardContent>
        </Card>
      );
    }

    return (
      <CombatStage dungeon={dungeon} onRegenerate={handleRegenerate} onManualGenerate={handleManualGenerate} />
    );
  };

  return (
    <PageWrapper className="space-y-8">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <p className="details-sm font-semibold uppercase tracking-wide text-primary-700">
            {t("gamePage.subtitle")}
          </p>
          <h1 className="h4 text-neutral-950">{t("gamePage.title")}</h1>
          <p className="body-lg-md text-neutral-800">{t("gamePage.description")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            onClick={handleManualGenerate}
            disabled={generateMutation.isPending || regenerateMutation.isPending}
          >
            {generateMutation.isPending
              ? t("gamePage.actions.generating")
              : t("gamePage.actions.generate")}
          </Button>
          <Button
            variant="default"
            onClick={handleRegenerate}
            disabled={regenerateMutation.isPending || generateMutation.isPending || !dungeon}
          >
            {regenerateMutation.isPending
              ? t("gamePage.actions.regenerating")
              : t("gamePage.actions.regenerate")}
          </Button>
        </div>
      </header>

      {renderMainCard()}
    </PageWrapper>
  );
}

// -------------------------------------
// Combat system powered by XState
// -------------------------------------

const BASE_QUESTION_DAMAGE = 12;

type CombatContext = {
  dungeon: DungeonData;
  enemyIndex: number;
  questionIndex: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  pendingXp: number;
  accumulatedXp: number;
};

type CombatEvent =
  | { type: "BOOTSTRAP" }
  | { type: "ANSWER"; correct: boolean }
  | { type: "CONTINUE" };

const computeEnemyHp = (enemy?: DungeonEnemy) => {
  if (!enemy) return 0;
  return Math.max(40, (enemy.questions?.length ?? 1) * BASE_QUESTION_DAMAGE);
};

const getCurrentEnemy = (ctx: CombatContext) => ctx.dungeon.enemies[ctx.enemyIndex];

const getEnemyDamage = (enemy?: DungeonEnemy) => Math.max(1, enemy?.damageOnFail ?? 1);

const createCombatMachine = (dungeon: DungeonData) => {
  const firstEnemy = dungeon.enemies[0];
  const firstEnemyHp = computeEnemyHp(firstEnemy);

  return setup({
    types: {
      context: {} as CombatContext,
      events: {} as CombatEvent,
    },
    guards: {
      hasEnemies: ({ context }) => context.dungeon.enemies.length > 0,
      enemyDefeated: ({ context }) => context.enemyHp <= 0,
      playerDefeated: ({ context }) => context.playerHp <= 0,
      isLastEnemy: ({ context }) =>
        context.enemyIndex >= context.dungeon.enemies.length - 1,
      isAnswerCorrect: ({ event }) => event.type === "ANSWER" && event.correct,
    },
    actions: {
      resetPlayer: assign(({ context }) => ({ playerHp: context.playerMaxHp })),
      resetEnemy: assign(({ context }) => {
        const enemy = getCurrentEnemy(context);
        const enemyMaxHp = computeEnemyHp(enemy);
        return {
          enemyHp: enemyMaxHp,
          enemyMaxHp,
          questionIndex: 0,
          pendingXp: 0,
        };
      }),
      applyEnemyDamage: assign(({ context }) => ({
        enemyHp: Math.max(0, context.enemyHp - BASE_QUESTION_DAMAGE),
      })),
      damagePlayer: assign(({ context }) => ({
        playerHp: Math.max(0, context.playerHp - getEnemyDamage(getCurrentEnemy(context))),
      })),
      advanceQuestion: assign(({ context }) => {
        const enemy = getCurrentEnemy(context);
        const total = enemy?.questions?.length ?? 1;
        return { questionIndex: (context.questionIndex + 1) % total };
      }),
      captureEnemyReward: assign(({ context }) => ({
        pendingXp: getCurrentEnemy(context)?.xpReward ?? 0,
        accumulatedXp:
          context.accumulatedXp + (getCurrentEnemy(context)?.xpReward ?? 0),
      })),
      advanceEnemy: assign(({ context }) => {
        const nextIndex = context.enemyIndex + 1;
        const nextEnemy = context.dungeon.enemies[nextIndex];
        const enemyMaxHp = computeEnemyHp(nextEnemy);
        return {
          enemyIndex: nextIndex,
          questionIndex: 0,
          enemyHp: enemyMaxHp,
          enemyMaxHp,
          pendingXp: 0,
        };
      }),
    },
  }).createMachine({
    id: "dungeonCombat",
    initial: "idle",
    context: {
      dungeon,
      enemyIndex: 0,
      questionIndex: 0,
      playerHp: dungeon.maxHp,
      playerMaxHp: dungeon.maxHp,
      enemyHp: firstEnemyHp,
      enemyMaxHp: firstEnemyHp,
      pendingXp: 0,
      accumulatedXp: 0,
    },
    states: {
      idle: {
        on: {
          BOOTSTRAP: [
            {
              guard: "hasEnemies",
              target: "enemyIntro",
              actions: ["resetPlayer", "resetEnemy"],
            },
            { target: "completed" },
          ],
        },
      },
      enemyIntro: {
        after: { 600: "question" },
      },
      question: {
        on: {
          ANSWER: [
            { guard: "isAnswerCorrect", target: "counterAttack" },
            { target: "enemyAttack" },
          ],
        },
      },
      counterAttack: {
        entry: "applyEnemyDamage",
        after: {
          900: [
            { guard: "enemyDefeated", target: "victory" },
            { target: "question", actions: "advanceQuestion" },
          ],
        },
      },
      enemyAttack: {
        entry: "damagePlayer",
        after: {
          900: [
            { guard: "playerDefeated", target: "defeat" },
            { target: "question", actions: "advanceQuestion" },
          ],
        },
      },
      victory: {
        entry: "captureEnemyReward",
        on: {
          CONTINUE: [
            { guard: "isLastEnemy", target: "completed" },
            { target: "enemyIntro", actions: "advanceEnemy" },
          ],
        },
      },
      defeat: {
        type: "final",
      },
      completed: {
        type: "final",
      },
    },
  });
};

const CombatStage = ({
  dungeon,
  onRegenerate,
  onManualGenerate,
}: {
  dungeon: DungeonData;
  onRegenerate: () => void;
  onManualGenerate: () => void;
}) => {
  const { t } = useTranslation();
  const [pendingWrongAnswer, setPendingWrongAnswer] = useState<{ explanation?: string } | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const combatMachine = useMemo(() => createCombatMachine(dungeon), [dungeon]);
  const [state, send] = useMachine(combatMachine);

  useEffect(() => {
    send({ type: "BOOTSTRAP" });
  }, [send]);

  const currentEnemy = getCurrentEnemy(state.context);
  const questions = currentEnemy?.questions ?? [];
  const questionIndex = state.context.questionIndex % Math.max(questions.length, 1);
  const currentQuestion = questions[questionIndex];

  const isQuestionModalOpen = state.matches("question") || Boolean(pendingWrongAnswer);
  const isVictoryModalOpen = state.matches("victory") || state.matches("completed");
  const isDefeatModalOpen = state.matches("defeat");
  const isFinalBattle = state.matches("completed");

  const handleAnswer = (answer: DungeonQuestion["answers"][number]) => {
    if (!currentQuestion || selectedAnswer) return;
    setSelectedAnswer(answer.label);

    if (answer.isCorrect) {
      send({ type: "ANSWER", correct: true });
      setTimeout(() => setSelectedAnswer(null), 350);
    } else {
      setPendingWrongAnswer({ explanation: currentQuestion.explanation });
    }
  };

  const continueAfterWrong = () => {
    setPendingWrongAnswer(null);
    setSelectedAnswer(null);
    send({ type: "ANSWER", correct: false });
  };

  const continueAfterVictory = () => {
    if (isFinalBattle) return;
    send({ type: "CONTINUE" });
  };

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("gamePage.dailyDungeon")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
        <Battlefield
          enemy={currentEnemy}
          playerHp={state.context.playerHp}
          playerMaxHp={state.context.playerMaxHp}
          enemyHp={state.context.enemyHp}
          enemyMaxHp={state.context.enemyMaxHp}
          enemyBeingHit={state.matches("counterAttack")}
          playerBeingHit={state.matches("enemyAttack")}
        />
          <div className="grid gap-4 sm:grid-cols-3">
            <InfoTile
              label={t("gamePage.fields.date")}
              value={new Date(dungeon.forDate).toLocaleDateString()}
            />
            <InfoTile
              label={t("gamePage.fields.enemyCount")}
              value={`${state.context.enemyIndex + 1}/${dungeon.enemies.length}`}
            />
            <InfoTile
              label={t("gamePage.labels.playerHp")}
              value={`${state.context.playerHp}/${state.context.playerMaxHp}`}
            />
          </div>
        </CardContent>
      </Card>

      <QuestionDialog
        open={Boolean(isQuestionModalOpen && currentQuestion)}
        question={currentQuestion}
        pendingWrongAnswer={pendingWrongAnswer}
        selectedAnswer={selectedAnswer}
        onAnswer={handleAnswer}
        onContinue={continueAfterWrong}
      />

      <VictoryDialog
        open={isVictoryModalOpen}
        xp={state.context.pendingXp}
        isFinal={isFinalBattle}
        enemyLabel={currentEnemy ? getEnemyLabel(currentEnemy, t) : ""}
        onContinue={continueAfterVictory}
        onFinish={() => (isFinalBattle ? onRegenerate() : undefined)}
      />

      <DefeatDialog open={isDefeatModalOpen} onRegenerate={onRegenerate} onGenerate={onManualGenerate} />
    </div>
  );
};

const Battlefield = ({
  enemy,
  playerHp,
  playerMaxHp,
  enemyHp,
  enemyMaxHp,
  enemyBeingHit,
  playerBeingHit,
}: {
  enemy?: DungeonEnemy;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyBeingHit: boolean;
  playerBeingHit: boolean;
}) => {
  const { t } = useTranslation();

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <motion.div
        className="rounded-xl border bg-white p-6 shadow-sm"
        animate={playerBeingHit ? { x: [-8, 8, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-primary-700">{t("gamePage.player.name", "You")}</p>
            <h3 className="text-2xl font-bold text-neutral-900">{t("gamePage.labels.playerHp")}</h3>
          </div>
          <PlayerAvatar />
        </div>
        <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
          <SwordIcon />
          <ShieldIcon />
        </div>
        <div className="mt-4">
          <HealthBar
            label={t("gamePage.labels.playerHp")}
            current={playerHp}
            max={playerMaxHp}
          />
        </div>
        <DamageIndicator visible={playerBeingHit} amount={getEnemyDamage(enemy)} variant="player" />
      </motion.div>

      <motion.div
        className="rounded-xl border bg-neutral-900/95 p-6 text-white shadow-sm"
        animate={enemyBeingHit ? { x: [8, -8, 4, -4, 0] } : { x: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-neutral-400">
              {enemy?.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob")}
            </p>
            <h3 className="text-2xl font-bold text-white">{enemy?.courseTitle ?? enemy?.courseId}</h3>
          </div>
          <EnemyAvatar variant={enemy?.kind} />
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-neutral-300">
          <span>{t("gamePage.labels.xp", { xp: enemy?.xpReward ?? 0 })}</span>
          <span>· {t("gamePage.labels.damage", { damage: enemy?.damageOnFail ?? 1 })}</span>
        </div>
        <div className="mt-4">
          <HealthBar dark label={t("gamePage.labels.enemyHp")} current={enemyHp} max={enemyMaxHp} />
        </div>
        <DamageIndicator visible={enemyBeingHit} amount={BASE_QUESTION_DAMAGE} variant="enemy" />
      </motion.div>
    </div>
  );
};

const QuestionDialog = ({
  open,
  question,
  pendingWrongAnswer,
  selectedAnswer,
  onAnswer,
  onContinue,
}: {
  open: boolean;
  question?: DungeonQuestion;
  pendingWrongAnswer: { explanation?: string } | null;
  selectedAnswer: string | null;
  onAnswer: (answer: DungeonQuestion["answers"][number]) => void;
  onContinue: () => void;
}) => {
  const { t } = useTranslation();
  if (!question) return null;
  const showExplanation = Boolean(pendingWrongAnswer);

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("gamePage.modals.question.title")}</DialogTitle>
          <DialogDescription>{question.question}</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          {question.answers.map((answer) => (
            <button
              key={answer.label}
              className={cn(
                "w-full rounded-lg border px-4 py-3 text-left transition",
                selectedAnswer === answer.label &&
                  (answer.isCorrect ? "border-emerald-500 bg-emerald-50" : "border-red-400 bg-red-50"),
                !selectedAnswer && !showExplanation && "hover:border-primary-400",
                "disabled:cursor-not-allowed"
              )}
              disabled={Boolean(selectedAnswer) || showExplanation}
              onClick={() => onAnswer(answer)}
            >
              <span className="mr-2 font-semibold">{answer.label}.</span>
              {answer.content}
            </button>
          ))}
        </div>
        {showExplanation && (
          <div className="mt-4 rounded-lg border border-dashed border-orange-300 bg-orange-50 p-4 text-sm text-orange-900">
            <p className="font-semibold">{t("gamePage.modals.question.explanation")}</p>
            <p className="mt-2">
              {pendingWrongAnswer?.explanation || t("gamePage.modals.question.noExplanation")}
            </p>
            <Button className="mt-4" onClick={onContinue}>
              {t("gamePage.actions.continue")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const VictoryDialog = ({
  open,
  xp,
  isFinal,
  enemyLabel,
  onContinue,
  onFinish,
}: {
  open: boolean;
  xp: number;
  isFinal: boolean;
  enemyLabel: string;
  onContinue: () => void;
  onFinish?: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isFinal ? t("gamePage.modals.victory.finalTitle") : t("gamePage.modals.victory.title")}
          </DialogTitle>
          <DialogDescription>{enemyLabel}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("gamePage.modals.victory.description", { xp })}
          </p>
          <div className="flex items-center gap-2 text-lg font-semibold text-primary-700">
            <Badge variant="secondary">{t("gamePage.labels.xp", { xp })}</Badge>
          </div>
          {isFinal ? (
            <Button onClick={() => onFinish?.()}>{t("gamePage.actions.regenerate")}</Button>
          ) : (
            <Button onClick={onContinue}>{t("gamePage.actions.continue")}</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

const DefeatDialog = ({
  open,
  onRegenerate,
  onGenerate,
}: {
  open: boolean;
  onRegenerate: () => void;
  onGenerate: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("gamePage.modals.defeat.title")}</DialogTitle>
          <DialogDescription>{t("gamePage.modals.defeat.description")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button onClick={onRegenerate}>{t("gamePage.actions.regenerate")}</Button>
          <Button variant="secondary" onClick={onGenerate}>
            {t("gamePage.actions.generate")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const InfoTile = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border bg-white p-4 shadow-sm">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="text-xl font-semibold text-neutral-900">{value}</p>
  </div>
);

const HealthBar = ({
  label,
  current,
  max,
  dark,
}: {
  label: string;
  current: number;
  max: number;
  dark?: boolean;
}) => {
  const percent = max <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((current / max) * 100)));
  return (
    <div>
      <p className={cn("text-sm", dark ? "text-neutral-200" : "text-muted-foreground")}>{label}</p>
      <div className={cn("mt-1 h-3 rounded-full", dark ? "bg-neutral-800" : "bg-neutral-200")}>
        <div
          className={cn(
            "h-3 rounded-full transition-[width] duration-500",
            dark ? "bg-emerald-400" : "bg-primary-600",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className={cn("mt-1 text-xs", dark ? "text-neutral-300" : "text-muted-foreground")}>
        {current}/{max}
      </p>
    </div>
  );
};

const DamageIndicator = ({
  visible,
  amount,
  variant,
}: {
  visible: boolean;
  amount: number;
  variant: "player" | "enemy";
}) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
        className={cn(
          "mt-4 inline-flex rounded-full px-3 py-1 text-sm font-semibold",
          variant === "player" ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700",
        )}
      >
        -{amount} HP
      </motion.div>
    )}
  </AnimatePresence>
);

const EnemyAvatar = ({ variant }: { variant?: DungeonEnemy["kind"] }) => (
  <svg width="80" height="80" viewBox="0 0 80 80" className="text-white">
    <circle cx="40" cy="45" r="25" fill={variant === "boss" ? "#f97316" : "#6366f1"} />
    <circle cx="30" cy="40" r="4" fill="white" />
    <circle cx="50" cy="40" r="4" fill="white" />
    <path d="M28 25 L35 15" stroke="#94a3b8" strokeWidth="4" />
    <path d="M52 25 L45 15" stroke="#94a3b8" strokeWidth="4" />
  </svg>
);

const PlayerAvatar = () => (
  <svg width="80" height="80" viewBox="0 0 80 80">
    <circle cx="40" cy="35" r="22" fill="#22c55e" />
    <rect x="34" y="50" width="12" height="25" fill="#0f172a" />
    <circle cx="33" cy="32" r="4" fill="white" />
    <circle cx="47" cy="32" r="4" fill="white" />
  </svg>
);

const SwordIcon = () => (
  <svg width="32" height="32" viewBox="0 0 32 32">
    <path d="M4 28 L12 20" stroke="#111" strokeWidth="2" />
    <path d="M12 20 L28 4" stroke="#c026d3" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const ShieldIcon = () => (
  <svg width="32" height="32" viewBox="0 0 32 32">
    <path d="M16 4 L26 8 V16 C26 22 21 27 16 28 C11 27 6 22 6 16 V8Z" fill="#38bdf8" />
  </svg>
);

const getEnemyLabel = (enemy: DungeonEnemy, t: ReturnType<typeof useTranslation>["t"]) =>
  t("gamePage.enemyHeading", {
    position: enemy.position,
    kind: enemy.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob"),
  });
