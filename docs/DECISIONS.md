# Product and engineering decisions

Why Kindring works the way it does. Each choice favours a start with `docker compose up`, no keys, no native build tools, and a clear line between reminding and medical advice.

## Safety

### 1. Nothing is "taken" without a yes
- **Decision:** A reply of "I took it", or key `1`, only starts the read-back. The dose is logged after a second, clear yes or another press of `1`. `clearYes()` in `server/intents.js` is the last gate: every word of the reply must be known, so "对不起" (sorry), "吃了吧" (probably) and "creo que sí" (I think so) never log a dose.
- **Checks:** `tests/clear-yes.test.js`, `tests/no-taken-without-yes.test.js`, `tests/confirm-flow.test.js`.

### 2. Problems outrank "taken"
- **Decision:** When a reply holds two meanings, the more important one wins: feeling unwell, then a double dose, come before everything else. "I took it but I feel dizzy" raises an Urgent flag and logs nothing.
- **Trade-off:** "Two tablets" is read as a double dose even when two is the prescribed dose. That is a false alarm to the nurse, never a false "taken".

### 3. Reply matching differs by script
- **Decision:** Latin-script keywords match whole words, with or without accents where that is safe. Chinese and Korean match inside the text.
- **Checks:** `tests/intents.*.test.js`, `tests/accuracy/phrases.js`.

### 4. The AI model is optional and never decides "taken"
- **Decision:** Rules read every reply first. With a key set, a model may label a long or unclear reply, within 2.5 seconds on a live call (`LLM_LIVE_BUDGET_MS`). It can never log a dose.
- **Checks:** `tests/model-reading.test.js`.

### 5. Health feedback states facts only
- **Decision:** Device readings are compared with the range a doctor sets. A reading outside it becomes a "Reading to review" flag for the nurse. No line gives advice.

## Languages

### 6. Six languages for Southern California
- **Decision:** English, Spanish, Mandarin, Vietnamese, Korean and Tagalog, on Pacific time (`America/Los_Angeles`) with daylight saving, and 911 for emergencies. Chinese is Mandarin only.
- **Open:** No native speaker has reviewed any language, and no real phone call has been made in these languages yet. `docs/LANGUAGE_REVIEW.md` (made by `npm run review-sheet`) is the sheet for reviewers.
- **Checks:** `tests/time-zone.test.js`, `tests/lang-files.test.js`.

### 7. Pick a language, or just speak
- **Decision:** A language is found from its name, then from the script, then from reply words. A call moves to the new language at once. The patient's own record changes only when they name the language or answer in it a second time.
- **Trade-off:** English words mixed into another language are normal, so they never move a call.
- **Checks:** `tests/langdetect.test.js`, `tests/english-mix.test.js`.

### 8. Every spoken line lives in one file
- **Decision:** `server/script/dose-call.js` holds every line in every language. Without a matching voice or recorded clip, the line is still shown on screen in the patient's language and in English.

## The call

### 9. One ring, like a real phone call
- **Decision:** No answer or a decline misses the dose and tells the care team. Two missed doses in a row raise Not reachable.
- **Trade-off:** Missing the call by a minute counts as a missed dose, and a nurse follows up.
- **Checks:** `tests/flow.test.js`.

### 10. "Call me later" is kept
- **Decision:** The patient can ask for a call back in minutes or at a time of day, up to three times a dose. The call back rings by itself while a Kindring page is open, because the hosted app has no process that runs all the time.
- **Checks:** `tests/real-time.test.js`, `tests/time-said.test.js`.

### 11. Real clock by default, demo clock on request
- **Decision:** The clock is the time now in Southern California. `CLOCK_MODE=simulated` starts at 8:55 am and moves only with the calls. The tests use it so every run is the same. **Next slot** rings the next dose at once in both modes.

### 12. A weekly tablet count
- **Decision:** About once a week, after a dose is logged, the call asks how many tablets are left. If the count does not fit the log, the nurse gets a flag with the numbers. The wording is "may have been missed", never "you missed", because counts are often wrong. A count never changes a logged dose.
- **Checks:** `tests/tablet-count.test.js`, `tests/tablet-count-api.test.js`.

### 13. "Stop calls" is a flag, not a dead end
- **Decision:** Saying stop, or pressing `9`, cancels future calls and flags the care team under Stopped early, right below Urgent.

### 14. A reply never needs a microphone
- **Decision:** Every call screen also takes typed replies, sample phrases and keys. They all go through the same call engine as speech.

## Screens

### 15. Plain ES modules, no build step
- **Decision:** The home page, tour, mobile app prototype and five role screens share one set of design tokens and `ct-` components. See `docs/DESIGN.md`.

### 16. The read-back is impossible to misread
- **Decision:** The dose chip stays marigold ("Waiting for your yes") until the dose is logged. Only then does it turn green with a check mark and a soft chime.

### 17. Family sees a record only when sharing is on
- **Decision:** The server refuses the family view when **Share with family** is off. The sample data has both cases: Rosa Hernandez and Grace Kim share, Minh Nguyen does not.

### 18. The sample data notice is in the footer and the hero
- **Decision:** "Sample data. Not medical advice." is in the footer of every page and under the home hero buttons. `npm run check` looks for it on every HTML page.

### 19. Real Bluetooth for medical devices, samples for watches
- **Decision:** Blood pressure monitors, glucose meters and heart rate straps that use the standard Bluetooth health services pair in Chrome. Watches and rings share data through a phone's health app, so the prototype shows clearly labelled samples instead.

### 20. Fonts are self-hosted
- **Decision:** Noto Sans and Newsreader are copied from npm packages into `public/fonts`, so the app looks the same offline. Chinese and Korean use the device's own fonts, because bundling them would add many megabytes.

## Running it

### 21. A JSON file instead of a database
- **Decision:** `server/store.js` writes `data/db.json` to a temporary file and renames it, so a crash never leaves half a file. A native database module would break the pure JavaScript rule. A hosted copy can use a shared store instead.

### 22. Docker works on a fresh clone
- **Decision:** The image runs as the unprivileged `node` user, checks its health with Node's own `fetch`, and starts even when `public/` is read-only. `docker-compose.yml` gives every optional variable an empty default, so no `.env` is needed on any Compose version.

### 23. Functions run next to the store and Twilio
- **Decision:** `vercel.json` pins the functions to `iad1`. Each call turn makes several trips to the shared store, so being near the store matters more than being near the patient.

### 24. Phone numbers are a host setting
- **Decision:** `DESK_PHONE` and `DEMO_CALL_TO` are set on the host, never in the code. Real calls ring only `DEMO_CALL_TO`, never a sample patient's number.

### 25. Pass or fail before every push
- **Decision:** `npm test`, `npm run check` and `npm run smoke` must pass. CI runs them again and then starts the app with Docker.
