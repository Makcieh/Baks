"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MapPin,
  Package,
  Plus,
  Printer,
  QrCode,
  Search,
  Settings2,
} from "lucide-react";
import { cn } from "@/lib/format";
import { BrandMark } from "./brand-mark";
import { GlobalSearchModal } from "./global-search-modal";
import { useAppConfig } from "./providers";
import { SettingsModal } from "./settings-modal";
import { SyncBadge } from "./sync-badge";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { config } = useAppConfig();
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isRooms = pathname === "/";
  const isInventory = pathname.startsWith("/inventory");
  const isScan = pathname.startsWith("/scan");
  const isLabels = pathname.startsWith("/labels");

  return (
    <div className="flex min-h-dvh flex-col bg-linen">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-linen-border bg-linen/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1480px] items-center justify-between gap-3 px-4 lg:h-16 lg:px-6">
          {/* Brand */}
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-xl py-1 pr-1 transition hover:opacity-90"
            >
              <BrandMark className="h-8 w-8 shrink-0" />
              <span className="font-display text-lg font-extrabold tracking-tight text-ink">
                {config.appName}
              </span>
            </Link>

            {/* Primary desktop nav */}
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
              <Link
                href="/"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
                  isRooms
                    ? "bg-cobalt text-white shadow-xs"
                    : "text-ink-secondary hover:bg-linen-deep hover:text-ink"
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
                Rooms
              </Link>
              <Link
                href="/inventory"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
                  isInventory
                    ? "bg-cobalt text-white shadow-xs"
                    : "text-ink-secondary hover:bg-linen-deep hover:text-ink"
                )}
              >
                <Package className="h-3.5 w-3.5" />
                Inventory
              </Link>
            </nav>
          </div>

          {/* Centered Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden max-w-md flex-1 items-center justify-between gap-3 rounded-full border border-linen-border bg-white px-4 py-2 text-left text-sm text-ink-muted shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-linen-border-strong md:flex"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" />
              <span className="truncate">Search items, boxes, or rooms…</span>
            </span>
            <kbd className="font-mono-code shrink-0 rounded-md border border-linen-border bg-linen px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
              Ctrl K
            </kbd>
          </button>

          {/* Right Tools & Actions */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 lg:flex">
              <Link
                href="/scan"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  isScan
                    ? "border-sky-accent bg-sky-accent text-white"
                    : "border-sky-border bg-sky-soft text-sky-accent-hover hover:bg-sky-100"
                )}
              >
                <QrCode className="h-3.5 w-3.5" />
                Scan QR
              </Link>
              <Link
                href="/labels"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  isLabels
                    ? "border-sky-accent bg-sky-accent text-white"
                    : "border-sky-border bg-sky-soft text-sky-accent-hover hover:bg-sky-100"
                )}
              >
                <Printer className="h-3.5 w-3.5" />
                Labels
              </Link>
            </div>

            <div className="hidden sm:block">
              <SyncBadge onClick={() => setSettingsOpen(true)} />
            </div>
            <div className="sm:hidden">
              <SyncBadge compact onClick={() => setSettingsOpen(true)} />
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="rounded-full border border-linen-border bg-white p-2 text-ink-secondary hover:bg-linen-deep md:hidden"
              aria-label="Search inventory"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-full border border-linen-border bg-white p-2 text-ink-secondary transition hover:border-linen-border-strong hover:text-ink"
              aria-label="Open settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <Link
              href="/boxes/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-cobalt px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-cobalt-hover"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Box</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-24 pt-4 lg:px-6 lg:pb-8 lg:pt-5">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-linen-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 py-1.5">
          <Link
            href="/"
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold",
              isRooms ? "text-cobalt" : "text-ink-muted"
            )}
          >
            <MapPin className="h-5 w-5" />
            Rooms
          </Link>
          <Link
            href="/inventory"
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold",
              isInventory ? "text-cobalt" : "text-ink-muted"
            )}
          >
            <Package className="h-5 w-5" />
            Boxes
          </Link>
          <Link
            href="/scan"
            className="flex flex-col items-center"
            aria-label="Scan QR Code"
          >
            <span
              className={cn(
                "-mt-5 flex h-12 w-12 items-center justify-center rounded-full border-4 border-linen shadow-md transition",
                isScan
                  ? "bg-sky-accent-hover text-white"
                  : "bg-sky-accent text-white"
              )}
            >
              <QrCode className="h-5 w-5" />
            </span>
            <span
              className={cn(
                "mt-0.5 text-[11px] font-semibold",
                isScan ? "text-sky-accent-hover" : "text-ink-muted"
              )}
            >
              Scan
            </span>
          </Link>
          <Link
            href="/labels"
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold",
              isLabels ? "text-sky-accent-hover" : "text-ink-muted"
            )}
          >
            <Printer className="h-5 w-5" />
            Labels
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold text-ink-muted"
          >
            <Search className="h-5 w-5" />
            Search
          </button>
        </div>
      </nav>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
