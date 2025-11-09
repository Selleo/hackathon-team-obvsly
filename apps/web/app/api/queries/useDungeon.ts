import { useMutation, useQuery, type UseMutationOptions } from "@tanstack/react-query";

import { ApiClient } from "../api-client";

import type { AxiosError } from "axios";
import type { DungeonData } from "~/types/dungeon";

export type DungeonError = AxiosError<{ message?: string | string[] }>; 

export const dungeonQueryKey = ["gamification", "dungeon", "today"] as const;

export const dungeonQueryOptions = () => ({
  queryKey: dungeonQueryKey,
  queryFn: async () => {
    const response = await ApiClient.instance.get("/api/dungeons/today");
    return response.data.data as DungeonData;
  },
  retry: false,
});

export const useDungeon = () => useQuery<DungeonData, DungeonError>(dungeonQueryOptions());

const baseMutationConfig = {
  mutationKey: ["gamification", "dungeon", "mutations"],
};

export const useGenerateDungeon = (
  options?: UseMutationOptions<DungeonData, DungeonError, void>,
) =>
  useMutation<DungeonData, DungeonError, void>({
    ...baseMutationConfig,
    mutationFn: async () => {
      const response = await ApiClient.instance.post("/api/dungeons/generate");
      return response.data.data as DungeonData;
    },
    ...options,
  });

export const useRegenerateDungeon = (
  options?: UseMutationOptions<DungeonData, DungeonError, void>,
) =>
  useMutation<DungeonData, DungeonError, void>({
    ...baseMutationConfig,
    mutationFn: async () => {
      const response = await ApiClient.instance.post("/api/dungeons/regenerate");
      return response.data.data as DungeonData;
    },
    ...options,
  });
