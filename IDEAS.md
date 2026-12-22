# IDEAS.md – Backlog och prioritering

Status: [ ] ej påbörjad · [~] pågår · [x] klar

## Faser (MVP först)
- [x] **Fas 0 – Grund:** Next.js-projekt, Tailwind, .gitignore, README, LICENSE (MIT), deploy till Vercel med en tom startsida.
- [x] **Fas 1 – Stationssök:** `/api/stations` mot Transitous geocode + sökbar rullgardin för start och mål.
- [x] **Fas 2 – En resa:** `/api/plan` för en etapp, lista med resförslag (avgång, ankomst, restid, byten).
- [x] **Fas 3 – Karta och tidslinje:** rita delsträckorna på en Leaflet-karta, visa byten i en tidslinje. Samma station från två tidtabellskällor (t.ex. Köpenhamn H/København H) visas som en station.
- [x] **Fas 4 – Flera stopp:** etapper med eget datum och antal nätter. Resan sparas i URL:en så att den kan delas och laddas om. Stopp på vägen passeras som standard (en sökning "via" stoppet, högst 2 per sökning). Väljer man att stanna delas resan där och nästa del söks från ankomstdagen + antal nätter. Stopp flyttas med pilknappar i stället för att dras, så det fungerar även på telefon.
- [x] **Fas 5 – Filter:** minsta bytestid (valfritt antal minuter 0–180, skickas till Transitous, plus egen tid per station som filtreras i webbläsaren) och nattåg: ta med / ta bort / bara nattåg (filtreras i webbläsaren utan nytt anrop). Nattåg märks "saves a hotel night".
- [ ] **Fas 6 – CO2:** jämförelse mot flyg (kräver vald källa för utsläppsfaktorer).
- [ ] **Fas 7 – Spara resor:** Supabase, konto eller delbar länk. Kort integritetstext, Supabase-projekt i EU-region, inga spårningscookies.

## Senare idéer
- [x] **Rensa och senaste sökningar:** knappen "Clear" tömmer resan och resultaten (filtren står kvar). De 5 senaste sökta resorna sparas i webbläsarens localStorage (bara på den egna enheten) och visas när formuläret är tomt. Klick fyller i resan igen utan att söka; "Forget these" tömmer listan.
- [x] **Sortera resförslag:** "Sort by" ovanför listan: avgångstid (standard), kortast restid eller färst byten. Sorterar bara det som redan visas, inget nytt anrop. Lika värden avgörs av byten → restid → avgång. Valet gäller alla etapper men sparas inte i URL:en.
- [x] **Framme senast ("Arrive by"):** välj "Depart after" eller "Arrive by" vid tiden. "Arrive by" söker tåg som är framme vid målet senast den tiden (destinationens lokala tid) och visar "Earlier trains" i stället för "Later trains". Fungerar för resor utan övernattningar. Sparas i URL:en (`arrive=1`).
- [x] **Nytt utseende:** sidan får plats på telefon, typsnittet Geist, formuläret fälls ihop till en rad efter sökning ("Edit trip" öppnar det igen), större tider och tågnamn i tidslinjen, vinröd som egen färg, gråblå nattåg i listan och på kartan, bredare karta.
- [ ] **Interrail-kalkyl:** lönar sig passet jämfört med styckbiljetter? (kräver en priskälla – Transitous har inga priser)
- [ ] **Liveläge:** förseningar och inställda tåg från realtidsdata.
- [ ] **Restidskarta:** vart når man på X timmar från en station? (tung användning – kräver egen MOTIS-server)
- [ ] **Flexibla datum:** jämför restid några dagar framåt.
- [ ] **Bytesvarning:** flagga byten mellan olika operatörer eller stationer.
- [ ] **Exportera:** delbar länk, kalenderfil (.ics), utskrift.
- [ ] **Bokningslänkar:** länka varje delsträcka till operatörens bokningssida.
- [x] **Huvudstationen först i söket:** stadens huvudstation visas överst med märket "Main station", och samma station från flera tidtabellskällor visas bara en gång. Övriga stationer i staden går fortfarande att välja.
- [x] **Engelska och svenska stadsnamn:** "Cologne", "Rome" och "Prag" hittar Köln, Roma Termini och Praha. En ordlista (`lib/transitous/cityNames.ts`) översätter vanliga europeiska städer före sökningen. Stationerna visas med sina lokala namn.
- [ ] **Tester:** Vitest för nattågsregel och CO2-beräkning.

## Öppna frågor
- Källa för utsläppsfaktorer (EEA? Naturvårdsverket?)
- Ska gränssnittet även finnas på svenska? (Om ja: samla UI-texter i `lib/strings.ts` från fas 1.)
- Namn och domän för sidan
