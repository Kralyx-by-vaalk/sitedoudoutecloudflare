"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type ShopSettings } from "@/lib/settings";

// Réglages venant de l'admin, disponibles dans les composants clients (livraison offerte, suppléments, prix du configurateur).
const Ctx = createContext<{ freeFrom: number | null; settings: ShopSettings }>({ freeFrom: null, settings: DEFAULT_SETTINGS });
export const useFreeShipping = () => useContext(Ctx).freeFrom;
export const useShopSettings = () => useContext(Ctx).settings;

export default function ShopSettingsProvider({ freeFrom, settings, children }: { freeFrom: number | null; settings: ShopSettings; children: ReactNode }) {
  return <Ctx.Provider value={{ freeFrom, settings }}>{children}</Ctx.Provider>;
}
