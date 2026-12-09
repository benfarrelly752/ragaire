# tonika

A music production trainer, served at `ragaire.pages.dev/tonika/` (hidden: it isn't in the site nav).
Plain HTML/CSS/JS, with no build step and no sample files. Every sound is made in the browser.
Full spec: the "Tonika spec: a music production trainer" doc.

| file | what it holds |
|---|---|
| `index.html` | the DAW-style layout: transport, browser, stage, Info View |
| `style.css` | grey panels and orange notes, plus the phone layout (under 700px) |
| `audio.js` | Web Audio drum voices, an 808, a reverb send and the step scheduler |
| `lessons.js` | **all lessons**: add a chapter or lesson here |
| `glossary.js` | glossary terms (`[[key]]` in lesson text links to them) and drum lane names |
| `app.js` | lesson flow, drum grid, quizzes, grading, glossary pop-up, progress |

## Adding a lesson

Add an object to a chapter's `lessons` array in `lessons.js`. There are two types:

- `build`: the user draws in the drum grid until it matches `target`. Steps count from 0, and beats are 0, 4, 8, 12.
  `given` notes are pre-placed and locked. `rule` shows on check.
- `quiz`: `questions` with `options`. Sounds are `{pattern, bpm, swing, wet}` and can go on the question or on each option.

Every lesson takes `principle` and `inLive` (the same steps in Ableton). It can also take a `mission`, which shows after a pass.

## Notes

- Progress is kept in `localStorage` (`tonika-progress-v1`), with export and import in the browser panel. Syncing through Cloudflare KV is planned (see the spec).
- `?all` in the URL unlocks every chapter for testing.
- Run locally from the repo root with `python -m http.server 8000`, then open `/tonika/`.
