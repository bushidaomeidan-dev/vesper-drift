# Vesper Drift — Deep Survey

A small space-survey game that runs entirely in your browser. Pilot the
ISV Meridian across 14 procedurally generated star systems: survey 15 worlds
and recover 3 Vesper crystals within 60 days, before your fuel — or the
calendar — runs out.

**Play it:** open `index.html` (or the GitHub Pages link in this repo's
About section) — no install, no network calls, everything is generated
locally from a seed.

![Title screen](screenshots/1-cover.jpg)

## How to play

| Key | Action |
|---|---|
| WASD / Arrows | Thrust / rotate |
| Space | Brake |
| Mouse click | Set waypoint |
| E (hold, near a planet) | Scan |
| M | Star chart |
| L | Captain's log |
| F | Dock (in station systems) |
| H | Help |
| Esc | Pause / back |

- **Win:** survey 15 worlds and recover 3 Vesper crystals within 60 days.
- **Lose:** run out of fuel away from a station, or exceed the 60-day limit.

Fuel and days make routing a real decision: the nearest unsurveyed world is
rarely the cheapest one to reach, station stops cost time, and anomaly
events can rewrite a leg of the trip. Planet scans produce discovery cards
that land in the captain's log, and stations sell the upgrades that stretch
a run.

![Star chart](screenshots/2-chart.jpg)

![Planet survey](screenshots/3-survey.jpg)

![Station docking](screenshots/4-station.jpg)

(All four screenshots are real renders from the submitted build, seed
`vesper-reach-1`.)

## Tech notes

- Vanilla JavaScript + Canvas 2D, no frameworks, no build step
  (~70 KB of JS across 10 modules: galaxy generation, rendering, ship
  physics, scanning, logging, input, audio).
- Zero network requests; fully offline.
- Seeded procedural generation (`src/rng.js`) — the same seed reproduces
  the same galaxy, so runs are deterministic and shareable.
- Verified end-to-end before submission: thrust/autopilot, jump, scan,
  dock/buy and log flows all pass with no console errors (15/15 offline
  checks), and the packaged build runs identically across repeated runs.

## Layout

- `index.html` + `src/` — the game (open `index.html` to play)
- `screenshots/` — the four renders above
- `LICENSE` — MIT

## About this piece

Built for the make.fun Best Space Exploration Game contest ($175 pool, 50
paid places), submitted 2026-12-05 as "Vesper Drift — Deep Survey". The
contest closed on 2026-12-07. Final result: rank 6,991 of 17,015
entries (judge win rate 60.78%; the 50th paid place scored 75.42%),
no prize.
