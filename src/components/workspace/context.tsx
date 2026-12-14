"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DocSummary, FolderNode, FolderSummary } from "@/lib/queries";
import type { SessionUser } from "@/lib/session";

export type ActivityItem = {
  id: string;
  documentId: string;
  authorName: string;
  title: string;
  createdAt: string;
};

export type SharedLinkItem = {
  id: string;
  token: string;
  resourceId: string;
  resourceType: string;
  permission: string;
  views: number;
  createdAt: string;
};

export type WorkspaceData = {
  user: SessionUser;
  folders: FolderNode[];
  flatFolders: FolderSummary[];
  documents: DocSummary[];
  activity: ActivityItem[];
  sharedLinks: SharedLinkItem[];
  stats: { documents: number; folders: number; sharedLinks: number };
};

type WorkspaceContextValue = {
  data: WorkspaceData;
  refresh: () => Promise<void>;
  busy: boolean;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  initial,
  children,
}: {
  initial: WorkspaceData;
  children: ReactNode;
}) {
  const [data, setData] = useState<WorkspaceData>(initial);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/bootstrap", { cache: "no-store" });
      if (response.ok) {
        const next = (await response.json()) as WorkspaceData;
        setData(next);
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const value = useMemo(() => ({ data, refresh, busy }), [data, refresh, busy]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
