import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  usePassiveSkillsTree,
  useResetPassiveSkills,
  useUnlockPassiveSkill,
} from "~/api/queries/usePassiveSkills";
import { PageWrapper } from "~/components/PageWrapper";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { useToast } from "~/components/ui/use-toast";
import { cn } from "~/lib/utils";
import { setPageTitle } from "~/utils/setPageTitle";

import type { MetaFunction } from "@remix-run/node";
import type { PassiveSkillEdge, PassiveSkillNode } from "~/types/passiveSkills";

export const meta: MetaFunction = ({ matches }) => setPageTitle(matches, "pages.skillTree");

type NodeState = "unlocked" | "available" | "locked";

const NODE_COLORS: Record<NodeState, string> = {
  unlocked: "bg-emerald-500 border-emerald-500 text-white",
  available: "bg-white border-primary-400 text-primary-900",
  locked: "bg-muted border-muted-foreground/20 text-muted-foreground",
};

const EDGE_COLORS: Record<NodeState, string> = {
  unlocked: "stroke-emerald-400",
  available: "stroke-primary-300",
  locked: "stroke-muted-foreground/30",
};

const TREE_WIDTH = 1200;
const TREE_HEIGHT = 640;
const TREE_PADDING = 120;
const NODE_WIDTH = 190;
const NODE_HEIGHT = 120;

export default function SkillsTreePage() {
  const { t } = useTranslation();
  const { toast } = useToast();

  const treeQuery = usePassiveSkillsTree();
  const unlockMutation = useUnlockPassiveSkill();
  const resetMutation = useResetPassiveSkills();

  const handleReset = async () => {
    try {
      const data = await resetMutation.mutateAsync();
      toast({
        title: t("skillTreePage.toast.resetSuccess"),
        description: t("skillTreePage.availablePoints", { count: data.skillPoints }),
      });
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: t("skillTreePage.toast.resetError"),
      });
    }
  };

  const handleUnlock = async (node: PassiveSkillNode) => {
    if (!treeQuery.data) return;
    try {
      await unlockMutation.mutateAsync({ nodeId: node.id });
      toast({
        title: t("skillTreePage.toast.unlockSuccess"),
        description: node.name,
      });
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: t("skillTreePage.toast.unlockError"),
      });
    }
  };

  const renderContent = () => {
    if (treeQuery.isLoading) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>{t("skillTreePage.states.loading")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[420px] w-full" />
          </CardContent>
        </Card>
      );
    }

    if (treeQuery.error) {
      return (
        <Alert variant="destructive">
          <AlertTitle>{t("skillTreePage.states.error")}</AlertTitle>
          <AlertDescription>{treeQuery.error.message}</AlertDescription>
        </Alert>
      );
    }

    const data = treeQuery.data;
    if (!data || !data.nodes.length) {
      return (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            {t("skillTreePage.states.empty")}
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <CardHeader className="space-y-3">
          <div>
            <CardTitle className="text-xl">{t("skillTreePage.title")}</CardTitle>
            <p className="text-muted-foreground">{t("skillTreePage.description")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="outline">
              {t("skillTreePage.availablePoints", { count: data.skillPoints })}
            </Badge>
            <div className="flex gap-2 text-sm text-muted-foreground">
              <LegendDot color="bg-muted" label={t("skillTreePage.legend.locked")} />
              <LegendDot color="bg-primary-300" label={t("skillTreePage.legend.available")} />
              <LegendDot color="bg-emerald-500" label={t("skillTreePage.legend.unlocked")} />
            </div>
            <div className="ml-auto flex gap-2">
              <Button
                variant="outline"
                onClick={handleReset}
                disabled={resetMutation.isPending || !data.unlockedNodeIds.length}
              >
                {resetMutation.isPending
                  ? t("skillTreePage.buttons.resetting")
                  : t("skillTreePage.buttons.reset")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <SkillTreeVisualizer
            tree={data}
            onUnlock={handleUnlock}
            isUnlocking={unlockMutation.isPending}
          />
        </CardContent>
      </Card>
    );
  };

  return (
    <PageWrapper className="space-y-6">
      <header className="flex flex-col gap-2">
        <p className="details-sm font-semibold uppercase tracking-wide text-primary-700">
          {t("skillTreePage.subtitle")}
        </p>
        <h1 className="h4 text-neutral-950">{t("skillTreePage.title")}</h1>
      </header>

      <TooltipProvider delayDuration={150}>{renderContent()}</TooltipProvider>
    </PageWrapper>
  );
}

const LegendDot = ({ color, label }: { color: string; label: string }) => (
  <span className="flex items-center gap-1.5">
    <span className={cn("h-2.5 w-2.5 rounded-full", color)} />
    {label}
  </span>
);

function SkillTreeVisualizer({
  tree,
  onUnlock,
  isUnlocking,
}: {
  tree: {
    nodes: PassiveSkillNode[];
    edges: PassiveSkillEdge[];
    unlockedNodeIds: string[];
    skillPoints: number;
  };
  onUnlock: (node: PassiveSkillNode) => void;
  isUnlocking: boolean;
}) {
  const { t } = useTranslation();

  const unlockedSet = useMemo(() => new Set(tree.unlockedNodeIds), [tree.unlockedNodeIds]);

  const parentsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    tree.edges.forEach((edge) => {
      const list = map.get(edge.childId) ?? [];
      list.push(edge.parentId);
      map.set(edge.childId, list);
    });
    return map;
  }, [tree.edges]);

  const coords = useMemo(() => {
    if (!tree.nodes.length) return new Map<string, { x: number; y: number }>();

    const xs = tree.nodes.map((node) => node.positionX);
    const ys = tree.nodes.map((node) => node.positionY);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;

    const map = new Map<string, { x: number; y: number }>();

    tree.nodes.forEach((node) => {
      const normX = (node.positionX - minX) / spanX;
      const normY = (node.positionY - minY) / spanY;

      map.set(node.id, {
        x: TREE_PADDING + normX * (TREE_WIDTH - TREE_PADDING * 2),
        y: TREE_PADDING + normY * (TREE_HEIGHT - TREE_PADDING * 2),
      });
    });

    return map;
  }, [tree.nodes]);

  const getNodeState = (node: PassiveSkillNode): NodeState => {
    if (unlockedSet.has(node.id)) return "unlocked";
    const parents = parentsMap.get(node.id) ?? [];
    const parentsUnlocked = parents.every((parentId) => unlockedSet.has(parentId));
    if (!parents.length || parentsUnlocked) return "available";
    return "locked";
  };

  const getEdgeState = (edge: PassiveSkillEdge): NodeState => {
    if (unlockedSet.has(edge.parentId) && unlockedSet.has(edge.childId)) return "unlocked";
    if (unlockedSet.has(edge.parentId)) return "available";
    return "locked";
  };

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${TREE_WIDTH} ${TREE_HEIGHT}`} className="h-[560px] w-full">
        {tree.edges.map((edge) => {
          const from = coords.get(edge.parentId);
          const to = coords.get(edge.childId);
          if (!from || !to) return null;
          return (
            <line
              key={edge.id}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              strokeWidth={4}
              className={cn(EDGE_COLORS[getEdgeState(edge)])}
              strokeLinecap="round"
            />
          );
        })}

        {tree.nodes.map((node) => {
          const coord = coords.get(node.id);
          if (!coord) return null;
          const state = getNodeState(node);
          const canAfford = tree.skillPoints >= node.cost;
          const isDisabled = state !== "available" || !canAfford || isUnlocking;
          const effectLabel =
            node.effectData && typeof node.effectData.type === "string"
              ? (node.effectData.type as string)
              : "—";

          return (
            <foreignObject
              key={node.id}
              x={coord.x - NODE_WIDTH / 2}
              y={coord.y - NODE_HEIGHT / 2}
              width={NODE_WIDTH}
              height={NODE_HEIGHT}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "flex h-full w-full flex-col rounded-2xl border px-4 py-3 text-left shadow-md transition focus:outline-none",
                      NODE_COLORS[state],
                      isDisabled && state === "available" ? "opacity-70" : "",
                    )}
                    onClick={() => !isDisabled && onUnlock(node)}
                    disabled={state === "locked" || isDisabled}
                  >
                    <span className="text-xs uppercase tracking-wide">{t(`skillTreePage.legend.${state}`)}</span>
                    <span className="text-sm font-semibold">{node.name}</span>
                    <span className="text-xs opacity-80">
                      {t("skillTreePage.tooltip.cost", { cost: node.cost })}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-left">
                  <p className="text-sm font-semibold">{node.name}</p>
                  <p className="text-xs text-muted-foreground">{node.description}</p>
                  <p className="mt-2 text-xs font-medium">
                    {t("skillTreePage.tooltip.effect")}:{" "}
                    <span className="font-normal text-muted-foreground">
                      {effectLabel}
                    </span>
                  </p>
                </TooltipContent>
              </Tooltip>
            </foreignObject>
          );
        })}
      </svg>
    </div>
  );
}
