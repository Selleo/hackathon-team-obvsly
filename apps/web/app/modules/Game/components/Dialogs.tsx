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
  onOpenChange: (open: boolean) => void;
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
  if (!question) return null;
  const showExplanation = Boolean(pendingWrongAnswer);
  const disableAnswers = isSubmitting || Boolean(selectedAnswer) || showExplanation;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-none bg-transparent p-0 text-neutral-900 shadow-none">
        <div
          className="rounded-[32px] border border-amber-200/80 bg-cover bg-center p-6 shadow-2xl overflow-visible"
          style={{
            backgroundImage: `url(${ScrollTexture})`,
            backgroundSize: "165% 165%",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "center",
          }}
        >
          <DialogHeader className="text-left text-amber-900">
            <DialogTitle className="text-2xl font-serif">{t("gamePage.modals.question.title")}</DialogTitle>
            <DialogDescription className="text-base text-amber-900/80">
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
                    "w-full rounded-xl border border-amber-200/70 bg-white/70 px-4 py-3 text-left text-amber-950 transition",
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
