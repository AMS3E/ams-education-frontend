"use client";

import { createContext, useContext, type ReactNode } from "react";

// The signed-in user's capabilities, for Client Components below the shell
// (2026-11-10: the Programs | Menus switch hides the Menus tab from accounts
// its own page would turn away). The shell already had them
// for the sidebar; this shares the same map instead of passing it down. A
// UI convenience only: every page still checks on the server, and WordPress
// enforces every write itself.

const CapabilitiesContext = createContext<Record<string, boolean>>({});

export function CapabilitiesProvider({ value, children }: { value: Record<string, boolean>; children: ReactNode }) {
  return <CapabilitiesContext.Provider value={value}>{children}</CapabilitiesContext.Provider>;
}

/** True only when the login payload says so (an unknown cap reads false). */
export function useCan(cap: string): boolean {
  return useContext(CapabilitiesContext)[cap] === true;
}
