"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import {
  DEFAULT_APP_CONFIG,
  normalizeAppName,
  normalizeBoxCodePrefix,
  type AppBrandingConfig,
} from "@/config/app";
import {
  ensureLocalInitialized,
  getSyncState,
  subscribeSyncState,
  syncWithServer,
} from "@/lib/sync";
import type { SyncState } from "@/types/inventory";

const CONFIG_STORAGE_KEY = "baks-branding-config-v1";

interface AppConfigContextValue {
  config: AppBrandingConfig;
  updateConfig: (patch: Partial<AppBrandingConfig>) => void;
  resetConfig: () => void;
}

const AppConfigContext = createContext<AppConfigContextValue>({
  config: DEFAULT_APP_CONFIG,
  updateConfig: () => {},
  resetConfig: () => {},
});

interface SyncContextValue {
  syncState: SyncState;
  ready: boolean;
  syncNow: () => Promise<SyncState>;
}

const SyncContext = createContext<SyncContextValue>({
  syncState: getSyncState(),
  ready: false,
  syncNow: async () => getSyncState(),
});

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "info";
  title: string;
  description?: string;
}

interface ToastContextValue {
  toast: (msg: Omit<ToastMessage, "id">) => void;
}

const ToastContext = createContext<ToastContextValue>({
  toast: () => {},
});

export function useAppConfig() {
  return useContext(AppConfigContext);
}

export function useSync() {
  return useContext(SyncContext);
}

export function useToast() {
  return useContext(ToastContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AppBrandingConfig>(DEFAULT_APP_CONFIG);
  const [syncState, setSyncState] = useState<SyncState>(() => getSyncState());
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Load saved runtime branding overrides
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppBrandingConfig>;
        setConfig({
          appName: normalizeAppName(parsed.appName ?? DEFAULT_APP_CONFIG.appName),
          boxCodePrefix: normalizeBoxCodePrefix(
            parsed.boxCodePrefix ?? DEFAULT_APP_CONFIG.boxCodePrefix
          ),
          appUrl: (parsed.appUrl ?? DEFAULT_APP_CONFIG.appUrl)
            .trim()
            .replace(/\/+$/, ""),
        });
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  useEffect(() => {
    document.title = `${config.appName} — Home Inventory & QR Storage`;
  }, [config.appName]);

  const updateConfig = useCallback((patch: Partial<AppBrandingConfig>) => {
    setConfig((prev) => {
      const next: AppBrandingConfig = {
        appName:
          patch.appName !== undefined
            ? normalizeAppName(patch.appName)
            : prev.appName,
        boxCodePrefix:
          patch.boxCodePrefix !== undefined
            ? normalizeBoxCodePrefix(patch.boxCodePrefix)
            : prev.boxCodePrefix,
        appUrl:
          patch.appUrl !== undefined
            ? patch.appUrl.trim().replace(/\/+$/, "")
            : prev.appUrl,
      };
      try {
        window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota issues
      }
      return next;
    });
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_APP_CONFIG);
    try {
      window.localStorage.removeItem(CONFIG_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  // Initialize Dexie & sync engine
  useEffect(() => {
    const unsubscribe = subscribeSyncState(setSyncState);
    let cancelled = false;

    (async () => {
      try {
        await ensureLocalInitialized();
      } catch {
        if (!cancelled) setStorageError(true);
        return;
      }
      if (!cancelled) {
        setReady(true);
        void syncWithServer();
      }
    })();

    const handleOnline = () => {
      void syncWithServer();
    };
    const handleOffline = () => {
      void syncWithServer();
    };

    const refreshCloud = () => {
      if (document.visibilityState === "visible" && getSyncState().databaseConfigured) void syncWithServer();
    };
    document.addEventListener("visibilitychange", refreshCloud);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener("visibilitychange", refreshCloud);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Register Service Worker in production for offline PWA caching
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in restricted contexts
      });
    } else {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const reg of regs) {
          if (reg.active?.scriptURL === window.location.origin + "/sw.js") void reg.unregister();
        }
      });
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (msg: Omit<ToastMessage, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts([{ ...msg, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const configValue = useMemo(
    () => ({ config, updateConfig, resetConfig }),
    [config, updateConfig, resetConfig]
  );

  const syncValue = useMemo(
    () => ({ syncState, ready, syncNow: syncWithServer }),
    [syncState, ready]
  );

  const toastValue = useMemo(() => ({ toast }), [toast]);

  return (
    <AppConfigContext.Provider value={configValue}>
      <SyncContext.Provider value={syncValue}>
        <ToastContext.Provider value={toastValue}>
          {storageError ? (
            <main className="mx-auto max-w-md p-8" role="alert">
              <h1 className="mb-3 text-xl font-bold">Local storage unavailable</h1>
              <p>Allow site storage in your browser and reload to open your inventory.</p>
            </main>
          ) : children}
          <div
            aria-live="polite"
            className="no-print pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className="pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-linen-border bg-white px-4 py-3 text-sm shadow-lg"
              >
                {t.tone === "success" && (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                )}
                {t.tone === "error" && (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                {t.tone === "info" && (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-accent" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{t.title}</p>
                  {t.description && (
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {t.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="rounded-lg p-1 text-ink-muted hover:bg-linen hover:text-ink"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </ToastContext.Provider>
      </SyncContext.Provider>
    </AppConfigContext.Provider>
  );
}
