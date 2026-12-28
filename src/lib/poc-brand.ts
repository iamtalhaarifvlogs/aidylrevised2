import { createContext, createElement, useContext, type ReactNode } from "react";

export type PocBrand = {
  id: "domestic" | "international";
  company: string;
  label: string;
  setup: "/domestic" | "/international";
  admin: "/domestic/admin" | "/international/admin";
  agents: "/domestic/agents" | "/international/agents";
  sessionKey: string;
  leadPrefix: string;
  workflow: string;
  newsletter: string;
  siteId: string;
  publicHome: "/go" | "/world";
  publicPage: "/go/$page" | "/world/$page";
};

export const DOMESTIC_POC: PocBrand = {
  id: "domestic",
  company: "Premier Auto Plus",
  label: "Domestic POC",
  setup: "/domestic",
  admin: "/domestic/admin",
  agents: "/domestic/agents",
  sessionKey: "pap-agent-pk",
  leadPrefix: "pap",
  workflow: "domestic-poc-admin",
  newsletter: "Premier Auto Plus",
  siteId: "premier-auto-plus",
  publicHome: "/go",
  publicPage: "/go/$page",
};

export const INTERNATIONAL_POC: PocBrand = {
  id: "international",
  company: "Carshipy",
  label: "International POC",
  setup: "/international",
  admin: "/international/admin",
  agents: "/international/agents",
  sessionKey: "carshipy-agent-pk",
  leadPrefix: "csh",
  workflow: "international-poc-admin",
  newsletter: "Carshipy",
  siteId: "carshipy-international",
  publicHome: "/world",
  publicPage: "/world/$page",
};

const PocContext = createContext<PocBrand | null>(null);

export function PocProvider({ brand, children }: { brand: PocBrand; children: ReactNode }) {
  return createElement(PocContext.Provider, { value: brand }, children);
}

export function usePoc() {
  return useContext(PocContext) ?? DOMESTIC_POC;
}

export function usePocOptional() {
  return useContext(PocContext);
}

export function sameCompany(value: unknown, company: string) {
  return String(value ?? "").trim().toLowerCase() === company.trim().toLowerCase();
}