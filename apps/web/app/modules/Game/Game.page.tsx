import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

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
import { Separator } from "~/components/ui/separator";
import { setPageTitle } from "~/utils/setPageTitle";

import type { MetaFunction } from "@remix-run/react";
import type { DungeonData, DungeonEnemy } from "~/types/dungeon";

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

      {isLoadingState && (
        <Card>
          <CardHeader>
            <CardTitle>{t("gamePage.loading.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{t("gamePage.loading.description")}</p>
          </CardContent>
        </Card>
      )}

      {showError && !isLoadingState && (
        <Alert variant="destructive">
          <AlertTitle>{t("gamePage.error.title")}</AlertTitle>
          <AlertDescription>
            {isAxiosError(errorContent)
              ? formatErrorMessage(errorContent.response?.data, t("gamePage.error.description"))
              : t("gamePage.error.description")}
          </AlertDescription>
        </Alert>
      )}

      {!isLoadingState && !dungeon && !showError && (
        <Card>
          <CardHeader>
            <CardTitle>{t("gamePage.empty.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{t("gamePage.empty.description")}</p>
          </CardContent>
        </Card>
      )}

      {dungeon && !isLoadingState && (
        <Card>
          <CardHeader>
            <CardTitle>{t("gamePage.dailyDungeon")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 text-sm text-muted-foreground sm:grid-cols-2">
              <div>
                <span className="font-semibold text-foreground">{t("gamePage.fields.date")}:</span>
                <p>{new Date(dungeon.forDate).toLocaleDateString()}</p>
              </div>
              <div>
                <span className="font-semibold text-foreground">{t("gamePage.fields.maxHp")}:</span>
                <p>{dungeon.maxHp}</p>
              </div>
              <div>
                <span className="font-semibold text-foreground">{t("gamePage.fields.status")}:</span>
                <p className="capitalize">{dungeon.status.toLowerCase()}</p>
              </div>
              <div>
                <span className="font-semibold text-foreground">{t("gamePage.fields.enemyCount")}:</span>
                <p>{dungeon.enemies.length}</p>
              </div>
            </div>

            <Separator />

            <div className="space-y-6">
              {dungeon.enemies.length === 0 && (
                <p className="text-muted-foreground">{t("gamePage.noEnemies")}</p>
              )}
              {dungeon.enemies.map((enemy) => (
                <EnemyCard key={enemy.id} enemy={enemy} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </PageWrapper>
  );
}

function EnemyCard({ enemy }: { enemy: DungeonEnemy }) {
  const { t } = useTranslation();
  const enemyLabel = t("gamePage.enemyHeading", {
    position: enemy.position,
    kind: enemy.kind === "boss" ? t("gamePage.labels.boss") : t("gamePage.labels.mob"),
  });

  return (
    <Card className="border-muted">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="text-xl">{enemyLabel}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t("gamePage.coursePrefix")} {enemy.courseTitle ?? enemy.courseId}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2 text-sm">
          <Badge variant={enemy.kind === "boss" ? "destructive" : "secondary"}>{enemy.kind}</Badge>
          <span className="text-muted-foreground">
            {t("gamePage.labels.xp", { xp: enemy.xpReward })} · {" "}
            {t("gamePage.labels.damage", { damage: enemy.damageOnFail })}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {enemy.questions.map((question, index) => (
          <div key={question.id} className="space-y-2 rounded-lg border border-dashed p-4">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("gamePage.labels.questionNumber", { index: index + 1 })}
            </p>
            <p className="text-base font-medium text-foreground">{question.question}</p>
            <div className="grid gap-2 text-sm">
              {question.answers.map((answer) => (
                <p
                  key={`${question.id}-${answer.label}`}
                  className={answer.isCorrect ? "text-emerald-600" : "text-muted-foreground"}
                >
                  <span className="font-semibold">{answer.label}.</span> {answer.content}
                  {answer.isCorrect && ` · ${t("gamePage.labels.correct")}`}
                </p>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
