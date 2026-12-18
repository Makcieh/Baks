"use client";

import {
  AlertTriangle,
  Cloud,
  CloudOff,
  HardDrive,
  RefreshCw,
} from "lucide-react";
import { useSync } from "./providers";
import { cn } from "@/lib/format";

export function SyncBadge({
  onClick,
  compact = false,
}: {
  onClick?: () => void;
  compact?: boolean;
}) {
  const { syncState } = useSync();

  const meta = (() => {
    switch (syncState.mode) {
      case "syncing":
        return {
          icon: <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-accent" />,
          label: "Syncing",
          tone: "bg-sky-soft border-sky-border text-sky-accent-hover",
        };
      case "synced":
        return {
          icon: <Cloud className="h-3.5 w-3.5 text-emerald-600" />,
          label: "Synced",
          tone: "bg-white border-linen-border text-ink-secondary",
        };
      case "offline":
        return {
          icon: <CloudOff className="h-3.5 w-3.5 text-amber-600" />,
          label:
            syncState.pendingCount > 0
              ? `Offline · ${syncState.pendingCount}`
              : "Offline",
          tone: "bg-amber-50 border-amber-200 text-amber-800",
        };
      case "local-only":
        return {
          icon: <HardDrive className="h-3.5 w-3.5 text-ink-muted" />,
          label: "Local cache",
          tone: "bg-white border-linen-border text-ink-secondary",
        };
      case "error":
        return {
          icon: <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />,
          label:
            syncState.pendingCount > 0
              ? `Retry · ${syncState.pendingCount}`
              : "Sync issue",
          tone: "bg-rose-50 border-rose-200 text-rose-700",
        };
      default:
        return {
          icon: <Cloud className="h-3.5 w-3.5 text-ink-muted" />,
          label: "Ready",
          tone: "bg-white border-linen-border text-ink-muted",
        };
    }
  })();

  return (
    <button
      type="button"
      onClick={onClick}
      title={syncState.lastError ?? `Sync status: ${meta.label}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border text-xs font-medium transition hover:border-linen-border-strong",
        compact ? "p-2" : "px-2.5 py-1.5",
        meta.tone
      )}
    >
      {meta.icon}
      {!compact && <span className="whitespace-nowrap">{meta.label}</span>}
    </button>
  );
}
