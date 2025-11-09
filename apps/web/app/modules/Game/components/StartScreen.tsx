import { Button } from "~/components/ui/button";
import { useTranslation } from "react-i18next";

type StartScreenProps = {
  isBusy: boolean;
  isDefeated: boolean;
  onPlay: () => void;
  onRetry: () => void;
  onRegenerate: () => void;
  onGenerate: () => void;
  isRegenerating: boolean;
  isGenerating: boolean;
  isRetrying: boolean;
};

export const StartScreen = ({
  isBusy,
  isDefeated,
  onPlay,
  onRetry,
  onRegenerate,
  onGenerate,
  isRegenerating,
  isGenerating,
  isRetrying,
}: StartScreenProps) => {
  const { t } = useTranslation();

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
          <Button onClick={onRetry} disabled={isRetrying}>
            {isRetrying ? t("gamePage.actions.resetting") : t("gamePage.actions.retry")}
          </Button>
          <Button onClick={onRegenerate} disabled={isRegenerating || isBusy}>
            {isRegenerating
              ? t("gamePage.actions.regenerating")
              : t("gamePage.actions.regenerate")}
          </Button>
          <Button variant="secondary" onClick={onGenerate} disabled={isGenerating || isBusy}>
            {isGenerating ? t("gamePage.actions.generating") : t("gamePage.actions.generate")}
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
      <Button size="lg" onClick={onPlay} disabled={isBusy}>
        {isBusy ? t("gamePage.actions.generating") : t("gamePage.actions.play")}
      </Button>
    </div>
  );
};
