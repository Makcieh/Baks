"use client";

import { useState } from "react";
import { generateNextBoxCode } from "@/config/app";
import { createBox, updateBox } from "@/lib/repository";
import type { Box } from "@/types/inventory";
import { useInventory } from "./inventory-provider";
import { useAppConfig } from "./providers";
import { styleOf, type Profile } from "@/lib/box-style";
import { Organizer } from "./organizers";
import { Appearance, LocationEditor } from "./box-appearance";
import { PhotoPicker } from "./photo-picker";
import { FormError, SaveButton, useAction } from "./ui";

const blankSpot = { label: "", x_percent: 50, y_percent: 55, spot_photo_url: null as string | null };

export function BoxForm({ box, roomId, pinId, onSave }: {
  box?: Box;
  roomId?: string | null;
  pinId?: string | null;
  onSave: (box: Box) => void;
}) {
  const data = useInventory();
  const { config } = useAppConfig();
  const initialPin = data.pinById.get(box?.pin_id ?? pinId ?? "");
  const initialRoom = data.roomById.get(initialPin?.room_id ?? roomId ?? "") ?? data.rooms[0];
  const [roomKey, setRoomKey] = useState(initialRoom?.id ?? "");
  const [adding, setAdding] = useState(false);
  const [pin, setPin] = useState(initialPin?.id ?? (initialRoom && data.pinsIn(initialRoom)[0]?.id) ?? "");
  const [spot, setSpot] = useState(blankSpot);
  const [profile, setProfile] = useState<Profile>(() => box ? styleOf(box) : {
    kind: "bin", color: "Sage", size: "Medium", locationPhoto: null, marker: null,
  });
  const [name, setName] = useState(box?.name ?? "");
  const [photo, setPhoto] = useState(box?.thumbnail_url ?? null);
  const [code, setCode] = useState<string | undefined>(box?.qr_code);
  const { busy, error, run } = useAction();
  const room = data.roomById.get(roomKey) ?? data.rooms[0];
  const pins = room ? data.pinsIn(room) : [];
  const qrCode = code ?? generateNextBoxCode(config.boxCodePrefix, room?.id ?? "box", room?.name ?? "Box", data.boxes.map(b => b.qr_code));

  async function save() {
    if (!room || adding) throw new Error("Save your area first.");
    if (!name.trim() || !qrCode.trim()) throw new Error("Enter a box name and QR code.");
    const fields = { name, profile, qr_code: qrCode, thumbnail_url: photo };
    if (pin && !pins.some(p => p.id === pin)) throw new Error("Choose an available storage location.");
    const newPin = pin ? undefined : { ...spot, room_id: room.id };
    if (newPin && !spot.label.trim()) throw new Error("Name the new storage location.");
    if (box) {
      const updated = await updateBox(box.id, { ...fields, pin_id: pin || undefined }, newPin);
      if (!updated) throw new Error("This box no longer exists.");
      onSave(updated);
    } else {
      const result = await createBox({
        ...fields, pin_id: pin || undefined, newPin,
      });
      onSave(result.box);
    }
  }

  return (
    <form className="space-y-5" onSubmit={e => {
      e.preventDefault();
      if (!e.currentTarget.querySelector('[aria-busy="true"]')) void run(save, box ? "Box updated" : "Box created");
    }}>
      <label className="field">Box name
        <input required maxLength={120} autoFocus placeholder="e.g. Travel essentials" value={name} onChange={e => setName(e.target.value)} />
      </label>
      <Appearance value={profile} change={setProfile} />
      <label className="field">Box capacity in units (optional)
        <input type="number" min={1} max={999999} placeholder="e.g. 24" value={profile.capacity ?? ""}
          onChange={e => setProfile({ ...profile, capacity: e.target.value ? Number(e.target.value) : undefined })} />
        <span className="text-xs font-normal text-ink-secondary">The fill level counts units in the box and excludes loans.</span>
      </label>
      {(!room || adding) ? <Organizer type="area" cancel={room ? () => setAdding(false) : undefined} onSaved={result => {
        if ("id" in result) {
          setRoomKey(result.id);
          setPin("");
          setSpot(blankSpot);
          setAdding(false);
        }
      }} /> : <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">Area
          <select value={room.id} onChange={e => {
            if (!e.target.value) { setAdding(true); return; }
            const next = data.roomById.get(e.target.value)!;
            setRoomKey(next.id);
            setPin(data.pinsIn(next)[0]?.id ?? "");
            setSpot(blankSpot);
          }}>
            <option value="">+ Add area</option>
            {data.rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <label className="field">Storage location
          <select value={pin} onChange={e => setPin(e.target.value)}>
            {pins.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            <option value="">+ New location</option>
          </select>
        </label>
      </div>}
      {room && !adding && !pin && <>
        <label className="field">Location name
          <input required maxLength={80} value={spot.label} placeholder="e.g. Behind the suitcases"
            onChange={e => setSpot({ ...spot, label: e.target.value })} />
        </label>
      </>}
      {room && !adding && <label className="field">QR code
        <input required maxLength={64} spellCheck={false} className="font-mono-code" value={qrCode}
          onChange={e => setCode(e.target.value.toUpperCase())} />
        {box && box.qr_code !== qrCode && <span className="text-xs font-medium text-amber-800">Changing the code will invalidate your old labels.</span>}
      </label>}
      <PhotoPicker value={photo} onChange={setPhoto} label="Add box photo" compact={!!box} />
      <LocationEditor value={profile} change={setProfile} />
      <FormError error={error} />
      <div className="flex justify-end"><SaveButton busy={busy}>{box ? "Save changes" : "Create box"}</SaveButton></div>
    </form>
  );
}
