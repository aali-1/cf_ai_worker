# Cloudflare AI Chat (Workers + Durable Objects)

An AI-powered chat app deployed on Cloudflare Workers. It uses:
- **Workers AI** with Llama 3.3 for responses
- **Durable Objects** for per-session memory/state
- **Pages-compatible** static UI in `public/` (or serve via Worker at `/`)
- **Simple workflow/coordination** via a Durable Object that serializes chat history and requests

## Quick start

### Prereqs
- Node 18+
- `npm i -g wrangler`
- A Cloudflare account with Workers + Workers AI enabled

### Configure bindings
Edit `wrangler.toml` as needed. Make sure your account id is set (via `wrangler login`) and that the `ai` binding is present in your account (Workers AI).

### Dev
```bash
npm install
npm run dev
```
Open http://localhost:8787

### Deploy
```bash
npm run deploy
```
Then visit the printed URL.

## API
- `POST /api/chat` with JSON `{ "message": "hi", "sessionId": "demo-123" }`
- Response: `{ "reply": "..." }`

## Notes
- Durable Object keeps chat history per `sessionId`. You can swap to D1/KV by replacing the DO storage with your datastore of choice.
- For streaming, you can adapt the handler to use AI streaming APIs; this starter returns the full text for simplicity.
- To use on Pages, build a Pages project with this repository and map `/api/*` to the Worker via Functions or a separate Worker.
