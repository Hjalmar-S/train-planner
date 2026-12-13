# CLAUDE.md – Tågreseplanerare

Instruktioner till Claude Code för det här projektet. Läs även SPEC.md (hur sidan ska fungera), IDEAS.md (backlog och prioritering) och AGENTS.md (Next.js egna regler för den här versionen).

## Om projektet
En webbsida för att planera tågresor genom Europa med flera stopp. Användaren söker stationer, lägger till etapper, väljer om nattåg ska ingå och hur långa byten som krävs, ser utsläppsbesparing mot flyg och kan spara resor.

Hobbyprojekt, icke-kommersiellt, öppen källkod (MIT-licens, publikt GitHub-repo).

## Om mig
Jag är ingen van programmerare (lite Excel, R och grundläggande Java) och lär mig koda med AI. Därför:
- Förklara kort vad du gör och varför, särskilt vid nya begrepp.
- Ta små steg. En funktion i taget, så att jag kan testa innan vi går vidare.
- Fråga innan du lägger till nya beroenden eller tjänster.
- Säg till när något kräver att jag gör något själv (konto, nyckel, inställning i Vercel/Supabase).

## Teknik
- **Ramverk:** Next.js (App Router) med TypeScript
- **Hosting:** Vercel (Hobby-plan; deploy sker automatiskt vid push till main)
- **Databas och inloggning:** Supabase (Postgres + Auth). Används först i fas 7.
- **Karta:** Leaflet (react-leaflet) med OpenStreetMap-kartor
- **Styling:** Tailwind CSS
- **Tidtabeller och routing:** Transitous API (MOTIS 2), se SPEC.md
- **Node.js:** version 22 (LTS), angiven i `package.json` ("engines") och `.nvmrc`.

Använd ingen lokal fil eller SQLite som lagring: Vercels servrar sparar inga filer mellan anrop.

## Regler
- **Alla anrop till Transitous går via vår backend** (Next.js route handlers under `app/api/`), aldrig direkt från webbläsaren. Då kan vi cacha, sätta User-Agent och senare byta till en egen MOTIS-server genom att ändra en enda miljövariabel.
- **Varje anrop till Transitous** ska ha headern `User-Agent: tagreseplanerare/<version> (<kontakt-URL eller e-post>)`. Kontaktuppgiften läses från miljövariabeln `TRANSITOUS_CONTACT`.
- **Bas-URL** läses från `TRANSITOUS_BASE_URL` (standard `https://api.transitous.org`, utan `/api`). Koden lägger till `/api/<version>/<endpoint>`.
- **Tak för plan-anrop.** `/api/plan` har en enkel dygnsgräns totalt (200 anrop till Transitous, `lib/transitous/planLimit.ts`). Ingen gräns per IP och inga IP-adresser sparas (appen är för några få personer). När gränsen nås: svara med ett vänligt felmeddelande, anropa inte Transitous. Sökning startar bara när användaren klickar "Sök".
- **Håll nere antalet plan-anrop.** Inga anrop i bakgrunden, inga automatiska omförsök i loop, inga anrop vid varje tangenttryckning. Cacha svar (se SPEC.md).
- **Hemligheter** (nycklar, lösenord) ligger bara i `.env.local` och i Vercels Environment Variables. Aldrig i koden. `.env*` ska stå i `.gitignore`.
- **Kontrollera API:t mot källan.** Innan du skriver kod mot ett Transitous-endpoint: läs aktuell OpenAPI-specifikation (länkas från transitous.org/api) eller gör ett testanrop. Gissa inte fältnamn eller versionsnummer i sökvägen.
- **Attribution:** sidfoten ska länka till transitous.org/sources och följa OpenStreetMaps regler för attribution.

## Kodstil
- Kod, variabelnamn och kommentarer på engelska. Gränssnittet på engelska.
- Små, tydliga komponenter. Hellre läsbart än smart.
- Dator först: designen utgår från en datorskärm, men sidan ska gå att använda på telefon.
- Typa API-svar med TypeScript-typer i `lib/transitous/types.ts`.
- Felhantering: visa ett begripligt felmeddelande för användaren, logga detaljer på servern.

## Struktur (mål)
```
app/
  page.tsx                 startsida med reseplaneraren
  api/stations/route.ts    stationssök (geocode)
  api/plan/route.ts        förbindelser (plan) + filter + CO2
components/                UI-komponenter
lib/transitous/            klient, typer, cache
lib/emissions.ts           CO2-beräkning
lib/nightTrain.ts          regel för nattåg
```

## Arbetsflöde
- Jobba på en egen branch per funktion och föreslå en pull request när den är klar.
- Varje PR får en preview-länk från Vercel. Testa där innan merge till main.
- Kör `npm run lint` och `npm run build` innan du säger att något är klart.
- Uppdatera IDEAS.md (status) när en funktion blir klar.
