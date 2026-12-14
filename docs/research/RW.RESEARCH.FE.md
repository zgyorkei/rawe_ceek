# rawe_ceek research: Formula E as the sixth series

Item RW.RESEARCH.FE, researched on 2026-11-29 by John of the Lone Gunmen (helpers read web pages, Wikipedia and Wikimedia Commons; I re-read the terms, the robots file, the calendar, race and results pages, the format explainer, the corner sources and the Commons licences myself), for the item owner M. It follows RW.RESEARCH: your answers of 2026-11-26 said Formula E "might have been left out, it needs to be included as well", and that the weekend summary card C "shows all F1, F2, F3, Formula 1 Academy and Formula E (this might have been missed) races over a weekend (Formula E might race elsewhere, so in that case 2 C cards need to be show side by side)". This is research only: no code was written and nothing was installed. Status marks: VERIFIED (me) means I read the page or made the request myself on 2026-11-29; VERIFIED (helper) means a helper read it and I checked the claim against the helper's quote or did not find a conflict, but did not open the page again; UNVERIFIED means a snippet, a third party, a paraphrase or memory; "mine" means my own design, pick or arithmetic.

## Contents

- Short answer
- Recommendations at a glance
- What is open, and what I did not do
- 1. Calendar and sessions: the season now, the next season, formats, times
- 2. Sources and terms: where the data is, how the local service reads it, what the terms say
- 3. The weekend card C: how often Formula E shares a weekend, and what two cards need
- 4. Graphics: silhouettes, one corner or landmark per venue, photos, flags
- 5. Art: the car and a series colour that stands apart
- 6. Weather, notifications and the Firestore documents
- 7. What I could not verify, and what stays open
- 8. Decisions left for you (in the HTML version of this note)

## Short answer

Formula E fits the app as a sixth series with no change of architecture. Eight findings matter:

1. **The next season starts on 16 January 2027 and is a new car era.** The official site calls it the "2027 Season" (season 13, 2026-27): 21 races at 13 venues, 8 double-headers and 5 single races, from Mexico City on Sat 16 Jan 2027 to Tokyo on Sun 25 Jul 2027. It is the **Gen4** car (all-wheel drive, Bridgestone tyres). The season that just ended (season 12, 2025-26, Gen3 Evo) was won by Pascal Wehrlein (Porsche, 169 points). Three venues are new: Austin (COTA), Brands Hatch (listed as "London") and Zandvoort.
2. **The data sits in the official pages, with no public API.** The calendar page carries a JSON-LD list of all 21 events; a race page has a session table in local track time; the results page renders its rows on the server. Reading them with plain code under your decision D4 (local service only) is the plan. Formula E's own terms say site material may not be copied "except for your own personal non-commercial home use" and say nothing at all about scraping or AI (section 2.4).
3. **Apply your no-AI rule (D3) to Formula E too.** The terms are silent, so this is not forced; it is the safe side and costs nothing, because the push texts are templates anyway (question FE1).
4. **Formula E never races at the same venue as F1, F2, F3 or F1 Academy.** In 2027, 7 of its 13 venues share a Thursday-to-Sunday window with an F1 weekend (12 of the 21 races); every time it is a different venue, so the two-card rule you gave is the normal case, not the exception. One card per circuit in the window handles it, and also the July 2027 weekend with three venues (F1 Austria, Formula E Shanghai, WEC São Paulo).
5. **Colour: a classic electric blue is too close to your F2 blue; a cyan-leaning electric blue is not.** Measured distance (CIEDE2000, mine): a classic electric blue (`#2E8BFF`) is only 16 from F2 blue (`#1C5FD8`); a cyan-leaning one (`#00B4FF`) is 30 from F2 blue and more than 50 from every other series colour except the light-blue stripe of F1 Academy (10). It needs navy text (white on it fails the contrast test). **The new official Formula E brand (September 2026) is purple-led, not blue**, so your "electric blue" is your choice and not the series' own look (question FE3).
6. **Silhouettes are the weak spot.** F1DB has an outline for nine of the 14 venues, but they are the F1 or historic layouts, and the Formula E layouts differ at Miami, Jeddah, Austin, Shanghai and Monaco (Mexico City and Brands Hatch may match). Wikimedia Commons has Formula E track maps for 11 of the 14 venues; only three of those venues (Mexico City, Shanghai, Monaco) have a map under CC0 or public domain, the other eight carry the share-alike licence CC BY-SA, and no map exists yet for Austin, Brands Hatch or Zandvoort. Own simple outlines are the clean answer (question FE5).
7. **Weather works for every venue.** Open-Meteo answered for all 14 venues with the right time zone on 2026-11-29 (four first returned a short-lived 503 and then 200). The notification design needs no change; Formula E adds Friday race days (Jeddah, Zandvoort) and the new double-header formats.
8. **Several things are not yet known:** session times for 20 of the 21 rounds (I read only the Mexico City page), the Formula E layouts of Austin, Brands Hatch and Zandvoort, the Gen4 weight, and the race and Attack Mode lengths (the sources disagree). Section 7 lists them.

## Recommendations at a glance

| Question | Recommendation | Main alternative |
|---|---|---|
| FE1. AI rule for Formula E content | Apply D3's no-AI rule: templates only, no AI at run time on Formula E content | No rule (the terms are silent) |
| FE2. How the service reads Formula E | Official pages, embedded data only, identifying user agent, one request every few seconds, no `/api/` address; sportstimes `_db/fe` as the UTC cross-check | Official pages only; or ask Formula E for written permission first |
| FE3. Series colour | Cyan-leaning electric blue `#00B4FF` with navy text `#0B1F3A`, a letter label and a different chip shape as a second cue | Classic electric blue with a darker F2 blue; or the official purple |
| FE4. Two weekend cards | One card per circuit in the Thursday-to-Sunday window, side by side on wide screens, stacked on phones | One merged card with a venue heading per block |
| FE5. Silhouettes | Own outlines per Formula E layout, drawn from the CC0 or public-domain Commons maps and OpenStreetMap roads; F1DB only where it matches | Commons CC BY-SA maps with credit; or no silhouette for a venue |
| FE6. Corner and landmark picks | Add all 14 venue picks (13 for 2027) to your corner review list, with the layout caveats marked | Add only the venues whose layout is published |
| FE7. Car drawing | Gen4 for season 13; Gen3 Evo only if you keep season 12 history | One generic Formula E car |
| FE8. Seasons to load | Season 13 live; season 12 as finished history (final standings and race results, read once) | Season 13 only |
| FE9. Reminders | Qualifying and each race get 1-day and 1-hour reminders; practice is off | Race only; or every session |
| FE10. Season label (decided 2 December 2026: Show "2027") | Show "2026-27 (season 13)" and key the data by 2027, as the official site does | Show "2027" |

## What is open, and what I did not do

- **Decisions for you** are at the end of the HTML version: ten questions, each with a recommendation and a free comment, and one field for anything else.
- **Not tested in a browser:** how any outline or photo looks (neither I nor the helpers viewed an image; the photo and landmark choices come from titles, descriptions and sources), how the colour chips look on screen, the Open-Meteo call from a real page.
- **Not read:** the FIA website terms (the fia.com page answered 403), the Formula E contact page, the other 20 Formula E race pages, the sitemap contents.
- **My own picks, not facts:** the series colour and the distance numbers, the IANA zone of each venue, the venue coordinates for weather, the corner pick for Brands Hatch and part of the one for Madrid (the other picks have a source, but several rest on one news article or on a layout that is not yet confirmed), the layout ids and the Firestore additions.
- **Legal readings** of the terms are plain-words readings, not legal advice.
- **Rights:** the earlier note's rule stands: no Formula E logo, wordmark or typeface anywhere in the app (the new logo is a trade mark).

## 1. Calendar and sessions: the season now, the next season, formats, times

**Short answer.** Formula E runs one season per northern winter and summer. Season 12 (2025-26) is finished, with 17 races at 11 venues. Season 13 (called the "2027 Season" on the official site) has 21 races at 13 venues and starts in 48 days. Weekends are short: a Friday or Saturday start, one or two races, and a new format for season 13 in which a double-header runs two different race types.

### 1.1 Seasons and names

| Season | Official name and years | Car | Races and venues | State on 2026-11-29 | Status |
|---|---|---|---|---|---|
| 12 | 2025-26 | Gen3 Evo (Hankook tyres) | 17 races at 11 venues | Complete. Champion Pascal Wehrlein (Porsche, 169 points); Jake Dennis 164; Mitch Evans 160 | VERIFIED (helper), Wikipedia and the Formula E results |
| 13 | "2027 Season" (the calendar page prints "2027 Season • 0 of 21 races complete"), also written 2026/27 | Gen4 (Bridgestone tyres, all-wheel drive) | 21 races at 13 venues; 8 double-headers and 5 single races | First race Sat 16 Jan 2027 | VERIFIED (me) for the calendar page |
| 14 | not found | not found | not found | Nothing published that I could find | UNVERIFIED |

Sources: the [official calendar](https://www.fiaformulae.com/en/calendar) (fetched 2026-11-29), the [calendar announcement of 12 November 2026](https://www.fiaformulae.com/en/news/1074658), Wikipedia ([2025-26](https://en.wikipedia.org/wiki/2025%E2%80%9326_Formula_E_World_Championship) and [2026-27](https://en.wikipedia.org/wiki/2026%E2%80%9327_Formula_E_World_Championship), fetched 2026-11-29). Season 11 (2024-25, first race São Paulo, 7 December 2024) is when the Gen3 Evo car first raced.

**The season label (mine).** Everything on the official site says "2027 Season" for 2026-27, so the Firestore year is `2027`, and the screen can say "2026-27 (season 13)" (question FE10). This matters at one place: the first race of season 12 was in December 2025, so a "year" key alone would put season 12 under 2025 and 2026.

### 1.2 Season 12 (2025-26): the finished season

17 races at 11 venues. VERIFIED (helper) on Wikipedia; the venues of six of the rounds agree with Formula E news items I opened myself (São Paulo, Miami, Jeddah, Madrid, Tokyo, London).

| Round | Local date | Venue | Note |
|---|---|---|---|
| R1 | Sat 6 Dec 2025 | São Paulo (Anhembi Sambadrome) | |
| R2 | Sat 10 Jan 2026 | Mexico City (Autodromo Hermanos Rodriguez) | |
| R3 | Sat 31 Jan 2026 | Miami | |
| R4 and R5 | Fri 13 and Sat 14 Feb 2026 | Jeddah | Friday race day |
| R6 | Sat 21 Mar 2026 | Madrid (Jarama, new) | |
| R7 and R8 | Sat 2 and Sun 3 May 2026 | Berlin (Tempelhof) | |
| R9 and R10 | Sat 16 and Sun 17 May 2026 | Monaco | |
| R11 | Sat 20 Jun 2026 | Sanya | |
| R12 and R13 | Sat 4 and Sun 5 Jul 2026 | Shanghai | |
| R14 and R15 | Sat 25 and Sun 26 Jul 2026 | Tokyo | |
| R16 and R17 | Sat 15 and Sun 16 Aug 2026 | London (ExCeL, indoor and outdoor) | |

### 1.3 Season 13 (2026-27): the next season

21 races at 13 venues; the dates are VERIFIED (me) on the official calendar page, the weekdays I checked by script. The time zone and offset are my picks (IANA names confirmed by Open-Meteo on 2026-11-29; offsets are for the dates shown, so daylight-saving time is allowed for).

| Round | Local dates | Venue | Zone and offset on those days (mine) | New against season 12 |
|---|---|---|---|---|
| R1 | Sat 16 Jan 2027 | Mexico City | America/Mexico_City, UTC-6 | |
| R2 | Sat 6 Feb 2027 | Austin (Circuit of the Americas) | America/Chicago, UTC-6 | **new venue** |
| R3 | Sat 20 Feb 2027 | Miami | America/New_York, UTC-5 | |
| R4 | Sat 13 Mar 2027 | São Paulo (Anhembi Sambadrome) | America/Sao_Paulo, UTC-3 | |
| R5 | Sat 3 Apr 2027 | Sanya (Haitang Bay) | Asia/Shanghai, UTC+8 | |
| R6 and R7 | Fri 16 and Sat 17 Apr 2027 | Jeddah | Asia/Riyadh, UTC+3 | Friday race day |
| R8 and R9 | Sat 1 and Sun 2 May 2027 | Monaco | Europe/Monaco, UTC+2 | |
| R10 and R11 | Sat 8 and Sun 9 May 2027 | Berlin (Tempelhof) | Europe/Berlin, UTC+2 | |
| R12 and R13 | Sat 29 and Sun 30 May 2027 | "London" = Brands Hatch | Europe/London, UTC+1 | **new venue** (ExCeL is gone) |
| R14 and R15 | Fri 18 and Sat 19 Jun 2027 | Zandvoort | Europe/Amsterdam, UTC+2 | **new venue**, Friday race day |
| R16 and R17 | Sat 26 and Sun 27 Jun 2027 | Madrid (Jarama) | Europe/Madrid, UTC+2 | |
| R18 and R19 | Sat 10 and Sun 11 Jul 2027 | Shanghai | Asia/Shanghai, UTC+8 | |
| R20 and R21 | Sat 24 and Sun 25 Jul 2027 | Tokyo | Asia/Tokyo, UTC+9 | |

Two points to carry honestly:

- **The opener moved.** Press in June to September 2026 (for example racingnews365, 23 June 2026) said season 13 would open with a Jeddah double-header on 18 and 19 December 2026. The official calendar now shows Mexico City on 16 January 2027 and Jeddah on 16 and 17 April 2027. I take the official page as the current one; the earlier date is UNVERIFIED history and the app must not carry it.
- **"London" is Brands Hatch.** The official calendar still labels rounds 12 and 13 "London"; the circuit is Brands Hatch in Kent ([Brands Hatch announcement, 23 June 2026](https://www.brandshatch.co.uk/news/2026/jun/23/brands-hatch-to-host-london-eprix-from-202627-season), fetched by me 2026-11-29). The app should show the real circuit name and keep "London" only as the event name.

### 1.4 Session structure

**What a weekend looks like (season 13).** I read the Mexico City race page ([fiaformulae.com/en/mexicocity](https://www.fiaformulae.com/en/mexicocity), fetched 2026-11-29): the sessions are listed in "Track time" (the circuit's local time) only. This weekend runs from a Friday practice to a Saturday race.

| Session | Mexico City, local (CST, UTC-6) | UTC (mine, arithmetic) | Status |
|---|---|---|---|
| Free Practice 1 | Fri 15 Jan 2027, 16:15 to 17:00 | Fri 22:15 to 23:00 | VERIFIED (me) |
| Free Practice 2 | Sat 16 Jan 2027, 07:30 to 08:15 | Sat 13:30 to 14:15 | VERIFIED (me) |
| Qualifying | Sat 16 Jan 2027, 10:00 to 11:10 | Sat 16:00 to 17:10 | VERIFIED (me) |
| Race | Sat 16 Jan 2027, 15:05 to 16:00 | Sat 21:05 to 22:00 | VERIFIED (me); the race window is the scheduled slot, not the race length |

For a viewer in Budapest (CET, UTC+1 in January) the Mexico City race starts at 22:05 on the Saturday (mine). I did not read the other 20 race pages, so I do not know how many of them already list session times (UNVERIFIED).

**The season 13 race formats.** The official explainer of 12 November 2026 ([fiaformulae.com/en/news/1074659](https://www.fiaformulae.com/en/news/1074659), fetched by me 2026-11-29) says:

> "Free Practice has been extended to 45 minutes, with two sessions taking place over a Formula E weekend. Qualifying follows, with the fan favourite 'Duels' format continuing into the GEN4 era. Races will now be defined as either an 'E-Prix Unleashed' or an 'E-Prix'"

| | E-Prix Unleashed | E-Prix |
|---|---|---|
| Length | 25-minute race | 40-minute race |
| Aero setting | High downforce | Low downforce |
| Attack Mode | 6-minute window | 6-minute window |
| Pit Boost | No | Mandatory |
| Where | Double-headers only (one of the two races) | Every weekend: the main event at single-header venues |

For double-header weekends the explainer says "Rather than running identical races across a double-header weekend, teams will now have to master two entirely different tactical disciplines", and it says the points for races are unchanged ("full points awarded equally for both race formats", the 25 to 1 scale for the top ten). **Which day carries the Unleashed race is not stated** (UNVERIFIED); the app does not need it, because it stores the format per race from the data (`raceFormat`).

**Qualifying now scores points** (VERIFIED (me), same page): "Starting from the 2026/27 season, drivers who reach the Duels stages will receive championship points", 4 points for the qualifying winner, 3, 2, 2, then 1 point each for places five to eight, plus 1 point for pole position. Results for a qualifying session therefore carry points; the `points` field per row in the results document covers it (section 6).

**The Gen3 Evo format of season 12** (helper, [Formula E news 822009](https://www.fiaformulae.com/en/news/822009), 23 July 2026; VERIFIED (helper)): two groups of ten cars, 10-minute group sessions at 300 kW, the top four of each group into the knockout Duels (quarter-finals, semi-finals, final) at 350 kW; practice of 40 minutes; a race "around an hour". The group and Duels lengths for season 13 are not stated on the pages I read (UNVERIFIED).

**A conflict I did not settle.** The official rules page, news item 1074657 and Wikipedia, as the helpers read them, give other numbers (race lengths of 45 and 30 minutes and Attack Mode windows of 8 and 6 minutes). The 12 November explainer above is the newest official statement and is what I quote; the durations do not matter for reminders, which use start times, and the data feeds carry the real slots.

### 1.5 Times, zones and traps

1. **Store UTC plus the circuit's IANA zone, and key a cell by the circuit-local date** (the rule of the earlier note). For Formula E the race page gives local time only, so the service needs a per-venue zone table (mine, above) or the UTC list at [sportstimes/f1](https://github.com/sportstimes/f1) (`_db/fe/{year}.json`, MIT licence, UTC session times for 2021 to 2026, no 2027 file yet; VERIFIED (helper)).
2. **Friday race days.** Jeddah (16 April 2027) and Zandvoort (18 June 2027) have a race on the Friday. A cell, a digest and a card must not assume Saturday and Sunday.
3. **Evening races in the Americas cross midnight in UTC** (for example a 20:00 start in São Paulo is 23:00 UTC; a start after 18:00 in Mexico City falls on the next UTC day). The local date is the key.
4. **Daylight saving.** US clocks go forward on Sunday 14 March 2027, the day after the São Paulo race; Miami (20 February) and Austin (6 February) are still on standard time. The UK and continental Europe change on 28 March 2027, so Brands Hatch (UTC+1) is one hour behind Berlin, Monaco, Zandvoort and Madrid (UTC+2) in the same week. Brazil, Mexico, Saudi Arabia, China and Japan have no daylight saving.
5. **A double-header with two formats** needs a `raceFormat` field per race, and a result row per race, not per weekend.
6. **Some Formula E weekends sit close together.** Measured from one weekend's first day to the next: Monaco (Sat 1 May) to Berlin (Sat 8 May) is 7 days and Zandvoort (Fri 18 June) to Madrid (Sat 26 June) is 8 days; the longest gap is 21 days (Mexico City to Austin, Miami to São Paulo, São Paulo to Sanya). A weekend card for one venue must never carry the next venue's sessions (mine, arithmetic).

## 2. Sources and terms: where the data is, how the local service reads it, what the terms say

**Short answer.** There is no public Formula E API and no calendar file to subscribe to. The official site (fiaformulae.com, run by Formula E Operations under licence from the FIA) holds everything in its pages: the calendar as embedded JSON-LD, the sessions as an HTML table, the results as server-rendered rows. The local service can read those with plain code once a day and after each session, under your decision D4 (read embedded data, local service only). The site's terms allow "personal non-commercial home use" of "Material" and are silent on scraping, crawling and AI; its robots file allows all pages except `/api/`. A public release would need written permission.

### 2.1 The sources, what each holds, how stable it looks

All fetched on 2026-11-29. "Me" means I made the request or read the saved page; "helper" means a helper did.

| Source | What it holds | How stable it looks | How the local service reads it (D4) | Status |
|---|---|---|---|---|
| [Official calendar page](https://www.fiaformulae.com/en/calendar) | The season table (21 rounds, dates, venues, a "My time" switch and a "Set reminder" button); a JSON-LD `ItemList` with the id `calendar-schema` holding 21 `SportsEvent` entries (dates only, no sessions); the UTC start of the next race inside the page's Next.js data (`self.__next_f.push`) | JSON-LD is a search-engine format and is likely to stay; the Next.js data block is an internal detail and may change at any redeploy | One GET a day. Parse the JSON-LD script by its id; ignore the Next.js block except as a cross-check of the next race. No script is run | VERIFIED (me) |
| Race page, for example [fiaformulae.com/en/mexicocity](https://www.fiaformulae.com/en/mexicocity) | The sessions of one weekend (practice, qualifying, race) as an HTML table in "Track time" (local time) only | Medium. The class names carry build hashes and change at every deploy; the `data-testid` attributes are the stable hook | One GET per round, daily in the 14 days before it and every 6 hours in the last 3 days (mine). Read the rows by test id, convert local time to UTC with the venue's zone, compare with sportstimes | VERIFIED (me), one page. Other rounds UNVERIFIED |
| [Results and standings page](https://www.fiaformulae.com/en/results-and-standings) | The rows of the latest classification, rendered on the server with `data-testid="results-row-result"`, and the standings | Medium, same reason | After a session ends: every 5 minutes for 30 minutes, then stop (the schedule of the earlier note for F2 and F3). Do not parse until the row count is stable | VERIFIED (me) for the structure; I did not map each field |
| [sportstimes/f1](https://github.com/sportstimes/f1) file `_db/fe/{year}.json` | UTC session times of every Formula E round, 2021 to 2026; no 2027 file yet | A community project, MIT licence; its Formula E files follow the official calendar after a delay | One raw-file fetch a day as a cross-check, never the only source | VERIFIED (helper) |
| FIA website (fia.com) | Race classifications and standings pages (Drupal HTML) for Formula E | Medium | Backup for results only, if the Formula E pages break. Its robots file asks for `Crawl-delay: 10`; its terms page answered 403 and is unread | VERIFIED (helper) for the pages; the terms are unread |
| Old Pulselive API (the interface the previous Formula E site used) | Calendar, results, standings as JSON | A third party reported it dead since October 2026 | Do not depend on it. Formula E's robots file also disallows `/api/` for robots | UNVERIFIED (third party) |
| Wikipedia season pages ([2025-26](https://en.wikipedia.org/wiki/2025%E2%80%9326_Formula_E_World_Championship), [2026-27](https://en.wikipedia.org/wiki/2026%E2%80%9327_Formula_E_World_Championship)) | Round list, results and standings tables, a car and format summary | Edited by volunteers; good as a cross-check | Cross-check of the round list only (free licence, credit needed) | VERIFIED (helper) |
| Calendar file (.ics), embed, widget, developer page | None found on the calendar page, its navigation or footer; the footer links to the official iOS and Android apps | | | VERIFIED (helper) |

I did not open the sitemap file (`https://www.fiaformulae.com/sitemap.xml`, named in the robots file) and I did not read the other race pages, so the claim "every round has the same table" is a guess (mine).

**Checked again on 2026-11-30 (VERIFIED (me), plain `curl` with an identifying user agent and a script, no AI reading the pages).** The calendar page (HTTP 200) holds the `calendar-schema` script with 21 `SportsEvent` entries, and all 21 dates agree with the table in section 1.3. Three details the service must allow for:

1. **`endDate` is the race day, and `startDate` is always the day before it** (every one of the 21 entries spans exactly one day: R01 Mexico City `2027-01-15` to `2027-01-16`, race on Saturday 16 January; R06 Jeddah `2027-04-15` to `2027-04-16`, race on Friday 16 April). A double-header is two entries that overlap by one day (R06 and R07). Reading `startDate` as the race day would put every race one day early.
2. **`location.name` is not a venue key.** It reads "Americas" for Austin (the circuit's own name), "Miami IA", "Monte Carlo" for Monaco, "Tempelhof", "Jarama" and "Brands Hatch" for the rounds whose event name says "London". Use the event name's city and `address.addressLocality` / `addressCountry` (Austin, US) to map a round to a venue in the app's own table, and keep the circuit name from the app's table.
3. **Each entry carries an `image` address** on Formula E's content host (`images.ctfassets.net`). Those are Formula E's own pictures: not a source, under the no-image rule of section 4.1.

The Mexico City race page (HTTP 200) lists "Practice 1" Fri 15 Jan 16:15 to 17:00, "Practice 2" Sat 07:30 to 08:15, "Qualifying" Sat 10:00 to 11:10 and "Race" Sat 15:05 to 16:00 under "Track time", as section 1.4 says (the page's own labels are "Practice 1" and "Practice 2"). The terms clause quoted in section 2.3 and the robots file (`Disallow: /api/`, `/en/my-account`, `/en/logout`, no crawl delay) read as quoted.

### 2.2 How the local service should read it (mine)

1. **Identify the service.** Send a plain user agent that names the app and a contact. A third party reported an HTTP 403 for a default Python user agent (UNVERIFIED); my own requests with an identifying agent all returned HTTP 200 (VERIFIED (me)).
2. **Pace.** One request every few seconds at most, and the schedule above, which is far below any burst. The robots file has no crawl delay.
3. **Stay off `/api/`.** The robots file lists `Disallow: /api/`; nothing in the plan needs it.
4. **Write only on change.** Hash the parsed rows and write to Firestore only when the hash changes (the rule of section 6.2 of the earlier note).
5. **Fail safe.** If a page parses to zero rows or fewer than the last time, keep the old document, record the reason in `meta/sync`, and let the app show "last synced at". Never overwrite a season with an empty parse.
6. **Convert to UTC in one place**, with a table of venue zones (section 1.3), and store the zone with each round.

### 2.3 What Formula E's own terms say

The only terms page on the live site is [fiaformulae.com/en/terms-and-conditions](https://www.fiaformulae.com/en/terms-and-conditions) (HTTP 200, fetched by me 2026-11-29; the address `/en/terms-of-use` returns 404). It says the site and its contents "are owned by the Fédération Internationale de l'Automobile ('FIA')", that Formula E Holdings holds a licence to run the site and Formula E Operations is the sub-licensee. The footer says "© FIA 2013-2026 All content subject to FIA approval". The clause that matters, in one sentence:

> "Material may not be copied, reproduced, republished, downloaded, posted, broadcast or transmitted in any way except for your own personal non-commercial home use. Any other use requires prior written permission."

It also says "You agree to use this site only for lawful purposes" and "Subscription to or use of this site constitutes your acceptance of these terms and conditions". What it does **not** contain (keyword search by me and by the helper): any word on scraping, crawling, robots, automated access, data mining, artificial intelligence or machine learning; any trade-mark or logo rule; any statement on results, timing or calendar data. "Material" is not defined. The photography and recording clauses are about the venue on a race day ("Non-commercial photography is permitted at the Venue provided the photographs are for personal use"), not about the website.

The [privacy policy](https://www.fiaformulae.com/en/privacy-policy) (HTTP 200) has no wording on scraping or AI; its only use of "automated" is "The rights related to automated decision-making including profiling." The [robots file](https://www.fiaformulae.com/robots.txt) (HTTP 200) reads `User-Agent: *`, `Allow: /`, `Disallow: /api/`, `Disallow: /en/my-account`, `Disallow: /en/logout`, with a sitemap line and no crawl delay and no AI-crawler rules. The old domain `formula-e.com` redirects (HTTP 301) to `fiaformulae.com`. The FIA's own website terms are not read (HTTP 403); the earlier note already quotes the FIA site's clause that FIA championship names and logos are FIA property.

**Plain-words reading (mine, not legal advice).** A private app on your own devices that copies a calendar and results for your own use is at least arguably "personal non-commercial home use". Anything else (a public release, other users, selling or advertising) needs the written permission the terms ask for, which can be requested through the site's contact page (not read). The terms never mention logos or images, so reusing them is unaddressed and the riskier part; the rule "no logo anywhere" stays.

### 2.4 Should D3's no-AI rule cover Formula E too?

Your D3 says no AI on the F1 group's content, with templated texts. Formula E's terms do not forbid AI, but they do not allow it either; they say nothing. **Recommendation: apply the rule to Formula E too (question FE1).** It is the safe side, it costs nothing (the result and reminder texts are templates over the numbers), and one rule for all six series is easier to keep and to explain than "F1 yes, Formula E no". One honest note: the research helpers and I read Formula E pages with AI models for this note, which the terms do not forbid; the rule is about what the app does at run time.

## 3. The weekend card C: how often Formula E shares a weekend, and what two cards need

**Short answer.** In 2027, 7 of the 13 Formula E venues share a Thursday-to-Sunday window with an F1 weekend (12 of the 21 races), and every one of them is at a different venue. So the weekend summary card C is shown as two cards side by side at those weekends, and as one card at the other six. One rule covers all cases: one card per circuit in the window.

### 3.1 Season 13 (2027) against the 2027 F1 calendar

My computation, no AI, from the Formula E dates of section 1.3 and the F1 weekend dates in section 1.7 of the earlier note; the window is Thursday to Sunday of the Formula E weekend.

| Formula E | Local days | F1 weekend in the same window | Other series at that F1 venue | Same venue? |
|---|---|---|---|---|
| São Paulo (R4) | Sat 13 Mar | R1 Bahrain, 12-14 Mar | F2, F3 | no |
| Sanya (R5) | Sat 3 Apr | R3 Australia, 2-4 Apr | F2, F3 | no |
| Jeddah (R6, R7) | Fri 16, Sat 17 Apr | R5 China, 16-18 Apr | F1 Academy | no |
| Monaco (R8, R9) | Sat 1, Sun 2 May | R6 Miami, 30 Apr-2 May | none | no |
| Zandvoort (R14, R15) | Fri 18, Sat 19 Jun | R9 Portugal (Portimao), 18-20 Jun | none | no |
| Shanghai (R18, R19) | Sat 10, Sun 11 Jul | R11 Austria, 9-11 Jul | F2, F3 | no |
| Tokyo (R20, R21) | Sat 24, Sun 25 Jul | R12 Belgium (Spa), 23-25 Jul | none | no |

No overlap with an F1 weekend: Mexico City (16 Jan), Austin (6 Feb), Miami (20 Feb), Berlin (8-9 May), Brands Hatch (29-30 May), Madrid (26-27 Jun). The F2 and F3 overlap is at São Paulo, Sanya and Shanghai; the F1 Academy overlap is at Jeddah only. At four weekends Formula E meets F1 plus another series (São Paulo, Sanya, Jeddah, Shanghai). The F1 dates come from the earlier note's tables and can still move; the 2027 F1 calendar has no session times yet.

**With the WEC** (the fifth series of the earlier note): the weekend of 9-11 July 2027 has three venues at once, F1 Austria, Formula E Shanghai and WEC São Paulo, so the card rule must allow three cards (mine, from the earlier note's WEC dates).

### 3.2 Season 12 (2026) against the 2026 F1 calendar

For comparison, the season that just ended: 3 of 11 venues, 6 of 17 races, all at a different venue.

| Formula E | Local days | F1 weekend in the same window | Other series at that F1 venue |
|---|---|---|---|
| Berlin (R7, R8) | Sat 2, Sun 3 May 2026 | R4 Miami, 1-3 May | F2 |
| Shanghai (R12, R13) | Sat 4, Sun 5 Jul 2026 | R9 Britain (Silverstone), 3-5 Jul | F2, F3, F1 Academy |
| Tokyo (R14, R15) | Sat 25, Sun 26 Jul 2026 | R11 Hungary, 24-26 Jul | F2, F3 |

The São Paulo race of 6 December 2025 is before the earlier note's tables; F1 and F2 were at Abu Dhabi that weekend (5-7 December 2025, from memory, UNVERIFIED).

### 3.3 What two cards side by side need (mine)

1. **One card per distinct circuit in the window**, not one per series. A weekend key is the circuit plus the window start (Thursday). Formula E's Friday race days (Jeddah, Zandvoort) sit inside the window.
2. **Each card shows:** circuit name, flag, silhouette, the local date range, the sessions of each series that races there (each with its series chip and colour), and a "my time" column. The Formula E card lists practice, qualifying and the one or two races with their format (Unleashed or E-Prix).
3. **A merged "my time" view** under both cards: one chronological list across the venues, so a viewer sees what is on when, for example Jeddah qualifying and China practice in one day.
4. **Layout (D from your D5):** side by side from a wide screen, stacked on a phone, the earlier-in-time card first, and the Formula E card never hidden below a long F1 card without a visible heading.
5. **Data:** the card builder needs the Formula E sessions in the same `sessions[]` shape as the other series (section 6), keyed by the circuit-local date; a card is built from the rounds whose circuit-local windows touch the same Thursday-to-Sunday span.
6. **Colour:** each card's accent is the series colour of the series that owns the venue block; where F1 and Formula E share the window, the two cards use their own series colours, and the chip colour of Formula E is the one decided in question FE3.

## 4. Graphics: silhouettes, one corner or landmark per venue, photos, flags

All facts were fetched on 2026-11-29 unless a line says otherwise. The marks and the rules are those of section 4 of the earlier note (RW.RESEARCH): VERIFIED-ICONIC (a page names the pick as famous, iconic or legendary), VERIFIED-STANDOUT (a page names it as a signature or landmark feature without saying "iconic"), UNVERIFIED (mine) (my pick). I re-read every quote below against the live page myself. **Nobody, helpers included, looked at any image**: "clean landmark" and "no cars in the picture" judgements come from file titles and descriptions only (UNVERIFIED). Nothing here is legal advice.

### 4.1 Short answer

- **Venues:** 14 across the two seasons: 13 in season 13 (2027) plus London ExCeL, which season 12 used and season 13 left (see section 1.1). Seven of the 14 share a name with a circuit already in the earlier note (Mexico City, Miami, Jeddah, Monaco, Shanghai, Austin which is COTA, Zandvoort) but **race on a different layout at most of them**; seven are new to the app (São Paulo Anhembi, Jarama, Berlin Tempelhof, Sanya, Tokyo Big Sight, ExCeL, Brands Hatch). Interlagos and Madring are different places from Anhembi and Jarama, even though the city is the same.
- **Silhouettes:** the F1DB outlines (CC BY 4.0) cover 9 of the 14 venues by name, but they are Formula 1 or historic layouts, and Formula E uses its own shorter layouts at Miami, Jeddah, Monaco, Shanghai and probably Austin and Zandvoort. They match for certain nowhere; they are likely to match at Mexico City and Brands Hatch only. Commons has a Formula E map for 11 of the 14 venues, but only three are CC0 or public domain (Mexico City 2020, Shanghai, Monaco 2021); the other eight are CC BY-SA. **Recommended: own outlines drawn per Formula E layout** (question FE5), from the CC0 and public-domain maps and from OpenStreetMap roads, with F1DB only where the shape matches.
- **Corner or landmark:** 5 of the 14 are sourced as famous, iconic or legendary, 7 more as standouts, and 2 (Austin, Brands Hatch) are my picks only. The layout for 2027 is still unpublished or unverified at Austin, Brands Hatch, Zandvoort, Jarama (the 2027 "Madrid" race uses the Jarama circuit again but its layout name is "Jarama-RACE") and Berlin.
- **Photos:** Commons has at least one file per venue, checked through its API. For 9 of the 14 there is a CC0 or public-domain file; for 5 (São Paulo, Jarama, Sanya, Shanghai, Brands Hatch) only CC BY or CC BY-SA (credit needed).
- **Flags:** `flag-icons` (MIT), as before. Ten of the 11 countries (Mexico, Brazil, United States, Saudi Arabia, Spain, Monaco, China, Japan, United Kingdom, Netherlands) already belong to the earlier note's 25 files; **Germany is the one new file** (mine, from the earlier note's circuit list; I did not measure the file size, the German flag is three stripes and should be tiny).
- **No logos, wordmarks or Formula E images anywhere.** Formula E's terms allow "personal non-commercial home use" of "Material" only (section 2.3); its own track-map images and photographs are therefore not a source. The "no logo" rule of the earlier note's 8.4 applies to the Formula E logo too (the Commons file `Formula E logo (2026).svg` is tagged public-domain-textlogo but carries a trade-mark warning).

### 4.2 What each Formula E round needs (mine)

The same circuit record as the earlier note's 4.2, one per circuit, shared by every series that races there (so the Monaco picture is one record for F1, F2, F3, F1 Academy and Formula E):

| Field | Formula E example | Note |
|---|---|---|
| `circuitId` | `monaco` | Same id as F1's Monaco, so the picture, the corner caption and the flag are shared |
| `layoutId` | `fe-monaco-2021` | **Own Formula E layout ids.** F1DB ids (`monaco-6` and so on) only where the shape matches; the layout can change between years, so each season's round names its layout |
| `silhouette` | an inline path string | Built once from a drawing, not fetched at run time |
| `countryCode` | `mc` | Picks the flag file |
| `cornerName` | `Grand Hotel Hairpin` | Shown in the popup as a caption |
| `picture` | file name plus the licence record | See 4.6 |

The shared-name venues are the risk: if the Formula E round pointed at the circuit's F1 `layoutId`, Monaco would be drawn with the long F1 lap and Miami with a 5 km loop instead of the 2.32 km stadium circuit. So the layout is a property of the **round**, not of the circuit.

### 4.3 Silhouettes, venue by venue

**What the sources say about the layouts (VERIFIED unless marked):** Miami: "The circuit is a purpose-built temporary circuit which is designed around the Hard Rock Stadium ... Formula E's version of the circuit stretches 2.32km in length and consists of 14 turns" ([Formula E news 826404](https://www.fiaformulae.com/en/news/826404)). São Paulo: "this unique 11-turn, 2.933km circuit" ([news 822744](https://www.fiaformulae.com/en/news/822744), 5 December 2025). Tokyo: "this thrilling 18-turn, 2.575km street track" ([news 1078531](https://www.fiaformulae.com/en/news/1078531), 21 July 2026). Berlin (an old preview, so the 2027 layout is UNVERIFIED): "The 10 turn 2.355 km track" ([news 414471](https://www.fiaformulae.com/en/news/414471)). Brands Hatch: "the grid will tackle the full Grand Prix circuit, with some small modifications to support Formula E regeneration, subject to FIA homologation" ([Brands Hatch press release, 23 June 2026](https://www.brandshatch.co.uk/news/2026/jun/23/brands-hatch-to-host-london-eprix-from-202627-season)). Austin: one third-party item ([fenotebook](https://fenotebook.com/2026/09/11/5834/), 11 September 2026) says Formula E uses "the short course, which is our club course" (UNVERIFIED). Mexico City 2027 on the full 4.3 km F1 layout: one news source ([racingnews365](https://racingnews365.com/formula-e-to-race-full-f1-mexico-city-layout-as-gen4-arrives)), UNVERIFIED. Shanghai: "a variation of the West Long circuit" ([Formula E preview](https://fiaformulae.com/it/news/491265), an old page).

| Venue | Layout Formula E uses (season 13) | F1DB has | Commons Formula E map (checked by me 2026-11-29) | My pick for the outline |
|---|---|---|---|---|
| Mexico City | Probably the full F1 layout (one source) | `mexico-city-1` to `-3` | `Autódromo Hermanos Rodríguez FormulaE 2020.svg`, **CC0** (Mannivu, 2020, older layout); `Mexico City Layout 2019.png` CC BY-SA 3.0 | F1DB layout of the 2026 F1 race, if the 2027 layout is confirmed as the F1 one; otherwise redraw |
| Austin (COTA) | Possibly the short course (UNVERIFIED) | `austin-1` (full circuit) | none | Redraw once the layout is published |
| Miami | 2.32 km around Hard Rock Stadium | `miami-1` is the F1 layout, **does not match** | `Miami International Autodrome e-Prix track.png` (CC BY-SA 4.0, 2026); `Miami E-Prix 2025.png` (CC BY-SA 4.0, described as a Homestead-Miami Speedway layout) | Redraw from OpenStreetMap roads |
| São Paulo (Anhembi) | 2.933 km, 11 turns | none (`interlagos` is another circuit) | `Sao Paulo Eprix track.png` and two more, CC BY-SA 4.0 (Juan2910) | Redraw from OpenStreetMap roads |
| Sanya (Haitang Bay) | UNVERIFIED for 2027 (a 2026 preview says a different layout for the first three corners) | none | `Sanya 2026 FE.png` (CC BY-SA 4.0, 2026); `Sanya Street Circuit 2019.png` (CC BY-SA 4.0) | Redraw once the 2027 layout is published |
| Jeddah | Shortened Corniche layout | `jeddah-1` is the F1 layout, **does not match** | `Jeddah FE.png`, `Jeddah Formula E Layout.png` (both CC BY-SA 4.0, 2025) | Redraw from OpenStreetMap roads |
| Monaco | The shortened 2021 layout | `monaco-1` to `-6` are F1 layouts, **do not match** | `Monaco ePrix 2021.svg`, **public domain** (GabrielStella, vector, 2021); `Circuit Monaco Formula E 2021.png` CC BY-SA 4.0 | Start from the public-domain vector and tidy it |
| Berlin (Tempelhof) | UNVERIFIED for 2027 | none | `Berlin Tempelhof 2024 Proposed Layout.png` and others, CC BY-SA 3.0 or 4.0 | Redraw once the 2027 layout is published |
| London (Brands Hatch) | Full Grand Prix circuit, small changes | `brands-hatch-1` and `-2` (historic F1 layouts, which one is the Grand Prix circuit not checked) | none for Formula E; `Brands Hatch 2003.svg` (CC BY-SA 4.0, John Chapman) is the Grand Prix circuit as a map | F1DB if one of its two layouts matches by eye; otherwise redraw |
| Zandvoort | UNVERIFIED; a shorter configuration is expected | `zandvoort-1` to `-5` | none | Redraw once the Formula E layout is published |
| Madrid (Jarama) | Name "Jarama-RACE"; UNVERIFIED if it is the 2026 layout | `jarama-1`, `-2` (historic layouts) | `Jarama FE 2026.png` (CC BY-SA 4.0, 2026) | Redraw once the 2027 layout is published |
| Shanghai | West Long variation, shortened | `shanghai-1` is the full circuit, **does not match** | `Shanghai ePrix circuit.png`, **CC0** (Hello alpine, 1860 by 1500, "a shortened layout of the Shanghai International Circuit") | Redraw from the CC0 map |
| Tokyo (Big Sight) | 18 turns, 2.575 km | none | `Tokyo Big Sight Circuit.png` (CC BY-SA 4.0, 2024) | Redraw from OpenStreetMap roads |
| London (ExCeL), season 12 only | Indoor-outdoor loop | none (`east-london` is a different circuit) | `ExCeL e-Prix Track 2022.png` and two more (CC BY-SA 4.0) | Only needed for the season 12 history |

**What this means (mine).** F1DB is the cheapest route but the shape would be wrong at five or more venues, and a wrong outline on a card is worse than none. A Commons map in CC BY-SA 4.0 can be used with credit, but an outline **traced from it is an adaptation** and share-alike reaches it (the same open question as in the earlier note, 4.7: whether this reaches a private copy). So the safe route is a **new drawing from the geometry**: OpenStreetMap roads (ODbL, credit; the earlier note's Overpass requests failed and I did not retry, so OSM coverage of the temporary circuits is UNVERIFIED) plus the CC0 and public-domain maps as a visual check. The Formula E circuits are temporary street circuits, so the roads are in OSM, but the exact closed loops are not.

**The rule on timing (mine).** Formula E publishes its track map and layout in the preview a few weeks before each race. A venue without a published 2027 layout shows the circuit shape of the last race held there (or no silhouette) with a small "layout unconfirmed" mark, and the record is updated when the layout is published. The silhouette field is optional in the card.

**Formula E's own track-map images are not a source.** The terms (section 2.3) allow personal non-commercial home use of "Material" and say nothing about hotlinking or copying images; the safe reading is not to copy them.

### 4.4 Flags

As in the earlier note's 4.5: `flag-icons` (MIT, "Copyright (c) 2013 Panayiotis Lipiridis"), folder `flags/4x3`, SVG files, never emoji (Windows Chrome and Edge may show letters). Formula E adds Germany (`de`) to the 25. Mexico (85 KB) and Spain (81 KB) are already in the earlier set.

### 4.5 One iconic corner or landmark per venue (for your corner review list)

Source key: every quote below was read by me on 2026-11-29 on the page named. For Zandvoort the status is from the earlier note's table (which opened [circuitzandvoort.nl/en/corners](https://circuitzandvoort.nl/en/corners), "most famous"); Formula E's [news 1075146](https://www.fiaformulae.com/en/news/1075146) (read by a helper) speaks of "extreme 18-degree bankings". Layout caveats are in the last column.

| Venue | Suggested picture subject | Status | What the source says | Layout caveat |
|---|---|---|---|---|
| Mexico City | The Foro Sol stadium section | VERIFIED-ICONIC | [Formula E news 15573](https://www.fiaformulae.com/en/news/15573) (12 January 2023): "a technical infield section that passes right through the legendary Foro Sol stadium". The same page calls the Peraltada curve "iconic", but that curve may not be in the 2027 layout | The F1 layout also uses the stadium section (memory, UNVERIFIED) |
| São Paulo | The Anhembi Sambadrome straight | VERIFIED-STANDOUT | [Formula E news 822744](https://www.fiaformulae.com/en/news/822744): "the brilliant Anhembi Sambadrome Circuit", "defined by massive straights and critical braking zones". The page does not say "iconic"; the straight is my reading | Raced here since 2023 (memory); 2027 layout UNVERIFIED |
| Miami | The Hard Rock Stadium infield | VERIFIED-STANDOUT | [Formula E news 826404](https://www.fiaformulae.com/en/news/826404): "designed around the Hard Rock Stadium, which is home to the NFL's Miami Dolphins". The earlier note's F1 source (F1.com circuit guide) calls the stadium "iconic" for the F1 layout | Formula E lap is 2.32 km |
| Jeddah | The Corniche waterfront and the long, fast Turn 12 | VERIFIED-STANDOUT (circuit level) | [Formula E news 873506](https://www.fiaformulae.com/en/news/873506): "The track is famous for being the world's fastest street track when it's used for Formula 1", and "the long, fast, sweeping Turn 12 into another hairpin at Turn 13" | The "famous" is about the F1 circuit; the Formula E lap is adapted |
| Madrid (Jarama) | The Turn 1 hairpin, with the hilltop Turn 7 as the alternative | VERIFIED-STANDOUT, pick partly mine | [Formula E news 1004632](https://www.fiaformulae.com/en/news/1004632): "the Turn 1 hairpin should be a popular spot for race-defining moves, with ATTACK MODE located later on in the lap at Turn 7 at the top of the hill" | "Jarama-RACE" 2027 layout UNVERIFIED; this preview is of the season 12 layout |
| Berlin | The Tempelhof terminal apron (the airport building behind the cars) | VERIFIED-ICONIC (venue level) | [Formula E news 414471](https://www.fiaformulae.com/en/news/414471): "Iconic surroundings Tempelhof Airport" and "sited on the giant apron of the terminal building" | An old page; 2027 layout UNVERIFIED |
| Monaco | The Grand Hotel Hairpin | VERIFIED-ICONIC | [FIA news on the new Monaco layout](https://www.fia.com/news/formula-e-fia-and-acm-reveal-new-track-layout-monaco-e-prix): "famous corners around Casino Square, Mirabeau, the Grand Hotel Hairpin and Portier" | It is in the Formula E lap (named on the page) |
| Sanya | The Turn 5 hairpin, with the Atlantis hotel in view | VERIFIED-STANDOUT (hairpin); Atlantis from one source ([chinadaily](https://www.chinadaily.com.cn/a/202606/20/WS6a367a99a310986e2b460f6f.html), 20 June 2026) | [Formula E news 1071935](https://www.fiaformulae.com/en/news/1071935): "a wide Turn 5 hairpin". The page does not call it iconic | 2027 layout UNVERIFIED (the preview says the first three corners were changed) |
| Shanghai | The Turns 1 to 4 loop | VERIFIED-STANDOUT (one preview) | [Formula E preview](https://fiaformulae.com/it/news/491265): "the looping first turn that gradually tightens as the field enters the rolling complex that make up Turns 2 to 4" | West Long variation; an old page |
| Tokyo | The Tokyo Big Sight halls against the skyline | VERIFIED-ICONIC (skyline); the halls VERIFIED-STANDOUT | [Formula E news 1078531](https://www.fiaformulae.com/en/news/1078531): "Surrounding one of Japan's largest venues, Tokyo Big Sight", "set against the iconic Tokyo skyline" | Season 12 venue; the 2027 venue and layout are UNVERIFIED |
| London (ExCeL), season 12 only | The start inside the exhibition hall | VERIFIED-STANDOUT | [Formula E news 1081713](https://www.fiaformulae.com/en/news/1081713) (11 August 2026): "a hybrid indoor-outdoor track" and "Drivers launch from inside the exhibition hall" | Season 12 only |
| Austin | Turn 1, the steep uphill hairpin | UNVERIFIED (mine) | The earlier note's COTA row is also mine; no page read calls it iconic for Formula E | May not be on the short course (UNVERIFIED) |
| London (Brands Hatch) | Paddock Hill Bend, the downhill opening corner | UNVERIFIED (mine) | The Brands Hatch release names only "the full Grand Prix circuit"; the corner is memory | "Small modifications" not yet published |
| Zandvoort | Tarzan (Turn 1), with the Hugenholtz banking second | VERIFIED-ICONIC (the earlier note) | Circuit page "most famous" corner; Formula E news 1075146: "extreme 18-degree bankings" | Formula E layout UNVERIFIED, Tarzan likely stays (mine) |

So **5 of the 14 are sourced as iconic or famous (Mexico City, Berlin, Monaco, Tokyo, Zandvoort), 7 as standouts (São Paulo, Miami, Jeddah, Madrid, Sanya, Shanghai, ExCeL), and 2 are my picks only (Austin, Brands Hatch).** The count for 2027 alone is the same minus ExCeL (13 venues: 5, 6, 2). The question for you is whether all 14 go onto your corner review list as they stand, or only those with a published layout (FE6).

### 4.6 Wikimedia Commons photos and their licences

Each file was looked up by me through the Commons API (`prop=imageinfo`, `extmetadata`) on 2026-11-29; the licence is the one on the file page that day. The three-to-one rule of the earlier note's 4.7 stands: CC0 and public domain need nothing; CC BY needs a credit, a licence link and a change note; CC BY-SA needs the same and share-alike on a shared copy.

| Venue | File | Author | Licence | Credit needed |
|---|---|---|---|---|
| Mexico City | `ForoSolGrande.jpg` | Eneas | CC BY 2.0 | yes |
| Mexico City | `Autodrome Hermanos Rodrigez, Octubre 2024.jpg` | Gradias | CC0 | no |
| São Paulo | `By Carlos Barretta stk 001663 (8033670712).jpg` | Zé Carlos Barretta | CC BY 2.0 | yes |
| Miami | `Circuito Internacional de Miami.jnp.jpg` | Gradias | CC0 | no |
| Miami | `Hard Rock Stadium.jpg` | A.J. Lipp | CC BY-SA 4.0 | yes |
| Jeddah | `Jeddah Corniche Circuit viewed from above.png` | GéoFr11 | CC0 | no |
| Madrid (Jarama) | `Circuito del Jarama en San Sebastián de los Reyes.jpg` | (see the file page) | CC BY 3.0 es | yes |
| Berlin | `Airport main building and meadow at the Tempelhofer Feld 2021-07-02 01.jpg` | Leonhard Lenz | CC0 | no |
| Monaco | `Epingle Monaco.jpg` | Aimelaime | Public domain | no |
| Monaco | `Grand Hotel Hairpin.jpg` | Snowdog | Public domain | no |
| Sanya | `Atlantis Sanya Aerial.png` | Thelench | CC BY-SA 4.0 | yes |
| Shanghai | `Shanghai International Circuit 2.jpg` (640 by 480, 2005) | J Lian | CC BY 2.0 | yes |
| Shanghai | A SkySat satellite view of the circuit, 2018 | Planet Labs | CC BY-SA 4.0 | yes |
| Tokyo | `Tokyo International Exhibition Center 20221216.jpg` | (see the file page) | CC0 | no |
| London (ExCeL) | `ExCeL eastern end and ExCeL Waterfront, 2021.jpg` | TheFrog001 | CC0 | no |
| Austin | `Circuit of the Americas aerial view from WN4430.jpg` | Spheroidite | CC0 | no |
| Austin | `Main straight and turn 1 hill, Circuit of the Americas.jpg` | Lars Plougmann | CC BY-SA 2.0 | yes |
| London (Brands Hatch) | `Paddock Hill Bend Brands Hatch - 2025 American Speedfest.jpg` | BWard 1997 | CC BY 4.0 | yes |
| Zandvoort | `Circuit Zandvoort aangepast aan internationale normen. NL-HlmNHA 54036948.JPG` (1997) | Poppe de Boer | CC0 | no |
| Zandvoort | `Tarzanbocht (20828540450).jpg` | Paul Perreijn | CC BY 2.0 | yes |

I dropped `Sambodromo do Anhembi 01.jpg`: a helper named it, but the file does **not** exist on Commons (I checked). Photo size and sharpness were not checked for any file, and the Shanghai 2005 photo is small. A faded duotone at card size (the earlier note's 4.8) hides most of that. Several files are aerial views, so the corner itself is not visible; "one picture per corner" may mean a venue photo for some (UNVERIFIED, since nobody looked at them).

### 4.7 Notices and rights

Add to the About-page list of the earlier note's 4.10, when the app is ever shared (harmless while it is private):

- Silhouettes: "Formula E circuit outlines drawn for this app from OpenStreetMap contributors' data (Open Database License, ODbL) and from Wikimedia Commons maps (author and licence per file)". If an F1DB outline is used: the F1DB line of the earlier note.
- Photos: one line each from the stored record (file page, author, licence, change), as in 4.6.
- Trademark line, extended (mine): "Unofficial private fan app, not affiliated with or endorsed by Formula 1, Formula E, the FIA or any circuit."
- No Formula E logo, no Formula E wordmark, no Formula E typeface, no official track-map image.

### 4.8 Effort (mine, not sourced)

| Route | Per venue | Note |
|---|---|---|
| Commons CC0 or public-domain photo | about 10 minutes | Found for 9 of the 14 |
| Commons CC BY or CC BY-SA photo | about 15 to 20 minutes | The other 5 |
| Own outline, redrawn from OSM roads and a CC0 map | about 1 to 2 hours | 12 of the 14 (F1DB covers at most Mexico City and Brands Hatch) |
| Own illustration of the corner | about 1 to 2 hours | Optional; the faded photo is cheaper |

For 14 venues: about 3 to 5 hours of photos and 12 to 24 hours of outlines (11 to 22 without ExCeL). If the choice is "season 13 only", 13 venues. A hybrid first release is the sensible one: photos for all, outlines for the venues with a published layout, and "layout unconfirmed" for the rest.

### 4.9 Recommendation

1. Silhouettes: own outlines per Formula E layout (FE5); F1DB only where it matches by eye (Mexico City and Brands Hatch are the candidates).
2. Corner picks: add all 14 to your corner review list with the layout caveats (FE6); the two "mine" picks (Austin, Brands Hatch) and the Berlin, Zandvoort, Jarama and Sanya layouts are the ones to confirm.
3. Photos: the CC0 or public-domain file where one exists (9 of 14), credited CC BY or CC BY-SA otherwise, faded duotone with a stored licence record.
4. Flags: `flag-icons`, plus Germany.
5. No Formula E image, logo or wordmark.

## 5. Art: the car and a series colour that stands apart

**Short answer.** The car to draw for season 13 is the **Gen4**: longer, wider and much more powerful than the Gen3 Evo of seasons 11 and 12, and described by the press as "a traditional, powerful single-seater" with an F1-style rear wing. One generic body in the series colour fits the way the earlier note treats F2 and F3. The series colour I recommend is a **cyan-leaning electric blue, `#00B4FF`**, with navy text: it is about 30 colour-distance units from F2 blue, where the classic electric blue is only 16. Formula E's own new brand (September 2026) is purple-led, not blue, so your "electric blue" is your choice and not the series' look; I flag it as a question (FE3).

### 5.1 The current car, and the one before it

"Helper" means a helper read the page and I checked the claim against its quote and found no conflict; I did not open these pages again. The helper marked what it could not confirm and I keep those marks.

| Item | Gen4 (season 13, 2027) | Gen3 Evo (seasons 11 and 12) | Status |
|---|---|---|---|
| Unveiled and era | Unveiled by the FIA on 5 November 2025 ([FIA release](https://www.fia.com/news/fia-and-formula-e-unveil-gen4-setting-new-benchmark-speed-sustainability-and-innovation)); "The GEN4 era officially begins with the start of the 2026/27 ABB FIA Formula E World Championship season" ([news 1021458](https://www.fiaformulae.com/en/news/1021458), 22 April 2026); the [Gen4 page](https://www.fiaformulae.com/en/formula-e-gen4-unleashed) gives 2026 to 2030; the Mexico City page says the cars "hit the Mexican track for the very first time" on 16 January 2027 | Unveiled 25 April 2024 ([FIA release](https://www.fia.com/news/formula-e-and-fia-unveil-gen3-evo-race-car-capable-0-60mph-just-182s)); first race São Paulo 7 December 2024 ([McLaren](https://www.mclaren.com/racing/formula-e/2024/all-you-need-to-know-about-formula-es-gen3-evo-era/), 31 October 2024) | VERIFIED (helper) |
| Power | Race 450 kW; Attack Mode 600 kW; regeneration up to 700 kW ([news 762855](https://www.fiaformulae.com/en/news/762855), 21 April 2026). A qualifying figure of 600 kW is on [Wikipedia](https://en.wikipedia.org/wiki/Formula_E_Gen4) only | Qualifying groups 300 kW, Duels 350 kW, Attack Mode adds 50 kW to reach 350 kW ([news 822009](https://www.fiaformulae.com/en/news/822009), 23 July 2026). Race power 300 kW per [Wikipedia](https://en.wikipedia.org/wiki/Formula_E_Gen3); the Gen4 page calls 450 kW "up 50% on the GEN3 Evo's 300kW" | VERIFIED (helper); Gen4 qualifying power UNVERIFIED |
| Top speed | 335 km/h (208 mph) in the official fact sheet; the Gen4 page also says 335 km/h in places but "exceed 200 mph (322 km/h)" in its Q&A, so that page disagrees with itself | 200 mph (FIA release above) | Conflict inside one official page, carried |
| 0 to 100 km/h | "approximately 1.8 seconds" (news 1021458) | 1.86 s (0 to 60 mph 1.82 s; FIA release above) | VERIFIED (helper) |
| Weight | Conflict: 954 kg minimum in the fact sheet (no driver statement); 954 kg "without driver" on the Gen4 page and in the [Porsche newsroom](https://newsroom.porsche.com/en_US/2026/motorsport/porsche-975-rse-formula-e-gen4-presentation-42191.html) (20 April 2026); 950 kg "inc. driver" in [news 755451](https://www.fiaformulae.com/en/news/755451) (12 May 2026); 1016 kg in [The Race](https://www.the-race.com/formula-e/first-look-gen4-formula-e-car-revealed/) (24 July 2025) and Wikipedia | 840 kg with driver in the fact sheet's Gen3 column (that column is for Gen3, not named Evo); The Race says 859 kg for the Evo; Wikipedia 760 kg without driver | Conflict, carried; the Evo figure UNVERIFIED |
| Battery | Race energy "up to 55kWh" (fact sheet); supplier Podium Advanced Technologies (The Race); usable 51.25 kWh and charging up to 600 kW in the Porsche newsroom | WAE Technologies, 47 kWh with 38.5 kWh usable (Wikipedia only) | VERIFIED (helper) for Gen4; Gen3 UNVERIFIED (secondary) |
| Drive | "Active All-Wheel Drive" in every phase of the race, front and rear powertrains (fact sheet) | Front powertrain added for all-wheel drive "during qualifying duels, race starts, and ATTACK MODE", "a first for a Formula E car" (FIA release); Lucid supplies the front kit per Wikipedia only | VERIFIED (helper) |
| Tyres | Bridgestone all-weather POTENZA GEN4 (Mexico City page), a wet "Monsoon" tyre, 295 mm front and 330 mm rear (Gen4 page) | Hankook iON all-weather, 5 to 10 percent more grip (FIA release); sizes not found | VERIFIED (helper) |
| Size | 5540 by 1790 by 1113 mm, wheelbase 3080 mm (fact sheet). The Gen4 page intro says 1800 mm width; Porsche gives about 1150 mm height and Wikipedia 1025 mm, so treat the height as uncertain | 5016.2 by 1700 by 1023.4 mm, wheelbase 2970.5 mm (fact sheet); The Race quotes other Evo figures (wheelbase 2705 mm, width 1707 mm) | VERIFIED (helper) for the fact sheet; the helper did not give the fact sheet's address |
| Look | "looks like a traditional, powerful single-seater", resembling Super Formula or F2 ([The Race](https://www.the-race.com/formula-e/first-look-gen4-formula-e-car-revealed/), 24 July 2025); "aggressive front wing and sidepods, plus the Formula 1-style sculpted rear wing" ([Motorsport Magazine](https://www.motorsportmagazine.com/archive/article/january-2026/20/formula-es-gen4-car-revealed), 24 November 2025); Gaillardot: "the car is bigger - at least longer than the Gen3" ([Autosport](https://www.autosport.com/formula-e/news/inside-formula-es-most-ambitious-car-yet-the-making-of-gen4/10804187/), 12 March 2026). Two aero kits: high downforce for qualifying and E-Prix Unleashed, low drag for the E-Prix | Short and compact; front wing with an upper element and a more covered front wheel (Wikipedia); the FIA calls the body kit "stronger, more robust and more aerodynamic" | VERIFIED (helper); open wheels, halo, wheel covers, active aero and single pedal not found |
| Chassis | Spark ("chassis monocoque design concept... thanks to Spark", Autosport) | Spark Racing Technology (Wikipedia) | VERIFIED (helper) |

**Halo.** No source the helper read mentions the Gen4 halo. For the current cars it is a fact: the [FIA Monaco layout release](https://www.fia.com/news/formula-e-fia-and-acm-reveal-new-track-layout-monaco-e-prix) (read by me) says "The LED lights on the halo will also illuminate as the cars make their way through the famous Monaco tunnel". The drawing should keep a halo (every current single-seater series has one); for Gen4 I mark that UNVERIFIED (mine).

**Teams in 2027 (helper, Wikipedia season page, marked work in progress).** Twelve teams against ten in 2026: Porsche, Cupra Kiro, Opel GSE (new), Jaguar TCS, Paysafe Envision, Lola, Fortescue Zero Racing (formerly DS Penske), Mahindra, Nissan, Citroën, Fusion (new, a Porsche customer) and Andretti (now on Nissan power). The season 12 champion is in section 1.1. **Liveries read on the pages of racingnews365:** Mahindra "signature red colour scheme combined with black sections" ([15 November](https://racingnews365.com/lola-and-mahindra-reveal-formula-e-liveries-as-gen4-testing-awaits)); Lola "lighter blue as the primary colour" with "yellow accents" (same page); Andretti "chrome and black" ([11 November](https://racingnews365.com/andretti-unveil-blinding-formula-e-gen4-livery-in-sharp-new-look)); Paysafe Envision "blue, white and green" ([2 October](https://racingnews365.com/envision-launches-new-formula-e-livery-against-out-of-this-world-backdrop)). Fortescue (green, black), Fusion (yellow, black) and Jaguar (blue, black, white) are on a Wikipedia livery page only; Citroën, Cupra Kiro, Nissan, Porsche and Opel were not confirmed (camouflage test cars or blocked pages). The official season 12 livery page has pictures and no colour words.

**How to draw it (mine).** Follow the earlier note's rule for F2 and F3: the **series colour on a generic body, no team livery, no sponsor, no logo, no team name**, with a plain number. A real team livery is possible, but 12 teams with sponsor panels would make the art a licence question (earlier note, 8.4), and the liveries change every season. The Gen4 proportions to keep: long, low and wide, a sculpted rear wing in the F1 style, an aggressive front wing, a halo; a Gen3 Evo drawing (needed only for season 12 history) is the shorter, smoother body. You decided in RW.CARS.DESIGN that the cars are drawings of the real cars, not Lego, so the body is drawn from the dimensions and descriptions above and not traced from a photo (nobody looked at a photo for this note). When the art is built, the studio rule applies: four genuinely different proposals as HTML pages before you pick.

### 5.2 A series colour that stands apart (mine)

Your RW.DESIGN Q9 answer says the Formula E look is "electric blue", and the earlier note already sets F2 to blue. So the question is how far apart two blues can sit. I measured with CIEDE2000, the standard colour-difference formula (my script `colors.mjs`). Every hex value in the tables is my own pick or the earlier note's eyeballed proposal (earlier note, 8.1 and 8.2), not anybody's brand colour.

**Colours already in the plan** (earlier note, "my eyeballed proposals, not sourced"):

| Series | Hex |
|---|---|
| F1 red | `#D40000` |
| F2 blue | `#1C5FD8` |
| F3 orange | `#FF7A00` |
| F1 Academy yellow (the LEGO car) | `#FFD500` |
| F1 Academy pink stripe | `#F0589B` |
| F1 Academy light-blue stripe | `#8CCBEF` |

**Candidates for Formula E**, with the distance to each of the six (bigger is further apart):

| Candidate | Hex | to F1 red | to F2 blue | to F3 orange | to F1A yellow | to F1A pink | to F1A light blue |
|---|---|---|---|---|---|---|---|
| **Cyan-blue (recommended)** | `#00B4FF` | 61.0 | **29.9** | 54.1 | 64.1 | 57.1 | 10.4 |
| Brighter cyan | `#00C8FF` | 68.5 | 35.9 | 57.2 | 56.9 | 66.4 | 8.0 |
| Aqua | `#00D4FF` | 74.3 | 39.7 | 54.0 | 52.9 | 70.9 | 8.9 |
| Cyan (Tailwind-like) | `#22D3EE` | 63.0 | 41.2 | 53.0 | 48.6 | 70.2 | 10.8 |
| Ice cyan | `#00E0FF` | 65.1 | 43.6 | 54.5 | 49.6 | 73.8 | 11.5 |
| Classic electric blue | `#2E8BFF` | 51.8 | 16.3 | 53.8 | 66.9 | 40.2 | 19.3 |
| Bright blue | `#4D8DFF` | 51.1 | 16.8 | 53.1 | 66.6 | 38.1 | 18.5 |
| Electric violet | `#7A3CFF` | 46.3 | 15.6 | 59.1 | 83.5 | 30.3 | 36.0 |
| Purple | `#8A2BE2` | 44.5 | 19.1 | 59.2 | 84.5 | 29.2 | 40.8 |
| Electric lime | `#B6FF00` | 77.0 | 80.0 | 54.8 | 22.5 | 84.2 | 52.6 |
| Mint | `#00E5C3` | 75.1 | 53.4 | 57.9 | 39.8 | 66.8 | 26.7 |

**How to read it (my rule of thumb, not a standard):** two series colours that sit next to each other in a list should be 20 or more apart, ideally 30; 10 or less looks the same at a glance.

- **The classic electric blue (`#2E8BFF`, `#4D8DFF`) is 16 to 17 from F2 blue**: too close; on a phone, in a small chip, it reads as the same series. This is the clash with F2 that you asked me to watch.
- **The cyans are 30 to 44 from F2 blue**, and the recommended `#00B4FF` is 54 or more from F1 red, F3 orange, and the yellow and pink of F1 Academy (the other cyans 48 or more). The one near neighbour is the pale light-blue stripe of F1 Academy (8 to 12), a thin accent on one car and not a series colour, so the clash is small.
- **Text on the chip (WCAG 2.2 asks 4.5 to 1 for normal text):** white on the cyans is 1.6 to 2.3 to 1 and fails; navy `#0B1F3A` on the cyans is 7.1 to 10.3 to 1 and passes. F2 blue with white is 5.7 to 1. So the Formula E chip must carry **navy text, not white**: that is the cost of a light cyan.
- **A second cue, because colour alone fails some viewers (mine):** a letter label ("E") and a different chip shape from the other series (for example a skewed or notched chip), so the series can be told apart without colour.
- Purple and violet are also only 15 to 19 from F2 blue; lime is furthest from everything but 22.5 from F1 Academy yellow.

**Recommendation: `#00B4FF` with navy text `#0B1F3A`** (question FE3). Main alternatives: the classic `#2E8BFF` with a darker F2 blue (this changes a colour the earlier note set), or the official purple.

### 5.3 What Formula E's own brand says, and a rights note

- **New brand, 23 September 2026.** [racingnews365](https://racingnews365.com/formula-e-unveils-bold-rebrand-ahead-of-new-era) reports a new logo, wordmark, icon and palette from the agency MOX; the logomark is "angular in shape and built around hidden 'F' and 'E' elements"; it names no colours. [It's Nice That](https://www.itsnicethat.com/articles/mox-formula-e-graphic-design-project-011026) (1 October 2026) names the palette: "Surge Purple" leads, with "Signal Orange" and "Electric Lime" for emphasis. **No hex values were found anywhere** (a search summary also named gradients "Pulse" and "Ignite" and "Track Grey"; that was not on a page the helper read, so UNVERIFIED). Both pages: VERIFIED (helper).
- **So "electric blue" is your choice, not the brand's.** That is fine for a private app with its own look, and a cyan-blue stands apart from F2 blue better than the official purple would (purple is 15 to 19 from it). If you want the app to follow the official look, the purple is the option.
- **No logo, no wordmark, no typeface.** The Commons file [`Formula E logo (2026).svg`](https://commons.wikimedia.org/wiki/File:Formula_E_logo_(2026).svg) (uploaded 23 September 2026, source fiaformulae.com) is tagged PD-textlogo (public domain) but with the notice that it "may be protected as a trademark in some jurisdictions"; the only explicit colour in its markup is `#ff000f` (red), which the helper could not reconcile with the purple palette, and it read the file through a summary, so check it yourself. The earlier note's 8.4 rule ("no logo anywhere") applies. Formula E's terms say nothing on logos (section 2.3), so the safe rule stays.
- **Fan-site hex values** exist for some teams (teamcolorcodes.com, year unknown, not authoritative: Porsche `#D4021D`, Mahindra `#DF2430`, Lola Yamaha ABT `#09599C` and `#F4CB21`); I do not use them.
- Colours, simple shapes, race numbers, plain flags and the plain series name as a tab label stay in the earlier note's "safe" list, and the About line says "unofficial, not affiliated with Formula E, the FIA or any team" (section 4.7).

## 6. Weather, notifications and the Firestore documents

**Short answer.** Nothing in the earlier design has to change; Formula E is one more series in each of the three. Open-Meteo answered for all 14 venues (13 for 2027); the Vercel Schedule reminders and the Monday digest take a sixth series block and the Friday race days; Firestore gets one series document, one season document per season and the same result and standings documents, about 3 percent of the size limit per season, and no change to the security rules. One new finding: most Americas races end after 22:00 in Budapest, inside the suggested quiet hours, so results should wait for the morning rather than be dropped (6.2).

### 6.1 Weather (Open-Meteo)

The earlier note's section 3 applies as written (browser calls, one request per circuit, `timezone=auto`, `timeformat=unixtime`, 15-minute cache, the "Weather data by Open-Meteo.com" link; licence CC BY 4.0, the free tier is for non-commercial use, the limits are per IP). I checked coverage on 2026-11-29 with a plain request per venue (`current` and `daily`, `forecast_days=2`, `timezone=auto`) and read the zone and the status. The coordinates are my own picks (UNVERIFIED), good enough for a model grid of 1 to 25 km.

| Venue | Latitude, longitude (mine) | Zone Open-Meteo returned | Offset on the race date (mine) | Result |
|---|---|---|---|---|
| Mexico City, Autódromo Hermanos Rodríguez | 19.4042, -99.0907 | America/Mexico_City | -6 | HTTP 200 |
| Austin, Circuit of The Americas | 30.1328, -97.6411 | America/Chicago | -6 (US summer time starts 14 March) | HTTP 503 first, then 200 |
| Miami, International Autodrome | 25.9581, -80.2389 | America/New_York | -5 | HTTP 200 |
| São Paulo, Anhembi | -23.5170, -46.6410 | America/Sao_Paulo | -3 | HTTP 200 |
| Sanya, Haitang Bay | 18.3050, 109.7110 | Asia/Shanghai | +8 | HTTP 200 |
| Jeddah Corniche | 21.6319, 39.1044 | Asia/Riyadh | +3 | HTTP 200 |
| Monaco | 43.7347, 7.4206 | Europe/Monaco | +2 | HTTP 200 |
| Berlin, Tempelhof | 52.4750, 13.4000 | Europe/Berlin | +2 | HTTP 200 |
| Brands Hatch ("London") | 51.3569, 0.2631 | Europe/London | +1 | HTTP 503 first, then 200 |
| Zandvoort | 52.3888, 4.5409 | Europe/Amsterdam | +2 | HTTP 503 first, then 200 |
| Madrid, Circuito del Jarama | 40.6178, -3.5850 | Europe/Madrid | +2 | HTTP 200 |
| Shanghai International Circuit | 31.3389, 121.2197 | Asia/Shanghai | +8 | HTTP 200 |
| Tokyo, Odaiba | 35.6300, 139.7940 | Asia/Tokyo | +9 | HTTP 200 |
| London, ExCeL (season 12 only) | 51.5081, 0.0295 | Europe/London | +1 (August 2026) | HTTP 503 first, then 200 |

- **The 503s.** Four requests (ExCeL, Austin, Brands Hatch, Zandvoort) first returned a 503 and succeeded on retry a few seconds later (the retry script is `meteo2.mjs`). The cause is UNVERIFIED (a busy moment or a rate rule); the rule from the earlier note covers it: on any failure keep the last payload with "as of HH:MM", wait at least 60 seconds with back-off, never loop.
- **CORS.** Every response carried `access-control-allow-origin: *` (read from the header; no browser was run, so the earlier note's "test it in the Chrome app and on the phone first" stays).
- **Typical weather past the 16-day horizon.** The archive API answered for one test window (Monaco, 28 April to 4 May 2025); I did not run it for the other venues (UNVERIFIED). The recipe is the earlier note's (mean daily high and low, rain-day share, typical wind over the last five years), computed once per round by the desktop service.
- **Coastal venues (mine, UNVERIFIED).** Monaco, Miami and ExCeL sit next to water, where a coarse grid cell can mix sea and land; if the numbers look wrong in use, nudge the point inland by a kilometre.
- **Load.** One request per card; at a two-card weekend that is two requests. A forecast exists only for a round within 16 days, so at most two venues need a live request at once, and the whole-season "typical" prefetch adds about 13 requests once.
- **Time traps for the weather strip.** Compare hourly values (`timeformat=unixtime`) with each session's UTC start; Open-Meteo returns one fixed offset per response, so a DST change inside a window is ignored (the earlier note); Friday race days (Jeddah, Zandvoort) put the strip on a Friday; the venue's local date decides which card a session belongs to.

### 6.2 Notifications (same Vercel Schedule)

The design of the earlier note's 5.4 stays: a Vercel Schedule every 15 minutes, the `dueNotifications` table with ids `{kind}__{seriesId}__{sessionId}`, the Monday 09:00 wall-clock digest, a 1-day and a 1-hour reminder, templated text only (no AI at run time, FE1). Formula E needs three small additions:

1. **A sixth series block** in `settings/notifications`, next to `f1`, `f2`, `f3`, `f1academy` and `wec` (all other fields unchanged; this is the earlier note's JSON with the new key):

```json
{
  "timeZone": "Europe/Budapest",
  "quietHours": { "enabled": true, "start": "22:00", "end": "07:00" },
  "week": { "weekday": 1, "time": "09:00" },
  "leadLongMinutes": 1440,
  "leadShortMinutes": 60,
  "sessionTypes": ["race", "sprint", "qualifying"],
  "series": {
    "f1":        { "week": true, "long": true,  "short": true,  "result": true },
    "f2":        { "week": true, "long": false, "short": true,  "result": false },
    "f3":        { "week": true, "long": false, "short": false, "result": false },
    "f1academy": { "week": true, "long": false, "short": true,  "result": true },
    "wec":       { "week": true, "long": true,  "short": true,  "result": true },
    "fe":        { "week": true, "long": true,  "short": true,  "result": true }
  }
}
```

   The `fe` values are the FE9 recommendation (mine): qualifying and each race get a 1-day and a 1-hour reminder, practice is off because `sessionTypes` leaves it out, and results are on. Formula E qualifying is one session (groups, then Duels), so it gets one reminder, not one per group.
2. **Double-headers and Friday race days.** A double-header weekend has two races (and, I expect, a qualifying per race day: UNVERIFIED, I read one weekend), so up to 8 rows per weekend (4 sessions times 2 kinds) against 4 for a single race. The session id carries the race, for example `fe-2027-08-race2`. The day reminder for a Friday race (Jeddah, Zandvoort) falls on Thursday, and the Monday digest already shows the Friday.
3. **Quiet hours and Americas races (new finding, mine).** The earlier note suggests moving a due time that falls inside quiet hours to the end of the quiet period "if the session has not started, otherwise drop it". A worked example with the one weekend whose times I read, Mexico City on Saturday 16 January 2027 (UTC-6; Budapest is UTC+1 then; my conversion):

| Item | Mexico City local | Budapest | Quiet hours 22:00 to 07:00 |
|---|---|---|---|
| Qualifying | Sat 10:00 | Sat 17:00 | no |
| Race | Sat 15:05 | Sat 22:05 | inside |
| 1-day reminder for the race | Fri 15:05 | Fri 22:05 | inside, moves to Sat 07:00 (the session has not started) |
| 1-hour reminder | Sat 14:05 | Sat 21:05 | no, sent |
| Race ends, result known | about Sat 16:00 | about Sat 23:00 | inside, and the session has started |

   Read literally, the earlier rule would drop the result push. Four of the 13 venues are in the Americas (Mexico City, Austin, Miami, São Paulo, offsets -6 to -3). If their race times resemble Mexico City's (I read one weekend only, UNVERIFIED), their results would also land in the Budapest night. **Suggested refinement (mine):** a result push that falls inside quiet hours waits until the quiet period ends; reminders whose moved time would come after the session start are dropped. It is part of FE9 and costs nothing in the data model. The same check protects the Asian venues (Sanya, Shanghai, Tokyo, offsets +8 and +9): a 1-hour reminder for an early-morning Budapest start can fall before 07:00 and would be moved to 07:00, which can be after the start, and then it is dropped.

**Cost (my arithmetic).** The busiest month is May 2027 (three double-headers: Monaco, Berlin, Brands Hatch), at most 8 due rows each, so 24 rows, plus the Monday digests. Formula E adds no endpoint, and one sender run reads the due-row table as one query, so the earlier note's figures hold (about 576 reads a day on a 5-minute trigger, about 192 on a 15-minute one).

### 6.3 Firestore documents (same shape as the earlier note's 6.2)

```text
series/fe                                  name, art key, current season 2027
series/fe/seasons/2027                     ONE document: season info + rounds[] with sessions[] embedded
series/fe/seasons/2026                     the same, season 12, finished history (only if FE8 keeps it)
series/fe/seasons/2027/results/{sessionId}     one document per session
series/fe/seasons/2027/standings/{kind}        drivers, teams
meta/sync                                  gets an "fe" entry: last sync, source note, row counts, content hash
```

What Formula E adds to the shape (all mine; the field names follow the earlier note and section 4.2):

- **Per season:** `label` ("2026-27 (season 13)"), `year` 2027 (FE10), `car` ("Gen4").
- **Per round:** `circuitId`, `layoutId` (the layout belongs to the round, for example `fe-monaco-2021`), `silhouette`, `countryCode`, `cornerName`, `picture`, `timeZone` (IANA, section 6.1) and **`raceFormat`**: `eprix` or `unleashed` (the double-header formats of season 13, section 1.4). For a double-header each race carries its own format.
- **Per session:** `id`, `type` (practice, qualifying, race), `name`, `startUtc`, `endUtc` (the scheduled window, not the race length: the official Mexico City race window is 55 minutes while the E-Prix is 40 minutes, section 1.4), and the local Track-time text as read.
- **Per result row:** the same row as the other series, plus **`points`** on qualifying rows: from season 13 qualifying scores points (4, 3, 2, 2, then 1 each for places five to eight, plus 1 for pole; section 1.4).

A worked round, using the times I read on the Mexico City page (the layout id and field values are mine):

```json
{
  "round": 1,
  "name": "Mexico City",
  "circuitId": "mexico-city",
  "layoutId": "fe-mexico-city-2027",
  "countryCode": "MX",
  "timeZone": "America/Mexico_City",
  "raceFormat": "eprix",
  "sessions": [
    { "id": "fe-2027-01-p1",   "type": "practice",   "name": "Practice 1", "startUtc": "2027-01-15T22:15:00Z", "endUtc": "2027-01-15T23:00:00Z" },
    { "id": "fe-2027-01-p2",   "type": "practice",   "name": "Practice 2", "startUtc": "2027-01-16T13:30:00Z", "endUtc": "2027-01-16T14:15:00Z" },
    { "id": "fe-2027-01-q",    "type": "qualifying", "name": "Qualifying", "startUtc": "2027-01-16T16:00:00Z", "endUtc": "2027-01-16T17:10:00Z" },
    { "id": "fe-2027-01-race", "type": "race",       "name": "Race",       "startUtc": "2027-01-16T21:05:00Z", "endUtc": "2027-01-16T22:00:00Z" }
  ]
}
```

(The local times on the page: Practice 1 Friday 15 January 16:15 to 17:00, Practice 2 Saturday 07:30 to 08:15, Qualifying Saturday 10:00 to 11:10, Race Saturday 15:05 to 16:00, all Track time; the UTC values are my conversion with offset -6.)

**Size and quota (my arithmetic, following the earlier note's 6.2).** A season document with 21 rounds at about 6 sessions of about 250 bytes is about 31 KB, 3 percent of the 1 MiB limit (the earlier note rounds its Formula 1 sum of 24 x 6 x 250 bytes up to "roughly 50 KB", and the same margin gives about 45 KB here, still under 5 percent). Results: about 126 session documents at a few KB, well under 1 MB a season. A cold phone open reads one more season document: 6 season documents plus `meta/sync` is 7 reads (the earlier note's 6), and with 3 result taps and 2 standings views 12 (the earlier note's 11). At 20 opens a day that is 240 reads instead of 220, so the earlier note's all-in figure of about 800 reads a day (phone plus a 5-minute sender) becomes about 820, still 1.6 percent of the free 50,000. The desktop writer's bound of 288 documents a day (a sync every 30 minutes) rises by at most 48 (one more document per sync) to about 340, 1.7 percent of the free 20,000. If FE8 keeps season 12 history, add one more season document and 17 result documents, read only when opened.

**Rules, offline, writer.** The earlier note's rules match `series/{seriesId}/{document=**}` for owner read and `write: if false` for clients, so `series/fe` is covered with no change (read from that text; not run against Firebase). `dueNotifications` stays server-only. The offline cache holds six season documents instead of five. The desktop service reads Formula E with the rules of section 2.2 and writes with the same service-account key from an environment variable; no DPAPI, no key store.

## 7. What I could not verify, and what stays open

This section lists, in one place, what the earlier sections mark as unconfirmed.

### 7.1 Conflicts between sources, carried and not settled

| Topic | What the sources say | What I did |
|---|---|---|
| Race and Attack Mode lengths | The official explainer of 12 November 2026 says Unleashed is "a 25-minute race" and the E-Prix "the 40-minute E-Prix" (6 minutes of Attack Mode); the rules page, news item 1074657 and Wikipedia (as the helpers read them) give other numbers (45 and 30 minutes, Attack Mode 8 and 6 minutes); The Race (23 June 2026) said "around 25-30" and "around 45" | Quote the newest official page (section 1.4); reminders use start times, not durations |
| Gen4 weight | 954 kg (fact sheet, Gen4 page, Porsche), 950 kg "inc. driver" (news 755451), 1016 kg (The Race, Wikipedia) | Not needed for the drawing; carried (5.1) |
| Gen4 top speed | 335 km/h in the fact sheet; "exceed 200 mph (322 km/h)" on the same site's Q&A | Carried (5.1) |
| Gen4 height | 1113 mm (fact sheet), about 1150 mm (Porsche), 1025 mm (Wikipedia) | Fact sheet used; carried (5.1) |
| First race of season 13 | Early press (racingnews365, 23 June 2026) said a Jeddah double-header on 18 and 19 December 2026; the official calendar now shows Mexico City on 16 January 2027 and Jeddah on 16 and 17 April 2027 | Official calendar used (section 1.3) |
| Brand colour | The official palette is purple-led; your decision (RW.DESIGN Q9) is electric blue | Not a source conflict but a choice: question FE3 |

### 7.2 Not verified

- **Calendar and sessions.** Session times for 20 of the 21 rounds (I read the Mexico City page only); whether every double-header has a qualifying per race day; which day of an E-Prix Unleashed weekend carries which format (the explainer does not say); the season 13 length of the qualifying groups and Duels (not stated on any page the helpers read; season 12's format is in news 822009); whether season 14 exists (no page found).
- **Sources and terms.** The FIA website's own terms (fia.com answered HTTP 403); the Formula E contact page; the sitemap; the other 20 race pages; the real behaviour of the Formula E site under a repeated request (my requests were a handful, all answered 200; a third party reports a 403 for a default Python user agent); whether the old Pulselive interface is dead (a third party reports so since October 2026; I do not use it, 2.1).
- **Graphics.** How any outline, photo or colour chip looks (nobody viewed an image); the Formula E layouts of Austin, Brands Hatch, Zandvoort, Madrid (Jarama), Berlin and Sanya (a 2026 preview says Sanya's first three corners changed); whether OpenStreetMap covers every circuit in enough detail (the earlier note's Overpass requests failed and I did not retry, 4.3); the corner picks for Austin and Brands Hatch are my own (4.5).
- **Art.** Gen4 halo, active aero and wheel covers; the Gen4 height; the Evo weight; the final liveries of Citroën, Cupra Kiro, Nissan, Porsche and Opel; any hex value of the new Formula E brand.
- **Weather.** The browser call itself (CORS was read from headers only); the archive API for 13 of the 14 venues; the cause of the four 503s; the venue coordinates and the IANA zones are my picks.
- **Notifications and data.** Everything in 6.2 and 6.3 is my design, not something I ran; the quota arithmetic is mine.
- **Dates from the earlier note.** The F1, F2, F3 and F1 Academy dates and corner names used for the weekend overlap (section 3) and the comparison with the F1 corners (4.5) come from the earlier note's tables and can still move; apart from the one fetch described in 7.3 (nothing from it is used), I read no page of those series for this note.

### 7.3 How this note was made, and what I did not do

- **AI and the F1 group.** Helpers and I read Formula E, FIA, Wikipedia, Wikimedia Commons, Open-Meteo, trade press and car-maker pages with AI models for this research (section 2.4). **One Formula 1 page also went through an AI model, and this note did not say so before.** In the first run of this research, on 29 November 2026 at about 22:00 UTC, a helper web researcher that I had started used the WebFetch tool, which passes a page through an AI model, on https://f1calendar.com/, a third-party Formula 1 calendar site (the home page of the sportstimes/f1 project). It did this while looking for a Formula E calendar, and asked whether the site offers one. The result described the site's series menu and its Formula 1 trademark footer. That goes against your no-AI rule (D3): no Formula 1, Formula 2, Formula 3 or F1 Academy page or data is fed to an AI model. **Nothing from that page is used in this note.** Section 3 takes its F1 weekend dates from the earlier note's tables (section 1.7 there), and the Formula E calendar in section 1.3 is from the official Formula E pages. Apart from that one fetch, I did not read any Formula 1, Formula 2, Formula 3 or F1 Academy page or data; the only other item near them is the file list of F1DB, a community database of circuit outlines under CC BY 4.0 (names only, 4.3). When this was corrected I did not fetch, open or read f1calendar.com or any other Formula 1, Formula 2, Formula 3 or F1 Academy page or data, not even to check; the facts above are from the first run's helper log.
- **A helper that never ran.** A helper I started to research the circuit layouts was blocked on a permission prompt that only you can answer and returned nothing. I did the layout and silhouette work myself, reading Wikimedia Commons file pages and the Formula E venue pages, which is why the layouts are marked unconfirmed where I found no official statement.
- **Code.** None was written and nothing was installed; the scripts I used are throw-away files outside the repository.
- **Legal readings** are plain-words readings, not legal advice; a public release or any commercial use needs the written permission Formula E's terms ask for.

## 8. Decisions left for you

Ten decisions. The first option of each question is my recommendation (marked Recommended). Pick one option per question and write a comment if you like: every comment box is optional, and there is one Additional comments field at the end. Then press Copy answers and paste the text into the chat; every comment is labelled by its question. The grey tag after an option says what stands behind it: "sourced" means I read it on a page (the section has the link), "mine" means it is my own pick or arithmetic.

### FE1. Does your no-AI rule (D3) cover Formula E too?

Formula E's terms allow copying only "for your own personal non-commercial home use" and say nothing about scraping, AI, logos or data (section 2.3). Your D3 rule is a separate decision. Applying it to Formula E is the safe side and costs nothing: the push texts are templates and the car and corner art is drawn by hand (section 2.4).

- **Recommended:** Apply D3's no-AI rule to Formula E too: no AI model reads or writes anything taken from Formula E pages or data, in the app or in the local service. (mine; the terms are silent, so it is not forced)
- No rule for Formula E: AI may be used on Formula E content. (allowed by the silence of the terms; riskier)

Your comment on FE1 (optional): see the HTML version, where each question has a comment box.

### FE2. How may the local service read Formula E?

There is no public API. The calendar page carries a JSON-LD list of all 21 events, a race page has a session table, the results page renders its rows on the server. The robots file disallows only `/api/`, `/en/my-account` and `/en/logout`. Under D4 only the local service reads, at a low rate (section 2.2).

- **Recommended:** Official pages, embedded data only (calendar JSON-LD, race page table, results rows), an identifying user agent, one request every few seconds, never the `/api/` address, and the sportstimes `_db/fe` file as the UTC cross-check. (sourced: robots file and terms; the reading rules are mine)
- Official pages only, with no third-party cross-check file. (mine; fewer sources, but the local times then have no second check)
- Ask Formula E for written permission before the service reads anything. (sourced: the terms say any other use "requires prior written permission")

Your comment on FE2 (optional): see the HTML version, where each question has a comment box.

### FE3. Which colour is Formula E in the app?

You said the Formula E look is electric blue (RW.DESIGN Q9). F2 is already blue. A classic electric blue is only 16 from F2 blue by CIEDE2000 (I read 20 or more as safe); the cyan-leaning one below is 30. A light cyan needs navy text, because white on it fails the contrast test (1.6 to 2.3 to 1). The official brand of September 2026 is purple-led, so electric blue is your choice and not the series' own look (section 5.2). All hex values are my picks, not brand colours.

- **Recommended:** Cyan-leaning electric blue `#00B4FF` with navy text `#0B1F3A`, a letter "E" and a different chip shape as a second cue. (distances measured (mine); the colour is my pick)
- Classic electric blue `#2E8BFF`, and change F2 to a darker blue so the two stay apart. (16 from today's F2 blue (mine); changes a colour the earlier note set)
- Follow the official brand: Surge Purple leads (I would pick the hex, none is published). (sourced: palette names in It's Nice That, 1 Oct 2026; no hex values found)

Your comment on FE3 (optional): see the HTML version, where each question has a comment box.

### FE4. What does the weekend card C show when Formula E is at another venue?

In 2027, 7 of the 13 Formula E venues share a Thursday-to-Sunday window with an F1 weekend (12 of 21 races), and every time it is a different venue; the July 2027 weekend has three venues (F1 Austria, Formula E Shanghai, WEC São Paulo). So two cards are the normal case, not the exception (section 3).

- **Recommended:** One card per circuit in the Thursday-to-Sunday window: side by side on wide screens, stacked on phones. (sourced overlap (my arithmetic on the calendars); the layout is mine)
- One merged card with a venue heading for each block of sessions. (mine)

Your comment on FE4 (optional): see the HTML version, where each question has a comment box.

### FE5. Where do the Formula E track silhouettes come from?

F1DB (CC BY 4.0) has outlines for 9 of the 14 venues, but they are the F1 or historic layouts, and the Formula E layouts differ at Miami, Jeddah, Austin, Shanghai and Monaco. Commons has Formula E maps for 11 venues, but only Mexico City, Shanghai and Monaco are CC0 or public domain; the rest are CC BY-SA. Nothing exists yet for Austin, Brands Hatch and Zandvoort (section 4.3).

- **Recommended:** Own simple outlines per Formula E layout, drawn from the CC0 or public-domain Commons maps and OpenStreetMap roads; use F1DB only where the layout matches. (sourced licences; the effort and the plan are mine)
- Use the Commons CC BY-SA maps with a credit line on the About page (eight venues), and nothing for the others. (sourced licences; share-alike may bind the derived outline)
- Show no silhouette where the Formula E layout is not published yet. (mine)

Your comment on FE5 (optional): see the HTML version, where each question has a comment box.

### FE6. Do the Formula E corner and landmark picks go onto your corner review list?

One pick per venue: 5 are sourced as iconic or famous (Mexico City, Berlin, Monaco, Tokyo, Zandvoort), 7 as standouts, 2 are my picks only (Austin, Brands Hatch). The 2027 layouts of Berlin, Zandvoort, Madrid (Jarama) and Sanya are not confirmed (section 4.5).

- **Recommended:** Add all 14 venue picks (13 for 2027) to your corner review list, with the layout caveats marked. (sourced quotes per venue; two picks are mine)
- Add only the venues whose 2027 layout is published. (mine; a shorter list, grows as layouts appear)

Your comment on FE6 (optional): see the HTML version, where each question has a comment box.

### FE7. Which Formula E car is drawn?

Season 13 is the Gen4 car: 5540 mm long, 450 kW, all-wheel drive, with an F1-style rear wing. Seasons 11 and 12 used the shorter Gen3 Evo. Per RW.CARS.DESIGN the cars are drawings of the real cars, not Lego; the series colour goes on a generic body with no team livery, no sponsor and no logo (section 5.1).

- **Recommended:** Draw the Gen4 for season 13, and the Gen3 Evo only if you keep season 12 history (FE8). (sourced car facts; the drawing rule is mine)
- One generic Formula E car for every season. (mine; least art, less true to the history)

Your comment on FE7 (optional): see the HTML version, where each question has a comment box.

### FE8. Which Formula E seasons does the app hold?

Season 13 (2026-27) is 21 races at 13 venues. Season 12 (2025-26) is finished: 17 races at 11 venues, champion Pascal Wehrlein (Porsche). Section 6.3 puts the extra cost at one more season document and 17 result documents read only when opened.

- **Recommended:** Season 13 live; season 12 as finished history (final standings and race results, read once). (mine; costs under 1 percent of the free reads)
- Season 13 only. (mine; no Gen3 Evo art is needed)

Your comment on FE8 (optional): see the HTML version, where each question has a comment box.

### FE9. Which Formula E sessions send reminders?

Same Vercel Schedule as the other series. Formula E qualifying is one session (groups, then Duels). A double-header weekend can mean up to 8 reminders. Most Americas races are likely to end inside the suggested 22:00 to 07:00 quiet hours in Budapest (Mexico City ends about 23:00), so I suggest that a result push waits until 07:00 instead of being dropped (section 6.2).

- **Recommended:** Qualifying and each race get a 1-day and a 1-hour reminder, practice is off, and a result push inside quiet hours waits until 07:00. (mine; the quiet-hours finding is my arithmetic on one weekend)
- Races only (no qualifying reminders). (mine; fewer pushes)
- Every session, practice included. (mine; about double the pushes)

Your comment on FE9 (optional): see the HTML version, where each question has a comment box.

### FE10. How is the season labelled?

The official site calls 2026-27 the "2027 Season" (season 13). The data is keyed by 2027 either way; this is only what you see (section 1.1). **Decided:** you answered "2027" in the chat on 2 December 2026.

- **Recommended:** Show "2026-27 (season 13)" and key the data by 2027. (sourced naming; the label is mine)
- Show "2027", as the official site does. (sourced: fiaformulae.com)

Your comment on FE10 (optional): see the HTML version, where each question has a comment box.

Additional comments: the HTML version ends with one field for anything else; its button copies every answer and comment, labelled by question.
