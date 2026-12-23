# STATUS

**Last updated:** 2026-12-23

## Setup
- Node ≥ 22 (CI uses 24), Hugo 0.163.3 extended (local is the Homebrew build), Google Chrome for browser tests.
- `npm install` once (it only installs Bootstrap's SCSS source).
- `hugo server` → http://localhost:1313. `npm test` → build to `.build/`, `check-build`, browser tests.
- Quirks: `hugo server` skips `static/_headers`, so CSP issues only show up in `npm test`. Hugo versions in `netlify.toml` and `ci.yml` must match.

## Current state
| Item | State | Next |
|------|-------|------|
| Portfolio (home/about/projects/blogs) | Live | Project entries to update |
| Blogs | 11 posts incl. Building Auragika Parts 1–5 | More posts planned |
| Study notes | Live, 37 notes: fundamentals 7, behavioural 7, ai-era 4, dsa 6, lld 13 (OOP + SOLID drills added 2026-12-23) | More notes/tracks planned |
| Study progress (localStorage) | Shipped | — |
| Security hardening (CSP, SRI, SmtpJS removed, Gmail password rotated) | Done | — |
| Contact form (Netlify Forms) | Code shipped | Confirm form detection is enabled in Netlify |
| Session handoff (this file + SessionStart hook) | Added 2026-12-10 | Commit |
| Untrack `public/` (now gitignored) | Staged, not committed | Commit |

## Open items / waiting on me
- [ ] Enable Netlify Forms → form detection for the site (until then the contact form loses submissions).
- [ ] Decide which blog posts, study notes and project updates come next.
