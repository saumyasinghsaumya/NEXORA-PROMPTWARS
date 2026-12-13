# LIFEBRIDGE AI Automated Test Report

## Summary
- **Test Runner**: Vitest v5.1.2 + Supertest + React Testing Library
- **Total Tests Executed**: 41
- **Passed**: 41
- **Failed**: 0

## Test Coverage Breakdown

### Backend & Security (`tests/backend.test.ts` — 26/26 Passed)
1. **OpenRouter Model Default**: Confirmed the configured model defaults to GPT-4o mini.
2. **Health Endpoint & Secret Isolation (`GET /api/health`)**: Verified gateway metadata returns without exposing `OPENROUTER_API_KEY`.
3. **Text-Only Analysis & Missing Location**: Verified structured output with `location: null`, explicit `unknownInformation`, and human-verification requirement.
4. **Multimodal Image Analysis**: Verified multipart PNG validation, OpenRouter image payload formatting, and resource matching.
5. **Audio Upload Handling**: Verified RIFF/WAVE validation and Whisper transcription before GPT-4o mini analysis.
6. **Multilingual Input & Output**: Verified Hindi and mixed Hindi-English input/output propagation.
7. **Empty Input Validation**: Confirmed `400 EMPTY_INPUT` when no description or attachment is supplied.
8. **Invalid File Type Rejection**: Confirmed executable content is rejected.
9. **Oversized Attachment Rejection**: Confirmed `413 FILE_TOO_LARGE` above the per-file limit.
10. **Malformed AI JSON Handling**: Confirmed upstream invalid JSON returns a structured `AI_MALFORMED_JSON` error.
11. **OpenRouter Upstream Failure Handling**: Confirmed HTTP 503 is surfaced as `AI_MODEL_UNAVAILABLE`.
12. **Rate Limiting**: Confirmed the limiter enforces `429 RATE_LIMIT_EXCEEDED`.
13. **Unverified External Resource Tagging**: Confirmed community map results are marked `UNVERIFIED`.
14. **Nominatim Lookup Cache**: Confirmed repeat location/category lookups make only one upstream request.
15. **Report Store Integrity**: Confirmed malformed stored JSON is surfaced rather than treated as an empty store.
16. **Report Write-Queue Recovery**: Confirmed subsequent report writes succeed after a failed queued operation.
17. **Aggregate Upload Limit**: Confirmed received file sizes are summed against the 35 MB limit.
18. **Report Creation, Pagination & PII Redaction**: Confirmed report endpoints and redaction in analysis and evidence labels.
19. **Prompt-Injection Boundary Neutralization**: Confirmed untrusted boundary tags are sanitized before AI processing.
20. **Invalid UTF-8 Text Rejection**: Confirmed binary payloads disguised as text are rejected.
21. **Malformed JSON Request Handling**: Confirmed broken JSON bodies return `400 INVALID_JSON`.
22. **Unsafe Verification URL Blocking**: Confirmed `javascript:` URLs are rejected during report validation.
23. **Output Language & Locale Forwarding**: Confirmed language directives and `outputLocale` reach the OpenRouter prompt.
24. **Malformed Nominatim Records**: Confirmed invalid external directory entries are rejected.
25. **Nominatim Timeout**: Confirmed timed-out directory requests are aborted and do not produce unverified listings.
26. **Error Status Normalization**: Confirmed invalid internal HTTP status values are returned as a safe 500 response.

### Frontend, Accessibility & PDF (`tests/frontend.test.tsx` — 8/8 Passed)
1. **Editorial Home Page & Landmarks**: Verified primary heading, `<nav aria-label="Primary navigation">`, skip-to-content link, and Start Analysis action.
2. **Multilingual & Arabic RTL Switching**: Verified top-bar language selector updates `document.documentElement.lang` and switches `dir="rtl"` for Arabic (`ar`) and `dir="ltr"` for Hindi (`hi`).
3. **Workspace Validation & Error Accessibility**: Verified empty submission triggers accessible `role="alert"` validation message.
4. **PDF Report Generation**: Verified `downloadReportAsPdf` invokes `jsPDF.save` with `<REPORT_ID>.pdf`.
5. **Responsive Mobile Menu Accessibility**: Verified mobile navigation toggle manages `aria-expanded` state cleanly.
6. **ActionPlanView Keyboard & ARIA Tab Navigation**: Verified `ArrowRight` keyboard navigation moves focus and switches active `role="tab"` and `aria-labelledby` panel linkage.
7. **Automated Accessibility Audit**: Verified axe-core reports no automatically detectable WCAG A/AA violations on the home page.
8. **Attachment Staging**: Verified supported document attachments can be staged and removed.

### API Client (`tests/api.test.ts` — 2/2 Passed)
1. **Successful Response Validation**: Rejects successful responses that do not match the expected Zod schema.
2. **Normalized API Errors**: Preserves server error codes, messages, HTTP status, and retryability.

### Centralized 10-Language i18n Audit & E2E Journey (`tests/i18n.test.tsx` — 5/5 Passed)
1. **100% Key Parity & Non-Empty Coverage (3,060 Keys)**: Verified exact structural key parity across all 10 languages × 5 namespaces (`common`, `home`, `analyze`, `resources`, `reports`), `fallbackLng: false`, and zero English leakage outside verified cognates/brand identifiers.
2. **Zero Hardcoded UI English Scan**: Verified all TSX components and pages under `src/` contain zero raw attribute literals or hardcoded English JSX text nodes.
3. **10-Language Immediate Switching & Persistence**: Exercised the top navigation selector across `en, hi, bn, es, fr, de, pt, ar, zh, ja`, verifying `html[lang]`, `html[dir]`, `localStorage` (`lifebridge_lang`), navigation, headings, and footer copy.
4. **AnalyzePage State Preservation & Localized PDF Journey**: Verified mid-form language switching preserves inputs, sends `outputLanguage`/`outputLocale` to `/api/analyze`, renders localized results, and generates localized PDFs.
5. **Arabic RTL Keyboard Tab Navigation**: Verified `ArrowLeft` advances active `ActionPlanView` tabs when `i18n.language === 'ar'`.

## Known Limitations
1. **Live OpenRouter Execution**: Automated tests mock OpenRouter HTTP responses (`fetch` / `XMLHttpRequest`) so CI remains deterministic and offline-safe. Live AI analysis in the running app requires `OPENROUTER_API_KEY` configured in the server environment.
2. **Local Resource Coverage**: The verified official registry covers major national statutory emergency portals and primary international agencies; granular municipal NGOs outside official registries rely on OpenStreetMap Nominatim lookup and are strictly marked `UNVERIFIED`.
3. **Browser Microphone Recording**: `MediaRecorder` audio capture depends on browser microphone permissions and cannot be exercised in headless `jsdom` tests.
