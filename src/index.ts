export interface Env {
  AI: Ai;
  SESSION_DO: DurableObjectNamespace<SessionDO>;
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/") {
      // In dev, wrangler can serve ./public automatically; in prod, we fallback
      return new Response(
        `<!doctype html><meta charset="utf-8"><title>CF AI Chat</title>
        <link rel="stylesheet" href="/style.css">
        <div id="app"></div><script src="/app.js" type="module"></script>`,
        { headers: { "content-type": "text/html; charset=UTF-8" } }
      );
    }

    if (url.pathname === "/api/chat" && req.method === "POST") {
      try {
        const body = await req.json() as { message?: string; sessionId?: string };
        const message = (body.message ?? "").toString();
        const sessionId = (body.sessionId ?? "default").toString();

        if (!message) {
          return json({ error: "message is required" }, 400);
        }

        // Route to the Durable Object for coordination + memory
        const id = env.SESSION_DO.idFromName(sessionId);
        const stub = env.SESSION_DO.get(id);
        const aiReq = { message };
        const doResp = await stub.fetch("https://do/session/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(aiReq),
        });
        return doResp;
      } catch (err) {
        return json({ error: (err as Error).message || "bad request" }, 400);
      }
    }

    return new Response("Not found", { status: 404 });
  },
};

export class SessionDO {
  state: DurableObjectState;
  env: Env;
  history: ChatMessage[];

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
    this.history = [];
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/session/chat" && req.method === "POST") {
      const body = await req.json() as { message?: string };
      const userMsg = (body.message ?? "").toString();

      if (!userMsg) return json({ error: "message is required" }, 400);

      // Load history from storage
      const stored = await this.state.storage.get<ChatMessage[]>("history");
      this.history = Array.isArray(stored) ? stored : [];

      // Add user message
      this.history.push({ role: "user", content: userMsg });

      // Compose prompt
      const systemPrompt: ChatMessage = {
        role: "system",
        content: "You are a helpful assistant. Keep answers concise. If asked about Cloudflare, you can reference Workers, Durable Objects, R2, KV, D1, Queues, and Workers AI."
      };

      const messages: ChatMessage[] = [systemPrompt, ...this.history];

      // Call Workers AI (Llama 3.3)
      const model = "@cf/meta/llama-3.3-70b-instruct";
      const result = await this.env.AI.run(model, {
        messages,
      } as any);

      // Workers AI returns { response: string } or OpenAI-like. Guard both.
      // @ts-ignore - runtime check
      const reply: string = result?.response ?? result?.result ?? result?.output_text ?? JSON.stringify(result);

      // Save assistant reply in history
      this.history.push({ role: "assistant", content: reply });
      await this.state.storage.put("history", this.history);

      return json({ reply });
    }

    return new Response("Session DO: not found", { status: 404 });
  }
}

function json(obj: any, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=UTF-8" }
  });
}
