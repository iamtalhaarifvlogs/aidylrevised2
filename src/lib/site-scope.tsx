import { createContext, useContext, type ReactNode } from "react";
import { useAidyl } from "@/lib/store";
import type { DomesticBook } from "@/lib/domestic";

export type SiteScope = {
  home: "/go" | "/world";
  page: "/go/$page" | "/world/$page";
  siteId: string;
  company: string;
  bookKey: "domestic" | "international";
  guide: string;
};

export const GO_SCOPE: SiteScope = {
  home: "/go",
  page: "/go/$page",
  siteId: "carshipy-public",
  company: "",
  bookKey: "domestic",
  guide: "Carshipy guide",
};

export const WORLD_SCOPE: SiteScope = {
  home: "/world",
  page: "/world/$page",
  siteId: "carshipy-international",
  company: "Carshipy",
  bookKey: "international",
  guide: "Carshipy international",
};

const SiteScopeContext = createContext<SiteScope>(GO_SCOPE);

export function SiteScopeProvider({ scope, children }: { scope: SiteScope; children: ReactNode }) {
  return <SiteScopeContext.Provider value={scope}>{children}</SiteScopeContext.Provider>;
}

export function useSiteScope() {
  return useContext(SiteScopeContext);
}

export function useSiteBook(): DomesticBook {
  const scope = useSiteScope();
  return useAidyl((s) => (scope.bookKey === "international" ? s.international : s.domestic));
}
