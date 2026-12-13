# LIFEBRIDGE AI — Emergency Intelligence Platform

Multimodal AI emergency intelligence platform transforming fragmented incident text, images, audio recordings, and documents into structured situation analyses, prioritized action plans, verified resource discovery, and shareable PII-redacted reports.

## Prerequisites

- Node.js 20+
- An OpenRouter API key (`OPENROUTER_API_KEY`) for live AI triage and audio transcription

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` (or `.env.local`):
   ```env
   OPENROUTER_API_KEY=your_openrouter_api_key
   OPENROUTER_MODEL=openai/gpt-4o-mini
   PORT=5174
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Offline Drafts

Use **Offline drafts** in the top navigation to save report descriptions, locations, and
supported attachments in this browser's IndexedDB. Drafts remain available until the server
confirms a successful submission. Pending drafts can synchronize when connectivity returns or
be submitted manually; failed submissions remain available for retry. A stable submission ID
prevents retries from creating duplicate reports.

## Install as an App

On a supported browser, choose **Install app** in the top navigation and follow the device
prompt. On iPhone or iPad, open the site in Safari and use **Share → Add to Home Screen**.
Install prompts require HTTPS in production; `localhost` is supported for local development.
The service worker caches the app shell and static assets for return visits, while report and
analysis APIs still require an internet connection.

## Quality Checks

Run strict TypeScript typechecking, all Vitest suites, and the Vite production build:

```bash
npm run check
```

Individual scripts:
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run all Vitest suites (`vitest run`)
- `npm run test:coverage` — Run all suites and generate V8 coverage reports
- `npm run build` — Build production client bundle (`vite build`)
- `npm start` — Run server (`tsx server.ts`)
