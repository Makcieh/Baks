"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { EmptyAlbum } from "@/components/welcome";
import { Capacity, FavoriteBox, Shortcuts } from "@/components/tracking";
import { useInventory } from "@/components/inventory-provider";
import { pluralize } from "@/lib/format";
import { boxHref } from "@/lib/inventory";
import { styleOf, description, swatch } from "@/lib/box-style";
import { tint, LocationPhoto } from "@/components/box-appearance";
import type { Box } from "@/types/inventory";

const wide = "(min-width: 1024px)";
function subscribe(callback: () => void) {
  const media = window.matchMedia(wide);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function Picture({ box, photo, featured = false }: { box: Box; photo?: string | null; featured?: boolean }) {
  const profile = styleOf(box);
  if (featured && profile.locationPhoto) return <LocationPhoto src={profile.locationPhoto} marker={profile.marker} />;
  const src = photo || box.thumbnail_url;
  if (src) {
    // Local inventory photos are stored as data URLs.
    return <img className="size-full object-contain" alt={photo ? "Storage location" : box.name} src={src} />;
  }
  const bed = featured && box.pin_id === "pin-bed-under";
  const shelf = featured && ["pin-bed-shelf", "pin-liv-bookcase", "pin-gam-cubes"].includes(box.pin_id);
  const icon = "/album.svg#bk-" + profile.kind;
  if (!bed && !shelf) return (
    <svg className={featured ? "h-3/4 w-full" : "size-full"} aria-hidden="true" viewBox="0 0 160 110">
      <use style={tint(profile)} href={icon} />
    </svg>
  );
  return (
    <svg className="size-full" aria-hidden="true" viewBox="0 0 340 198">
      <use href={bed ? "/album.svg#bk-bed" : "/album.svg#bk-shelf"} />
      <use style={tint(profile)} href={icon} x={bed ? 156 : 142} y={bed ? 118 : 20} width={bed ? 88 : 101} height={bed ? 60.5 : 69} />
      <g transform={bed ? "translate(200 146)" : "translate(193 61)"}>
        <circle r="9" fill="white" opacity=".55" />
        <circle r="5" fill="#2e5c45" stroke="white" strokeWidth="2" />
      </g>
    </svg>
  );
}

export default function Album() {
  const { boxes, boxById, items, location, contents } = useInventory();
  const params = useSearchParams();
  const perPage = useSyncExternalStore(subscribe, () => window.matchMedia(wide).matches ? 9 : 4, () => 4);
  const selected = boxById.get(params.get("box") ?? "") ??
    boxes.find(b => b.pin_id === params.get("pin")) ?? boxes[0];
  if (!selected) return <EmptyAlbum />;
  const index = boxes.indexOf(selected);
  const start = Math.floor(index / perPage) * perPage;
  const { pin, label } = location(selected);
  function choose(box: Box) {
    window.history.replaceState(null, "", "/?box=" + encodeURIComponent(box.id));
  }
  return (
    <div className="mx-auto max-w-xl lg:max-w-[1120px]">
      <div className="mb-4 flex items-baseline justify-between gap-2 lg:my-7">
        <h1 className="font-display text-3xl font-[550] tracking-tight lg:text-5xl">My boxes</h1>
        <span className="text-xs font-medium text-ink-secondary lg:text-base">
          {pluralize(boxes.length, "box", "boxes")} &middot; {pluralize(items.length, "item")}
        </span>
      </div>
      <Shortcuts />
      <div className="grid items-start gap-4 lg:grid-cols-[1.2fr_1fr] lg:gap-10">
        <article className="overflow-hidden rounded-[20px] border border-linen-border bg-[#fffef8] shadow-sm" aria-live="polite">
          <div className={"relative flex items-center justify-center bg-linen-deep " + (selected.profile?.locationPhoto ? "" : "aspect-[340/198]")}>
            <Picture featured box={selected} photo={pin?.spot_photo_url} />
            {!selected.profile?.locationPhoto && <span className="absolute left-3 top-3 max-w-[90%] rounded-lg bg-[#fffef8]/95 px-2.5 py-1 font-mono text-xs font-semibold shadow-sm">{selected.qr_code}</span>}
          </div>
          <div className="p-4 lg:p-6">
            {selected.profile?.locationPhoto && <p className="mb-2 font-mono text-xs font-semibold">{selected.qr_code}</p>}
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="flex-1 font-display text-xl font-[550] leading-tight tracking-tight lg:text-3xl">{selected.name}</h2>
              <FavoriteBox box={selected} />
              <span className="shrink-0 text-xs font-medium text-ink-secondary lg:text-sm">{pluralize(contents(selected).length, "item")}</span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-secondary"><MapPin className="size-4 shrink-0" />{label || "Location unknown"}</p>
            {selected.profile && <p className="mt-2 flex items-center gap-2 text-xs text-ink-secondary">
              <span className="size-3 rounded-full" style={{ background: swatch(selected.profile) }} />{description(selected.profile)}
            </p>}
            <Capacity box={selected} items={contents(selected)} />
            <Link className="btn primary mt-4 min-h-11 w-full rounded-xl lg:mt-6" href={boxHref(selected)}>View contents <ChevronRight /></Link>
          </div>
        </article>
        <section aria-label="Choose a box">
          <div className="mb-2 flex items-center gap-1 lg:mb-4">
            <h2 className="mr-auto font-display text-lg font-[550] lg:text-2xl">Choose a box</h2>
            <span className="text-xs text-ink-secondary">{index + 1} of {boxes.length}</span>
            <button className="icon-btn" aria-label="Previous box" disabled={!index} onClick={() => choose(boxes[index - 1])}><ChevronLeft /></button>
            <button className="icon-btn" aria-label="Next box" disabled={index === boxes.length - 1} onClick={() => choose(boxes[index + 1])}><ChevronRight /></button>
          </div>
          <div className="grid grid-cols-4 gap-2 lg:grid-cols-3 lg:gap-3">
            {boxes.slice(start, start + perPage).map(box => (
              <button key={box.id} aria-label={box.name} title={box.name} aria-pressed={box === selected}
                onClick={() => choose(box)}
                className="rounded-2xl border border-linen-border bg-[#fffef8] px-1 py-2 hover:border-cobalt aria-pressed:border-cobalt aria-pressed:ring-1 aria-pressed:ring-cobalt lg:px-2 lg:py-3">
                <div className="mx-auto aspect-[160/110] max-w-28 overflow-hidden rounded-lg"><Picture box={box} /></div>
                <span className="mt-1 block truncate text-xs font-semibold lg:text-sm">{box.name}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
