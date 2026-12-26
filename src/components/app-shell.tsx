"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Boxes,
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
import { InventoryProvider } from "./inventory-provider";

function NewBoxLink() {
  return (
    <Link href="/boxes/new" aria-label="New Box"
      className="hidden lg:inline-flex shrink-0 items-center gap-1.5 rounded-full bg-cobalt px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-cobalt-hover">
      <Plus className="size-4" />
      <span className="hidden sm:inline">New Box</span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { config } = useAppConfig();
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") setSettingsOpen(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSettingsOpen(false);
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isAlbum = pathname === "/";
  const isInventory = pathname.startsWith("/inventory") || pathname.startsWith("/boxes");
  const isLabels = pathname.startsWith("/labels");

  return (
    <div className="flex min-h-dvh flex-col bg-linen">
      {/* Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-linen-border bg-linen/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-3 px-4 lg:h-[74px] lg:px-8">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-5">
            <Link
              href="/"
              className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-1 transition hover:opacity-90"
            >
              <BrandMark className="h-8 w-8 shrink-0" />
              <span className="max-w-40 truncate font-display text-xl font-extrabold tracking-tight text-ink">
                {config.appName}
              </span>
            </Link>

            {/* Primary desktop nav */}
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
              <Link
                href="/"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
                  isAlbum
                    ? "bg-cobalt text-white shadow-xs"
                    : "text-ink-secondary hover:bg-linen-deep hover:text-ink"
                )}
              >
                <Boxes className="h-3.5 w-3.5" />
                My boxes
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
            className="hidden min-w-28 max-w-md flex-1 items-center justify-between gap-3 rounded-full border border-linen-border bg-white px-4 py-2.5 text-left text-sm text-ink-muted shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-linen-border-strong md:flex"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" />
              <span className="truncate">Search items, boxes, or locations…</span>
            </span>
            <kbd className="font-mono-code shrink-0 rounded-md border border-linen-border bg-linen px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
              Ctrl K
            </kbd>
          </button>

          {/* Right Tools & Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Link
                href="/scan"
                className="btn primary small"
              >
                <QrCode className="h-3.5 w-3.5" />
                Find by code
              </Link>
              <Link
                href="/labels"
                className={cn(
                  "hidden lg:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                  isLabels
                    ? "border-sky-accent bg-sky-accent text-white"
                    : "border-sky-border bg-sky-soft text-sky-accent-hover hover:bg-linen-deep"
                )}
              >
                <Printer className="h-3.5 w-3.5" />
                Labels
              </Link>
            </div>

            <div className="hidden sm:block">
              <SyncBadge onClick={() => setSettingsOpen(true)} />
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="rounded-full border border-linen-border bg-white p-2 text-ink-secondary transition hover:border-linen-border-strong hover:text-ink"
              aria-label="Open settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <NewBoxLink />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-24 pt-4 lg:px-8 lg:pb-8 lg:pt-6">
        <InventoryProvider>
          {children}
          {searchOpen && <GlobalSearchModal open onClose={() => setSearchOpen(false)} />}
          {settingsOpen && <SettingsModal open onClose={() => setSettingsOpen(false)} />}
        </InventoryProvider>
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
              isAlbum ? "text-cobalt" : "text-ink-muted"
            )}
          >
            <Boxes className="h-5 w-5" />
            My boxes
          </Link>
          <Link
            href="/inventory"
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold",
              isInventory ? "text-cobalt" : "text-ink-muted"
            )}
          >
            <Package className="h-5 w-5" />
            Inventory
          </Link>
          <Link href="/boxes/new" aria-label="Add box" className="flex flex-col items-center text-[11px] font-semibold text-cobalt">
            <span className="-mt-5 mb-1 rounded-full border-4 border-linen bg-cobalt p-2.5 text-white"><Plus className="size-5" /></span>
            Add box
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


    </div>
  );
}
