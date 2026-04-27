# Afyanalytics External Platform Integration

This project implements the two-step handshake authentication flow from the PDF assignment:
- `POST /initiate-handshake`
- `POST /complete-handshake`

The app includes:
- A local Node server (`server.js`) that proxies requests to `https://staging.collabmed.net/api/external`
- A frontend dashboard to initiate and complete the flow
- Handshake expiry countdown (15-minute window awareness)
- Request/response logs for screenshot submission

## Requirements

- Node.js 18+ (for built-in `fetch`)

## Run

```bash
npm start
```

Then open:
- `http://localhost:8080`

For auto-reload in development:

```bash
npm run dev
```

## Configuration

The server reads these environment variables (all optional):

- `PORT` (default: `8080`)
- `AFYA_API_BASE_URL` (default: `https://staging.collabmed.net/api/external`)
- `AFYA_PLATFORM_NAME`
- `AFYA_PLATFORM_KEY`
- `AFYA_PLATFORM_SECRET`
- `AFYA_CALLBACK_URL` (default: `http://localhost:<PORT>/callback`)
- `AFYA_TIMEOUT_MS` (default: `15000`)
- `LOG_LEVEL` (default: `info`, options: `debug`, `info`, `warn`, `error`)
- `LOG_TO_FILE` (default: `true`)
- `LOG_FILE_PATH` (default: `./logs/server.log`)

Defaults are preloaded with the assignment credentials so it runs immediately.

## Authentication Flow Implementation

1. `POST /api/initiate-handshake`
- Server sends:
  - `platform_name`
  - `platform_key`
  - `platform_secret`
  - `callback_url`
- Frontend displays:
  - handshake token
  - `expires_at`
  - `expires_in_seconds`
  - countdown timer

2. `POST /api/complete-handshake`
- Frontend sends `handshake_token` to local server.
- Server sends:
  - `handshake_token`
  - `platform_key`
- Frontend displays:
  - `access_token`
  - `refresh_token`
  - `token_type`
  - access token expiry

3. `GET /api/protected-resource`
- Requires header: `Authorization: Bearer <access_token>`
- Verifies:
  - Token exists in server runtime state
  - Token has not expired
  - Presented token matches active issued token
- Returns protected demo payload only when authenticated

## Expiry Handling

- Countdown is shown in UI from `expires_at`.
- Completion is blocked locally if token is already expired.
- If completion fails due to expiry, the app keeps logs visible and prompts re-initiation.

## Error Handling

Handled cases:
- Expired handshake token
- Invalid credentials
- Invalid JSON requests
- Upstream timeout
- Upstream/network/API errors

All request and response payloads are recorded in the on-page log panel for troubleshooting and screenshot evidence.

## Server Logs

The backend now emits structured JSON logs with:
- Request lifecycle: `request_received` and `request_completed` (with duration)
- API flow events: initiate/complete received, success, and failure
- Upstream traces: request start, finish, non-200 body, timeout/network failure
- Process safety events: uncaught exceptions and unhandled rejections

Operational notes:
- Each response includes `x-request-id`, which matches `request_id` in logs for easy tracing.
- Sensitive fields are redacted in logs (`platform_secret`, `handshake_token`, `access_token`, `refresh_token`).
- Logs are written to console and also to `logs/server.log` by default.

## Useful Endpoints

- `GET /health` - simple health status
- `GET /api/state` - current runtime/config state (without platform secret)
- `GET /api/protected-resource` - auth-protected endpoint for token verification
- `GET /callback` - reachable callback endpoint page

## Project Structure

```text
.
├── server.js        # Dedicated server bootstrap + request dispatcher
├── routes/
│   └── api.js       # API routes (state, handshake, protected resource)
├── lib/
│   ├── config.js    # Environment/config + MIME map
│   ├── state.js     # Runtime auth state
│   ├── logger.js    # Structured logging and redaction
│   ├── http.js      # Shared request/response helpers
│   ├── afya-client.js # Upstream API client
│   ├── auth.js      # Bearer token parsing/expiry checks
│   └── static.js    # Static file serving + callback page
├── index.html       # Handshake dashboard
├── app.js           # Frontend flow logic
├── style.css        # UI styling
├── package.json     # Scripts
└── README.md        # Setup and implementation notes
```
