# SPEC.md – Hur tågreseplaneraren fungerar

## Översikt
```
Webbläsare (Next.js-frontend)
   │  sök, karta, tidslinje
   ▼
Egen backend (Next.js route handlers på Vercel)
   │  cache, filter, CO2, User-Agent
   ├──► Supabase (sparade resor, konton)
   ▼
Transitous API (MOTIS 2)  ◄── GTFS-tidtabeller från operatörer och nationella åtkomstpunkter
```
Bokning sker inte på sidan. Vi länkar vidare till operatörernas egna sajter.

Tidtabellerna kan vara ofullständiga. Visa en kort friskrivning ("Kontrollera alltid hos operatören innan du bokar").

## Transitous API
- Bas-URL: `TRANSITOUS_BASE_URL` = `https://api.transitous.org`. Koden lägger till `/api/<version>/<endpoint>`.
- REST, GET-anrop, svar i JSON. Ingen API-nyckel, men User-Agent med kontaktuppgift krävs.
- Versionsnumret i sökvägen (t.ex. `/api/v1/...`, `/api/v5/plan`) skiljer sig mellan endpoints och ändras över tid. Kontrollera alltid mot aktuell OpenAPI-specifikation.

Endpoints vi använder:
| Endpoint | Används till |
|---|---|
| `geocode` | Stationssök: fritext → stationer med ID och koordinater |
| `plan` | Förbindelser mellan två platser vid en viss tid |
| `stoptimes` | (senare) Avgångar från en station |
| `trip` | (senare) Alla stopp för ett enskilt tåg |

### Villkor (transitous.org/api)
- Endast icke-kommersiella projekt med öppen källkod.
- User-Agent med appnamn, version och kontakt på varje anrop.
- Fler än ca 720 anrop per dygn till `plan`, `one-to-many` eller `one-to-all` räknas som tung användning och ska stämmas av med Transitous först (Matrix-kanalen).
- Tjänsten är "best effort" och kan stängas av för en app när som helst. Sidan ska visa ett begripligt fel om Transitous inte svarar.
- Synlig länk till transitous.org/sources + OpenStreetMap-attribution.
- Växer sidan: byt till en egen MOTIS-server (GTFS + OpenStreetMap) genom att ändra `TRANSITOUS_BASE_URL`.

## Flödet för en sökning
1. Användaren väljer stationer och etapper i frontend.
2. Frontend anropar `/api/plan` i vår backend med etapperna och valen.
3. Backend kollar cachen. Annars anropas Transitous `plan` en gång per etapp.
4. Svaret är en lista med resförslag (itineraries), vart och ett uppdelat i delsträckor (legs): tåg, tider, byten och en kodad polylinje.
5. Backend märker nattåg, räknar CO2 och skickar en förenklad lista till frontend. Frontend filtrerar på nattåg direkt, utan ny sökning.
6. Frontend visar förslagen i en lista, en tidslinje och på kartan.

## Funktioner

### 1. Stationssök (sökbar rullgardin)
- Fält med autokomplettering. Anropa `/api/stations` först efter ca 300 ms paus i skrivandet och från minst 2 tecken.
- Filtrera till stationer/hållplatser. Visa land i listan (skilj Frankfurt (Main) från Frankfurt (Oder)).
- Spara stationens ID och koordinater, inte bara namnet.
- Engelska och svenska stadsnamn översätts till det lokala namnet före sökningen ("Cologne" → "Köln") med ordlistan i `lib/transitous/cityNames.ts`. Bara städer i listan fungerar.
- Samma station från flera tidtabellskällor (t.ex. "Stockholm C" och "Stockholm Central") visas som en träff.
- Stadens huvudstation visas överst med märket "Main station", sedan stationer med fjärrtåg, sedan övriga. Huvudstationen känns igen på namnet (Hbf, C, Centrale, hl.n. …) och på att fjärrtåg stannar där (`lib/transitous/rankStations.ts`). Städer utan tydlig huvudstation (Paris, London) får inget märke.
- Cacha stationssök länge (t.ex. 24 h).

### 2. Stopp på vägen (etapper)
- Lista med etapper: start → stopp 1 → stopp 2 → … → mål. Gå att lägga till, ta bort och dra om.
- Varje etapp har eget datum/tid (och valfritt antal nätter i staden innan nästa etapp).
- Varje etapp = ett eget `plan`-anrop. Använd `via` bara för korta mellanstopp samma dag.
- Tiden kan betyda "Depart after" (avgång från start, standard) eller "Arrive by" (framme vid målet senast, i målets lokala tid). "Arrive by" skickar `arriveBy=true` till `plan`, gäller bara resor utan övernattningar och bläddrar med "Earlier trains". Sparas i URL:en (`arrive=1`).

### 3. Utsläppsbesparing mot flyg
- Tågsträcka: mät längs delsträckornas polylinjer (eller summera avstånd mellan stopp).
- Flygsträcka: storcirkelavstånd mellan start och mål.
- CO2 = sträcka × utsläppsfaktor per personkilometer, för tåg och för flyg.
- Faktorerna ligger i en konfigurationsfil med källhänvisning (t.ex. EEA eller Naturvårdsverket). Inga påhittade siffror: lämna platshållare tills källa är vald.
- Visa "ca X kg CO2 sparat" och att det är en uppskattning, med länk till källan.

### 4. Nattåg av/på
- Reglage: inkludera / exkludera / visa bara nattåg.
- GTFS saknar oftast en egen nattågsflagga. Regel i `lib/nightTrain.ts`: en delsträcka räknas som nattåg om den avgår på kvällen och ankommer nästa morgon (gränser som konstanter: avgång från 18:00 och ankomst nästa dag från 05:00). Kompletteras med Transitous läge `NIGHT_RAIL` och kända namn (NJ, EN, Nightjet, EuroNight, European Sleeper).
- Valet sparas i URL:en (`night=exclude|only`) och filtrerar svaren direkt, utan nytt anrop.
- Lyft fram nattåg som ett sätt att spara en hotellnatt.

### 5. Minsta bytestid
- Fält där man skriver valfritt antal minuter (0–180).
- Skickas med i `plan`-anropet som `minTransferTime` (minuter). 0 = tidtabellens egna bytestider. Sparas i URL:en (`change=20`). Ändrad bytestid kräver ny sökning.
- Egen bytestid per station (Transitous kan bara ta en tid per sökning): vid ett byte i resultatet klickar man "Need more time here?" och väljer minuter för den stationen. Förbindelser med kortare byte där döljs direkt i webbläsaren, utan nytt anrop (`lib/stationChangeTimes.ts`). Sparas i URL:en (`wait=Hamburg Hbf|30`), högst 10 stationer.

### 6. Sparade resor
- Spara etapper och valda förbindelser i Supabase, kopplat till konto (Supabase Auth). Delbar länk görs utan databas (resan kodad i URL:en, se fas 4). Supabase används för konton och sparade listor.
- När en sparad resa öppnas: hämta tiderna på nytt. Tidtabeller byts varje december och tåg kan ställas in.

## Cache
- Stationssök: lång tid (t.ex. 24 h).
- `plan`-svar: kort tid (t.ex. 10–15 min), nyckel = från, till, tid (avrundad), val.
- Använd Next.js inbyggda datacache (`fetch` med `revalidate` eller `"use cache"`), inte en vanlig variabel i minnet. Vid fler användare: Supabase eller Vercels lagring.
- En räknare i minnet räcker inte heller för taket på plan-anrop (flera servrar, nollställs ofta). Börja enkelt, och flytta räknaren till delad lagring (Supabase eller liknande) när sidan har riktiga användare.

## Tider och tidszoner
- Spara och skicka tider i UTC (ISO 8601). Visa dem i stationens lokala tid, inte webbläsarens eller serverns.
- Kontrollera i OpenAPI-specen om platser i svaret har tidszon (t.ex. ett `tz`-fält); annars behövs en uppslagning från koordinater.
- Nattågsregeln använder lokal tid vid avgångs- och ankomststationen.

## Miljövariabler
```
TRANSITOUS_BASE_URL=https://api.transitous.org
TRANSITOUS_CONTACT=<din e-post eller URL>
NEXT_PUBLIC_SUPABASE_URL=        # fas 7
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # fas 7
```
