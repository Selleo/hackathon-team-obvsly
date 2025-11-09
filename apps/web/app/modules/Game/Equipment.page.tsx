import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  equipmentQueryKey,
  useEquipItem,
  useEquipment,
  useUnequipItem,
} from "~/api/queries/useEquipment";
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

import type { ItemSlot } from "@repo/shared";
import type { EquipmentItem } from "~/types/equipment";
import type { IconName } from "~/types/shared";

type EquipmentPanelProps = {
  variant?: "page" | "overlay";
};

type EquipmentErrorShape = { message?: string | string[] };

const SLOT_ORDER: ItemSlot[] = ["helm", "chest", "legs", "boots", "shield"];

const SLOT_ICONS: Record<ItemSlot, IconName> = {
  helm: "Hat",
  chest: "Course",
  legs: "Multi",
  boots: "User",
  shield: "HandCoins",
};

const formatErrorMessage = (payload?: EquipmentErrorShape, fallback?: string) => {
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

const getCardSurface = (isOverlay: boolean) =>
  isOverlay ? "border-white/15 bg-black/60 backdrop-blur-sm text-white" : "border-neutral-200 bg-white/95 backdrop-blur-sm text-neutral-950 shadow-sm";

const getMutedText = (isOverlay: boolean) => (isOverlay ? "text-white/70" : "text-neutral-500");

const getBadgeVariant = (isOverlay: boolean) =>
  isOverlay ? "border-white/20 bg-white/10 text-white" : "border-neutral-200 bg-neutral-50 text-neutral-800";

const getButtonTone = (isOverlay: boolean) =>
  isOverlay
    ? "text-white border-white/30 bg-white/10 hover:bg-white/20"
    : "text-neutral-900 border-neutral-200 hover:bg-neutral-50";

export const EquipmentPanel = ({ variant = "page" }: EquipmentPanelProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isOverlay = variant === "overlay";

  const equipmentQuery = useEquipment();

  const equipMutation = useEquipItem({
    onSuccess: (data) => {
      queryClient.setQueryData(equipmentQueryKey, data);
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const unequipMutation = useUnequipItem({
    onSuccess: (data) => {
      queryClient.setQueryData(equipmentQueryKey, data);
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t("gamePage.error.title"),
        description: formatErrorMessage(error.response?.data, t("gamePage.error.description")),
      });
    },
  });

  const inventory = equipmentQuery.data;
  const backpackItems = inventory?.backpack ?? [];

  const pendingEquipId = equipMutation.variables?.itemId;
  const pendingUnequipId = unequipMutation.variables?.itemId;

  const renderLoading = () => (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton
          key={`equipment-skeleton-${index}`}
          className={cn("h-40 rounded-3xl border", getCardSurface(isOverlay))}
        />
      ))}
    </div>
  );

  const renderError = () => (
    <Alert variant="destructive" className={cn(isOverlay && "border-white/40 bg-white/10 text-white")}>
      <AlertTitle>{t("gamePage.error.title")}</AlertTitle>
      <AlertDescription>
        {formatErrorMessage(
          equipmentQuery.error?.response?.data,
          t("gamePage.error.description"),
        )}
      </AlertDescription>
      <div className="mt-4">
        <Button
          variant={isOverlay ? "secondary" : "outline"}
          onClick={() => equipmentQuery.refetch()}
          disabled={equipmentQuery.isLoading}
        >
          {t("gamePage.actions.retry")}
        </Button>
      </div>
    </Alert>
  );

  const handleEquip = (itemId: string) => {
    equipMutation.mutate({ itemId });
  };

  const handleUnequip = (itemId: string) => {
    unequipMutation.mutate({ itemId });
  };

  const slotCards = useMemo(() => {
    if (!inventory) return [];
    return SLOT_ORDER.map((slot) => ({
      slot,
      item: inventory.equipped[slot] ?? null,
    }));
  }, [inventory]);

  const headerAccent = isOverlay ? "text-primary-200" : "text-primary-700";
  const headerTitle = isOverlay ? "text-white" : "text-neutral-950";
  const descriptionText = isOverlay ? "text-white/80" : "text-neutral-700";

  const cardSurface = getCardSurface(isOverlay);
  const mutedText = getMutedText(isOverlay);
  const badgeTone = getBadgeVariant(isOverlay);
  const buttonTone = getButtonTone(isOverlay);

  const renderSlotCard = (slot: ItemSlot, item: EquipmentItem | null) => (
    <Card key={slot} className={cn("rounded-3xl border", cardSurface)}>
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-4">
          <div
            className={cn(
              "flex size-14 items-center justify-center rounded-2xl border",
              isOverlay ? "border-white/30 bg-white/10" : "border-neutral-200 bg-neutral-50",
            )}
          >
            <Icon name={SLOT_ICONS[slot]} className={cn("size-6", isOverlay ? "text-white" : "text-neutral-700")} />
          </div>
          <div className="flex flex-col">
            <p className="font-semibold">{t(`gamePage.inventory.slots.${slot}`)}</p>
            <span className={cn("text-sm", mutedText)}>
              {item
                ? t("gamePage.inventory.courseLabel", {
                    course: truncateCourse(item.courseTitle, t("gamePage.inventory.unknownCourse")),
                  })
                : t("gamePage.inventory.emptySlot")}
            </span>
          </div>
        </div>

        {item && (
          <div
            className={cn(
              "flex flex-col gap-3 rounded-2xl border border-dashed p-3",
              isOverlay ? "border-white/10" : "border-neutral-200",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={cn("px-2 py-0.5 text-xs", badgeTone)}>
                {t("gamePage.inventory.resistance", { value: item.resistancePercent })}
              </Badge>
              <Badge className={cn("px-2 py-0.5 text-xs", badgeTone)}>
                {t(`gamePage.inventory.locations.${item.location}`)}
              </Badge>
            </div>
            <p className={cn("text-sm", mutedText)}>
              {t("gamePage.inventory.courseLabel", {
                course: truncateCourse(item.courseTitle, t("gamePage.inventory.unknownCourse")),
              })}
            </p>
            <Button
              variant="outline"
              className={cn("w-full border", buttonTone)}
              onClick={() => handleUnequip(item.id)}
              disabled={unequipMutation.isPending && pendingUnequipId === item.id}
            >
              {unequipMutation.isPending && pendingUnequipId === item.id
                ? t("gamePage.inventory.actions.unequipping")
                : t("gamePage.inventory.actions.unequip")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );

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
              <Icon
                name={SLOT_ICONS[item.slot]}
                className={cn("size-5", isOverlay ? "text-white" : "text-neutral-700")}
              />
            </div>
            <div>
              <p className="font-semibold">{t(`gamePage.inventory.slots.${item.slot}`)}</p>
              <p className={cn("text-sm", mutedText)}>
                {t("gamePage.inventory.courseLabel", {
                  course: truncateCourse(item.courseTitle, t("gamePage.inventory.unknownCourse")),
                })}
              </p>
            </div>
          </div>
          <Badge className={cn("px-2 py-0.5 text-xs", badgeTone)}>
            {t(`gamePage.inventory.sources.${item.source}`)}
          </Badge>
        </div>
        <p className={cn("text-sm", mutedText)}>
          {t("gamePage.inventory.resistance", { value: item.resistancePercent })}
        </p>
        <Button
          variant="outline"
          className={cn("w-full border", buttonTone)}
          onClick={() => handleEquip(item.id)}
          disabled={equipMutation.isPending && pendingEquipId === item.id}
        >
          {equipMutation.isPending && pendingEquipId === item.id
            ? t("gamePage.inventory.actions.equipping")
            : t("gamePage.inventory.actions.equip")}
        </Button>
      </CardContent>
    </Card>
  );

  const renderContent = () => {
    const currentInventory = equipmentQuery.data;
    if (equipmentQuery.isError && !equipmentQuery.data) {
      return renderError();
    }

    if (equipmentQuery.isLoading || !currentInventory) {
      return renderLoading();
    }

    return (
      <div className="flex flex-col gap-6 xl:flex-row">
        <section className="flex-1 space-y-4">
          <div>
            <p className={cn("font-semibold", isOverlay ? "text-white" : "text-neutral-900")}>
              {t("gamePage.inventory.sections.equipped")}
            </p>
            <p className={cn("text-sm", mutedText)}>
              {t("gamePage.inventory.description")}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
            {slotCards.map(({ slot, item }) => renderSlotCard(slot, item))}
          </div>
        </section>

        <section className="flex-1 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className={cn("font-semibold", isOverlay ? "text-white" : "text-neutral-900")}>
                {t("gamePage.inventory.sections.backpack")}
              </p>
              <p className={cn("text-sm", mutedText)}>
                {t("gamePage.inventory.capacity", {
                  current: backpackItems.length,
                  capacity: currentInventory.capacity,
                })}
              </p>
            </div>
          </div>
          <div className={cn("rounded-3xl border p-4", cardSurface)}>
            {backpackItems.length === 0 ? (
              <p className={cn("text-sm", mutedText)}>{t("gamePage.inventory.emptyBackpack")}</p>
            ) : (
              <ScrollArea className="max-h-[420px] pr-2">
                <div className="flex flex-col gap-3">
                  {backpackItems.map((item) => renderBackpackItem(item))}
                </div>
              </ScrollArea>
            )}
          </div>
        </section>
      </div>
    );
  };

  return (
    <div className={cn("flex h-full flex-col gap-6 p-8", isOverlay ? "text-white" : "text-inherit")}>
      <header className="space-y-2">
        <p className={cn("details-sm font-semibold uppercase tracking-wide", headerAccent)}>
          {t("gamePage.tabs.inventory")}
        </p>
        <h1 className={cn("h4", headerTitle)}>{t("gamePage.inventory.title")}</h1>
        <p className={cn("body-lg-md", descriptionText)}>{t("gamePage.inventory.description")}</p>
      </header>
      {renderContent()}
    </div>
  );
};

export default function EquipmentPage() {
  return (
    <PageWrapper className="space-y-6">
      <EquipmentPanel variant="page" />
    </PageWrapper>
  );
}
