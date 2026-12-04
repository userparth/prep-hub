# HLD Prep Hub

One place for the **HLD Mastery Plan (Dec 1 – Feb 15)**: the daily routine, the 9-week learning plan, notes, the chat-project log, flashcards, mock interviews and progress.

## What's inside

| View | What it does |
| --- | --- |
| **Today** | Where you are in the plan, today's focus topic (or prep problem / Sunday review), a focus timer that logs minutes, the daily routine checklist (morning deep hour + micro slots) and a journal. |
| **Learn** | A full lesson for every topic, inside the app: overview, generated infographic, worked example, how it works inside, trade-offs, practice questions (one click to turn them into flashcards), a build task for the chat project, and cited sources (books, papers, specs). |
| **Plan** | All 9 weeks with R (revisit) / N (new) topics, Sunday and spaced-review items, and the 15 interview-prep days. Click a topic to open its panel. |
| **Topic panel** | Notes in your own words (problem · solution · trade-offs · where used), chat-project log with commit/PR links, resources, and flashcards for that topic. |
| **Review** | Built-in spaced repetition (SM-2, like Anki). Keys: `space` to reveal, `1–4` to grade. |
| **Mocks** (`#drills`) | 45 + 15 minute timer with stage guide, a 6-area rubric (1–5), "what I missed" notes and history. |
| **Progress** | Topic and prep completion, daily-minutes heatmap, hours vs. the 2 h/day plan, weakest mock area, and published posts. |
| **Settings** | Export/import a JSON backup, preview any day of the plan, resources, reset. |

## Using it at work

Turn on **Work mode** (bottom of the sidebar, or Settings → Privacy at work) and nothing on screen says what it is for:

- Neutral grey look, tab title **"Notes"** and a generic document icon.
- No interview or job-search wording: Mocks → *Drills*, Interview prep → *Case studies*, posts → *Write-ups*. The countdown, streak and goals are hidden.
- Silent timer (no sound or desktop notifications).
- **Hide instantly:** press <kbd>`</kbd> (left of 1) or tap <kbd>Esc</kbd> twice → a plain "Messaging service – design notes" doc covers the screen and the tab title changes. Same key to come back; timers and typing are kept. It **stays hidden after a refresh** or reopening the tab, and the page title is "Notes" from the very first moment it loads.
- Optional **blur** when you switch to another window, or after 30 s / 1 min / 3 min idle. Click to reveal.

Data lives in your browser's `localStorage`; nothing is sent anywhere. Export a backup to move between devices.

## Run it

```bash
npm install
npm run dev
```

Build for static hosting with `npm run build` (output in `dist/`).

## Lessons

Each topic's lesson is one file in `src/content/lessons/<topic-id>.ts`, typed by `src/content/types.ts`. Citations reference ids in `src/content/sources.ts`. Infographics are not images: each lesson describes its diagram as data (`flow`, `sequence` or `stack`) and `src/views/Diagram.tsx` draws it as SVG, so it follows light/dark and work mode.

## Change the plan

Edit `src/data/plan.ts`: weeks, topics, prep days, routines and resources all live there.

## Stack

React 19 + TypeScript + Vite, no other runtime dependencies.
