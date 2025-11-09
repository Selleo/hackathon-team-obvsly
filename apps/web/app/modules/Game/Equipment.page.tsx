import { useTranslation } from "react-i18next";

import { PageWrapper } from "~/components/PageWrapper";
import { Icon } from "~/components/Icon";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent } from "~/components/ui/card";
import { cn } from "~/lib/utils";

type EquipmentSlot = {
  key: "weapon" | "shield" | "armor" | "trinket";
  icon: "Flame" | "HandCoins" | "Hat" | "Course";
};

type SampleItem = {
  key: "flameBlade" | "obsidianShield" | "wisdomCharm";
  slot: EquipmentSlot["key"];
  rarity: "legendary" | "epic" | "rare";
  icon: EquipmentSlot["icon"];
};

const slots: EquipmentSlot[] = [
  { key: "weapon", icon: "Flame" },
  { key: "shield", icon: "HandCoins" },
  { key: "armor", icon: "Hat" },
  { key: "trinket", icon: "Course" },
];

const sampleItems: SampleItem[] = [
  { key: "flameBlade", slot: "weapon", rarity: "legendary", icon: "Flame" },
  { key: "obsidianShield", slot: "shield", rarity: "epic", icon: "HandCoins" },
  { key: "wisdomCharm", slot: "trinket", rarity: "rare", icon: "Course" },
];

type EquipmentPanelProps = {
  variant?: "page" | "overlay";
};

export const EquipmentPanel = ({ variant = "page" }: EquipmentPanelProps) => {
  const { t } = useTranslation();
  const isOverlay = variant === "overlay";

  const headerAccent = isOverlay ? "text-primary-200" : "text-primary-700";
  const headerTitle = isOverlay ? "text-white" : "text-neutral-950";
  const descriptionText = isOverlay ? "text-white/80" : "text-neutral-700";
  const slotCardClass = isOverlay
    ? "border-white/20 bg-white/5 text-white backdrop-blur"
    : "border border-neutral-100 bg-white text-neutral-900 shadow-sm";
  const slotIconClass = isOverlay
    ? "border-white/20 bg-white/10 text-white"
    : "border-neutral-100 bg-neutral-50 text-neutral-700";
  const slotSubtext = isOverlay ? "text-white/70" : "text-neutral-500";
  const listTitle = isOverlay ? "text-white" : "text-neutral-900";
  const listSubtitle = isOverlay ? "text-white/70" : "text-neutral-600";
  const badgeBase =
    variant === "overlay" ? "border-white/30 text-white bg-white/10" : "border-primary-200";

  const rarityClasses: Record<
    SampleItem["rarity"],
    { overlay: string; page: string }
  > = {
    legendary: {
      overlay: "border-amber-200/60 bg-amber-400/20 text-amber-50",
      page: "border-amber-300 bg-amber-50 text-amber-800",
    },
    epic: {
      overlay: "border-violet-300/60 bg-violet-400/20 text-violet-50",
      page: "border-violet-300 bg-violet-50 text-violet-800",
    },
    rare: {
      overlay: "border-sky-300/60 bg-sky-400/20 text-sky-50",
      page: "border-sky-300 bg-sky-50 text-sky-800",
    },
  };

  return (
    <div className={cn("flex h-full flex-col gap-6", isOverlay ? "text-white" : "text-inherit")}>
      <header className="space-y-2">
        <p className={cn("details-sm font-semibold uppercase tracking-wide", headerAccent)}>
          {t("gamePage.tabs.inventory")}
        </p>
        <h1 className={cn("h4", headerTitle)}>{t("gamePage.inventory.title")}</h1>
        <p className={cn("body-lg-md", descriptionText)}>{t("gamePage.inventory.description")}</p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        {slots.map((slot) => (
          <Card key={slot.key} className={cn("rounded-3xl", slotCardClass)}>
            <CardContent className="flex items-center gap-4 p-5">
              <div
                className={cn(
                  "flex size-14 items-center justify-center rounded-2xl border",
                  slotIconClass,
                )}
              >
                <Icon name={slot.icon} className="size-6" />
              </div>
              <div className="flex flex-col">
                <p className="font-semibold">{t(`gamePage.inventory.slots.${slot.key}`)}</p>
                <span className={cn("text-sm", slotSubtext)}>
                  {t("gamePage.inventory.empty")}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className={cn("font-semibold", listTitle)}>{t("gamePage.inventory.sampleTitle")}</p>
            <span className={cn("text-sm", listSubtitle)}>
              {t("gamePage.inventory.sampleSubtitle")}
            </span>
          </div>
          <Badge className={cn("px-4 py-1", badgeBase)}>{t("gamePage.inventory.cta")}</Badge>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {sampleItems.map((item) => (
            <Card
              key={item.key}
              className={cn(
                "rounded-2xl border",
                isOverlay ? "border-white/15 bg-white/5" : "border-neutral-100 bg-white shadow-sm",
              )}
            >
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex size-10 items-center justify-center rounded-xl border",
                        slotIconClass,
                      )}
                    >
                      <Icon name={item.icon} className="size-5" />
                    </div>
                    <div>
                      <p className="font-semibold">
                        {t(`gamePage.inventory.items.${item.key}.name`)}
                      </p>
                      <p className={cn("text-xs uppercase tracking-wide", slotSubtext)}>
                        {t(`gamePage.inventory.slots.${item.slot}`)}
                      </p>
                    </div>
                  </div>
                  <Badge
                    className={cn(
                      "px-2 py-0.5 text-xs",
                      rarityClasses[item.rarity][isOverlay ? "overlay" : "page"],
                    )}
                  >
                    {t(`gamePage.inventory.rarity.${item.rarity}`)}
                  </Badge>
                </div>
                <p className={cn("text-sm", listSubtitle)}>
                  {t(`gamePage.inventory.items.${item.key}.bonus`)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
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
