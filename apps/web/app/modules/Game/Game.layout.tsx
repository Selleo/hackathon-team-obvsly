import { useNavigate } from "@remix-run/react";
import { useMemo, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import GameBackground from "~/assets/game/bg-dung.png";
import { Icon } from "~/components/Icon";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { setPageTitle } from "~/utils/setPageTitle";

import { EquipmentPanel } from "./Equipment.page";
import GamePage from "./Game.page";
import { ShopPanel } from "./Shop.page";
import { SkillTreePanel } from "./SkillsTree.page";

import type { MetaFunction } from "@remix-run/react";

type GamePanel = "combat" | "skills" | "equipment" | "shop";

type NavItem = {
  id: GamePanel;
  label: string;
  description: string;
};

export const meta: MetaFunction = ({ matches }) => setPageTitle(matches, "pages.play");

const GAME_CARD_STYLE: CSSProperties = {
  width: "min(90vh, calc(100vw - 32px))",
  height: "min(90vh, calc(100vw - 32px))",
  maxWidth: "min(90vh, calc(100vw - 32px))",
};
const SIDEBAR_WIDTH = 280;
const SIDEBAR_GAP = 16;

export default function GameLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [activePanel, setActivePanel] = useState<GamePanel>("combat");
  const portalTarget = typeof document !== "undefined" ? document.body : null;

  const navItems: NavItem[] = useMemo(
    () => [
      {
        id: "combat",
        label: t("gamePage.tabs.game"),
        description: t("gamePage.tabsDescription.game"),
      },
      {
        id: "skills",
        label: t("gamePage.tabs.skillTree"),
        description: t("gamePage.tabsDescription.skillTree"),
      },
      {
        id: "equipment",
        label: t("gamePage.tabs.inventory"),
        description: t("gamePage.tabsDescription.inventory"),
      },
      {
        id: "shop",
        label: t("gamePage.tabs.shop"),
        description: t("gamePage.tabsDescription.shop"),
      },
    ],
    [t],
  );

  const renderNavMenu = (className?: string) => (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-[32px] border border-white/15 bg-white/5 p-4 text-white shadow-2xl backdrop-blur",
        className,
      )}
    >
      {navItems.map((item) => {
        const isActive = activePanel === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActivePanel(item.id)}
            className={cn(
              "rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
              isActive
                ? "border-white bg-white/15 text-white"
                : "border-white/10 text-white/60 hover:border-white/30 hover:text-white",
            )}
          >
            <p className="font-semibold">{item.label}</p>
            <p className="text-sm text-white/70">{item.description}</p>
          </button>
        );
      })}
    </div>
  );

  const renderActivePanel = () => {
    switch (activePanel) {
      case "skills":
        return <SkillTreePanel variant="overlay" />;
      case "equipment":
        return <EquipmentPanel variant="overlay" />;
      case "shop":
        return <ShopPanel variant="overlay" />;
      case "combat":
      default:
        return <GamePage />;
    }
  };

  const handleClose = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/");
  };

  if (!portalTarget) return null;

  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-40">
      <div className="absolute inset-0 bg-[#333333aa] backdrop-blur-md" aria-hidden />
      <div className="relative flex min-h-full w-full flex-col items-center justify-center p-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleClose}
          className="absolute right-6 top-6 z-10 text-white hover:bg-white/15"
          aria-label={t("common.button.goBack")}
        >
          <Icon name="X" className="size-5" />
        </Button>
        <div className="flex w-full max-w-full flex-col items-center gap-6">
          <div className="w-full max-w-sm lg:hidden">{renderNavMenu()}</div>
          <div className="relative" style={GAME_CARD_STYLE}>
            <div
              className="pointer-events-auto hidden lg:block"
              style={{
                position: "absolute",
                width: SIDEBAR_WIDTH,
                left: -(SIDEBAR_WIDTH + SIDEBAR_GAP),
                top: "50%",
                transform: "translateY(-50%)",
              }}
            >
              {renderNavMenu()}
            </div>
            <div
              className="relative flex h-full flex-col overflow-hidden rounded-[40px] border border-white/15 bg-cover bg-center bg-no-repeat shadow-2xl"
              style={{ backgroundImage: `url(${GameBackground})`, width: "100%", height: "100%" }}
            >
              <div className="absolute inset-0 bg-black/35" aria-hidden />
              <section className="relative z-10 flex h-full w-full flex-col overflow-hidden p-4 text-white sm:p-8">
                <div className="flex-1 overflow-hidden rounded-[28px] border border-white/10 bg-black/35 p-4 sm:p-6">
                  <div className="h-full overflow-y-auto pr-1">{renderActivePanel()}</div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>,
    portalTarget,
  );
}
