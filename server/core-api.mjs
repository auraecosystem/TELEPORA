import { hashPassword, verifyPassword, createOpaqueToken, hashToken } from "./security.mjs";

const SESSION_COOKIE = "telepora_session";
const CSRF_COOKIE = "telepora_csrf";
const MAX_BODY = 32 * 1024;
const attempts = new Map();

function json(res, status, body, extra = {}) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", ...extra });
  res.end(JSON.stringify(body));
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf("="); return [v.slice(0, i), decodeURIComponent(v.slice(i + 1))];
  }));
}
function cookieOptions() { return process.env.NODE_ENV === "production" ? "; Secure" : ""; }
function setSessionCookies(res, session, csrf, maxAge) {
  const secure = cookieOptions();
  res.setHeader("Set-Cookie", [
    SESSION_COOKIE + "=" + encodeURIComponent(session) + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAge + secure,
    CSRF_COOKIE + "=" + encodeURIComponent(csrf) + "; Path=/; SameSite=Lax; Max-Age=" + maxAge + secure
  ]);
}
function clearSessionCookies(res) {
  const secure = cookieOptions();
  res.setHeader("Set-Cookie", [
    SESSION_COOKIE + "=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + secure,
    CSRF_COOKIE + "=; Path=/; SameSite=Lax; Max-Age=0" + secure
  ]);
}
async function readJson(req) {
  if (!(req.headers["content-type"] || "").toLowerCase().includes("application/json")) throw Object.assign(new Error("Content-Type must be application/json"), { status: 415 });
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request body too large"), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Invalid JSON body"), { status: 400 }); }
}
function validOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.host !== req.headers.host || !["http:", "https:"].includes(parsed.protocol)) return false;
    } catch { return false; }
  }
  return req.headers["sec-fetch-site"] !== "cross-site";
}
function rateLimit(req, key, limit = 12, windowMs = 900000) {
  const now = Date.now(), id = (req.socket.remoteAddress || "unknown") + ":" + key;
  if (attempts.size > 5000) { for (const [key, value] of attempts) if (value.until < now) attempts.delete(key); if (attempts.size > 5000) return false; }
  const state = attempts.get(id);
  if (!state || state.until < now) { attempts.set(id, { count: 1, until: now + windowMs }); return true; }
  state.count += 1;
  return state.count <= limit;
}
async function authenticate(req, pool) {
  const token = cookies(req)[SESSION_COOKIE];
  if (!token || token.length > 256) return null;
  const result = await pool.query(
    "SELECT s.id AS session_id, s.user_id, s.csrf_hash, u.username, u.email, u.status, p.display_name FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN profiles p ON p.user_id=u.id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at > NOW() LIMIT 1",
    [hashToken(token)]
  );
  const row = result.rows[0];
  return row && row.status === "active" ? row : null;
}
function requireCsrf(req, session) {
  const supplied = req.headers["x-csrf-token"], cookie = cookies(req)[CSRF_COOKIE];
  return typeof supplied === "string" && typeof cookie === "string" && supplied === cookie && hashToken(supplied).equals(session.csrf_hash);
}
async function createSession(pool, req, res, userId) {
  const sessionToken = createOpaqueToken(), csrfToken = createOpaqueToken(24);
  const hours = Math.min(720, Math.max(1, Number(process.env.SESSION_TTL_HOURS || 168)));
  const maxAge = Math.floor(hours * 3600);
  await pool.query("INSERT INTO sessions (user_id, token_hash, csrf_hash, expires_at, user_agent) VALUES ($1,$2,$3,NOW()+($4 * INTERVAL '1 second'),$5)",
    [userId, hashToken(sessionToken), hashToken(csrfToken), maxAge, String(req.headers["user-agent"] || "").slice(0, 500)]);
  setSessionCookies(res, sessionToken, csrfToken, maxAge);
}
function publicUser(row) {
  return { id: row.id, username: row.username, displayName: row.display_name || row.username, bio: row.bio || "", avatarUrl: row.avatar_url || null, createdAt: row.created_at };
}

export async function handleCoreApi(req, res, pool) {
  const url = new URL(req.url || "/", "http://localhost");
  if (!url.pathname.startsWith("/api/") && url.pathname !== "/healthz") return false;
  if (req.method === "GET" && url.pathname === "/healthz") {
    if (!pool) { json(res, 503, { status: "degraded", database: "not_configured" }); return true; }
    try { await pool.query("SELECT 1"); json(res, 200, { status: "ok", database: "connected" }); }
    catch { json(res, 503, { status: "degraded", database: "unavailable" }); }
    return true;
  }
  if (!pool) { json(res, 503, { error: "Database is not configured. Set DATABASE_URL and apply db/002_trusted_core.sql." }); return true; }
  const mutating = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
  if (mutating && !validOrigin(req)) { json(res, 403, { error: "Cross-origin request rejected" }); return true; }

  try {
    if (req.method === "POST" && url.pathname === "/api/auth/register") {
      if (!rateLimit(req, "register", 5)) { json(res, 429, { error: "Too many registration attempts. Try again later." }); return true; }
      const body = await readJson(req);
      const email = String(body.email || "").trim().toLowerCase();
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      const displayName = String(body.displayName || "").trim().slice(0, 80);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) { json(res, 400, { error: "Enter a valid email address." }); return true; }
      if (!/^[a-z0-9_]{3,30}$/.test(username)) { json(res, 400, { error: "Username must be 3–30 characters using lowercase letters, numbers or underscores." }); return true; }
      if (password.length < 12 || password.length > 128) { json(res, 400, { error: "Password must be 12–128 characters." }); return true; }
      const passwordHash = await hashPassword(password);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const inserted = await client.query("INSERT INTO users(email,username,password_hash) VALUES($1,$2,$3) RETURNING id,username,email,created_at", [email, username, passwordHash]);
        const user = inserted.rows[0];
        await client.query("INSERT INTO profiles(user_id,display_name) VALUES($1,$2)", [user.id, displayName || username]);
        await client.query("INSERT INTO audit_events(actor_id,event_type,subject_type,subject_id) VALUES($1,'account.created','user',$1)", [user.id]);
        await client.query("COMMIT");
        await createSession(pool, req, res, user.id);
        json(res, 201, { user: { id: user.id, username: user.username, email: user.email, displayName: displayName || username } });
      } catch (error) {
        await client.query("ROLLBACK");
        if (error.code === "23505") { json(res, 409, { error: "Email or username is already registered." }); return true; }
        throw error;
      } finally { client.release(); }
      return true;
    }

    if (req.method === "POST" && url.pathname === "/api/auth/login") {
      if (!rateLimit(req, "login", 10)) { json(res, 429, { error: "Too many sign-in attempts. Try again later." }); return true; }
      const body = await readJson(req);
      const email = String(body.email || "").trim().toLowerCase(), password = String(body.password || "");
      const result = await pool.query("SELECT id,username,email,password_hash,status FROM users WHERE lower(email)=$1 LIMIT 1", [email]);
      const user = result.rows[0];
      if (!user || user.status !== "active" || !(await verifyPassword(password, user.password_hash))) { json(res, 401, { error: "Email or password is incorrect." }); return true; }
      await createSession(pool, req, res, user.id);
      json(res, 200, { user: { id: user.id, username: user.username, email: user.email } });
      return true;
    }

    if (req.method === "GET" && url.pathname === "/api/auth/me") {
      const session = await authenticate(req, pool);
      if (!session) { json(res, 401, { error: "Authentication required." }); return true; }
      const result = await pool.query("SELECT u.id,u.username,u.email,u.created_at,p.display_name,p.bio,p.avatar_url FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=$1", [session.user_id]);
      json(res, 200, { user: publicUser(result.rows[0]) });
      return true;
    }

    if (req.method === "POST" && url.pathname === "/api/auth/logout") {
      const session = await authenticate(req, pool);
      if (session && !requireCsrf(req, session)) { json(res, 403, { error: "CSRF validation failed." }); return true; }
      if (session) await pool.query("UPDATE sessions SET revoked_at=NOW() WHERE id=$1", [session.session_id]);
      clearSessionCookies(res);
      json(res, 200, { ok: true });
      return true;
    }

    if (req.method === "GET" && url.pathname === "/api/feed") {
      const session = await authenticate(req, pool);
      const rawLimit = Number(url.searchParams.get("limit") || 20);
      const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 20;
      const result = await pool.query(
        "SELECT p.id,p.body,p.visibility,p.created_at,u.id AS author_id,u.username,pr.display_name,pr.avatar_url,(SELECT COUNT(*)::int FROM reactions r WHERE r.post_id=p.id) AS reaction_count,(SELECT COUNT(*)::int FROM comments c WHERE c.post_id=p.id AND c.deleted_at IS NULL) AS comment_count FROM posts p JOIN users u ON u.id=p.author_id LEFT JOIN profiles pr ON pr.user_id=u.id WHERE p.deleted_at IS NULL AND ((p.visibility='public' AND COALESCE(pr.is_private,FALSE)=FALSE) OR ($1::uuid IS NOT NULL AND (p.author_id=$1 OR EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=$1 AND f.followed_id=p.author_id)) AND (p.visibility IN ('public','followers') OR p.author_id=$1))) ORDER BY p.created_at DESC,p.id DESC LIMIT $2",
        [session?.user_id || null, limit]);
      json(res, 200, { posts: result.rows });
      return true;
    }

    if (req.method === "POST" && url.pathname === "/api/posts") {
      const session = await authenticate(req, pool);
      if (!session) { json(res, 401, { error: "Authentication required." }); return true; }
      if (!requireCsrf(req, session)) { json(res, 403, { error: "CSRF validation failed." }); return true; }
      const body = await readJson(req), content = String(body.body || "").trim();
      const visibility = ["public", "followers", "private"].includes(body.visibility) ? body.visibility : "public";
      if (!content || content.length > 5000) { json(res, 400, { error: "Post text must be between 1 and 5,000 characters." }); return true; }
      const result = await pool.query("INSERT INTO posts(author_id,body,visibility) VALUES($1,$2,$3) RETURNING id,body,visibility,created_at", [session.user_id, content, visibility]);
      await pool.query("INSERT INTO audit_events(actor_id,event_type,subject_type,subject_id) VALUES($1,'post.created','post',$2)", [session.user_id, result.rows[0].id]);
      json(res, 201, { post: result.rows[0] });
      return true;
    }

    const profileMatch = /^\/api\/profiles\/([a-z0-9_]{3,30})$/.exec(url.pathname);
    if (req.method === "GET" && profileMatch) {
      const session = await authenticate(req, pool);
      const result = await pool.query("SELECT u.id,u.username,u.created_at,p.display_name,p.bio,p.avatar_url,p.is_private,(SELECT COUNT(*)::int FROM follows f WHERE f.followed_id=u.id) AS follower_count,(SELECT COUNT(*)::int FROM follows f WHERE f.follower_id=u.id) AS following_count FROM users u JOIN profiles p ON p.user_id=u.id WHERE u.username=$1 AND u.status='active'", [profileMatch[1]]);
      const profile = result.rows[0];
      if (!profile) { json(res, 404, { error: "Profile not found." }); return true; }
      const viewerFollows = session && (await pool.query("SELECT 1 FROM follows WHERE follower_id=$1 AND followed_id=$2", [session.user_id, profile.id])).rowCount > 0;
      if (profile.is_private && !viewerFollows && session?.user_id !== profile.id) {
        json(res, 200, { profile: { id: profile.id, username: profile.username, display_name: profile.display_name, is_private: true, follower_count: profile.follower_count }, restricted: true });
      } else json(res, 200, { profile, restricted: false });
      return true;
    }

    const followMatch = /^\/api\/users\/([a-z0-9_]{3,30})\/follow$/.exec(url.pathname);
    if (followMatch && mutating) {
      const session = await authenticate(req, pool);
      if (!session) { json(res, 401, { error: "Authentication required." }); return true; }
      if (!requireCsrf(req, session)) { json(res, 403, { error: "CSRF validation failed." }); return true; }
      const target = await pool.query("SELECT id FROM users WHERE username=$1 AND status='active'", [followMatch[1]]);
      if (!target.rows[0]) { json(res, 404, { error: "User not found." }); return true; }
      if (target.rows[0].id === session.user_id) { json(res, 400, { error: "You cannot follow yourself." }); return true; }
      if (req.method === "POST") {
        await pool.query("INSERT INTO follows(follower_id,followed_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [session.user_id, target.rows[0].id]);
        json(res, 201, { following: true });
      } else {
        await pool.query("DELETE FROM follows WHERE follower_id=$1 AND followed_id=$2", [session.user_id, target.rows[0].id]);
        json(res, 200, { following: false });
      }
      return true;
    }

    json(res, 404, { error: "API route not found." });
    return true;
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 500;
    json(res, status, { error: status < 500 ? error.message : "Internal server error." });
    return true;
  }
}
