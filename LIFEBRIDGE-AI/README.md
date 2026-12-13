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

## Quality Checks

Run strict TypeScript typechecking, all Vitest suites, and the Vite production build:

```bash
npm run check
```

Individual scripts:
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run all Vitest suites (`vitest run`)
- `npm run build` — Build production client bundle (`vite build`)
- `npm start` — Run server (`tsx server.ts`)
