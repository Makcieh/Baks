"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getMeta } from "@/lib/offline-db";
import { OrganizerSettings } from "./organizers";
import { useInventory } from "./inventory-provider";
import { HelpAndAbout } from "./welcome";
import { ShareApp } from "./share-app";
import { Recovery } from "./recovery";
import { CloudAccess } from "./cloud-access";
import { useEffect, useState } from "react";
import {
  CloudUpload,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Settings2,
  X,
} from "lucide-react";
import {
  DEFAULT_APP_CONFIG,
  normalizeBoxCodePrefix,
} from "@/config/app";
import { formatRelativeTime } from "@/lib/format";
import {
  applyPrefixToExistingBoxes,
  exportInventoryJson,
  pushAllLocalToNeon,
  removeLegacySamples,
} from "@/lib/repository";
import { useAppConfig, useSync, useToast } from "./providers";

export function SettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { config, updateConfig, resetConfig } = useAppConfig();
  const { syncState, syncNow } = useSync();
  const { toast } = useToast();

  const [appName, setAppName] = useState(config.appName);
  const [prefix, setPrefix] = useState(config.boxCodePrefix);
  const [appUrl, setAppUrl] = useState(config.appUrl);
  const [renameExisting, setRenameExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const { boxes } = useInventory();
  const samples = useLiveQuery(async () => await getMeta("hasLocalDemoSeed", false) && !await getMeta("samplesRemoved", false));
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (open) {
      setAppName(config.appName);
      setPrefix(config.boxCodePrefix);
      setAppUrl(config.appUrl);
      setRenameExisting(false);
      setConfirmReset(false);
    }
  }, [open, config]);

  if (!open) return null;

  const previewPrefix = normalizeBoxCodePrefix(prefix);
  const prefixChanged = previewPrefix !== config.boxCodePrefix;

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const oldPrefix = config.boxCodePrefix;
      let renamed = 0;
      if (renameExisting && prefixChanged) {
        renamed = await applyPrefixToExistingBoxes(oldPrefix, previewPrefix);
      }
      updateConfig({ appName, boxCodePrefix: previewPrefix, appUrl });

      toast({
        tone: "success",
        title: "Branding updated",
        description:
          renamed > 0
            ? `Updated ${renamed} existing box code${renamed === 1 ? "" : "s"} to ${previewPrefix}-.`
            : `New box codes will start with ${previewPrefix}-.`,
      });
      onClose();
    } catch (err) {
      toast({
        tone: "error",
        title: "Could not save settings",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleExportJson() {
    const json = await exportInventoryJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${config.appName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ tone: "success", title: "Inventory backup exported" });
  }

  async function handlePushAll() {
    if (!window.confirm("Merge this device’s inventory into Neon? Local records will overwrite matching records on the server.")) return;
    setBusy(true);
    try {
      await pushAllLocalToNeon();
      toast({ tone: "success", title: "Local inventory pushed to Neon" });
    } catch (err) {
      toast({
        tone: "error",
        title: "Push failed",
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    try {
      await removeLegacySamples();
      setConfirmReset(false);
      toast({ tone: "info", title: "Unused samples removed" });
      onClose();
    } catch (err) {
      toast({ tone: "error", title: err instanceof Error ? err.message : "Could not change samples" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-ink/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-elevated max-h-[90dvh] w-full overflow-y-auto rounded-b-none p-5 sm:max-w-lg sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-linen-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cobalt-soft text-cobalt">
              <Settings2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">
                Settings
              </h2>
              <p className="text-xs text-ink-muted">
                Manage your album and saved data
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-ink-muted hover:bg-linen hover:text-ink"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ShareApp />
        <HelpAndAbout />
        <OrganizerSettings type="area" />
        <OrganizerSettings type="color" />
        <section className="space-y-3 border-b border-linen-border py-4">
          <h3 className="text-sm font-bold">Your inventory</h3>
          <p className="text-xs text-ink-secondary">{boxes.length} boxes &middot; {syncState.databaseConfigured ? "Cloud sync enabled" : "Saved on this device"}</p>
          <button type="button" className="btn small" onClick={handleExportJson}><Download /> Download backup</button>
          <p className="text-xs text-ink-secondary">Save a copy of your boxes, photos and items before clearing browser data.</p>
          <Recovery />
          <CloudAccess />
          {syncState.databaseConfigured === false && samples === true &&
            (confirmReset ? <div className="space-y-2 rounded-xl bg-linen p-3 text-xs">
              <p>Remove untouched sample boxes and unused sample areas? Your own boxes and edited samples will stay.</p>
              <button className="btn small danger" disabled={busy} onClick={handleResetDemo}>Remove samples</button>
              <button className="btn small ml-2" onClick={() => setConfirmReset(false)}>Cancel</button>
            </div> : <button className="btn small" disabled={busy} onClick={() => setConfirmReset(true)}>
              Remove sample data
            </button>)}
        </section>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-bold">Advanced settings</summary>
          <p className="mt-1 text-xs text-ink-secondary">App name and QR code format</p>
        <form onSubmit={handleSaveBranding} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-ink">App Name</span>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                maxLength={32}
                placeholder={DEFAULT_APP_CONFIG.appName}
                className="w-full rounded-xl border border-linen-border bg-linen/50 px-3 py-2 text-sm text-ink outline-none focus:border-cobalt focus:bg-white"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-ink">
                Box code prefix
              </span>
              <div className="flex items-center overflow-hidden rounded-xl border border-linen-border bg-linen/50 focus-within:border-cobalt focus-within:bg-white">
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) =>
                    setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                  }
                  maxLength={10}
                  placeholder="BAKS"
                  className="font-mono-code w-full bg-transparent px-3 py-2 text-sm font-semibold text-sky-accent-hover outline-none"
                />
                <span className="font-mono-code border-l border-linen-border bg-linen px-2.5 py-2 text-xs text-ink-muted">
                  -BED-04
                </span>
              </div>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-ink">
              Public App URL <span className="font-normal text-ink-muted">(optional, for web-link QR labels)</span>
            </span>
            <input
              type="url"
              pattern="https?://.+"
              maxLength={512}
              value={appUrl}
              onChange={(e) => setAppUrl(e.target.value)}
              placeholder="https://baks.yourdomain.com"
              className="w-full rounded-xl border border-linen-border bg-linen/50 px-3 py-2 text-sm text-ink outline-none focus:border-cobalt focus:bg-white"
            />
          </label>

          {prefixChanged && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-sky-border bg-sky-soft/60 p-3 text-xs text-ink">
              <input
                type="checkbox"
                checked={renameExisting}
                onChange={(e) => setRenameExisting(e.target.checked)}
                className="mt-0.5 rounded border-linen-border-strong accent-cobalt"
              />
              <span>
                Also rename existing{" "}
                <strong className="font-mono-code">{config.boxCodePrefix}-</strong>{" "}
                box codes to{" "}
                <strong className="font-mono-code">{previewPrefix}-</strong>{" "}
                <span className="text-ink-secondary">
                  (leave unchecked to keep already-printed QR stickers intact)
                </span>
              </span>
            </label>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                resetConfig();
                setAppName(DEFAULT_APP_CONFIG.appName);
                setPrefix(DEFAULT_APP_CONFIG.boxCodePrefix);
                setAppUrl(DEFAULT_APP_CONFIG.appUrl);
                toast({ tone: "info", title: "Branding reset to env defaults" });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-linen"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset defaults
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-cobalt px-4 py-2 text-xs font-semibold text-white transition hover:bg-cobalt-hover disabled:opacity-60"
            >
              Save settings
            </button>
          </div>

        </form>

        {syncState.databaseConfigured && (
        <div className="mt-6 border-t border-linen-border pt-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <Database className="h-4 w-4 text-sky-accent" />
              Household cloud sync
            </h3>
            <span className="font-mono-code rounded-full bg-linen px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
              {syncState.pendingCount} pending
            </span>
          </div>

          <div className="mt-3 rounded-xl border border-linen-border bg-linen/50 p-3.5 text-xs">
            <div className="flex items-center justify-between text-ink-secondary">
              <span>Status</span>
              <span className="font-semibold capitalize text-ink">
                {syncState.mode.replace("-", " ")}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-ink-secondary">
              <span>Last synced</span>
              <span className="font-mono-code text-ink">
                {formatRelativeTime(syncState.lastSyncedAt)}
              </span>
            </div>
            {syncState.lastError && (
              <p className="mt-2 rounded-lg bg-rose-50 p-2 text-[11px] text-rose-700">
                {syncState.lastError}
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={busy || syncState.mode === "syncing"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-border bg-sky-soft px-3 py-2 text-xs font-semibold text-sky-accent-hover hover:bg-sky-100 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncState.mode === "syncing" ? "animate-spin" : ""}`}
              />
              Sync now
            </button>
            {syncState.databaseConfigured && (
              <button
                type="button"
                onClick={handlePushAll}
                disabled={busy || syncState.mode === "syncing"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-linen-border bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-linen disabled:opacity-60"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                Push local snapshot
              </button>
            )}
          </div>
        </div>)}

        </details>
      </div>
    </div>
  );
}
