import { DUNGEON_COMBAT, computeDungeonEnemyHp } from "@repo/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useMachine } from "@xstate/react";
import { isAxiosError } from "axios";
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
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { useToast } from "~/components/ui/use-toast";
import { Battlefield } from "./components/Battlefield";
import { VictoryDialog, QuestionDialog } from "./components/Dialogs";
import { StartScreen } from "./components/StartScreen";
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

const QUESTION_MODAL_DELAY_MS = 2000;

export default function GamePage() {
  const { t } = useTranslation();
  const [hasStarted, setHasStarted] = useState(false);
  const [defeatAcknowledged, setDefeatAcknowledged] = useState(false);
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
      setDefeatAcknowledged(false);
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

  useEffect(() => {
    if (!isDefeated) {
      setDefeatAcknowledged(false);
    }
  }, [isDefeated]);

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
    setDefeatAcknowledged(false);
    if (!isBusy && (!dungeon || !runState)) {
      handleManualGenerate();
    }
  };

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
        onDefeatReady={handleDefeatReady}
      />
    );
  };

  const handleDefeatReady = useCallback(() => {
    setDefeatAcknowledged((prev) => {
      if (prev) return prev;
      setHasStarted(false);
      return true;
    });
  }, []);

  const renderStartScreen = () => (
    <StartScreen
      isBusy={isBusy}
      isDefeated={defeatAcknowledged}
      onPlay={handleStartGame}
      onRetry={() => resetRunMutation.mutate()}
      onRegenerate={handleRegenerate}
      onGenerate={handleManualGenerate}
      isRegenerating={regenerateMutation.isPending}
      isGenerating={generateMutation.isPending}
      isRetrying={resetRunMutation.isPending}
    />
  );

  if (!hasStarted) {
    return renderStartScreen();
  }

  return (
    <div className="flex h-full flex-col gap-6 text-white">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between p-4">
        <div className="space-y-2">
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
  onDefeatReady,
}: {
  dungeon: DungeonData;
  run: DungeonRunState;
  onRegenerate: () => void;
  onManualGenerate: () => void;
  onDefeatReady?: () => void;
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
  const defeatReadyRef = useRef(false);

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
  const defeatReady =
    run.status === "lost" &&
    !isRunInProgress &&
    !shouldShowQuestionDialog &&
    !pendingWrongAnswer &&
    !questionModalDelayActive;

  useEffect(() => {
    if (defeatReady && !defeatReadyRef.current) {
      defeatReadyRef.current = true;
      onDefeatReady?.();
    } else if (!defeatReady) {
      defeatReadyRef.current = false;
    }
  }, [defeatReady, onDefeatReady]);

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
    <div className="relative flex h-full flex-col">
      <div className="flex-1">
        <Battlefield
          enemy={currentEnemy}
          playerHp={playerHp}
          playerMaxHp={playerMaxHp}
          enemyHp={enemyHp}
          enemyMaxHp={enemyMaxHp}
          enemyBeingHit={state.matches("counterAttack")}
          playerBeingHit={state.matches("enemyAttack")}
          enemyLabel={currentEnemy ? getEnemyLabel(currentEnemy, t) : ""}
        />
      </div>

      {showQuestionResumeButton && (
        <div className="pointer-events-none absolute inset-x-0 bottom-32 z-30 flex justify-center">
          <Button className="pointer-events-auto" onClick={() => setQuestionDialogDismissed(false)}>
            {t("gamePage.actions.continue")}
          </Button>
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

const getEnemyLabel = (enemy: DungeonEnemy | undefined, t: ReturnType<typeof useTranslation>["t"]) =>
  enemy
    ? t("gamePage.enemyHeading", {
        position: enemy.position,
        kind: enemy.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob"),
      })
    : t("gamePage.modals.victory.title");
