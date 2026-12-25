# STATUS

**Last updated:** 2026-12-25

## Setup
- Node ≥ 22 (CI uses 24), Hugo 0.163.3 extended (local is the Homebrew build), Google Chrome for browser tests.
- `npm install` once (it only installs Bootstrap's SCSS source).
- `hugo server` → http://localhost:1313. `npm test` → build to `.build/`, `check-build`, browser tests.
- Browser tests run as two files side by side (`site`, about 2 min; `blog-posts`, about 40 s). More than two Chromes at once makes the page sweep fail on scroll-reveal timing; that is load, not the site.
- Quirks: `hugo server` skips `static/_headers`, so CSP issues only show up in `npm test`. Hugo versions in `netlify.toml` and `ci.yml` must match.

## Current state
| Item | State | Next |
|------|-------|------|
| Portfolio (home/about/projects/blogs) | Live | Project entries to update |
| Blogs | 11 posts live. 20 new search-focused posts with interactive animations in PR #2 (`feat/blog-posts`, 2026-12-25) | Review and merge (merging deploys) |
| Search (titles, descriptions, sitemap for all posts) | Fixed on `feat/blog-posts` | After deploy: submit the sitemap in Google Search Console |
| Study notes | Live, 37 notes: fundamentals 7, behavioural 7, ai-era 4, dsa 6, lld 13. A 38th, Game of Life (lld, with a playable board), is in PR #2 (2026-12-25) | Review and merge |
| Study progress (localStorage) | Shipped | — |
| Security hardening (CSP, SRI, SmtpJS removed, Gmail password rotated) | Done | — |
| Contact form (Netlify Forms) | Code shipped | Confirm form detection is enabled in Netlify |
| Session handoff (this file + SessionStart hook) | Added 2026-12-10 | Commit |
| Untrack `public/` (now gitignored) | Staged, not committed | Commit |

## Open items / waiting on me
- [ ] Enable Netlify Forms → form detection for the site (until then the contact form loses submissions).
- [ ] Review the 20 posts in PR #2 (`git checkout feat/blog-posts && hugo server`, then /blogs/) and merge.
- [ ] The three AI agent posts quote oncall-agent results, and that repo isn't public yet: OK to publish them first?
- [ ] `ctf-wireshark`, `decorators` and `views-django` are live but missing from the blog list. Add them?
- [ ] kafkatui (public) has two bugs that its post admits: live messages never reach the screen, and tailing a quiet topic waits forever.
- [ ] Decide which blog posts, study notes and project updates come next.
