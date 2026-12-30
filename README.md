# Webhook Inspector & Replayer

A simple webhook inspector and replayer. 
Create a hook, send any HTTP request to its catch-all URL, inspect the captured payload in your browser, and replay it to another endpoint when you need to debug an integration.

**Live demo:** [https://hookre.pages.dev](https://hookre.pages.dev)

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | FastAPI, HTTPX, sse-starlette |
| Storage | Redis |
| Frontend | React, TypeScript, Vite, Tailwind CSS v4, Lucide React |

## Quick start with Docker Compose

```bash
git clone https://github.com/h0niin/hookre.git
cd hookre
docker compose up --build
```

Open **http://localhost:8008**.

- `app` container builds and serves both the React frontend and the FastAPI backend on port `8008`.
- `redis` container runs on an internal Docker network with a persistent `redis-data` volume.
- frontend is built with `VITE_BACKEND_URL=http://localhost:8008` by default. To access it through another hostname or IP, rebuild with the matching URL:
```bash
VITE_BACKEND_URL=http://192.168.1.10:8008 docker compose up --build
```
- Local Compose sets `ALLOW_PRIVATE_REPLAY=true` so you can replay to services on your machine via `http://host.docker.internal:<port>/...` (or `http://localhost:<port>/...` for a service inside the app container). Run `ALLOW_PRIVATE_REPLAY=false docker compose up --build` to enforce public-only replay.

## Send your first webhook

1. Open the app and click **Create hook**.
2. Copy the displayed endpoint, for example `http://localhost:8008/hook/<hook-id>`.
3. Send a request to it:

```bash
curl -X POST "http://localhost:8008/hook/<hook-id>?source=stripe" \
  -H "Content-Type: application/json" \
  -d '{"event":"invoice.paid","amount":4200}'
```

The request appears in the Request Log immediately over SSE. Select it to inspect headers, query parameters, and body, or open the **Replay** tab to forward it to another endpoint. Replay accepts public `http://` or `https://` URLs; local and private targets also work when `ALLOW_PRIVATE_REPLAY=true` is set (enabled by default in local Docker Compose).

## Configuration

| Variable | Where | Description |
| --- | --- | --- |
| `REDIS_URL` | Backend `.env` | Required. Redis connection URL, e.g. `redis://localhost:6379/0`. |
| `VITE_BACKEND_URL` | `frontend/.env` or Docker build arg | Required at frontend build time. Base URL of the backend API, SSE stream, and hook endpoints, e.g. `http://localhost:8008` or your deployed backend URL. |
| `ALLOW_PRIVATE_REPLAY` | Backend env | Optional, default `false`. When `true`, replay may also target loopback, RFC1918 private, CGNAT (`100.64.0.0/10`), and IPv6 ULA (`fc00::/7`) addresses. Link-local/metadata (`169.254.0.0/16`, `fe80::/10`), multicast, and reserved ranges stay blocked. Enable only for trusted local use. |
| CORS origins | `app/main.py` | Hosted frontend origins allowed to call the backend (`https://hookre.vercel.app`, `https://hookre.pages.dev`). Add your own frontend origin if deploying separately. |

## API overview

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check: `{"status":"ok"}` |
| `POST` | `/api/hooks` | Create a hook. Returns `201` with `{"id":"..."}`. |
| `ANY` | `/hook/{hook_id}` | Catch-all ingest endpoint. Returns `200` if the hook exists, `404` otherwise. |
| `GET` | `/api/hooks/{hook_id}/requests` | List captured requests, newest first. Optional `method` query parameter filters by HTTP method. |
| `GET` | `/api/requests/{request_id}` | Fetch one captured request. |
| `GET` | `/api/hooks/{hook_id}/events` | SSE stream for live updates (`request_received`, `ping`, `resync_required`). |
| `POST` | `/api/requests/{request_id}/replay` | Replay a captured request. |

Replay request body:

```json
{
  "target_url": "https://example.com/webhook",
  "headers": { "x-replayed": "1" },
  "body_base64": "eyJoZWxsbyI6InJlcGxheSJ9"
}
```

Captured request fields: `id`, `hook_id`, `timestamp`, `method`, `url`, `path`, `query`, `query_params`, `headers`, `content_type`, `body_base64`, `body_size`.

## Limits

- Stored hooks, requests, and history expire after **24 hours**.
- Each hook keeps at most the **newest 100 requests**.
- Request bodies larger than **1 MiB** are rejected during ingestion with `413`.
- Replay is protected against SSRF: by default only `http://` and `https://` URLs that resolve exclusively to public IP addresses are allowed.
- Local development can opt in with `ALLOW_PRIVATE_REPLAY=true` to permit private targets while still blocking other dangerous ranges.

## Project structure

```text
app/                 FastAPI backend
  main.py            App factory, CORS
  routes.py          API, ingestion, SSE, and replay routes
  capture.py         Request body capture
  replay.py          Outbound replay and header/response handling
  storage.py         Redis storage, TTL, and retention
  events.py          EventBus for SSE
frontend/            React + TypeScript + Vite 
  src/               UI components, hooks, API client, filters
Dockerfile           Multi-stage frontend build + Python runtime
docker-compose.yml   App + Redis local stack
```
