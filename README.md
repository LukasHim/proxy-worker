# Proxy Worker

This repository contains a lightweight Cloudflare Workers implementation that forwards HTTP requests to a target origin while allowing custom headers, caching, and request‑modification logic.

## Prerequisites

- **Node.js** 20+ (or any LTS version)
- **Yarn** 4.x – the project uses Yarn Berry for dependency management
- **Wrangler** 4.x – Cloudflare's CLI tool for building and deploying Workers

## Installation

```bash
yarn install
```

## Development

Run a local dev server that proxies requests to the origin defined in `src/config.ts`:

```bash
yarn dev   # or yarn start
```

The worker will be available at the address shown in the terminal (usually `http://127.0.0.1:8787`).

## Building & Deploying

```bash
yarn build   # generates a minified bundle in ./dist
yarn deploy  # pushes to Cloudflare Workers
```

## Testing

The project uses **Vitest** for unit tests. Run them with:

```bash
yarn test
```

## Project Structure

- `src/handlers` – request‑handling modules (proxy, cache, referer)
- `src/utils` – helper utilities such as header parsing and caching helpers
- `wrangler.jsonc` – Cloudflare Worker configuration

Feel free to extend the handlers or add new ones. All logic is kept in TypeScript for type safety.
