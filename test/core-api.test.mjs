import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { handleCoreApi } from "../server/core-api.mjs";

const databaseUrl = process.env.DATABASE_URL;

test("trusted-core registration, authenticated publishing, feed visibility and logout", { skip: !databaseUrl }, async (t) => {
  const pool = new Pool({ connectionString: databaseUrl, max: 3 });
  const server = createServer((req, res) => {
    handleCoreApi(req, res, pool).then(handled => {
      if (!handled && !res.headersSent) res.writeHead(404).end();
    }).catch(() => { if (!res.headersSent) res.writeHead(500).end(); });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const origin = "http://127.0.0.1:" + address.port;
  let userId;
  t.after(async () => {
    if (userId) await pool.query("DELETE FROM users WHERE id=$1", [userId]);
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  });

  const register = await fetch(origin + "/api/auth/register", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email: "test-" + randomUUID() + "@example.test", username: "user_" + randomUUID().replaceAll("-", "").slice(0, 12), password: "correct horse battery staple", displayName: "Integration Test" })
  });
  assert.equal(register.status, 201);
  const registered = await register.json();
  userId = registered.user.id;
  const setCookies = register.headers.getSetCookie();
  assert.equal(setCookies.length, 2);
  assert.match(setCookies[0], /HttpOnly/);
  const cookieHeader = setCookies.map(value => value.split(";")[0]).join("; ");
  const csrfCookie = cookieHeader.split("; ").find(value => value.startsWith("telepora_csrf=")).split("=")[1];

  const me = await fetch(origin + "/api/auth/me", { headers: { cookie: cookieHeader } });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.username, registered.user.username);

  const published = await fetch(origin + "/api/posts", {
    method: "POST",
    headers: { origin, cookie: cookieHeader, "content-type": "application/json", "x-csrf-token": decodeURIComponent(csrfCookie) },
    body: JSON.stringify({ body: "A real database-backed TELEPORA post.", visibility: "public" })
  });
  assert.equal(published.status, 201);

  const feed = await fetch(origin + "/api/feed", { headers: { cookie: cookieHeader } });
  assert.equal(feed.status, 200);
  const feedBody = await feed.json();
  assert.ok(feedBody.posts.some(post => post.body === "A real database-backed TELEPORA post."));

  const logout = await fetch(origin + "/api/auth/logout", {
    method: "POST", headers: { origin, cookie: cookieHeader, "x-csrf-token": decodeURIComponent(csrfCookie) }
  });
  assert.equal(logout.status, 200);
  const afterLogout = await fetch(origin + "/api/auth/me", { headers: { cookie: cookieHeader } });
  assert.equal(afterLogout.status, 401);
});
