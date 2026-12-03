# Project memory

## Product intent & audience

- **CycleCare** (working title): menstrual and hormonal health awareness platform for women with PCOS, PCOD, and irregular cycles.
- Core purpose: self-monitoring and awareness — explicitly not diagnosis or treatment.
- No login, no backend; all data persists in localStorage.
- New: CSV export empowers users to share data with clinicians; Doctor Visit Summary page provides a printable handout for appointments.
- New: Lifestyle page offers general, non-prescriptive diet and movement guidance with Indian-staple food suggestions.

## Brand personality & voice

- Calm, supportive, and educational; cautious, non-medical language — no diagnosis or treatment claims.
- Persistent disclaimers (footer + estimate + learn pages + every Lifestyle suggestion card: "consult a professional for personal advice").

## Visual design & UX direction

- Soft purple/teal palette; large readable text; good contrast for accessibility.
- Layout: sidebar nav on desktop, bottom nav on mobile (now a 2×4 grid with short labels to fit 8 pages).
- Charts via Recharts (line chart for cycle length over time, bar chart for symptom frequency); chart margins tightened for narrow screens.
- Icons from lucide-react.
- Calendar view highlights period days (solid) and estimated window (dashed).
- Dashboard summary cards: compact 2-column grid on phones.
- Print styles: navigation, footer, and buttons hidden when printing (Doctor Visit Summary).
- Empty states added for trackers and pages with no data.
- Form validation: future dates blocked via `max` attribute + JS check; end-date-after-start-date enforced in Cycle Tracker.

## Decisions, constraints & rationale

- Stack: Vite + React + Tailwind CSS + Recharts + lucide-react.
- Path alias `@/` maps to `src/`; import modules via `@/` (see `.bolt/prompt`).
- Demo data preloaded on first open: 10 fictional cycles (mixed regular/irregular) and 24 symptom entries.
- "Reset demo data" and delete-all buttons on Privacy & About page.
- Cycle length auto-calculated from previous period start date.
- Cycle estimate: average of last 3–6 cycles, shown as range ±1 standard deviation.
- Confidence logic: "Lower confidence" if variability >7 days or <3 cycles logged; otherwise "Moderate".
- CSV export: cycles and symptoms downloadable as separate CSV files from Privacy page; symptom CSV also on Doctor Visit page.
- Doctor Visit Summary: all-time stats + last 6 months of cycles + top 5 symptoms with avg severity + full symptom log with notes; print-friendly layout.
- Lifestyle page: Light / Moderate / Active filter reshapes suggestions; food side features affordable Indian staples (dal, seasonal vegetables, whole grains); movement side includes low-impact walking, gentle yoga, home strength basics.
- Three non-existent lucide icons were swapped for valid ones during Lifestyle page build.
- Production build and type check pass cleanly.

## Open questions & assumptions

- Visual click-through not performed in build environment — manual QA recommended on desktop and mobile widths, especially bottom nav and print preview.
- "CycleCare" is a working title and may change.
- Demo data is fictional and intentionally irregular to showcase variability handling.
- Lifestyle suggestions are general and culture-aware (Indian staples) but not personalized; may need localization for other regions.