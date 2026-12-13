# LIFEBRIDGE AI Automated Test Report

## Summary
- **Test Runner**: Vitest v5.1.2 + Supertest + React Testing Library
- **Total Tests Executed**: 29
- **Passed**: 29
- **Failed**: 0

## Test Coverage Breakdown

### Backend & Security (`tests/backend.test.ts` — 18/18 Passed)
1. **Health Endpoint & Secret Isolation (`GET /api/health`)**: Verified gateway metadata (`openrouter`, `openai/gpt-4o-mini`) returns cleanly without exposing `OPENROUTER_API_KEY`.
2. **Text-Only Analysis & Missing Location**: Verified text submission without location returns structured schema output with `location: null`, explicit `unknownInformation`, and `requiresHumanVerification: true`.
3. **Multimodal Image Analysis (Flooded School Scenario)**: Verified multipart PNG upload, magic-byte validation, OpenRouter `image_url` payload formatting, and automatic resource matching.
4. **Audio Upload Handling**: Verified RIFF/WAVE validation and OpenRouter Whisper transcription before GPT-4o mini analysis.
5. **Multilingual Input & Output (Hindi + Mixed Hindi-English / Hinglish)**: Verified `detectedLanguage` and `outputLanguage` propagation for Hindi and Hinglish inputs.
6. **Empty Input Validation**: Confirmed `400 EMPTY_INPUT` rejection when neither description nor attachment is provided.
7. **Malicious / Invalid File Type Rejection**: Confirmed PE/MZ `.exe` file rejection with `400 UNSUPPORTED_FILE_TYPE`.
8. **Oversized Attachment Rejection**: Confirmed `413 FILE_TOO_LARGE` when an image exceeds the 10 MB limit.
9. **Malformed AI JSON Handling**: Confirmed `502 AI_MALFORMED_JSON` graceful error when upstream returns unparseable text.
10. **OpenRouter Upstream Failure Handling**: Confirmed `503 AI_MODEL_UNAVAILABLE` structured error when OpenRouter returns HTTP 503.
11. **Rate Limiting**: Confirmed sliding-window rate limiter enforces `429 RATE_LIMIT_EXCEEDED`.
12. **Unverified External Resource Tagging**: Confirmed external community map lookups are tagged `UNVERIFIED` and `noVerifiedLocalResults` triggers when no region-specific official record matches.
13. **Incident Report Creation, Pagination & PII Redaction**: Confirmed `POST /api/reports`, `GET /api/reports`, `GET /api/reports/:id`, and automatic email/phone masking (`[REDACTED_EMAIL]`, `[REDACTED_PHONE]`).
14. **Prompt-Injection Boundary Neutralization**: Confirmed embedded `</untrusted_document>` and `</untrusted_user_description>` tags are sanitized before reaching the AI gateway.
15. **Invalid UTF-8 Text Rejection**: Confirmed invalid binary payloads disguised as `text/plain` fail with `400 INVALID_FILE_SIGNATURE`.
16. **Malformed JSON Request Handling**: Confirmed broken JSON bodies return `400 INVALID_JSON`.
17. **Unsafe Verification URL Blocking**: Confirmed `javascript:` URLs in `verificationSources` / `recommendedResources` are rejected with `400 INVALID_REPORT_PAYLOAD`.
18. **Mandated Output-Language System Prompt & `outputLocale` Forwarding**: Confirmed `OpenRouterAIService` embeds the required output-language directive and forwards `outputLanguage` and `outputLocale` via `POST /api/analyze`.

### Frontend, Accessibility & PDF (`tests/frontend.test.tsx` — 6/6 Passed)
1. **Editorial Home Page & Landmarks**: Verified primary heading, `<nav aria-label="Primary navigation">`, skip-to-content link, and Start Analysis action.
2. **Multilingual & Arabic RTL Switching**: Verified top-bar language selector updates `document.documentElement.lang` and switches `dir="rtl"` for Arabic (`ar`) and `dir="ltr"` for Hindi (`hi`).
3. **Workspace Validation & Error Accessibility**: Verified empty submission triggers accessible `role="alert"` validation message.
4. **PDF Report Generation**: Verified `downloadReportAsPdf` invokes `jsPDF.save` with `<REPORT_ID>.pdf`.
5. **Responsive Mobile Menu Accessibility**: Verified mobile navigation toggle manages `aria-expanded` state cleanly.
6. **ActionPlanView Keyboard & ARIA Tab Navigation**: Verified `ArrowRight` keyboard navigation moves focus and switches active `role="tab"` and `aria-labelledby` panel linkage.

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
