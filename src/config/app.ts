export interface AppBrandingConfig {
  appName: string;
  /** Stored without trailing hyphen, e.g. "BAKS". Rendered as `${boxCodePrefix}-`. */
  boxCodePrefix: string;
  appUrl: string;
}

export function normalizeBoxCodePrefix(raw: string | undefined | null): string {
  const cleaned = (raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/-+$/, "")
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  return cleaned || "BAKS";
}

export function normalizeAppName(raw: string | undefined | null): string {
  const cleaned = (raw ?? "").trim().slice(0, 32);
  return cleaned || "Baks";
}

export const DEFAULT_APP_CONFIG: AppBrandingConfig = {
  appName: normalizeAppName(process.env.NEXT_PUBLIC_APP_NAME ?? "Baks"),
  boxCodePrefix: normalizeBoxCodePrefix(
    process.env.NEXT_PUBLIC_BOX_CODE_PREFIX ?? "BAKS"
  ),
  appUrl: (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, ""),
};

export const ROOM_CODE_MAP: Record<string, string> = {
  bedroom: "BED",
  "living-room": "LIV",
  attic: "ATT",
  "gaming-room": "GAM",
  "kitchen-pantry": "KIT",
  "garage-workshop": "GAR",
  "home-office": "OFF",
};

export function getRoomShortCode(roomId: string, roomName?: string): string {
  if (ROOM_CODE_MAP[roomId]) return ROOM_CODE_MAP[roomId];
  const base = (roomName || roomId)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
  return base.padEnd(3, "X");
}

export function formatBoxCodePrefix(prefix: string): string {
  return `${normalizeBoxCodePrefix(prefix)}-`;
}

export function generateNextBoxCode(
  prefix: string,
  roomId: string,
  roomName: string,
  existingCodes: string[]
): string {
  const cleanPrefix = normalizeBoxCodePrefix(prefix);
  const roomCode = getRoomShortCode(roomId, roomName);
  const pattern = new RegExp(`^${cleanPrefix}-${roomCode}-(\\d+)$`, "i");
  const used = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  let maxNum = 0;

  for (const code of existingCodes) {
    const match = code.trim().match(pattern);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }

  let candidate = maxNum + 1;
  while (candidate < 9999) {
    const formatted = `${cleanPrefix}-${roomCode}-${String(candidate).padStart(2, "0")}`;
    if (!used.has(formatted)) return formatted;
    candidate += 1;
  }
  return `${cleanPrefix}-${roomCode}-${Date.now().toString().slice(-4)}`;
}

export function buildQrPayload(
  qrCode: string,
  mode: "code" | "url",
  appUrl?: string
): string {
  if (mode === "url") {
    const base = (appUrl || DEFAULT_APP_CONFIG.appUrl || "").replace(/\/+$/, "");
    if (base) {
      return `${base}/b/${encodeURIComponent(qrCode)}`;
    }
    if (typeof window !== "undefined" && window.location.origin) {
      return `${window.location.origin}/b/${encodeURIComponent(qrCode)}`;
    }
  }
  return qrCode;
}

export function extractBoxCodeFromScan(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const qCode = url.searchParams.get("code");
      if (qCode) return qCode.trim().toUpperCase();
      const parts = url.pathname.split("/").filter(Boolean);
      const bIdx = parts.findIndex((p) => p === "b" || p === "boxes");
      if (bIdx !== -1 && parts[bIdx + 1]) {
        return decodeURIComponent(parts[bIdx + 1]).trim();
      }
    }
  } catch {
    // Fall through to plain code handling
  }
  return trimmed;
}

export const ITEM_CATEGORIES = [
  "Electronics",
  "Cables",
  "Clothing",
  "Tools",
  "Books",
  "Documents",
  "Kitchen",
  "Gaming",
  "Decor",
  "Seasonal",
  "Linens",
  "Misc",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];
