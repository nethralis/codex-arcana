"use client";

import * as React from "react";

export type AppViewerRole = "dm" | "player";

const ActiveRoleContext = React.createContext<AppViewerRole>("player");

export function ActiveRoleProvider({
  role,
  children,
}: {
  role: AppViewerRole;
  children: React.ReactNode;
}) {
  return (
    <ActiveRoleContext.Provider value={role}>
      {children}
    </ActiveRoleContext.Provider>
  );
}

export function useActiveRole(): AppViewerRole {
  return React.useContext(ActiveRoleContext);
}
