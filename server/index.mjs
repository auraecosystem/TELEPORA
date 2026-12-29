import { createServer } from "node:http";
import { Pool } from "pg";
import { verifyMetaChallenge, verifyMetaSignature } from "./meta-webhook.mjs";

const port = Number(process.env.PORT || 8787);
const appSecret = process.env.META_APP_SECRET;
const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN;
const databaseUrl = process.env.DATABASE_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl, max: 10 }) : null;
const maxBodyBytes = 2 * 1024 * 1024;

function send(res, status, body, contentType = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": contentType, "x-content-type-options": "nosniff" });
  res.end(contentType.startsWith("text/plain") ? body : JSON.stringify(body));
}

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      const error = new Error("Request body too large");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/healthz") {
    try {
      if (pool) await pool.query("SELECT 1");
      return send(res, 200, { status: "ok", database: pool ? "connected" : "not_configured" });
    } catch {
      return send(res, 503, { status: "degraded", database: "unavailable" });
    }
  }

  if (req.method === "GET" && url.pathname === "/webhooks/meta") {
    const challenge = verifyMetaChallenge({
      mode: url.searchParams.get("hub.mode"),
      token: url.searchParams.get("hub.verify_token"),
      challenge: url.searchParams.get("hub.challenge")
    }, verifyToken);
    if (challenge === null) return send(res, 403, { error: "Webhook verification failed" });
    return send(res, 200, challenge, "text/plain; charset=utf-8");
  }

  if (req.method === "POST" && url.pathname === "/webhooks/meta") {
    if (!pool || !appSecret) return send(res, 503, { error: "Webhook persistence is not configured" });
    try {
      const rawBody = await readRawBody(req);
      if (!verifyMetaSignature(rawBody, req.headers["x-hub-signature-256"], appSecret)) {
        return send(res, 401, { error: "Invalid webhook signature" });
      }

      let event;
      try {
        event = JSON.parse(rawBody.toString("utf8"));
      } catch {
        return send(res, 400, { error: "Invalid JSON payload" });
      }

      const providerObject = typeof event.object === "string" ? event.object : "unknown";
      await pool.query(
        "INSERT INTO meta_webhook_events (provider_object, payload) VALUES ($1, $2::jsonb)",
        [providerObject, JSON.stringify(event)]
      );
      return send(res, 200, { received: true });
    } catch (error) {
      const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
      return send(res, status, { error: status === 413 ? error.message : "Webhook ingestion failed" });
    }
  }

  return send(res, 404, { error: "Not found" });
});

server.listen(port, () => {
  process.stdout.write(`TELEPORA integration API listening on :${port}\n`);
});

async function shutdown() {
  server.close();
  if (pool) await pool.end();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
