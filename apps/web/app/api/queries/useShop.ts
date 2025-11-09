import { useMutation, useQuery, type UseMutationOptions } from "@tanstack/react-query";

import { ApiClient } from "../api-client";

import type { ShopState } from "~/types/equipment";

type ShopError = {
  response?: {
    data?: {
      message?: string | string[];
    };
  };
};

type BuyPayload = {
  offerId: string;
};

type SellPayload = {
  itemId: string;
};

type BuybackPayload = {
  buybackId: string;
};

export const shopQueryKey = ["gamification", "shop"] as const;

export const useShop = (options?: { enabled?: boolean }) =>
  useQuery<ShopState, ShopError>({
    queryKey: shopQueryKey,
    queryFn: async () => {
      const response = await ApiClient.instance.get("/api/shop");
      return response.data.data as ShopState;
    },
    enabled: options?.enabled ?? true,
    retry: false,
  });

export const useBuyItem = (
  options?: UseMutationOptions<ShopState, ShopError, BuyPayload>,
) =>
  useMutation<ShopState, ShopError, BuyPayload>({
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/shop/buy", payload);
      return response.data.data as ShopState;
    },
    ...options,
  });

export const useSellItem = (
  options?: UseMutationOptions<ShopState, ShopError, SellPayload>,
) =>
  useMutation<ShopState, ShopError, SellPayload>({
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/shop/sell", payload);
      return response.data.data as ShopState;
    },
    ...options,
  });

export const useBuybackItem = (
  options?: UseMutationOptions<ShopState, ShopError, BuybackPayload>,
) =>
  useMutation<ShopState, ShopError, BuybackPayload>({
    mutationFn: async (payload) => {
      const response = await ApiClient.instance.post("/api/shop/buyback", payload);
      return response.data.data as ShopState;
    },
    ...options,
  });
