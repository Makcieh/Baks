"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Plus, QrCode, Download } from "lucide-react";
import packageInfo from "../../package.json";
import { BrandMark } from "./brand-mark";
import { Dialog } from "./ui";

const key = "baks-guide-seen";
const steps = [
  {
    title: "Give your box a home",
    text: "Name your first box after its contents, like Travel gear. Add an area such as Bedroom, then a precise location like Top shelf. A photo can show the exact spot.",
    image: "basket",
  },
  {
    title: "Find it again in seconds",
    text: "Open the box and choose Add item. Print a QR label and try Find by code before sticking it on. A code looks up a box in your inventory. It contains no item list.",
    image: "bin",
    badge: QrCode,
  },
  {
    title: "Keep a copy you control",
    text: "Your album lives in this browser. Before clearing site data or switching phones, choose Settings > Download backup. Store the file privately and use Import backup on your new device.",
    image: "carton",
    badge: Download,
  },
];

function Tour({ finish }: { finish: () => void }) {
  const [index, setIndex] = useState(0);
  const { title, text, image, badge: Badge } = steps[index];
  return <section aria-label="Getting started" className="space-y-4">
    <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#f0eed8] to-[#cddfc9] sm:h-44">
      <svg viewBox="0 0 160 110" className="h-[85%]" aria-hidden="true"><use href={"/album.svg#bk-" + image} /></svg>
      {Badge && <span className="absolute left-[60%] bottom-5 rounded-xl bg-white p-2 text-cobalt shadow-sm"><Badge className="size-8" /></span>}
    </div>
    <div className="space-y-2" aria-live="polite" aria-atomic="true">
      <p className="text-xs font-bold tracking-wide text-cobalt">Getting started &middot; {index + 1} of {steps.length}</p>
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="text-sm leading-relaxed text-ink-secondary">{text}</p>
    </div>
    <div className="flex items-center justify-between gap-2">
      {index === 0 ? <button type="button" className="px-2 py-3 text-sm font-semibold text-ink-secondary" onClick={finish}>Skip guide</button> :
        <button type="button" className="btn" onClick={() => setIndex(index - 1)}><ArrowLeft /> Back</button>}
      {index === steps.length - 1 ? <button type="button" className="btn primary" onClick={finish}>Done</button> :
        <button type="button" className="btn primary" onClick={() => setIndex(index + 1)}>Next <ArrowRight /></button>}
    </div>
  </section>;
}

export function EmptyAlbum() {
  const [show, setShow] = useState(() => {
    try { return !localStorage.getItem(key); } catch { return true; }
  });
  function finish() {
    setShow(false);
    try { localStorage.setItem(key, "1"); } catch { /* Dismiss for this visit. */ }
  }
  return <div className="mx-auto max-w-md pt-2 sm:pt-8">
    <h1 className="page-title mb-4">My boxes</h1>
    <div className="rounded-3xl border border-linen-border bg-[#fffef8] p-5 shadow-sm">
      {show ? <Tour finish={finish} /> : <div className="text-center">
        <svg className="mx-auto w-40" viewBox="0 0 160 110" aria-hidden="true"><use href="/album.svg#bk-basket" /></svg>
        <h2 className="mt-3 font-display text-2xl">Start your album</h2>
        <p className="mt-2 text-sm text-ink-secondary">Name your first box and add the location where you keep it.</p>
        <button className="mt-3 text-sm font-semibold text-cobalt underline" onClick={() => setShow(true)}>Replay guide</button>
      </div>}
      <div className="mt-4 border-t border-linen-border pt-4">
        <Link className="btn primary w-full" href="/boxes/new" onClick={finish}><Plus /> Add box</Link>
        <p className="mt-3 text-center text-xs text-ink-secondary">Already have an album? Open Settings &gt; Import backup.</p>
      </div>
    </div>
  </div>;
}

const questions = [
  ["Where is my inventory saved?", "The public app stores your inventory in this browser profile. Anyone using the same profile can open it. Use the same site address each time and avoid private browsing for long-term storage."],
  ["How do I move to another phone?", "Choose Download backup in Settings. Transfer the JSON file privately, then choose Import backup on your new phone. Check the restored boxes before clearing the old phone. The two copies do not sync automatically."],
  ["What does a QR label share?", "A box label contains a code or web link. The scanning browser needs the matching inventory. Share app sends the app address only. Turn off printed locations if you prefer to keep them private."],
  ["Can I use Baks offline?", "Open the app online once and let it finish loading. Reopen it in the same browser. If your browser offers Install app or Add to Home Screen, you can use that for quick access."],
  ["Can I undo a deletion?", "Open Recently removed in Settings. Restore the box first if its item is missing. Removed records stay on this device and are excluded from downloaded backups."],
  ["When will I see reminders?", "Open My boxes to see returns and expirations due within seven days, including overdue items. Reminders appear inside the app."],
];

export function HelpAndAbout() {
  const [tour, setTour] = useState(false);
  return <>
    <details className="border-b border-linen-border py-4">
      <summary className="cursor-pointer text-sm font-bold">Getting started &amp; help</summary>
      <button className="btn small my-3" onClick={() => setTour(true)}><BookOpen /> Replay guide</button>
      {questions.map(([question, answer]) => <details key={question} className="py-2 text-sm">
        <summary className="cursor-pointer font-medium">{question}</summary>
        <p className="mt-2 leading-relaxed text-ink-secondary">{answer}</p>
      </details>)}
    </details>
    <details className="border-b border-linen-border py-4">
      <summary className="cursor-pointer text-sm font-bold">About Baks</summary>
      <div className="mt-3 space-y-3 rounded-2xl bg-linen p-4 text-sm">
        <div className="flex items-center gap-2"><BrandMark /><strong>Baks</strong><span className="ml-auto text-xs">Version {packageInfo.version}</span></div>
        <p>Organize boxes, remember where you stored them and find items with photos or QR labels.</p>
        <p className="text-xs text-ink-secondary">The public edition works without an account. Back up your album before clearing browser data.</p>
        <a className="inline-block font-semibold text-cobalt underline" href="https://github.com/Makcieh/Baks" target="_blank" rel="noreferrer">Project and documentation</a>
      </div>
    </details>
    {tour && <Dialog title="Baks guide" onClose={() => setTour(false)}><Tour finish={() => setTour(false)} /></Dialog>}
  </>;
}
