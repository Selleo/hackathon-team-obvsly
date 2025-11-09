import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { equipmentQueryKey, shopQueryKey, useBuyItem, useBuybackItem, useSellItem, useShop } from "~/api/queries";
import { Icon } from "~/components/Icon";
import { PageWrapper } from "~/components/PageWrapper";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Skeleton } from "~/components/ui/skeleton";
import { useToast } from "~/components/ui/use-toast";
import { cn } from "~/lib/utils";

import type { EquipmentItem, ShopOffer } from "~/types/equipment";
import type { IconName } from "~/types/shared";

type ShopPanelProps = {
  variant?: "page" | "overlay";
};

const SLOT_ICONS: Record<ShopOffer["slot"], IconName> = {
  helm: "Hat",
  chest: "Course",
  legs: "Multi",
  boots: "User",
  shield: "HandCoins",
};

const formatErrorMessage = (payload?: { message?: string | string[] }, fallback?: string) => {
  if (!payload) return fallback;
  if (typeof payload.message === "string") return payload.message;
  if (Array.isArray(payload.message)) return payload.message.join("\n");
  return fallback;
};

const truncateCourse = (course?: string, fallback?: string) => {
  if (!course || !course.trim()) return fallback;
  const trimmed = course.trim();
  if (trimmed.length <= 20) return trimmed;
  return `${trimmed.slice(0, 20)}…`;
};

export const ShopPanel = ({ variant = "page" }: ShopPanelProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isOverlay = variant === "overlay";

  const shopQuery = useShop();

  const buyMutation = useBuyItem({
    onSuccess: (data) => {
      queryClient.setQueryData(shopQueryKey, data);
      queryClient.invalidateQueries({ queryKey: equipmentQueryKey });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const sellMutation = useSellItem({
    onSuccess: (data) => {
      queryClient.setQueryData(shopQueryKey, data);
      queryClient.invalidateQueries({ queryKey: equipmentQueryKey });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const buybackMutation = useBuybackItem({
    onSuccess: (data) => {
      queryClient.setQueryData(shopQueryKey, data);
      queryClient.invalidateQueries({ queryKey: equipmentQueryKey });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const offers = shopQuery.data?.offers ?? [];
  const backpack = shopQuery.data?.backpack ?? [];
  const buybacks = shopQuery.data?.buybacks ?? [];
  const gold = shopQuery.data?.gold ?? 0;

  const pendingBuy = buyMutation.variables?.offerId;
  const pendingSell = sellMutation.variables?.itemId;
  const pendingBuyback = buybackMutation.variables?.buybackId;

  const headerAccent = isOverlay ? "text-primary-200" : "text-primary-700";
  const headerTitle = isOverlay ? "text-white" : "text-neutral-950";
  const descriptionText = isOverlay ? "text-white/80" : "text-neutral-700";
  const cardSurface = isOverlay ? "border-white/15 bg-black/60 backdrop-blur-sm text-white" : "border-neutral-200 bg-white/95 backdrop-blur-sm text-neutral-900 shadow-sm";
  const borderMuted = isOverlay ? "border-white/20" : "border-neutral-200";
  const secondaryText = isOverlay ? "text-white/70" : "text-neutral-500";

  const renderLoading = () => (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={`shop-skeleton-${index}`} className={cn("h-48 rounded-3xl border", cardSurface)} />
      ))}
    </div>
  );

  const renderError = () => (
    <Alert variant="destructive" className={cn(isOverlay && "border-white/40 bg-white/10 text-white")}>
      <AlertTitle>{t("gamePage.error.title")}</AlertTitle>
      <AlertDescription>
        {formatErrorMessage(shopQuery.error?.response?.data, t("gamePage.error.description"))}
      </AlertDescription>
      <div className="mt-4">
        <Button
          variant={isOverlay ? "secondary" : "outline"}
          onClick={() => shopQuery.refetch()}
          disabled={shopQuery.isLoading}
        >
          {t("gamePage.actions.retry")}
        </Button>
      </div>
    </Alert>
  );

const renderOfferCard = (offer: ShopOffer) => {
    const isAffordable = gold >= offer.price;
    return (
      <Card key={offer.id} className={cn("rounded-3xl border", cardSurface)}>
        <CardContent className="flex flex-col gap-4 p-5">
          <div
            className={cn(
              "flex size-14 items-center justify-center rounded-2xl border",
              isOverlay ? "border-white/30 bg-white/10" : "border-neutral-200 bg-neutral-50",
            )}
          >
            <Icon name={SLOT_ICONS[offer.slot]} className={cn("size-6", isOverlay ? "text-white" : "text-neutral-700")} />
          </div>
          <span className={cn("text-sm", secondaryText, "line-clamp-1 break-words")}>
            {t("gamePage.inventory.courseLabel", {
              course: truncateCourse(offer.courseTitle, t("gamePage.inventory.unknownCourse")),
            })}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{t("gamePage.inventory.resistance", { value: offer.resistancePercent })}</Badge>
            <Badge>{t("gamePage.shop.price", { value: offer.price })}</Badge>
          </div>
          <Button
            variant="outline"
            className={cn("w-full border", isOverlay ? "text-white border-white/30 bg-white/10 hover:bg-white/20" : "text-neutral-900 border-neutral-200 hover:bg-neutral-50")}
          onClick={() => buyMutation.mutate({ offerId: offer.userOfferId })}
          disabled={(buyMutation.isPending && pendingBuy === offer.userOfferId) || !isAffordable}
        >
          {buyMutation.isPending && pendingBuy === offer.userOfferId
              ? t("gamePage.shop.actions.buying")
              : isAffordable
                ? t("gamePage.shop.actions.buy")
                : t("gamePage.shop.notEnoughGold")}
          </Button>
        </CardContent>
      </Card>
    );
  };

  const renderBackpackItem = (item: EquipmentItem) => (
    <Card key={item.id} className={cn("rounded-2xl border", cardSurface)}>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex size-12 items-center justify-center rounded-xl border",
                isOverlay ? "border-white/30 bg-white/10" : "border-neutral-200 bg-neutral-50",
              )}
            >
              <Icon name={SLOT_ICONS[item.slot]} className={cn("size-5", isOverlay ? "text-white" : "text-neutral-700")} />
            </div>
            <div>
              <p className="font-semibold">{t(`gamePage.inventory.slots.${item.slot}`)}</p>
              <p className={cn("text-sm", secondaryText)}>
                {t("gamePage.inventory.courseLabel", {
                  course: truncateCourse(item.courseTitle, t("gamePage.inventory.unknownCourse")),
                })}
              </p>
            </div>
          </div>
          <Badge className={cn("px-2 py-0.5 text-xs", isOverlay ? "border-white/30 bg-white/10 text-white" : "border-neutral-200 bg-neutral-50")}>
            {t("gamePage.shop.sellPrice", { value: item.sellPrice ?? 0 })}
          </Badge>
        </div>
        <p className={cn("text-sm", secondaryText)}>
          {t("gamePage.inventory.resistance", { value: item.resistancePercent })}
        </p>
        <Button
          variant="outline"
          className={cn("w-full border", isOverlay ? "text-white border-white/30 bg-white/10 hover:bg-white/20" : "text-neutral-900 border-neutral-200 hover:bg-neutral-50")}
          onClick={() => sellMutation.mutate({ itemId: item.id })}
          disabled={sellMutation.isPending && pendingSell === item.id}
        >
          {sellMutation.isPending && pendingSell === item.id
            ? t("gamePage.shop.actions.selling")
            : t("gamePage.shop.actions.sell")}
        </Button>
      </CardContent>
    </Card>
  );

  const renderContent = () => {
    if (shopQuery.isError && !shopQuery.data) {
      return renderError();
    }

    if (shopQuery.isLoading || !shopQuery.data) {
      return renderLoading();
    }

    return (
      <div className="flex flex-col gap-6">
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className={cn("font-semibold", isOverlay ? "text-white" : "text-neutral-900")}>
                {t("gamePage.shop.offers")}
              </p>
              <p className={cn("text-sm", secondaryText, "line-clamp-2 break-words")}>
                {t("gamePage.shop.description")}
              </p>
            </div>
            <Badge className={cn("px-3 py-1", isOverlay ? "border-white/30 bg-white/10 text-white" : "border-neutral-200 bg-neutral-50")}>
              {t("gamePage.shop.gold", { amount: gold })}
            </Badge>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {offers.length ? (
              offers.map(renderOfferCard)
            ) : (
              <p className={cn("text-sm", secondaryText)}>{t("gamePage.shop.noOffers")}</p>
            )}
          </div>
        </section>

        <div className="grid gap-6 2xl:grid-cols-2">
          <section className="space-y-4">
            <p className={cn("font-semibold", isOverlay ? "text-white" : "text-neutral-900")}>
              {t("gamePage.shop.backpack")}
            </p>
            <div className={cn("rounded-3xl border p-4", cardSurface, borderMuted)}>
              {backpack.length === 0 ? (
                <p className={cn("text-sm", secondaryText)}>{t("gamePage.shop.emptyBackpack")}</p>
              ) : (
                <ScrollArea className="max-h-[420px] pr-2">
                  <div className="flex flex-col gap-3">
                    {backpack.map(renderBackpackItem)}
                  </div>
                </ScrollArea>
              )}
            </div>
          </section>

          <section className="space-y-4">
            <p className={cn("font-semibold", isOverlay ? "text-white" : "text-neutral-900")}>
              {t("gamePage.shop.buybacks")}
            </p>
            <div className={cn("rounded-3xl border p-4", cardSurface, borderMuted)}>
              {buybacks.length === 0 ? (
                <p className={cn("text-sm", secondaryText)}>{t("gamePage.shop.noOffers")}</p>
              ) : (
                <ScrollArea className="max-h-[420px] pr-2">
                  <div className="flex flex-col gap-3">
                    {buybacks.map((buyback) => (
                      <Card key={buyback.id} className={cn("rounded-2xl border", cardSurface)}>
                        <CardContent className="flex flex-col gap-3 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={cn(
                                  "flex size-12 items-center justify-center rounded-xl border",
                                  isOverlay ? "border-white/30 bg-white/10" : "border-neutral-200 bg-neutral-50",
                                )}
                              >
                                <Icon name={SLOT_ICONS[buyback.slot]} className={cn("size-5", isOverlay ? "text-white" : "text-neutral-700")} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold line-clamp-1 break-words">
                                  {t(`gamePage.inventory.slots.${buyback.slot}`)}
                                </p>
                                <p className={cn("text-sm", secondaryText, "line-clamp-1 break-words")}>
                                  {t("gamePage.inventory.courseLabel", {
                                    course: truncateCourse(buyback.courseTitle, t("gamePage.inventory.unknownCourse")),
                                  })}
                                </p>
                              </div>
                            </div>
                            <Badge className={cn("px-2 py-0.5 text-xs", isOverlay ? "border-white/30 bg-white/10 text-white" : "border-neutral-200 bg-neutral-50")}>
                              {t("gamePage.shop.price", { value: buyback.price })}
                            </Badge>
                          </div>
                          <p className={cn("text-sm", secondaryText)}>
                            {t("gamePage.inventory.resistance", { value: buyback.resistancePercent })}
                          </p>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full border",
                              isOverlay ? "text-white border-white/30 bg-white/10 hover:bg-white/20" : "text-neutral-900 border-neutral-200 hover:bg-neutral-50",
                            )}
                            onClick={() => buybackMutation.mutate({ buybackId: buyback.id })}
                            disabled={buybackMutation.isPending && pendingBuyback === buyback.id}
                          >
                            {buybackMutation.isPending && pendingBuyback === buyback.id
                              ? t("gamePage.shop.actions.buying")
                              : gold >= buyback.price
                                ? t("gamePage.shop.actions.buy")
                                : t("gamePage.shop.notEnoughGold")}
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  };

  return (
    <div className={cn("flex h-full flex-col gap-6 p-8", isOverlay ? "text-white" : "text-inherit")}>
      <header className="space-y-2">
        <p className={cn("details-sm font-semibold uppercase tracking-wide", headerAccent)}>
          {t("gamePage.tabs.shop")}
        </p>
        <h1 className={cn("h4", headerTitle)}>{t("gamePage.shop.title")}</h1>
        <p className={cn("body-lg-md", descriptionText)}>{t("gamePage.shop.description")}</p>
      </header>
      {renderContent()}
    </div>
  );
};

export default function ShopPage() {
  return (
    <PageWrapper className="space-y-6">
      <ShopPanel variant="page" />
    </PageWrapper>
  );
}
