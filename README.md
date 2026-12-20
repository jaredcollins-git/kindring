# Kindring

**Just answer the call. Every dose, confirmed.**

Voice-first hospital after-care prototype for Southern California: patients sent home with medicines get a call at each dose time in their own language (English, Spanish, Mandarin, Vietnamese, Korean or Tagalog, picked or detected from their voice), answer by voice or keypad, and confirm a read-back before any dose is logged. It works on every device: flip phones, smartphones, tablets, laptops and desktops.

**Live demo:** https://kindring-zu79kc.vercel.app

**One-command run:** `docker compose up --build`, then open `http://localhost:3000` (needs no `.env` file and no API keys).

> Sample data. Not medical advice. Not a medical device or emergency service. In an emergency call 911.

## Hackathon

Made for Tech for Good: Smarter Communities 2026, a Tech for Good California hackathon, December 19 to 20, 2026.

**Track: Product for Impact** (from community needs to products).

- **The community need:** many people in Southern California go home from the hospital with instructions in a language they do not read well.
- **The product:** a working MVP that needs no app, no smartphone and no English. The patient just answers a phone call.
- **The path to real use:** a nurse verifies first, nothing is logged without the patient's yes, and health questions go to a person. Native speaker review, a legal review and test calls on real phones come next.

## The problem

People leave the hospital with several days of medicine and English instructions, then recover at home, often in a household that speaks another language.
Some miss doses, some feel dizzy and stay quiet until the next visit, and some stop antibiotics early the day they feel fine.
App reminders do not reach people on a flip phone or across a language gap, and nurses have no time to call every discharged patient after every meal.

## Screenshots

| Home | Hospital desk |
|---|---|
| ![Home: the hero call and live Care cards](docs/screenshots/home.jpg) | ![Hospital desk: register a patient and dictate the prescription](docs/screenshots/hospital-desk.jpg) |
| **Nurse board** | **Patient phone** |
| ![Nurse board: measures, flags and verification](docs/screenshots/nurse-board.jpg) | ![Patient phone: a dose call waiting for the read-back yes](docs/screenshots/patient-phone.jpg) |
| **Family** | **Doctor** |
| ![Family view: the week in the patient's own words](docs/screenshots/family.jpg) | ![Doctor: course completion, vitals and the patient's words](docs/screenshots/doctor.jpg) |

<img src="docs/screenshots/patient-phone-360.jpg" alt="A dose call in Spanish on a narrow phone screen" width="240">

## Quick start

1. Run with Docker Compose (no `.env` file and no API keys required):

```bash
docker compose up --build
```

2. Open **http://localhost:3000** in **Google Chrome** and **allow microphone access** when prompted.
   - Chrome is recommended because live voice dictation and spoken patient replies use the browser Web Speech API (`webkitSpeechRecognition`).
   - Every call screen also has a typed reply box, tappable sample phrases in each language, and keypad buttons (`1`, `2`, `3`, `9`), so the full flow works even without a microphone.

### Local run without Docker (Node 20+)

```bash
npm ci
npm start        # http://localhost:3000
npm run dev      # watch mode
npm test         # unit, acceptance and HTTP API tests
npm run check    # syntax, pure-JS deps, env vars, secrets, dashes, design tokens, line count and tests
```

## Product website, interactive tour, mobile app, and role screens

Open `http://localhost:3000` to explore both the public product website and the live clinical application (every screen shares the same live state and polls every 2 seconds):

### Product views (top bar)
- **Overview (`#home`):** Editorial product landing page with an interactive hero phone call demonstrating the pending-to-confirmed dose chip (`ct-dose-chip`), Care cards for Nurse, Doctor, and Family, a 4-step scroll story per role, an interactive 6-language circle, and FAQ.
- **Features menu:** Quick dropdown linking all five clinical role screens (**Hospital desk**, **Nurse board**, **Patient phone**, **Family**, **Doctor**) and **Health devices**.
- **Tour (`#tour`):** Three-track interactive walkthrough (**For patients and families**, **For doctors and nurses**, and **How it works overall**) with live spoken-phrase, read-back dose chip, and prescription-dictation testers.
- **Mobile app (`#mobile`):** Dual-persona mobile application prototype (**Patient & family app** and **Doctor & nurse app**) covering **1. Onboarding tour**, **2. Sample OTP / staff PIN login**, **3. First-time setup**, and **4. Live 4-tab mobile workspace** wired to `/api/*`.

### Five clinical role screens (under Features)

1. **Hospital desk (`#desk`):** Register a patient, pick call language and phone type, add family contact and sharing preference, dictate or type the prescription, and record the two required patient consent checks before sending for verification.
2. **Nurse board (`#nurse`):** Verify new prescriptions (unverified patients never get slots), work through open flags sorted `Urgent > Stopped early > Not reachable > Missed` with live waiting time (`Waiting X min/h`) and one-tap `tel:` call links, close flags with **Called back**, inspect live safety measures (including **Doses logged without a yes: Must be 0**), review misheard phrases, toggle family sharing, or **Reset sample data**.
3. **Patient phone (`#phone`):** Keypad-phone simulator with **Answer**, **Decline**, keys **1** (Taken), **2** (Later), **3** (Nurse), and **9** (Stop calls, also bound to physical keyboard keys `1`, `2`, `3`, `9`), mic level meter, live transcript, `"Heard: {words} -> {intent}"`, the read-back confirmation chip (`Waiting for your yes` -> `Taken` with drawn checkmark and soft chime), and **Next slot** to ring the next dose now. The clock is the time now in Southern California (set `CLOCK_MODE=simulated` for the old 8:55 am demo clock); a patient who says "call me in 5 minutes" is called back by itself at that time while any Kindring page is open.
4. **Family (`#family`):** Top-of-page today headline (`"{Name}'s doses today: {confirmed} of {due} confirmed, last at {h:mm am/pm} PT."`), **Print or save this week** button (`@media print`), read-only 7-day dose record, and weekly summary built from the patient's own spoken words, visible only when **Share with family** is enabled on the patient record.
5. **Doctor (`#doctor`):** Course completion table sorted by clinical need (stopped early first, then lowest confirmed share) with the patient's latest spoken quote inline, **Print or save this week** button, devices and vitals with customizable alert ranges, and flags with the patient's exact words quoted for the next clinical review.

## Health devices

Open **Devices** in the top bar.

- **Blood pressure monitors, glucose meters, heart rate straps:** press **Pair** in Chrome on a computer or Android phone. Any device that follows the standard Bluetooth health services works. Readings arrive when the device takes one.
- **Apple Watch, Android smartwatches, smart rings:** these share steps, calories, heart rate and sleep through Apple Health or Health Connect on the phone, which needs the Kindring phone app. In this prototype, **Add sample** shows how the data looks.
- **Say or type a reading:** "BP 130 over 85", "sugar 145 after food", "fasting sugar 110".
- The doctor sets alert ranges on the **Doctor** screen. A reading outside them goes to the **Nurse board** as "Reading to review". Feedback states facts only, never advice.

## Demo steps (4 acceptance walkthroughs)

Click **Reset sample data** on the **Nurse board** at any time to restore the three sample patients (`Rosa Hernandez`, `Minh Nguyen`, `Grace Kim`), with the clock at the time now in Southern California (or `8:55 am` with `CLOCK_MODE=simulated`).

### 1. Hospital desk dictation, consent and nurse verification
1. Open **Hospital desk**. Fill **Full name** (`Luz Santos`), **Age** (`68`), **Call language** (`Tagalog`), and **Phone type** (`Keypad phone`).
2. In **Prescription -> Dictate**, click **Dictate** (or type) `"Cefuroxime 500 mg, after breakfast and dinner, 10 days"` and click **Fill form**. Medicine, dose, meal slots and days fill by rules.
3. Tick both **Consent** checkboxes, enter **Recorded by** (`Nurse Elena`), and click **Save and send for verification**. The patient cannot be called yet.
4. Switch to **Nurse board** and click **Verify** next to `Luz Santos`. Twenty dose slots are generated.

### 2. Spanish dose confirmation with read-back (Rosa Hernandez)
1. Open **Patient phone** and select **Rosa Hernandez** (67, Spanish, keypad phone, Amoxicillin-Clavulanate 500 mg, day 3 of 14).
2. Click **Next slot**, then **Answer**. Kindring greets Rosa in Spanish, checks who is speaking and asks for a minute.
3. Say or type `sí`, `sí, dígame`, then `ya me la tomé`. The dose is **not** logged yet: Kindring asks if it was the white oval pill from the bottle marked Amoxicillin-Clavulanate 500.
4. Say `sí` (or press `1`). Only now is the dose logged. **Family** shows the dose and her exact words.

### 3. Later, unwell, and stopped early (Minh Nguyen, Grace Kim)
1. Select **Minh Nguyen** (58, Vietnamese, Atorvastatin 20 mg at bedtime, day 15 of 60). Answer, get to the dose question, and say `gọi lại sau 20 phút`. The call moves by 20 minutes.
2. Click **Next slot** and **Answer** again. At the dose question say `uống rồi, nhưng tôi thấy chóng mặt` (took it, but I feel dizzy). Feeling unwell wins: nothing is logged as taken, and an **Urgent** flag with the exact words goes to the top of the **Nurse board**.
3. Switch to **Family** and select **Minh Nguyen**: the record is hidden because **Share with family** is off.
4. Select **Grace Kim** (day 5 of 10) and answer with `I feel fine, I have stopped`. Kindring asks why, saves the reason word for word, and raises a **Stopped early** flag.

### 4. Unclear reply, keypad fallback, and nurse callback
1. Start a call and send two unclear replies (type `hmm` twice, or stay silent for 8 seconds). Both are saved under **Misheard replies**, and the call switches to keys: `1` taken, `2` later, `3` nurse, `9` stop calls.
2. Press `3` to ask for a nurse, or `1` to go on. Key `1` still needs its own yes before anything is logged.
3. Open **Nurse board**: **Doses logged without a yes** is still `0`.

## Architecture and data chain

```text
Patient -> Prescription -> DoseSlot -> Call -> DoseLog -> Flags / Reports
```

- **Patient:** demographics, language code, phone type (`keypad` or `smart`), family contact, `shareWithFamily`, recorded consent, `verified`, `callsStopped`.
- **Prescription:** medicine, dose, meal slots (`breakfast`, `lunch`, `dinner`, `night`), `days`, `verified`.
- **DoseSlot:** generated only when a nurse verifies a prescription; tracks `due`, `status` (`pending`, `calling`, `postponed`, `taken`, `missed`, `flagged`, `stopped`, `cancelled`), and `postpones` (max 3).
- **Call:** server-owned state machine (`ask -> confirm | takeNow | callbackWhen | reason | keypad -> ended`) with one ring (no answer or a decline misses the dose and tells the care team) and full bilingual transcript. Two missed slots in a row raise a `notReachable` flag with family contact details.
- **DoseLog:** created only after a spoken `yes` or pressed `1` at the `confirm` read-back stage.
- **Flags & Reports:** sorted `urgent > stoppedEarly > notReachable > missed`; powers Nurse board measures, Family 7-day summary, and Doctor completion table.

### Key endpoints

| Method & path | Purpose |
|---|---|
| `GET /healthz` | Health check (`{"ok":true}`) |
| `GET /api/patients`, `POST /api/patients`, `PATCH /api/patients/:id` | List, register (with consent) and update family sharing |
| `GET /api/prescriptions`, `POST /api/prescriptions`, `POST /api/parse-rx` | Prescriptions and rule-based dictation parser |
| `POST /api/verify/:id` | Nurse verification and `DoseSlot` generation |
| `GET /api/slots`, `POST /api/slots/next` | Dose slots, and ring the next dose now |
| `GET /api/calls`, `POST /api/calls/:id/answer`, `decline`, `reply`, `key` | Call state machine turns |
| `GET /api/flags`, `POST /api/flags/:id/close` | Sorted care-team flags and nurse callback closure |
| `GET /api/report/:patientId`, `GET /api/measures`, `GET /api/misheard` | Family/Doctor reports, KPI tiles, and unclear reply log |
| `POST /api/reset` | Restore seeded sample data in `data/db.json` |

## Languages and review status

Reply keywords, number words and the app's wording live in `server/lang/*.json`. Every spoken line, in all six languages, is in `server/script/dose-call.js`. To add a language, follow `.claude/skills/add-language/SKILL.md`.

**Choose or just speak.** `server/langdetect.js` finds the language from its name ("Spanish please"), from the script of the reply, or from reply words. If a patient answers in another language, the rest of the call switches to it and Kindring remembers it. English words mixed into another language never switch a call.

| Code | Language | Twilio hears with | Twilio speaks with | Native speaker review |
|---|---|---|---|---|
| `en` | English | Deepgram nova-3 `multi` | `en-US` | pending |
| `es` | Spanish (Español) | Deepgram nova-3 `multi` | `es-US` | pending |
| `zh` | Mandarin (中文) | Deepgram nova-3 `zh-CN` | `cmn-CN` | pending |
| `vi` | Vietnamese (Tiếng Việt) | Deepgram nova-3 `vi` | `vi-VN` | pending |
| `ko` | Korean (한국어) | Deepgram nova-3 `ko` | `ko-KR` | pending |
| `tl` | Tagalog | Deepgram nova-3 `tl` | `fil-PH` | pending |

**A native speaker must check every line before a real patient hears it.** The wording was written by the team and has not been reviewed. Cantonese is not covered: Chinese calls are spoken in Mandarin, with Simplified text on screen. Replies are understood in Simplified and Traditional characters.

Intent priority order (first match wins, low confidence `< 0.5` or 8s silence is always `unclear`, never `taken`):
`unwell > doubleDose > optOut > wrongPerson > wantPerson > someoneElse > stopped > notEaten > later > question > unsure > notTaken > taken > no > yes`.

## Environment variables (all optional)

Kindring starts and runs the full demo flow with **no `.env` file and no API keys**. Copy `.env.example` to `.env` only if you want to test an optional adapter; without keys, optional actions return `"key not set"`.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Directory for `db.json` |
| `VOICE_MODE` | `simulated` | `simulated` (on-screen phone as before), `browser` (live voice in Chrome, opened with `?voice=browser`) or `phone` (real calls through Twilio, plus live voice in the browser) |
| `TWILIO_ACCOUNT_SID` | unset | Optional Twilio account SID for placing a real phone call |
| `TWILIO_AUTH_TOKEN` | unset | Optional Twilio auth token |
| `TWILIO_FROM` | unset | Optional Twilio caller number |
| `DEMO_CALL_TO` | unset | The phone a real call rings, for example your own verified number. Sample patients are never dialled |
| `DESK_PHONE` | unset | Phone number every patient gets by default (the desk fills it in; Reset gives it to the sample patients). Set it in the host's settings, never in the code |
| `GOOGLE_SITE_VERIFICATION` | unset | Google Search Console HTML tag token. When set, the pages carry the verification meta tag |
| `PUBLIC_URL` | unset | Public HTTPS URL of this server for Twilio speech/DTMF webhooks |
| `LLM_API_KEY` | unset | Optional API key to suggest an intent label on the Nurse board Misheard list |
| `LLM_MODEL` | `claude-haiku-5-5` | Model name used by the optional misheard-intent helper |
| `LLM_API_URL` | `https://api.anthropic.com/v1/messages` | Endpoint for the optional misheard-intent helper |

## Limits

- **Prototype on sample data only:** Do not enter real patient data. All state lives in local `data/db.json` and resets from the Nurse board.
- **No medical advice or emergency monitoring:** Kindring never diagnoses, recommends, or alters doses. Health concerns raise a nurse flag; in an emergency call `911`.
- **Browser speech support:** Live microphone recognition uses `webkitSpeechRecognition` in Google Chrome over `localhost` or `HTTPS`. Other browsers fall back to typed replies, sample chips, and keypad keys.
- **Voice output fallback:** Uses browser `speechSynthesis` when a matching voice is installed on the OS, then `public/audio/{lang}/{lineId}.mp3` (if recorded), and always displays the spoken line on screen.
- **Real phone calls:** Require `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `DEMO_CALL_TO`, and a reachable `PUBLIC_URL`.

## Documentation

- Design system: `docs/DESIGN.md`
- Legal open questions: `docs/LEGAL_NOTES.md`
- Implementation decisions: `docs/DECISIONS.md`
- Wording of every call line, for native speakers: `docs/LANGUAGE_REVIEW.md`
- Prototype notices (also linked in the app footer): `/terms.html`, `/privacy.html`, `/disclaimer.html`, `/voice-data.html`
