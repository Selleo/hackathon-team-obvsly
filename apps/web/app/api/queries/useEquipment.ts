import { useMutation, useQuery, type UseMutationOptions } from "@tanstack/react-query";

import { ApiClient } from "../api-client";

import type { InventoryPayload } from "~/types/equipment";

export const equipmentQueryKey = ["gamification", "equipment"] as const;

type EquipmentError = {
  response?: {
    data?: {
      message?: string | string[];
    };
  };
};

type ModifyItemPayload = {
  itemId: string;
};

export const useEquipment = (options?: { enabled?: boolean }) =>
  useQuery<InventoryPayload, EquipmentError>({
    queryKey: equipmentQueryKey,
    queryFn: async () => {
      const response = await ApiClient.instance.get("/api/equipment");
      return response.data.data as InventoryPayload;
    },
    enabled: options?.enabled ?? true,
    retry: false,
  });

export const useEquipItem = (
  options?: UseMutationOptions<InventoryPayload, EquipmentError, ModifyItemPayload>,
) =>
  useMutation<InventoryPayload, EquipmentError, ModifyItemPayload>({
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/equipment/equip", payload);
      return response.data.data as InventoryPayload;
    },
    ...options,
  });

export const useUnequipItem = (
  options?: UseMutationOptions<InventoryPayload, EquipmentError, ModifyItemPayload>,
) =>
  useMutation<InventoryPayload, EquipmentError, ModifyItemPayload>({
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/equipment/unequip", payload);
      return response.data.data as InventoryPayload;
    },
    ...options,
  });
