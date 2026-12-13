# Train Planner

A website for planning train journeys across Europe with multiple stops. Search stations, add legs, include or exclude night trains, set a minimum transfer time and see the CO2 saved compared with flying.

Hobby project, non-commercial, open source under the [MIT License](LICENSE).

Timetables and routing come from [Transitous](https://transitous.org) (MOTIS 2). See [the data sources](https://transitous.org/sources/).

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS · Vercel. Later: Leaflet/OpenStreetMap and Supabase.

## Run locally

You need Node.js 22 or later.

```bash
npm install
cp .env.example .env.local   # then edit TRANSITOUS_CONTACT
npm run dev
```

Open http://localhost:3000.

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run lint` | Checks the code for common mistakes |
| `npm run build` | Builds the site the same way Vercel does |

## Environment variables

| Name | Purpose |
|---|---|
| `TRANSITOUS_BASE_URL` | Transitous API host, default `https://api.transitous.org` |
| `TRANSITOUS_CONTACT` | Your e-mail or URL, sent in the User-Agent as Transitous requires |

Set them in `.env.local` locally and under *Settings → Environment Variables* in Vercel.

## Docs

- [SPEC.md](SPEC.md): how the site works
- [IDEAS.md](IDEAS.md): backlog and phases
- [CLAUDE.md](CLAUDE.md): instructions for Claude Code
