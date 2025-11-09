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
import { useToast } from "~/components/ui/use-toast";
import { cn } from "~/lib/utils";
import { setPageTitle } from "~/utils/setPageTitle";

import type { MetaFunction } from "@remix-run/react";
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

export const meta: MetaFunction = ({ matches }) => setPageTitle(matches, "pages.play");

const QUESTION_MODAL_DELAY_MS = 1000;

export default function GamePage() {
  const { t } = useTranslation();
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

  const isLoadingState =
    dungeonQuery.isLoading ||
    generateMutation.isPending ||
    regenerateMutation.isPending ||
    (Boolean(dungeon) && runQuery.isLoading);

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
  const showRunError = !showError && runQuery.isError;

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

    if (!runState) {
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

    return (
      <CombatStage
        dungeon={dungeon}
        run={runState}
        onRegenerate={handleRegenerate}
        onManualGenerate={handleManualGenerate}
      />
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

  const resetRunMutation = useResetDungeonRun({
    onSuccess: (data) => {
      queryClient.setQueryData(dungeonRunQueryKey, data);
      send({ type: "SET_DATA", dungeon, run: data });
      setPendingWrongAnswer(null);
      setSelectedAnswer(null);
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const isQuestionModalOpen =
    (Boolean(modalQuestion) && state.matches("question")) ||
    (Boolean(pendingWrongAnswer) && !questionModalDelayActive);
  const shouldShowQuestionDialog =
    Boolean(isQuestionModalOpen && modalQuestion) && !questionDialogDismissed && !questionModalDelayActive;
  const isVictoryModalOpen = state.matches("victory");
  const isDefeatModalOpen = state.matches("defeat") || (!isRunInProgress && run.status === "lost");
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
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("gamePage.dailyDungeon")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <Battlefield
            enemy={currentEnemy}
            playerHp={playerHp}
            playerMaxHp={playerMaxHp}
            enemyHp={enemyHp}
            enemyMaxHp={enemyMaxHp}
            enemyBeingHit={state.matches("counterAttack")}
            playerBeingHit={state.matches("enemyAttack")}
          />
        </CardContent>
      </Card>

      {showQuestionResumeButton && (
        <div className="flex justify-center">
          <Button onClick={() => setQuestionDialogDismissed(false)}>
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

      <DefeatDialog
        open={isDefeatModalOpen}
        onRegenerate={onRegenerate}
        onGenerate={onManualGenerate}
        onReset={resetRunMutation.mutate}
        isResetting={resetRunMutation.isPending}
      />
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
    <motion.div
      className="rounded-2xl border bg-neutral-900/95 p-8 text-white shadow-sm"
      animate={enemyBeingHit ? { x: [8, -8, 4, -4, 0] } : playerBeingHit ? { x: [-8, 8, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 1 }}
    >
      <div className="flex flex-col items-center gap-6 text-center">
        <motion.div
          className="flex h-32 w-32 items-center justify-center rounded-2xl bg-neutral-800"
          animate={
            playerBeingHit
              ? {
                  scale: [1, 1.25, 1.35, 0.95, 1],
                  rotate: [0, 2, -2, 1, 0],
                  y: [0, -10, 4, -2, 0],
                  filter: ["brightness(1)", "brightness(1.3)", "brightness(1.1)", "brightness(1)"],
                }
              : enemyBeingHit
                ? { scale: [1, 0.92, 1.02, 1], y: [0, 8, -4, 0] }
                : { scale: 1, y: 0, rotate: 0 }
          }
          transition={
            playerBeingHit
              ? { duration: 0.9, times: [0, 0.35, 0.6, 0.8, 1], ease: "easeOut" }
              : enemyBeingHit
                ? { duration: 0.5, times: [0, 0.45, 0.75, 1], ease: "easeOut" }
                : { duration: 0.3, ease: "easeOut" }
          }
        >
          <EnemyAvatar variant={enemy?.kind} />
        </motion.div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-neutral-400">
            {enemy?.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob")}
          </p>
          <h3 className="text-3xl font-bold text-white">{enemy?.courseTitle ?? enemy?.courseId}</h3>
          <p className="mt-2 text-sm text-neutral-300">
            {t("gamePage.labels.xp", { xp: enemy?.xpReward ?? 0 })} ·{" "}
            {t("gamePage.labels.damage", { damage: enemy?.damageOnFail ?? 1 })}
          </p>
        </div>
        <div className="w-full">
          <HealthBar variant="dark" label={t("gamePage.labels.enemyHp")} current={enemyHp} max={enemyMaxHp} />
        </div>
        <DamageIndicator
          visible={enemyBeingHit}
          amount={DUNGEON_COMBAT.questionDamage}
          variant="enemy"
        />
      </div>
      <div className="mt-8 w-full rounded-xl bg-white/5 p-5">
        <HealthBar
          variant="danger"
          label={t("gamePage.labels.playerHp")}
          current={playerHp}
          max={playerMaxHp}
        />
        <div className="mt-2 flex justify-center">
          <DamageIndicator
            visible={playerBeingHit}
            amount={Math.max(1, enemy?.damageOnFail ?? 1)}
            variant="player"
          />
        </div>
      </div>
    </motion.div>
  );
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("gamePage.modals.question.title")}</DialogTitle>
          <DialogDescription>{question.question}</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          {question.answers.map((answer) => {
            const isSelected = selectedAnswer === answer.label;
            return (
              <button
                key={answer.label}
                className={cn(
                  "w-full rounded-lg border px-4 py-3 text-left transition",
                  isSelected &&
                    (answer.isCorrect ? "border-emerald-500 bg-emerald-50" : "border-red-400 bg-red-50"),
                  !selectedAnswer && !showExplanation && "hover:border-primary-400",
                  disableAnswers && "disabled:cursor-not-allowed opacity-70",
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

const DefeatDialog = ({
  open,
  onRegenerate,
  onGenerate,
  onReset,
  isResetting,
}: {
  open: boolean;
  onRegenerate: () => void;
  onGenerate: () => void;
  onReset: () => void;
  isResetting: boolean;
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
          <Button onClick={onReset} disabled={isResetting}>
            {isResetting ? t("gamePage.actions.resetting") : t("gamePage.actions.retry")}
          </Button>
          <Button onClick={onRegenerate}>{t("gamePage.actions.regenerate")}</Button>
          <Button variant="secondary" onClick={onGenerate}>
            {t("gamePage.actions.generate")}
          </Button>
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

const getEnemyLabel = (enemy: DungeonEnemy | undefined, t: ReturnType<typeof useTranslation>["t"]) =>
  enemy
    ? t("gamePage.enemyHeading", {
        position: enemy.position,
        kind: enemy.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob"),
      })
    : t("gamePage.modals.victory.title");
