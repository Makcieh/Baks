import type { Box } from "@/types/inventory";

export const types = { bin: "Plastic bin", basket: "Basket", carton: "Cardboard box", tools: "Toolbox" };
export const colors = { Sage: "#789068", Ocean: "#457cb0", Clay: "#bc5941", Honey: "#d29947", Plum: "#865e8f", Slate: "#525f66" };
export const sizes = ["Small", "Medium", "Large", "Extra large"] as const;
export type Point = { x: number; y: number };
export type Profile = {
  capacity?: number;
  favorite?: boolean;
  kind: keyof typeof types;
  color: string;
  hex?: string;
  size: typeof sizes[number];
  locationPhoto: string | null;
  marker: Point | null;
};

export function styleOf(box: Box): Profile {
  if (box.profile) return box.profile;
  const defaults = { size: "Medium", locationPhoto: null, marker: null } as const;
  if (/linen|sweater|jacket|blanket/i.test(box.name)) return { ...defaults, kind: "basket", color: "Sage" };
  if (/drill|paint|gear|stakes/i.test(box.name)) return { ...defaults, kind: "tools", color: "Clay" };
  if (/cable|plug|keyboard|controller|remote/i.test(box.name)) return { ...defaults, kind: "bin", color: "Ocean" };
  return { ...defaults, kind: "carton", color: "Honey" };
}

export function description(profile: Profile) {
  return [types[profile.kind], profile.color, profile.size].join(" \u00b7 ");
}

export type Swatch = { name: string; hex: string };
export function palette(boxes: Box[], saved: Swatch[]) {
  const entries = new Map(Object.entries(colors));
  for (const { profile } of boxes) if (profile?.hex) entries.set(profile.color, profile.hex);
  for (const swatch of saved) entries.set(swatch.name, swatch.hex);
  return entries;
}

export function swatch(profile: Profile) {
  return profile.hex ?? colors[profile.color as keyof typeof colors] ?? colors.Sage;
}
