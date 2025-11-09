import { motion } from "framer-motion";
import ScrollTexture from "~/assets/game/scroll.png";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { cn } from "~/lib/utils";
import { useTranslation } from "react-i18next";

import type { DungeonQuestion } from "~/types/dungeon";

type QuestionDialogProps = {
  open: boolean;
  question?: DungeonQuestion;
  pendingWrongAnswer: { explanation?: string } | null;
  selectedAnswer: string | null;
  isSubmitting: boolean;
  onAnswer: (answer: DungeonQuestion["answers"][number]) => void;
  onContinue: () => void;
  onOpenChange?: (open: boolean) => void;
};

export const QuestionDialog = ({
  open,
  question,
  pendingWrongAnswer,
  selectedAnswer,
  isSubmitting,
  onAnswer,
  onContinue,
  onOpenChange,
}: QuestionDialogProps) => {
  const { t } = useTranslation();
  const hasQuestion = Boolean(question);
  const showExplanation = Boolean(pendingWrongAnswer);
  const disableAnswers = isSubmitting || Boolean(selectedAnswer) || showExplanation;
  const answers = question?.answers ?? [];
  const questionText = question?.question ?? "";
  const SCROLL_SIZE = 1024;
  const VISIBLE_TAB = 80;
  const CONTENT_WIDTH = 430;
  const CONTENT_HEIGHT = 570;
  const COLLAPSED_OFFSET = SCROLL_SIZE - VISIBLE_TAB;
  const OPEN_OFFSET = Math.max(0, SCROLL_SIZE - 800);

  if (!hasQuestion && !showExplanation) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center">
      <motion.div
        initial={false}
        animate={{ y: open ? OPEN_OFFSET : COLLAPSED_OFFSET }}
        transition={{ duration: 0.85, ease: "easeInOut" }}
        className="pointer-events-auto px-4 pb-3"
        style={{ width: SCROLL_SIZE, height: SCROLL_SIZE }}
      >
        <div
          className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-cover bg-center"
          style={{
            backgroundImage: `url(${ScrollTexture})`,
            backgroundSize: "cover",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "center",
          }}
        >
          <button
            type="button"
            onClick={() => onOpenChange?.(!open)}
            aria-label={open ? t("common.button.close") : t("gamePage.actions.continue")}
            className="absolute left-1/2 top-8 flex h-9 w-48 -translate-x-1/2 items-center justify-center rounded-full border border-white/40 bg-black/55 text-xs font-semibold uppercase tracking-[0.4em] text-white/80 transition hover:text-white"
          >
            {open ? t("common.button.close") : t("gamePage.actions.continue")}
          </button>
          <div
            className="flex flex-col gap-4 overflow-hidden rounded-[24px] bg-black/45 p-6 text-white shadow-inner"
            style={{ width: CONTENT_WIDTH, height: CONTENT_HEIGHT }}
          >
            <div>
              <p
                className="text-2xl font-serif text-white"
                style={{ textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}
              >
                {questionText}
              </p>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {answers.length > 0 ? (
                answers.map((answer) => {
                  const isSelected = selectedAnswer === answer.label;
                  const correctColors = "border-[#4bb543] bg-[#1b3c1c]";
                  const wrongColors = "border-[#c0392b] bg-[#3f1b16]";
                  return (
                    <button
                      key={answer.label}
                      className={cn(
                        "w-full rounded-lg border-2 border-[#4a3219] bg-[#201409]/90 px-4 py-3 text-left text-white transition-colors duration-300",
                        !disableAnswers && "hover:bg-[#2a1a0c] hover:border-[#614021]",
                        isSelected && (answer.isCorrect ? correctColors : wrongColors),
                        disableAnswers && "cursor-not-allowed opacity-80",
                      )}
                      style={{ boxShadow: "0 8px 20px rgba(0,0,0,0.35)" }}
                      disabled={disableAnswers}
                      onClick={() => onAnswer(answer)}
                    >
                      <span className="mr-2 font-semibold text-white/90">{answer.label}.</span>
                      {answer.content}
                    </button>
                  );
                })
              ) : (
                <p className="rounded-xl border border-white/30 bg-black/30 px-4 py-3 text-sm text-white/70">
                  {t("gamePage.modals.question.title")}
                </p>
              )}
            </div>
            {showExplanation && (
              <div className="rounded-2xl border-2 border-[#8a4a15] bg-[#2b1607]/90 p-4 text-sm text-[#f9d7a5] shadow-lg">
                <p className="font-semibold">{t("gamePage.modals.question.explanation")}</p>
                <p className="mt-2">
                  {pendingWrongAnswer?.explanation || t("gamePage.modals.question.noExplanation")}
                </p>
                <Button
                  className="mt-4 w-full rounded-lg border-2 border-[#4a3219] bg-[#201409] px-4 py-3 text-white hover:bg-[#2a1a0c] hover:border-[#614021]"
                  onClick={onContinue}
                >
                  {t("gamePage.actions.continue")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

type VictoryDialogProps = {
  open: boolean;
  xp: number;
  xpBonus?: boolean;
  isFinal: boolean;
  enemyLabel: string;
  onContinue: () => void;
  onFinish?: () => void;
};

export const VictoryDialog = ({
  open,
  xp,
  xpBonus,
  isFinal,
  enemyLabel,
  onContinue,
  onFinish,
}: VictoryDialogProps) => {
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
