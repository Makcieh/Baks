"use client";

import { useEffect, useState } from "react";
import { useSync } from "./providers";

type Status = { configured: boolean; enabled: boolean; connected: boolean };

export function CloudAccess() {
  const [status, setStatus] = useState<Status>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { syncNow } = useSync();
  useEffect(() => {
    fetch("/api/session", { cache: "no-store" }).then(r => r.json()).then(setStatus)
      .catch(() => setError("Cloud access is unavailable while offline."));
  }, []);

  async function submit(form: HTMLFormElement) {
    if (!status) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/session", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Baks-Session": "1" },
        body: JSON.stringify(status.connected ? { action: "logout" } : { key: new FormData(form).get("key") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      form.reset();
      setStatus({ ...status, connected: result.connected });
      await syncNow();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update access.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="mt-3 space-y-2 text-xs text-ink-secondary">
    {status?.configured && (status.enabled ?
      <form className="space-y-2" onSubmit={e => { e.preventDefault(); void submit(e.currentTarget); }}>
        {status.connected ? <p>Connected to the household inventory. Signing out leaves an offline copy in this browser.</p> :
          <>
            <label className="field">Household access key
              <input required name="key" type="password" autoComplete="current-password" />
            </label>
            <p>Use a trusted device. Signing in starts sync and keeps a local copy of your household inventory.</p>
          </>}
        <button disabled={busy} className="btn primary small">{status.connected ? "Sign out of cloud" : "Sign in and sync"}</button>
      </form> : <p>Cloud sync is locked. Configure BAKS_ACCESS_KEY on the server.</p>)}
    {error && <p role="alert">{error}</p>}
  </div>;
}
