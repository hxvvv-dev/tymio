import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const htmlPolicy = [
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com",
].join("; ");

export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const url = new URL(request.url);
    const api = url.pathname.startsWith("/api/");
    // Pages only render UI. All application mutations go through explicit API routes.
    const safePageMethod = ["GET", "HEAD", "OPTIONS"].includes(request.method);
    if (!api && !safePageMethod) {
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, HEAD, OPTIONS", "Cache-Control": "no-store" },
      });
    }

    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const response = await runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
    const headers = new Headers(response.headers);
    headers.set("Referrer-Policy", "no-referrer");
    headers.set("X-Content-Type-Options", "nosniff");
    if (url.protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
    if (headers.get("Content-Type")?.toLowerCase().includes("text/html")) {
      if (!headers.has("Content-Security-Policy")) headers.set("Content-Security-Policy", htmlPolicy);
      headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)");
    }
    const carriesSession = request.headers.has("cookie") || request.headers.has("oai-authenticated-user-id");
    if ((api || carriesSession) && !/\bno-store\b/i.test(headers.get("Cache-Control") ?? "")) {
      headers.set("Cache-Control", "private, no-store");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
