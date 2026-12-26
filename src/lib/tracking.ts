import type { Item } from "@/types/inventory";

export function storedUnits(items: Item[]) {
  return items.reduce((total, item) => total + item.quantity - (item.tracking?.loan?.quantity ?? 0), 0);
}

export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function daysUntil(value: string, today: number) {
  return Date.parse(value) / 86400000 - today;
}

export function dueText(value: string, today: number, expiration = false) {
  const days = daysUntil(value, today);
  const event = expiration ? "Expires" : "Due";
  if (days === 0) return event + " today";
  if (days === 1) return event + " tomorrow";
  if (days < 0) return (expiration ? "Expired " : "Overdue by ") + -days + (days === -1 ? " day" : " days") + (expiration ? " ago" : "");
  return days <= 7 ? event + " in " + days + " days" : event + " " + new Date(value + "T00:00:00").toLocaleDateString();
}
