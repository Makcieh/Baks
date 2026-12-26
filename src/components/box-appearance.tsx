import { useState } from "react";
import { Organizer, usePalette } from "./organizers";
import { colors, sizes, types, type Profile, type Point } from "@/lib/box-style";
import { PhotoPicker } from "./photo-picker";

export function tint(profile: Profile) {
  const hue = { bin: 210, basket: 95, carton: 32, tools: 12 }[profile.kind];
  if (profile.hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(profile.hex!.slice(i, i + 2), 16) / 255);
    const angle = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI;
    const saturation = Math.min(2, (Math.max(r, g, b) - Math.min(r, g, b)) * 2);
    return { filter: "hue-rotate(" + (angle - hue) + "deg) saturate(" + saturation + ") brightness(" + (.48 + (r+g+b)/3) + ")" };
  }
  const target = ({ Ocean: 210, Sage: 95, Honey: 32, Clay: 12, Plum: 280, Slate: 210 } as Record<string, number>)[profile.color] ?? hue;
  return { filter: "hue-rotate(" + (target - hue) + "deg)" + (profile.color === "Slate" ? " saturate(.15) brightness(.8)" : "") };
}

export function LocationPhoto({ src, marker, onMark }: {
  src: string; marker: Point | null; onMark?: (point: Point) => void;
}) {
  const picture = <>
    <img src={src} className="block max-h-[55vh] max-w-full" alt="Storage location" />
    {marker && <span className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-[3px] border-white bg-cobalt shadow-[0_0_0_5px_#ffffff70,0_2px_10px_#0006]"
      style={{ left: marker.x + "%", top: marker.y + "%" }} />}
  </>;
  if (!onMark) return <div className="relative mx-auto w-fit max-w-full">{picture}</div>;
  return <button type="button" className="relative mx-auto block w-fit max-w-full cursor-crosshair" aria-label="Mark box position"
    onClick={e => {
      if (!e.detail) return onMark(marker ?? { x: 50, y: 50 });
      const rect = e.currentTarget.getBoundingClientRect();
      const percent = (n: number) => Math.min(100, Math.max(0, n * 100));
      onMark({ x: percent((e.clientX - rect.left) / rect.width), y: percent((e.clientY - rect.top) / rect.height) });
    }}
    onKeyDown={e => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const { x, y } = marker ?? { x: 50, y: 50 };
      const clamp = (n: number) => Math.min(100, Math.max(0, n));
      onMark({ x: clamp(x + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0)),
        y: clamp(y + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0)) });
    }}>{picture}</button>;
}

export function Appearance({ value, change }: { value: Profile; change: (p: Profile) => void }) {
  const choices = usePalette();
  const [adding, setAdding] = useState(false);
  return <fieldset className="space-y-3">
    <legend className="mb-2 text-sm font-semibold">Box type</legend>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {(Object.keys(types) as Profile["kind"][]).map(kind => <button type="button" key={kind} aria-pressed={value.kind === kind}
        onClick={() => change({ ...value, kind })}
        className="rounded-xl border border-linen-border bg-white p-2 text-xs font-semibold aria-pressed:border-cobalt aria-pressed:ring-1 aria-pressed:ring-cobalt">
        <svg className="mx-auto h-14 w-full" viewBox="0 0 160 110" aria-hidden="true">
          <use style={tint({ ...value, kind })} href={"/album.svg#bk-" + kind} />
        </svg>{types[kind]}
      </button>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="mb-2 text-sm font-semibold">Color &middot; {value.color}</p>
        <div className="flex flex-wrap gap-2">
          {[...choices].map(([color, hex]) => <button key={color} type="button"
            className="size-7 rounded-full ring-cobalt ring-offset-2 aria-pressed:ring-2" title={color}
            aria-label={color} aria-pressed={color === value.color} style={{ background: hex }}
            onClick={() => change({ ...value, color, hex: Object.hasOwn(colors, color) ? undefined : hex })} />)}
        </div>
      </div>
      <label className="field min-w-32 flex-1">Size
        <select value={value.size} onChange={e => change({ ...value, size: e.target.value as Profile["size"] })}>
          {sizes.map(size => <option key={size}>{size}</option>)}
        </select>
      </label>
    </div>
    {adding ? <Organizer type="color" cancel={() => setAdding(false)} onSaved={result => {
      if ("hex" in result) change({ ...value, color: result.name, hex: result.hex });
      setAdding(false);
    }} /> : <button type="button" className="btn small" onClick={() => setAdding(true)}>+ Add color</button>}
  </fieldset>;
}

export function LocationEditor({ value, change }: { value: Profile; change: (p: Profile) => void }) {
  return <section className="space-y-3">
    <h3 className="text-sm font-semibold">Where is this box?</h3>
    <PhotoPicker compact hidePreview label="Add location photo" value={value.locationPhoto}
      onChange={locationPhoto => change({ ...value, locationPhoto, marker: null })} />
    {value.locationPhoto && <>
      <p className="text-xs text-ink-secondary">Tap the photo or use the arrow keys to mark the box.</p>
      <LocationPhoto src={value.locationPhoto} marker={value.marker} onMark={marker => change({ ...value, marker })} />
      {value.marker && <button type="button" className="btn small" onClick={() => change({ ...value, marker: null })}>Clear marker</button>}
    </>}
  </section>;
}
