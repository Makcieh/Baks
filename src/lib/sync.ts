import type {
  InventorySnapshot,
  SyncOperation,
  SyncState,
} from "@/types/inventory";
import { getMeta, offlineDb, setMeta } from "./offline-db";

type Listener = (state: SyncState) => void;

const listeners = new Set<Listener>();

let currentState: SyncState = {
  mode: "idle",
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
  databaseConfigured: null,
};

let activeSyncPromise: Promise<SyncState> | null = null;
let debouncedTimer: ReturnType<typeof setTimeout> | null = null;

function emit(patch: Partial<SyncState>) {
  currentState = { ...currentState, ...patch };
  for (const listener of listeners) {
    listener(currentState);
  }
}

export function getSyncState(): SyncState {
  return currentState;
}

export function subscribeSyncState(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshPendingCount(): Promise<number> {
  const count = await offlineDb.syncQueue.count();
  emit({ pendingCount: count });
  return count;
}

export async function ensureLocalInitialized(): Promise<void> {
  const lastSyncedAt = await getMeta<string | null>("lastSyncedAt", null);
  const pendingCount = await offlineDb.syncQueue.count();
  emit({ lastSyncedAt, pendingCount });
}

export function scheduleSync(delayMs = 500): void {
  if (typeof window === "undefined" || currentState.databaseConfigured === false) return;
  if (debouncedTimer) clearTimeout(debouncedTimer);
  debouncedTimer = setTimeout(() => {
    debouncedTimer = null;
    if (activeSyncPromise) void activeSyncPromise.then(() => scheduleSync());
    else void syncWithServer();
  }, delayMs);
}

export async function syncWithServer(): Promise<SyncState> {
  if (typeof window === "undefined") return currentState;
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = runSync().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function runSync(): Promise<SyncState> {
  const pendingCount = await offlineDb.syncQueue.count();

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    emit({
      mode: "offline",
      pendingCount,
      lastError: null,
    });
    return currentState;
  }

  emit({ mode: "syncing", pendingCount, lastError: null });

  try {
    // Never transmit queued inventory to a local-only deployment or signed-out session.
    const session = await fetch("/api/session", { cache: "no-store" });
    if (!session.ok) throw new Error("Could not check cloud access.");
    const access = await session.json();
    if (access.configured !== true || access.enabled !== true || access.connected !== true) {
      emit({ mode: "local-only", databaseConfigured: false, pendingCount: await offlineDb.syncQueue.count(), lastError: null });
      return currentState;
    }

    // 1. Flush any queued local mutations FIFO
    const localSeed = await getMeta("hasLocalDemoSeed", false);
    // Never send edits to starter records to a newly connected database implicitly.
    const pending = localSeed ? [] : await offlineDb.syncQueue.orderBy("seq").toArray();
    const latest = new Map(pending.map(op => [`${op.entity}:${op.entityId}`, op.opId]));
    let firstError: string | undefined;
    for (const queue of batches(pending)) {
      const pushRes = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operations: queue.map((op) => ({
            opId: op.opId,
            entity: op.entity,
            action: op.action,
            entityId: op.entityId,
            payload: op.payload,
            createdAt: op.createdAt,
          })),
        }),
      });

      const pushJson = (await pushRes.json().catch(() => ({}))) as {
        configured?: boolean;
        appliedOpIds?: string[];
        failed?: Array<{ opId: string; error: string; permanent?: boolean }>;
        error?: string;
      };

      if (pushRes.status === 401 || (pushRes.status === 503 && pushJson.configured === false)) {
        emit({
          mode: "local-only",
          databaseConfigured: false,
          pendingCount: await offlineDb.syncQueue.count(),
          lastError: null,
        });
        return currentState;
      }

      if (!pushRes.ok) {
        throw new Error(pushJson.error || `Sync push failed (${pushRes.status})`);
      }

      emit({ databaseConfigured: true });
      const applied = new Set(pushJson.appliedOpIds ?? []);
      const failedMap = new Map(
        (pushJson.failed ?? []).map((f) => [f.opId, f])
      );

      await offlineDb.transaction("rw", offlineDb.syncQueue, async () => {
        for (const op of queue) {
          if (op.seq === undefined) continue;
          if (applied.has(op.opId)) {
            await offlineDb.syncQueue.delete(op.seq);
            continue;
          }
          const failure = failedMap.get(op.opId);
          // A later full record or delete supersedes a rejected version.
          if (failure && latest.get(`${op.entity}:${op.entityId}`) !== op.opId) {
            await offlineDb.syncQueue.delete(op.seq);
            continue;
          }
          const message = failure?.error ?? "Server did not acknowledge this edit.";
          firstError ??= message;
          await offlineDb.syncQueue.update(op.seq, {
            attempts: op.attempts + 1, lastError: message,
          });
        }
      });
    }

    // A rejected write must remain visible locally, including its related records.
    if (firstError) throw new Error(firstError);

    // 2. Pull fresh snapshot from Neon
    const bootRes = await fetch("/api/bootstrap", {
      method: "GET",
      cache: "no-store",
    });

    const bootJson = (await bootRes.json().catch(() => ({}))) as {
      configured?: boolean;
      snapshot?: InventorySnapshot;
      error?: string;
    };

    if (bootRes.status === 401 || bootJson.configured === false) {
      const remaining = await offlineDb.syncQueue.count();
      emit({
        mode: "local-only",
        databaseConfigured: false,
        pendingCount: remaining,
        lastError: null,
      });
      return currentState;
    }

    if (!bootRes.ok || !bootJson.snapshot) {
      throw new Error(bootJson.error || `Bootstrap failed (${bootRes.status})`);
    }

    emit({ databaseConfigured: true });
    const snapshot = bootJson.snapshot;
    await mergeServerSnapshot(snapshot);

    const now = new Date().toISOString();
    await setMeta("lastSyncedAt", now);
    const remaining = await offlineDb.syncQueue.count();

    emit({
      mode: remaining > 0 ? "error" : "synced",
      databaseConfigured: true,
      pendingCount: remaining,
      lastSyncedAt: now,
      lastError:
        remaining > 0
          ? `${remaining} pending change(s) waiting to sync.`
          : null,
    });
    return currentState;
  } catch (err) {
    const remaining = await offlineDb.syncQueue.count();
    const isOffline =
      typeof navigator !== "undefined" && !navigator.onLine;
    emit({
      mode: isOffline ? "offline" : "error",
      pendingCount: remaining,
      lastError:
        err instanceof Error ? err.message : "Could not reach sync server.",
    });
    return currentState;
  }
}

// Bound each request by operation count and the approximate size of embedded photos.
function* batches(operations: SyncOperation[]) {
  let batch: SyncOperation[] = [];
  let size = 0;
  for (const op of operations) {
    const length = JSON.stringify(op).length;
    if (batch.length && (batch.length >= 100 || size + length > 3_000_000)) {
      yield batch;
      batch = [];
      size = 0;
    }
    batch.push(op);
    size += length;
  }
  if (batch.length) yield batch;
}

async function mergeServerSnapshot(snapshot: InventorySnapshot): Promise<void> {
  await offlineDb.transaction(
    "rw",
    [
      offlineDb.rooms,
      offlineDb.pins,
      offlineDb.boxes,
      offlineDb.items,
      offlineDb.syncQueue,
      offlineDb.meta,
    ],
    async () => {
      const stillPending = await offlineDb.syncQueue.toArray();
      if (stillPending.length && await getMeta("hasLocalDemoSeed", false)) {
        throw new Error("Local edits are safe on this device. Export a backup, then use Push local snapshot to merge them into Neon.");
      }
      await setMeta("hasLocalDemoSeed", false);
      const pendingByEntity = {
        room: new Set<string>(),
        pin: new Set<string>(),
        box: new Set<string>(),
        item: new Set<string>(),
      };

      for (const op of stillPending) {
        pendingByEntity[op.entity].add(op.entityId);
      }

      const incomingRooms = snapshot.rooms;
      const incomingRoomIds = new Set(incomingRooms.map((r) => r.id));
      for (const existing of await offlineDb.rooms.toArray()) {
        if (!incomingRoomIds.has(existing.id) && !pendingByEntity.room.has(existing.id)) {
          await offlineDb.rooms.delete(existing.id);
        }
      }
      await offlineDb.rooms.bulkPut(
        incomingRooms.filter((r) => !pendingByEntity.room.has(r.id))
      );

      const incomingPinIds = new Set(snapshot.pins.map((p) => p.id));
      for (const existing of await offlineDb.pins.toArray()) {
        if (!incomingPinIds.has(existing.id) && !pendingByEntity.pin.has(existing.id)) {
          await offlineDb.pins.delete(existing.id);
        }
      }
      await offlineDb.pins.bulkPut(
        snapshot.pins.filter((p) => !pendingByEntity.pin.has(p.id))
      );

      const incomingBoxIds = new Set(snapshot.boxes.map((b) => b.id));
      for (const existing of await offlineDb.boxes.toArray()) {
        if (!incomingBoxIds.has(existing.id) && !pendingByEntity.box.has(existing.id)) {
          await offlineDb.boxes.delete(existing.id);
        }
      }
      await offlineDb.boxes.bulkPut(
        snapshot.boxes.filter((b) => !pendingByEntity.box.has(b.id))
      );

      const incomingItemIds = new Set(snapshot.items.map((i) => i.id));
      for (const existing of await offlineDb.items.toArray()) {
        if (!incomingItemIds.has(existing.id) && !pendingByEntity.item.has(existing.id)) {
          await offlineDb.items.delete(existing.id);
        }
      }
      await offlineDb.items.bulkPut(
        snapshot.items.filter((i) => !pendingByEntity.item.has(i.id))
      );
    }
  );
}
