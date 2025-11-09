import { DUNGEON_COMBAT, computeDungeonEnemyHp } from "@repo/shared";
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
import {
  dungeonRunQueryKey,
  useDungeonRun,
  useResetDungeonRun,
  useSubmitDungeonAnswer,
} from "~/api/queries/useDungeonRun";
import GoblinSprite from "~/assets/game/goblin.png";
import OrkSprite from "~/assets/game/ork.png";
import RatSprite from "~/assets/game/szczur.png";
import WolfSprite from "~/assets/game/wilk.png";
import MinoSprite from "~/assets/game/mino.png";
import DragonSprite from "~/assets/game/smok.png";
import PlayerShield from "~/assets/game/shield.png";
import PlayerSword from "~/assets/game/miecz.png";
import ScrollTexture from "~/assets/game/scroll.png";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { useToast } from "~/components/ui/use-toast";
import { cn } from "~/lib/utils";
import type {
  AnswerQuestionOutcome,
  DungeonData,
  DungeonEnemy,
  DungeonQuestion,
  DungeonRunEncounter,
  DungeonRunState,
} from "~/types/dungeon";

type DungeonErrorShape = { message?: string | string[] };

const formatErrorMessage = (payload?: DungeonErrorShape, fallback?: string) => {
  if (!payload) return fallback;
  if (typeof payload.message === "string") return payload.message;
  if (Array.isArray(payload.message)) return payload.message.join("\n");
  return fallback;
};

const QUESTION_MODAL_DELAY_MS = 1000;

export default function GamePage() {
  const { t } = useTranslation();
  const [hasStarted, setHasStarted] = useState(false);
  const queryClient = useQueryClient();
  const dungeonQuery = useDungeon();
  const autoGenerateAttempted = useRef(false);

  const handleDungeonUpdate = useCallback(
    (data: DungeonData) => {
      queryClient.setQueryData(dungeonQueryOptions().queryKey, data);
      queryClient.removeQueries({ queryKey: dungeonRunQueryKey });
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

  const dungeon = dungeonQuery.data;
  const runQuery = useDungeonRun({ enabled: Boolean(dungeon) });
  const runState = runQuery.data;
  const { toast: notify } = useToast();
  const resetRunMutation = useResetDungeonRun({
    onSuccess: (data) => {
      queryClient.setQueryData(dungeonRunQueryKey, data);
      setHasStarted(true);
    },
    onError: (error) => {
      notify({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const isLoadingState =
    dungeonQuery.isLoading ||
    generateMutation.isPending ||
    regenerateMutation.isPending ||
    (Boolean(dungeon) && runQuery.isLoading);
  const isDefeated = runState?.status === "lost";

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

  const isBusy = generateMutation.isPending || regenerateMutation.isPending;

  const handleStartGame = () => {
    if (hasStarted) return;
    setHasStarted(true);
    if (!isBusy && (!dungeon || !runState)) {
      handleManualGenerate();
    }
  };

  useEffect(() => {
    if (isDefeated) {
      setHasStarted(false);
    }
  }, [isDefeated]);

  const errorContent = dungeonQuery.error;
  const showError = dungeonQuery.isError && !shouldAutoGenerate;
  const showRunError = !showError && runQuery.isError;

  const renderScene = () => {
    if (isLoadingState) {
      return (
        <div className="flex h-full flex-col items-center justify-center bg-black/30 p-10 text-center text-white/70">
          <h3 className="text-2xl font-semibold text-white">{t("gamePage.loading.title")}</h3>
          <p className="mt-2 max-w-md text-sm">{t("gamePage.loading.description")}</p>
        </div>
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

    if (showRunError) {
      return (
        <Alert variant="destructive">
          <AlertTitle>{t("gamePage.error.title")}</AlertTitle>
          <AlertDescription>
            {isAxiosError(runQuery.error)
              ? formatErrorMessage(runQuery.error.response?.data, t("gamePage.error.description"))
              : t("gamePage.error.description")}
          </AlertDescription>
        </Alert>
      );
    }

    if (!dungeon) {
      return (
        <div className="flex h-full flex-col items-center justify-center bg-black/20 p-8 text-center text-white/70">
          <h3 className="text-2xl font-semibold text-white">{t("gamePage.empty.title")}</h3>
          <p className="mt-2 max-w-md">{t("gamePage.empty.description")}</p>
          <Button className="mt-4" onClick={handleManualGenerate}>
            {t("gamePage.actions.generate")}
          </Button>
        </div>
      );
    }

    if (!runState) {
      return (
        <div className="flex h-full flex-col items-center justify-center bg-black/30 p-10 text-center text-white/70">
          <h3 className="text-2xl font-semibold text-white">{t("gamePage.loading.title")}</h3>
          <p className="mt-2 max-w-md">{t("gamePage.loading.description")}</p>
        </div>
      );
    }

    return (
      <CombatStage
        dungeon={dungeon}
        run={runState}
        onRegenerate={handleRegenerate}
        onManualGenerate={handleManualGenerate}
      />
    );
  };

  const renderStartScreen = () => {
    if (isDefeated) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-6 text-center text-white">
          <p className="details-sm font-semibold uppercase tracking-[0.4em] text-red-300">
            {t("gamePage.modals.defeat.title")}
          </p>
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold">{t("gamePage.modals.defeat.title")}</h1>
            <p className="max-w-md text-white/80">{t("gamePage.modals.defeat.description")}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => resetRunMutation.mutate()} disabled={resetRunMutation.isPending}>
              {resetRunMutation.isPending ? t("gamePage.actions.resetting") : t("gamePage.actions.retry")}
            </Button>
            <Button onClick={handleRegenerate} disabled={isBusy}>
              {regenerateMutation.isPending
                ? t("gamePage.actions.regenerating")
                : t("gamePage.actions.regenerate")}
            </Button>
            <Button variant="secondary" onClick={handleManualGenerate} disabled={isBusy}>
              {generateMutation.isPending
                ? t("gamePage.actions.generating")
                : t("gamePage.actions.generate")}
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 text-center text-white">
        <p className="details-sm font-semibold uppercase tracking-[0.4em] text-primary-200">
          {t("gamePage.subtitle")}
        </p>
        <div className="space-y-3">
          <h1 className="text-4xl font-semibold">{t("gamePage.startScreen.title")}</h1>
          <p className="max-w-md text-white/80">{t("gamePage.startScreen.subtitle")}</p>
        </div>
        <Button size="lg" onClick={handleStartGame} disabled={isBusy}>
          {isBusy ? t("gamePage.actions.generating") : t("gamePage.actions.play")}
        </Button>
      </div>
    );
  };

  if (!hasStarted || isDefeated) {
    return renderStartScreen();
  }

  return (
    <div className="flex h-full flex-col gap-6 text-white">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between p-4">
        <div className="space-y-2">
          <p className="details-sm font-semibold uppercase tracking-wide text-primary-200">
            {t("gamePage.subtitle")}
          </p>
          <h1 className="h4 text-white">{t("gamePage.title")}</h1>
          <p className="body-lg-md text-white/80">{t("gamePage.description")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleManualGenerate} disabled={isBusy}>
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
      <div className="flex-1">{renderScene()}</div>
    </div>
  );
}

// -------------------------------------
// Combat system powered by XState
// -------------------------------------

type CombatContext = {
  dungeon?: DungeonData;
  run?: DungeonRunState | null;
  lastOutcome?: AnswerQuestionOutcome | null;
};

type CombatEvent =
  | { type: "SET_DATA"; dungeon?: DungeonData; run?: DungeonRunState | null }
  | { type: "ANSWER_RESOLVED"; outcome: AnswerQuestionOutcome; run: DungeonRunState }
  | { type: "CONTINUE" };

const getActiveEncounter = (run?: DungeonRunState | null) =>
  run?.encounters.find((encounter) => encounter.state === "in_progress") ?? null;

const getEnemyByEncounter = (dungeon?: DungeonData, encounter?: DungeonRunEncounter | null) => {
  if (!dungeon || !encounter) return undefined;
  return dungeon.enemies.find((enemy) => enemy.id === encounter.dungeonEnemyId);
};

const getQuestionForEncounter = (
  enemy?: DungeonEnemy,
  encounter?: DungeonRunEncounter | null,
) => {
  if (!enemy || !encounter) return { question: undefined, questionIndex: 0 };
  const total = enemy.questions.length;
  if (!total) return { question: undefined, questionIndex: 0 };
  const answered = encounter.correctCount + encounter.wrongCount;
  const index = answered % total;
  return {
    question: enemy.questions[index],
    questionIndex: index,
  };
};

const createCombatMachine = () =>
  setup({
    types: {
      context: {} as CombatContext,
      events: {} as CombatEvent,
    },
    guards: {
      eventRunWon: ({ event }) => event.type === "SET_DATA" && event.run?.status === "won",
      eventRunLost: ({ event }) => event.type === "SET_DATA" && event.run?.status === "lost",
      eventHasRun: ({ event }) => event.type === "SET_DATA" && Boolean(event.run),
      runWon: ({ context }) => context.run?.status === "won",
      enemyDefeated: ({ context }) => context.lastOutcome?.enemyState === "defeated",
      playerDefeated: ({ context }) => context.lastOutcome?.enemyState === "player_defeated",
      isCorrectAnswer: ({ context }) => context.lastOutcome?.isCorrect ?? false,
    },
    actions: {
      assignData: assign(({ context, event }) => {
        if (event.type !== "SET_DATA") return context;
        return {
          ...context,
          dungeon: event.dungeon ?? context.dungeon,
          run: event.run ?? context.run,
        };
      }),
      assignOutcome: assign(({ context, event }) => {
        if (event.type !== "ANSWER_RESOLVED") return context;
        return { ...context, run: event.run, lastOutcome: event.outcome };
      }),
      clearOutcome: assign(({ context }) => ({ ...context, lastOutcome: null })),
    },
  }).createMachine({
    id: "dungeonCombat",
    initial: "loading",
    context: {
      dungeon: undefined,
      run: undefined,
      lastOutcome: null,
    },
    on: {
      SET_DATA: [
        { guard: "eventRunWon", target: "#dungeonCombat.completed", actions: "assignData" },
        { guard: "eventRunLost", target: "#dungeonCombat.defeat", actions: "assignData" },
        { guard: "eventHasRun", target: "#dungeonCombat.question", actions: ["assignData", "clearOutcome"] },
        { actions: "assignData" },
      ],
    },
    states: {
      loading: {},
      question: {
        on: {
          ANSWER_RESOLVED: [
            {
              guard: "isCorrectAnswer",
              target: "counterAttack",
              actions: "assignOutcome",
            },
            {
              target: "enemyAttack",
              actions: "assignOutcome",
            },
          ],
          SET_DATA: {
            actions: "assignData",
          },
        },
      },
      counterAttack: {
        after: {
          900: [{ guard: "enemyDefeated", target: "victory" }, { target: "question", actions: "clearOutcome" }],
        },
      },
      enemyAttack: {
        after: {
          900: [
            { guard: "playerDefeated", target: "defeat" },
            { target: "question", actions: "clearOutcome" },
          ],
        },
      },
      victory: {
        on: {
          CONTINUE: [
            { guard: "runWon", target: "#dungeonCombat.completed", actions: "clearOutcome" },
            { target: "#dungeonCombat.question", actions: "clearOutcome" },
          ],
          SET_DATA: {
            actions: "assignData",
          },
        },
      },
      defeat: {},
      completed: {},
    },
  });

const CombatStage = ({
  dungeon,
  run,
  onRegenerate,
  onManualGenerate,
}: {
  dungeon: DungeonData;
  run: DungeonRunState;
  onRegenerate: () => void;
  onManualGenerate: () => void;
}) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pendingWrongAnswer, setPendingWrongAnswer] = useState<{ explanation?: string } | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [questionDialogDismissed, setQuestionDialogDismissed] = useState(false);
  const [lastQuestionSnapshot, setLastQuestionSnapshot] = useState<DungeonQuestion | null>(null);
  const [questionModalDelayActive, setQuestionModalDelayActive] = useState(false);
  const questionDelayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const combatMachine = useMemo(() => createCombatMachine(), []);
  const [state, send] = useMachine(combatMachine);

  const clearQuestionModalDelay = useCallback(() => {
    if (questionDelayTimeoutRef.current) {
      clearTimeout(questionDelayTimeoutRef.current);
      questionDelayTimeoutRef.current = null;
    }
    setQuestionModalDelayActive(false);
  }, []);

  const startQuestionModalDelay = useCallback(() => {
    clearQuestionModalDelay();
    setQuestionModalDelayActive(true);
    questionDelayTimeoutRef.current = setTimeout(() => {
      setQuestionModalDelayActive(false);
      questionDelayTimeoutRef.current = null;
    }, QUESTION_MODAL_DELAY_MS);
  }, [clearQuestionModalDelay]);

  useEffect(() => {
    send({ type: "SET_DATA", dungeon, run });
  }, [dungeon, run, send]);

  useEffect(
    () => () => {
      clearQuestionModalDelay();
    },
    [clearQuestionModalDelay],
  );

  const activeEncounter = useMemo(() => getActiveEncounter(run), [run]);
  const encounterForDisplay = useMemo(() => {
    if (activeEncounter) return activeEncounter;
    if (run.status === "lost") {
      return (
        run.encounters.find((enc) => enc.state === "player_defeated") ??
        run.encounters[run.encounters.length - 1]
      );
    }
    if (run.status === "won") {
      return run.encounters[run.encounters.length - 1];
    }
    return null;
  }, [run, activeEncounter]);

  const currentEnemy = getEnemyByEncounter(dungeon, encounterForDisplay ?? activeEncounter);
  const defeatedEnemy = useMemo(() => {
    const defeatedId = state.context.lastOutcome?.enemyId;
    if (!defeatedId || !dungeon) return undefined;
    return dungeon.enemies.find((enemy) => enemy.id === defeatedId);
  }, [dungeon, state.context.lastOutcome]);
  const victoryEnemy = defeatedEnemy ?? currentEnemy;
  const { question: currentQuestion } = useMemo(
    () => getQuestionForEncounter(currentEnemy, activeEncounter),
    [currentEnemy, activeEncounter],
  );
  const modalQuestion = pendingWrongAnswer ? lastQuestionSnapshot ?? currentQuestion : currentQuestion;

  const { enemyHp, enemyMaxHp } = useMemo(() => {
    if (!currentEnemy || !encounterForDisplay) {
      return {
        enemyHp: 0,
        enemyMaxHp: computeDungeonEnemyHp(currentEnemy?.questions.length ?? 0),
      };
    }

    const totalQuestions = currentEnemy.questions.length;
    const maxHp = computeDungeonEnemyHp(totalQuestions);
    const taken = encounterForDisplay.correctCount * DUNGEON_COMBAT.questionDamage;
    return {
      enemyHp: Math.max(0, maxHp - taken),
      enemyMaxHp: maxHp,
    };
  }, [currentEnemy, encounterForDisplay]);

  const playerHp = run.currentHp;
  const playerMaxHp = dungeon.maxHp;
  const isRunInProgress = run.status === "in_progress";

  const submitAnswerMutation = useSubmitDungeonAnswer({
    onSuccess: (data) => {
      queryClient.setQueryData(dungeonRunQueryKey, data.state);
      send({ type: "ANSWER_RESOLVED", outcome: data.outcome, run: data.state });
      if (!data.outcome.isCorrect) {
        setPendingWrongAnswer({ explanation: data.outcome.explanation });
        startQuestionModalDelay();
      } else {
        setPendingWrongAnswer(null);
        startQuestionModalDelay();
      }
    },
    onError: (error) => {
      setPendingWrongAnswer(null);
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
      queryClient.invalidateQueries({ queryKey: dungeonRunQueryKey });
      setSelectedAnswer(null);
    },
  });

  const isQuestionModalOpen =
    (Boolean(modalQuestion) && state.matches("question")) ||
    (Boolean(pendingWrongAnswer) && !questionModalDelayActive);
  const shouldShowQuestionDialog =
    Boolean(isQuestionModalOpen && modalQuestion) && !questionDialogDismissed && !questionModalDelayActive;
  const isVictoryModalOpen = state.matches("victory");
  const isFinalBattle = state.matches("completed") || run.status === "won";
  const showQuestionResumeButton =
    Boolean(modalQuestion) && isQuestionModalOpen && questionDialogDismissed && !questionModalDelayActive;

  const handleAnswer = (answer: DungeonQuestion["answers"][number]) => {
    if (
      !currentQuestion ||
      !currentEnemy ||
      !activeEncounter ||
      selectedAnswer ||
      submitAnswerMutation.isPending ||
      !isRunInProgress
    ) {
      return;
    }

    setLastQuestionSnapshot(currentQuestion);
    setSelectedAnswer(answer.label);
    submitAnswerMutation.mutate({
      runId: run.id,
      encounterId: activeEncounter.id,
      enemyId: currentEnemy.id,
      questionId: currentQuestion.id,
      answerLabel: answer.label,
    });
  };

  const continueAfterWrong = () => {
    setPendingWrongAnswer(null);
    setQuestionDialogDismissed(false);
    clearQuestionModalDelay();
    setLastQuestionSnapshot(null);
  };

  const continueAfterVictory = () => {
    send({ type: "CONTINUE" });
  };

  useEffect(() => {
    if (state.matches("question") && !submitAnswerMutation.isPending) {
      setSelectedAnswer(null);
    }
  }, [state, submitAnswerMutation.isPending]);

  useEffect(() => {
    if (!isQuestionModalOpen) {
      setQuestionDialogDismissed(false);
    }
  }, [isQuestionModalOpen]);

  useEffect(() => {
    setQuestionDialogDismissed(false);
  }, [modalQuestion?.id]);

  const handleQuestionDialogOpenChange = (nextOpen: boolean) => {
    if (!isQuestionModalOpen) return;
    setQuestionDialogDismissed(!nextOpen);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1">
        <Battlefield
          enemy={currentEnemy}
          playerHp={playerHp}
          playerMaxHp={playerMaxHp}
          enemyHp={enemyHp}
          enemyMaxHp={enemyMaxHp}
          enemyBeingHit={state.matches("counterAttack")}
          playerBeingHit={state.matches("enemyAttack")}
        />
      </div>

      {showQuestionResumeButton && (
        <div className="relative mx-auto h-0">
        <div className="absolute bottom-24 z-10 left-1/2 -translate-x-1/2">
          <Button onClick={() => setQuestionDialogDismissed(false)}>
            {t("gamePage.actions.continue")}
          </Button>
        </div>
        </div>
      )}

      <QuestionDialog
        open={shouldShowQuestionDialog}
        question={modalQuestion}
        pendingWrongAnswer={pendingWrongAnswer}
        selectedAnswer={selectedAnswer}
        isSubmitting={submitAnswerMutation.isPending}
        onAnswer={handleAnswer}
        onContinue={continueAfterWrong}
        onOpenChange={handleQuestionDialogOpenChange}
      />

      <VictoryDialog
        open={isVictoryModalOpen}
        xp={state.context.lastOutcome?.xpAwarded ?? 0}
        xpBonus={state.context.lastOutcome?.firstDefeatBonus ?? false}
        isFinal={isFinalBattle}
        enemyLabel={victoryEnemy ? getEnemyLabel(victoryEnemy, t) : ""}
        onContinue={continueAfterVictory}
        onFinish={() => (isFinalBattle ? onRegenerate() : undefined)}
      />
    </div>
  );
};

const MOB_SPRITES = [GoblinSprite, OrkSprite, RatSprite, WolfSprite] as const;
const BOSS_SPRITES = [MinoSprite, DragonSprite] as const;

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
  const sprite = useMemo(() => getSpriteForEnemy(enemy), [enemy]);
  const enemyLabel = getEnemyLabel(enemy, t);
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
        <div className="flex flex-wrap items-center justify-between text-xs font-semibold uppercase tracking-wide text-white/70" />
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
          <DamageIndicator
            visible={playerBeingHit}
            amount={playerDamage}
            variant="player"
            className="shadow-lg"
          />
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

const QuestionDialog = ({
  open,
  question,
  pendingWrongAnswer,
  selectedAnswer,
  isSubmitting,
  onAnswer,
  onContinue,
  onOpenChange,
}: {
  open: boolean;
  question?: DungeonQuestion;
  pendingWrongAnswer: { explanation?: string } | null;
  selectedAnswer: string | null;
  isSubmitting: boolean;
  onAnswer: (answer: DungeonQuestion["answers"][number]) => void;
  onContinue: () => void;
  onOpenChange: (open: boolean) => void;
}) => {
  const { t } = useTranslation();
  if (!question) return null;
  const showExplanation = Boolean(pendingWrongAnswer);
  const disableAnswers = isSubmitting || Boolean(selectedAnswer) || showExplanation;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-none bg-transparent p-0 text-white shadow-none overflow-visible">
        <div
          className="bg-cover bg-center px-12  py-32 shadow-2xl overflow-visible"
          style={{
            backgroundImage: `url(${ScrollTexture})`,
            backgroundRepeat: "no-repeat",
            backgroundPosition: "center",
          }}
        >
          <DialogHeader className="text-left text-white">
            <DialogTitle className="text-2xl font-serif">{t("gamePage.modals.question.title")}</DialogTitle>
            <DialogDescription className="text-base text-white/80">
              {question.question}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-6 space-y-3">
            {question.answers.map((answer) => {
              const isSelected = selectedAnswer === answer.label;
              return (
                <button
                  key={answer.label}
                  className={cn(
                    "w-full rounded-xl border border-white/70 bg-white/70 px-4 py-3 text-left text-white transition",
                    isSelected &&
                      (answer.isCorrect ? "border-emerald-500 bg-emerald-100" : "border-red-400 bg-red-100"),
                    !selectedAnswer && !showExplanation && "hover:border-amber-400 hover:bg-white",
                    disableAnswers && "opacity-70 disabled:cursor-not-allowed",
                  )}
                  disabled={disableAnswers}
                  onClick={() => onAnswer(answer)}
                >
                  <span className="mr-2 font-semibold">{answer.label}.</span>
                  {answer.content}
                </button>
              );
            })}
          </div>
          {showExplanation && (
            <div className="mt-5 rounded-2xl border border-dashed border-orange-400 bg-orange-50/80 p-4 text-sm text-orange-900">
              <p className="font-semibold">{t("gamePage.modals.question.explanation")}</p>
              <p className="mt-2">
                {pendingWrongAnswer?.explanation || t("gamePage.modals.question.noExplanation")}
              </p>
              <Button className="mt-4" onClick={onContinue}>
                {t("gamePage.actions.continue")}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

const VictoryDialog = ({
  open,
  xp,
  xpBonus,
  isFinal,
  enemyLabel,
  onContinue,
  onFinish,
}: {
  open: boolean;
  xp: number;
  xpBonus?: boolean;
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
            {xpBonus ? (
              <Badge variant="outline">{t("gamePage.modals.victory.firstDefeatBonus")}</Badge>
            ) : null}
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

const getEnemyLabel = (enemy: DungeonEnemy | undefined, t: ReturnType<typeof useTranslation>["t"]) =>
  enemy
    ? t("gamePage.enemyHeading", {
        position: enemy.position,
        kind: enemy.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob"),
      })
    : t("gamePage.modals.victory.title");
