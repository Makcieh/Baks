"use client";

import {
  BedDouble,
  Gamepad2,
  Home,
  LampDesk,
  Sofa,
  Utensils,
  Warehouse,
  Wrench,
} from "lucide-react";

const ICON_MAP = {
  "bed-double": BedDouble,
  sofa: Sofa,
  warehouse: Warehouse,
  "gamepad-2": Gamepad2,
  utensils: Utensils,
  wrench: Wrench,
  "lamp-desk": LampDesk,
} as const;

export function RoomIcon({
  name,
  className = "h-4 w-4",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] ?? Home;
  return <Icon className={className} />;
}
