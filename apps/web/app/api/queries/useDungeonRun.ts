import { useMutation, useQuery, type UseMutationOptions } from "@tanstack/react-query";

import { ApiClient } from "../api-client";

import type { DungeonError } from "./useDungeon";
import type { DungeonRunState, AnswerQuestionResponse } from "~/types/dungeon";


export const dungeonRunQueryKey = ["gamification", "dungeon", "run"] as const;

export const useDungeonRun = (options?: { enabled?: boolean }) =>
  useQuery<DungeonRunState, DungeonError>({
    queryKey: dungeonRunQueryKey,
    queryFn: async () => {
      const response = await ApiClient.instance.get("/api/dungeons/run/today");
      return response.data.data as DungeonRunState;
    },
    enabled: options?.enabled ?? true,
    retry: false,
  });

export const useResetDungeonRun = (
  options?: UseMutationOptions<DungeonRunState, DungeonError, void>,
) =>
  useMutation<DungeonRunState, DungeonError, void>({
    mutationFn: async () => {
      const response = await ApiClient.instance.post("/api/dungeons/run/reset");
      return response.data.data as DungeonRunState;
    },
    ...options,
  });

export type SubmitDungeonAnswerVariables = {
  runId: string;
  encounterId: string;
  enemyId: string;
  questionId: string;
  answerLabel: "A" | "B" | "C" | "D";
  responseTimeMs?: number;
};

export const useSubmitDungeonAnswer = (
  options?: UseMutationOptions<AnswerQuestionResponse, DungeonError, SubmitDungeonAnswerVariables>,
) =>
  useMutation<AnswerQuestionResponse, DungeonError, SubmitDungeonAnswerVariables>({
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/dungeons/run/answer", payload);
      return response.data.data as AnswerQuestionResponse;
    },
    ...options,
  });
