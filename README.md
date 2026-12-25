# مراقب الموقع الهندسي — Site Inspector SBC

Smart site inspection platform by Ahmed Al-Dhubyani for field inspections, SBC checks, satellite survey handoff, plan-vs-reality review and reports.

- Live: https://site.alzubyani.com
- Photo analysis runs on the free Gemini API (key supplied at build time via the `GEMINI_API_KEY` repository secret).
- Shares one Firestore `tasks` table with the Barcode Work Progress app (barcode.alzubyani.com) through `src/bridge/` — a barcode scan updates `progress_percent` on the same task that holds the inspection photo and report.
- The inspection page opens clean: no preloaded sample photo, and a failed analysis shows an honest error — demo findings are never substituted for a real photo.
