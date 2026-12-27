# Webhook Inspector & Replayer

A simple webhook inspector and replayer. Create a hook, send any HTTP request to its catch-all URL, inspect the captured payload live in your browser, and replay it to another endpoint when you need to debug an integration.

**Live demo:** [https://hookre.pages.dev](https://hookre.pages.dev)

## Features

- **Multiple hooks**: create hooks on demand, switch between them from the sidebar, and open separate hooks in different browser tabs via the `?hook=` URL parameter.
- **Catch-all ingestion**: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, and `OPTIONS` requests are captured with method, path, query parameters, headers, content type, and raw body.
- **Live updates**: new requests stream into the UI over Server-Sent Events (SSE) without refreshing.
- **Fast search and filtering**: filter by HTTP method and search across path, query string, request ID, content type, and body content.
- **Request inspector**: inspect Overview, Body (formatted JSON or raw), Headers, Query, and Replay tabs.
- **Request replay**: replay a captured request to another URL with optional header/body overrides and inspect the destination response.
- **Redis-backed storage**: 24-hour TTL per key and the newest 100 requests per hook.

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

- One `app` container builds and serves both the React frontend and the FastAPI backend on port `8008`.
- One `redis` container runs on an internal Docker network with a persistent `redis-data` volume.
- The frontend is built with `VITE_BACKEND_URL=http://localhost:8008` by default. To access it through another hostname or IP, rebuild with the matching URL:

```bash
VITE_BACKEND_URL=http://192.168.1.10:8008 docker compose up --build
```

- To inspect Redis: `docker compose exec redis redis-cli`
- Local Compose sets `ALLOW_PRIVATE_REPLAY=true` so you can replay to services on your machine via `http://host.docker.internal:<port>/...` (or `http://localhost:<port>/...` for a service inside the app container). Run `ALLOW_PRIVATE_REPLAY=false docker compose up --build` to enforce public-only replay. Never enable private replay on a publicly reachable deployment.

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

`headers` and `body_base64` are optional; omitted values are taken from the stored request. The response contains the destination `status_code`, `headers`, `body_base64`, and `body_size`.

Captured request fields: `id`, `hook_id`, `timestamp`, `method`, `url`, `path`, `query`, `query_params`, `headers`, `content_type`, `body_base64`, `body_size`.

## Data retention, limits, and security

- Stored hooks, requests, and history expire after **24 hours**.
- Each hook keeps at most the **newest 100 requests** (`LTRIM`).
- Request bodies larger than **1 MiB** are rejected during ingestion with `413`.
- Replay responses larger than **1 MiB** fail cleanly; outbound replay timeout is 10 seconds.
- Replay is protected against SSRF: by default only `http://` and `https://` URLs that resolve exclusively to public IP addresses are allowed. Localhost, private, link-local/metadata, multicast, reserved, and special-purpose ranges are rejected; redirects are not followed, the destination is pinned to the vetted IP, and environment proxies are ignored. Local development can opt in with `ALLOW_PRIVATE_REPLAY=true` to permit loopback/private/ULA/CGNAT targets while still blocking metadata and other dangerous ranges.
- There is **no authentication** in this MVP. Run it only in trusted environments or add your own access controls before exposing it publicly.

## Project structure

```text
app/                 FastAPI backend
  main.py            App factory, CORS, static frontend/SPA serving
  routes.py          API, ingestion, SSE, and replay routes
  capture.py         Request body capture and 1 MiB limit
  replay.py          Outbound replay and header/response handling
  storage.py         Redis storage, TTL, and 100-request retention
  events.py          In-process EventBus for SSE
frontend/            React + TypeScript + Vite frontend
  src/               UI components, hooks, API client, filters
  dist/              Production build served by FastAPI (generated)
Dockerfile           Multi-stage frontend build + Python runtime
docker-compose.yml   App + Redis local stack
```
