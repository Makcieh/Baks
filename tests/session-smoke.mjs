// Run after next build. No Neon connection is made by this test.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { once } from "node:events";

const key = randomBytes(32).toString("hex");
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3197"], {
  env: { ...process.env, DATABASE_URL: "postgresql://local:test@127.0.0.1:1/test", BAKS_ACCESS_KEY: key },
  windowsHide: true, stdio: ["ignore", "pipe", "inherit"],
});
const url = "http://127.0.0.1:3197/api/";
const session = (body, cookie = "") => fetch(url + "session", {
  method: "POST", headers: { "Content-Type": "application/json", "X-Baks-Session": "1", cookie },
  body: JSON.stringify(body),
});
try {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Test server exited");
    if (await fetch(url + "session").then(r => r.ok).catch(() => false)) break;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  for (const path of ["health", "bootstrap", "boxes", "boxes/1", "items", "items/1", "pins", "pins/1", "rooms", "search"]) {
    assert.equal((await fetch(url + path)).status, 401, path);
  }
  assert.equal((await fetch(url + "sync", { method: "POST" })).status, 401);
  assert.equal((await session({ key: "invalid" })).status, 401);
  const login = await session({ key });
  assert.equal(login.status, 200);
  const header = login.headers.get("set-cookie");
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Strict/i);
  const cookie = header.split(";")[0];
  assert.equal((await (await fetch(url + "session", { headers: { cookie } })).json()).connected, true);
  // A malformed sync request reaches validation only after authentication.
  assert.equal((await fetch(url + "sync", { method: "POST", headers: { cookie }, body: "{}" })).status, 400);
  const logout = await session({ action: "logout" }, cookie);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/i);
  console.log("Household session and API access checks passed");
} finally {
  if (server.exitCode === null) {
    const closed = once(server, "exit");
    server.kill();
    await closed;
  }
}
