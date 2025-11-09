import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiClient } from "../api-client";

import type { AxiosError } from "axios";
import type { PassiveSkillTree } from "~/types/passiveSkills";

export const passiveSkillsQueryKey = ["gamification", "passiveSkills", "tree"] as const;

export const usePassiveSkillsTree = () =>
  useQuery<PassiveSkillTree, AxiosError>({
    queryKey: passiveSkillsQueryKey,
    queryFn: async () => {
      const response = await ApiClient.instance.get("/api/passive-skills/tree");
      return response.data.data as PassiveSkillTree;
    },
    staleTime: 1000 * 30,
  });

type UnlockVariables = { nodeId: string };

export const useUnlockPassiveSkill = () => {
  const queryClient = useQueryClient();

  return useMutation<PassiveSkillTree, AxiosError, UnlockVariables>({
    mutationKey: ["gamification", "passiveSkills", "unlock"],
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/passive-skills/unlock", payload);
      return response.data.data as PassiveSkillTree;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(passiveSkillsQueryKey, data);
    },
  });
};

export const useResetPassiveSkills = () => {
  const queryClient = useQueryClient();

  return useMutation<PassiveSkillTree, AxiosError, void>({
    mutationKey: ["gamification", "passiveSkills", "reset"],
    mutationFn: async () => {
      const response = await ApiClient.instance.post("/api/passive-skills/reset");
      return response.data.data as PassiveSkillTree;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(passiveSkillsQueryKey, data);
    },
  });
};
