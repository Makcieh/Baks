"use client";

import { useState, type CSSProperties } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/format";
import type { Pin, Room } from "@/types/inventory";

type Point = Pick<Pin, "x_percent" | "y_percent">;
export type Spot = Point & Pick<Pin, "label" | "spot_photo_url">;
export const blankSpot: Spot = { label: "", x_percent: 50, y_percent: 55, spot_photo_url: null };

function position(point: Point): CSSProperties {
  return { left: `${point.x_percent}%`, top: `${point.y_percent}%` };
}

// Keep the callouts near the outer quarters so neighboring pins have space.
function labelAnchor(x: number) {
  if (x < 45) return Math.min(80, 2 * x);
  if (x > 55) return Math.max(20, 100 - 2 * (100 - x));
  return 50;
}

function RoomImage({ room }: { room: Room }) {
  const [failed, setFailed] = useState(false);
  const src = room.diorama_image_url.replace(/^\/rooms\/gaming-room\.png$/, "/rooms/gaming-room.jpg");
  return failed ? <div className="absolute inset-0 rounded-3xl bg-linen-deep" /> : (
    <img src={src} alt={`${room.name} map`} draggable={false} onError={() => setFailed(true)}
      className="diorama-blend pointer-events-none absolute inset-0 size-full object-contain" />
  );
}

export function RoomMap({ room, pins, selected, onSelect, showLabels }: {
  room: Room;
  pins: Pin[];
  selected?: string;
  onSelect: (pin: Pin) => void;
  showLabels: boolean;
}) {
  return (
    <div className="room-map relative mx-auto aspect-square">
      <RoomImage key={room.id} room={room} />
      {pins.map((pin, index) => (
        <button type="button" key={pin.id}
          aria-label={pin.label} aria-pressed={selected === pin.id} title={pin.label}
          className={cn("map-pin", pin.y_percent < 12 && "pin-below")}
          style={{
            ...position(pin),
            "--anchor": `${showLabels ? labelAnchor(pin.x_percent) : 50}%`,
          } as CSSProperties}
          onClick={() => onSelect(pin)}>
          <span className="pin-flag">
            <span className="pin-number">{index + 1}</span>
            {showLabels && <span className="truncate pr-2">{pin.label}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function SpotFields({ room, spot, onChange }: {
  room: Room;
  spot: Spot;
  onChange: (next: Spot) => void;
}) {
  function place(x: number, y: number) {
    onChange({ ...spot, x_percent: Math.max(0, Math.min(100, x)), y_percent: Math.max(0, Math.min(100, y)) });
  }

  return (
    <>
      <label className="field">Pin name
        <input required maxLength={100} placeholder="e.g. Top drawer" value={spot.label}
          onChange={e => onChange({ ...spot, label: e.target.value })} />
      </label>
      <div className="rounded-xl bg-linen/70 p-3 text-center">
        <p className="mb-2 text-xs text-ink-secondary">Tap the map or use the arrow keys to position the pin.</p>
        <button type="button" className="relative mx-auto block aspect-square w-full max-w-72 cursor-crosshair"
          aria-label={`Position pin at ${Math.round(spot.x_percent)}% across and ${Math.round(spot.y_percent)}% down`}
          onClick={e => {
            if (!e.detail) return;
            const rect = e.currentTarget.getBoundingClientRect();
            place(100 * (e.clientX - rect.left) / rect.width, 100 * (e.clientY - rect.top) / rect.height);
          }}
          onKeyDown={e => {
            const moves: Record<string, number[]> = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0] };
            const move = moves[e.key];
            if (!move) return;
            e.preventDefault();
            place(spot.x_percent + move[0], spot.y_percent + move[1]);
          }}>
          <RoomImage key={room.id} room={room} />
          <MapPin style={position(spot)} className="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-full fill-cobalt text-white drop-shadow-md" />
        </button>
      </div>
    </>
  );
}
