# Afyanalytics Handshake Integration - Implementation Guide

This document outlines the converted implementation for the PDF assignment.

## Steps

### 1. Project Setup

Updated `package.json` to run a Node server:
- `start`: `node server.js`
- `dev`: `node --watch server.js`

No external dependencies are required.

### 2. Backend (`server.js`)

Implemented a local HTTP server that:
- Serves static frontend files (`index.html`, `app.js`, `style.css`)
- Exposes integration endpoints:
  - `POST /api/initiate-handshake`
  - `POST /api/complete-handshake`
  - `GET /api/state`
  - `GET /health`
  - `GET /callback`

The server proxies calls to:
- `https://staging.collabmed.net/api/external/initiate-handshake`
- `https://staging.collabmed.net/api/external/complete-handshake`

### 3. Frontend (`index.html`)

Created flow-specific UI sections for:
- Platform config display
- Initiating handshake with callback URL
- Token state and expiry details
- Completing handshake using handshake token
- Displaying access/refresh tokens and expiry
- Logging request/response payloads for screenshot submission

### 4. Styling (`style.css`)

Updated styles to support:
- Card-based dashboard layout
- Clear status banners (`info`, `success`, `error`)
- Responsive two-column to one-column behavior on small screens
- Log panel for API evidence capture

### 5. Frontend Logic (`app.js`)

Implemented native `fetch` workflow for local API routes:
- Load config and runtime state (`/api/state`)
- Initiate handshake (`/api/initiate-handshake`)
- Complete handshake (`/api/complete-handshake`)

Added:
- Countdown timer derived from `expires_at`
- Expiry guard before handshake completion
- Error handling for invalid token/network/API failure
- Append-only JSON logs for requests and responses

## Notes

- No axios used; native `fetch` only.
- Platform secret is not exposed in frontend outputs.
- Assignment credentials are preloaded but can be overridden through environment variables.
