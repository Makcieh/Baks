"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, LoaderCircle, X } from "lucide-react";
import { styleOf, swatch } from "@/lib/box-style";
import { tint } from "./box-appearance";
import { boxHref } from "@/lib/inventory";
import { pluralize } from "@/lib/format";
import type { Box } from "@/types/inventory";
import { useInventory } from "./inventory-provider";
import { useToast } from "./providers";

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  async function run(action: () => Promise<void>, success?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      if (success) toast({ tone: "success", title: success });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save changes. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function FormError({ error }: { error: string }) {
  return error ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null;
}

export function Dialog({ title, onClose, children }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-label={title} onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="m-auto max-h-[92dvh] w-[min(94vw,30rem)] rounded-2xl text-ink shadow-xl backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function SaveButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return <button type="submit" className="btn primary" disabled={busy}>
    {busy && <LoaderCircle className="animate-spin" />}{children}
  </button>;
}

export function ConfirmDelete({ name, detail, onDelete, onClose }: {
  name: string;
  detail: string;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const { busy, error, run } = useAction();
  return <Dialog title="Confirm deletion" onClose={onClose}>
    <p className="text-sm leading-relaxed">Delete <strong>{name}</strong>? {detail} Recover it in Settings under Recently removed.</p>
    <FormError error={error} />
    <div className="flex justify-end gap-2">
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn danger" disabled={busy} onClick={() => run(onDelete, "Deleted")}>Delete</button>
    </div>
  </Dialog>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-cobalt" href={href}>
    <ArrowLeft className="size-4" />{children}
  </Link>;
}

export function BoxRow({ box, showLocation = false }: { box: Box; showLocation?: boolean }) {
  const { location, contents } = useInventory();
  return (
    <Link href={boxHref(box)} className="group flex min-w-0 items-center gap-3 rounded-xl p-3 transition hover:bg-linen/70">
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f6efe2] text-[#966737]">
        {box.thumbnail_url
          ? <img src={box.thumbnail_url} alt="" className="size-full object-cover" />
          : <svg className="size-full" viewBox="0 0 160 110" aria-hidden="true"><use style={tint(styleOf(box))} href={"/album.svg#bk-" + styleOf(box).kind} /></svg>}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold group-hover:text-cobalt">{box.name}</div>
        <div className="mt-1 flex items-center gap-2 text-xs text-ink-secondary">
          <span className="font-mono-code truncate text-[11px]">{box.qr_code}</span>
          <span>·</span><span className="shrink-0">{pluralize(contents(box).length, "item")}</span>
        </div>
        {box.profile && <div className="mt-1 flex items-center gap-1 text-xs text-ink-secondary">
          <span className="size-3 shrink-0 rounded-full border border-linen-border" style={{ background: swatch(box.profile) }} />{box.profile.color}
        </div>}
        {showLocation && <div className="mt-1 truncate text-xs text-ink-secondary">{location(box).label}</div>}
      </div>
      <ChevronRight className="size-4 shrink-0 text-ink-muted group-hover:text-cobalt" />
    </Link>
  );
}
