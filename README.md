# Campus Lost & Found (MERN)

A web app for a college Lost & Found office. **Collectors** pick up items around campus and log them on their phone in a few taps. **Students** browse what has been found and claim their item by describing details only the owner would know. **Desk staff** compare each claim with hidden details, approve or reject it, check the student's college ID at handover, and keep a full register of every item.

**The problem:** today, found items are written in a paper register or posted in WhatsApp groups. Students don't know what has been handed in, posts get lost, anyone can claim anything, and there is no record of who took what.

![Student board](docs/screenshots/student-board.png)

---

## 1. Features

**Three roles, each with its own screens**

| Collector (phone) | Student (phone) | Desk staff (computer or phone) |
| --- | --- | --- |
| Log a found item: photo, tap *what* and *where*, tap a colour, save | Browse and search found items | Dashboard: counts and the claims queue |
| **Time and collector name saved automatically** | Claim an item with proof only the owner knows | Review a claim **side by side** with the hidden details |
| "Items I logged today" | Optional proof photo | Approve, or reject with a reason the student sees |
| Big tap targets, icons, very little typing | Follow the claim: Under review → Ready to collect → Collected | Handover: college ID check + roll number, then *Mark collected* |
| | Withdraw a pending claim | Register: every item, who collected it, who took it home; filters; CSV export |
| | | Edit details, add hidden details, dispose of items unclaimed for 60+ days |
| | | Create collector and desk staff accounts |

**Stopping false claims**
- The public board shows only a general name, area and **week**. The exact spot, time, brand and marks are **hidden** and never sent to students by the API.
- Photos of valuables (phone, ID card, keys, bag) are hidden from students by default.
- The claim form asks only for what the board does *not* show: exact place and time, brand and colour, marks or what's inside.
- The review screen flags "lost **after** it was found", which doesn't make sense.
- One claim per student per item (ever), and at most 3 open claims per student.
- Match boxes on the review screen start **empty**, so staff must compare each row.
- Approving one claim closes the others on the same item.
- Handover needs the ID-checked tick **and** a roll number matching the approved student.
- Every action is recorded in the item's history (who, what, when).

**English and Hindi.** Every screen has an **EN | हिं** switch, remembered per device.

**Photos.** Phone camera photos are shrunk in the browser (max 1600 px, JPEG) before upload, then checked on the server: JPG/PNG/WebP only, at most 2 MB.

## 2. Tech stack

| Layer | Technology |
| --- | --- |
| Database | MongoDB with Mongoose 9 |
| Backend | Node.js 20+, Express 5, express-validator, Multer (uploads), jsonwebtoken, bcryptjs, helmet, cors, morgan |
| Frontend | React 19, React Router 7, Axios, Vite, plain CSS (mobile-first) |
| Testing | Jest, Supertest, mongodb-memory-server |
| AI tooling | Code0 (CodeZero) VS Code extension |

## 3. Architecture

```
 Phone / computer browser                Express API (Node)                          MongoDB
┌─────────────────────────┐   JSON +    ┌──────────────────────────────────────┐   ┌─────────────┐
│ React (Vite)            │  multipart  │ route → requireAuth → requireRole    │   │ users       │
│  student / collector /  │ ──────────▶ │       → (Multer photo) → validators  │──▶│ items       │
│  desk pages             │   /api/...  │       → controller ──▶ services/rules│   │ claims      │
│  LanguageContext (EN/HI)│ ◀────────── │ errors → one errorHandler            │   └─────────────┘
│  AuthContext (JWT)      │  /uploads   │ uploads/ (photos on disk)            │
└─────────────────────────┘             └──────────────────────────────────────┘
```

- **`server/src/services/rules.js`** holds the business rules as plain functions (who can claim, the public view of an item, disposal, roll-number matching, CSV escaping). They have no database or Express code, so they are unit-tested directly.
- **Controllers** load data, call the rules, save, and record history.
- **The public view** is built by one function, `toPublicItem()`, and every student-facing response goes through it.

### Item and claim life cycle

```
Item:   available ──claim──▶ claim_pending ──approve──▶ ready_to_collect ──handover──▶ returned
            ▲                     │ (all claims rejected/withdrawn)
            └─────────────────────┘
        available ──(60+ days, no claims)──▶ disposed

Claim:  pending ──▶ approved ──▶ collected
           ├──▶ rejected (reason required)
           └──▶ cancelled (by the student)
```

### Data model

- **User**: name, email (unique), password (bcrypt, never returned), role (`student` | `collector` | `desk`), rollNumber (students; unique, stored in capitals)
- **Item**: *public*: category, title, area, colour, description, photoPath, photoPublic · *staff only*: foundAt, `hidden { exactSpot, brand, marks }` (`select: false`), collectedBy · *workflow*: status, approvedClaim, returnedTo `{ student, name, rollNumber, idChecked, at, by }`, disposal, history `[{ action, by, at, note }]`
- **Claim**: item, student, lostPlace, lostAt, brandColour, marks, photoPath, status, rejectReason, reviewedBy, reviewedAt, checks · unique index on `(item, student)`

### API

All routes need `Authorization: Bearer <token>` except register/login.

| Method | Endpoint | Who | What |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | anyone | Student sign-up (roll number required) |
| POST | `/api/auth/login` | anyone | Log in, any role |
| GET | `/api/auth/me` | any | Current user |
| GET | `/api/board?q=&category=&area=` | any | Public list (only public fields) |
| GET | `/api/board/:id` | any | One public item |
| POST | `/api/claims` | student | Claim (multipart, optional `photo`) |
| GET | `/api/claims/mine` | student | My claims and their status |
| DELETE | `/api/claims/:id` | student | Withdraw my pending claim |
| GET | `/api/claims?status=pending` | desk | Review queue |
| GET | `/api/claims/:id` | desk | Claim next to the item's hidden details |
| POST | `/api/claims/:id/approve` | desk | Approve (closes other claims) |
| POST | `/api/claims/:id/reject` | desk | Reject with a reason |
| POST | `/api/items` | collector, desk | Log an item (multipart, optional `photo`) |
| GET | `/api/items/mine` | collector, desk | Items I logged |
| GET | `/api/items?status=&area=&collector=&q=&from=&to=&page=` | desk | Register |
| GET | `/api/items/:id` | desk | Full record with claims and history |
| PATCH | `/api/items/:id` | desk | Edit details / hidden details / photo |
| POST | `/api/items/:id/dispose` | desk | Dispose (60+ days, no claims) |
| GET | `/api/items/handover?roll=` | desk | Items approved for a student |
| POST | `/api/items/:id/handover` | desk | Mark collected (`idChecked`, `rollNumber`) |
| GET | `/api/items/stats` | desk | Dashboard numbers |
| GET | `/api/items/export.csv` | desk | Register as CSV |
| GET / POST | `/api/users/staff` | desk | List / create staff accounts |

Errors always look like `{ success: false, message, details?: [{ field, message }] }`. Status codes: 400 validation, 401 not logged in, 403 wrong role, 404, 409 conflict (already claimed, too many claims, duplicate account), 413 too large.

## 4. Setup and installation

**You need:** Node.js 20+ and MongoDB (free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) cluster, or [MongoDB Community Server](https://www.mongodb.com/try/download/community) locally).

```bash
git clone https://github.com/Bitloopio/campus-lost-and-found.git
cd campus-lost-and-found

cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: set MONGO_URI and JWT_SECRET (32+ random characters)

cd ../client
npm install
```

| `server/.env` | Example | Purpose |
| --- | --- | --- |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/lostfound` | Database |
| `JWT_SECRET` | 32+ random characters | Signs login tokens. The server refuses to start if it is missing, the placeholder, or too short |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `PORT` | `5000` | API port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |

**First desk account for real use** (staff accounts can only be created by desk staff, so the first one is made from the command line):

```bash
cd server
npm run create-desk -- "Your Name" you@college.edu yourPassword
```

Log in with it, then add collectors and other desk staff from the **Staff** page. Students sign up themselves.

**Or demo data (optional, only fills an empty database):**

```bash
cd server
npm run seed
```

| Role | Email | Password |
| --- | --- | --- |
| Desk staff | `desk@campus.test` | `desk123` |
| Collector | `ramesh@campus.test` | `collect123` |
| Student | `rahul@campus.test` (roll 23CSE1042) | `student123` |
| Student | `ananya@campus.test` (roll 24BBA0217) | `student123` |

## 5. Running the application

```bash
# Terminal 1: API on http://localhost:5000
cd server
npm run dev

# Terminal 2: React app on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173. To try it on your phone on the same Wi-Fi, run `npx vite --host` in `client/` and open the "Network" address it prints.

## 6. Testing

```bash
cd server
npm run test:unit   # business rules only, no database (fast)
npm test            # unit + API tests (48 tests)
```

By default the API tests start a temporary in-memory MongoDB (the first run downloads it, about 100 MB). If that doesn't start on your machine, set `TEST_MONGO_URI` in `server/.env` to a separate database whose name ends in `_test` (e.g. `.../lostfound_test`); the tests refuse to run against any other name, and they empty it after each test.

**Unit tests** (`tests/unit/rules.test.js`): public view never contains hidden fields; week instead of exact date; hidden photos; claim limits; "lost before found"; roll-number matching; disposal after 60 days; status changes; CSV escaping.

**API tests** (`tests/api/`):
- auth: sign-up, roll number in capitals, duplicates, the same 401 for a wrong password and an unknown email, a student can't sign up as staff
- roles: students and collectors get 403 on desk routes
- logging: automatic time and collector, photo upload, non-image rejected, valuables hidden
- board: hidden details, exact time and collector are never sent
- the whole journey: claim → review → approve → handover (wrong roll and missing ID check refused) → history recorded
- claim rules: second claim, 4th open claim, required answers, reject needs a reason, withdraw only your own
- register, CSV export (including the name, roll number and ID check after a handover), disposal rules, invalid and unknown ids

**Manual testing checklist:**
- [ ] Each role lands on its own home screen; other roles' URLs redirect away
- [ ] Collector logs an item with a phone photo; time and name appear automatically
- [ ] Student can't see brand, exact spot or the collector; valuables show "Photo hidden"
- [ ] Claim → desk review (boxes empty) → approve → student sees "Ready to collect"
- [ ] Handover refused without the ID tick or with a wrong roll number
- [ ] Reject needs a reason; the student sees it; the item is back on the board
- [ ] Register filters, CSV export, item edit, disposal
- [ ] EN / हिं switch on every screen

## 7. Screenshots

| Student: board | Student: claim | Student: my claims |
| --- | --- | --- |
| ![](docs/screenshots/student-board.png) | ![](docs/screenshots/student-claim.png) | ![](docs/screenshots/student-my-claims-after.png) |

| Collector: home | Collector: quick log | Board in Hindi |
| --- | --- | --- |
| ![](docs/screenshots/collector-home.png) | ![](docs/screenshots/collector-quick-log.png) | ![](docs/screenshots/student-board-hindi.png) |

| Desk: dashboard | Desk: review a claim |
| --- | --- |
| ![](docs/screenshots/desk-dashboard.png) | ![](docs/screenshots/desk-review-claim.png) |

| Desk: register | Desk: item record | Desk: handover (phone) |
| --- | --- | --- |
| ![](docs/screenshots/desk-register.png) | ![](docs/screenshots/desk-item-record.png) | ![](docs/screenshots/desk-handover-phone.png) |

_The item pictures in the screenshots are simple sample drawings._

## 8. AI development experience: Code0

Some honest background first: I come from Python and AI/ML, and this is the first MERN app I've built.

The idea and the workflow are mine. I've seen how our college's Lost & Found works: a register, a few WhatsApp groups, and no real way to check whether the person claiming something actually owns it. That's where the three roles came from. The details that only the office can see, the collector screen where the time and name fill in by themselves (the people collecting items aren't always comfortable reading and typing), the Hindi switch, and the ID check at handover all came out of thinking about how it works in real life.

For the code, I used an AI assistant (Claude) a lot to get the first version written. After that I spent most of my time running it against MongoDB Atlas, using it as each role, and fixing what felt wrong:
- a "Photo hidden for valuables" label that also showed up on earphones
- a Reject button that stayed greyed out with no hint why (it needs a reason first)
- the handover record not actually keeping the student's name or the ID check
- no way to create the first desk account on a fresh database, so I added `npm run create-desk`

Then I used **Code0 (CodeZero)** in VS Code, with Claude as the provider, for the three tasks below. I kept it in **"asks first"** mode, so it couldn't change anything until I approved it. I tried the main Code-Zero agent, the **Security Reviewer** and the **Test Writer**, along with the **Tasks** panel.

What I liked: its file and line references were right when I checked them, and it stopped to ask me when there was a real decision to make. It wasn't always right, though. It had a couple of small mistakes in the architecture summary, its first check of a fix was fooled by my own `.env` file, and a test it wrote expected the CSV without quotes. My main takeaway is that AI output is a first draft, and I only trusted a change after the whole test suite passed (48 tests now) and, for the new test, after I'd broken the code on purpose to see it fail.

## 9. Code0 activities

### Task 1: Understanding how a request flows through the app

**What I asked:** how the React side, routes, middleware, validators, controllers and models connect, and which files an "approve claim" click goes through.

**How it helped:** it walked the whole path with file and line numbers: `ClaimReviewPage.approve()` → `claimsApi.approve` → `POST /api/claims/:id/approve` → `requireAuth` → `requireRole('desk')` → `approveRules` → `validate` → `approveClaim` → the Claim and Item models, with `errorHandler` catching anything that fails.

**What I checked myself:** I opened each file and the line numbers matched (e.g. `claim.routes.js:20`, `claim.controller.js:130`, the `updateMany` that rejects the other claims on the same item). I also noticed two things it got slightly wrong:
- It said controllers are the only place that touches the database, but `middleware/auth.js` also looks up the user on every request.
- It called the service functions "typed", but it's plain JavaScript.

**Result:** this became my map for understanding the code, and I can now explain the flow without looking.

### Task 2: Security review (and one real fix)

**What I asked:** the Security Reviewer to list the top 3 problems in the login and upload code, without changing anything.

**What it found:**
1. `config/env.js` quietly used a hard-coded JWT secret whenever `NODE_ENV` wasn't `production`. Since the repo is public, someone could forge a login token, even a desk one, on any server started without that setting. I honestly hadn't thought about this.
2. No rate limiting on login or register.
3. Uploads are trusted based on the file type the browser sends.

**What I checked and decided:** I confirmed all three in the code and asked Code0 to fix the first one: the server should refuse to start without a real secret of 32+ characters. Before editing, it pointed out that the tests used an 11-character secret and asked what I wanted. I picked making the test secret longer instead of relaxing the rule for tests. Its first check of the fix gave odd results because `dotenv` kept reloading the secret from my `.env`; it noticed and re-ran it from a folder without one. I also tested it myself by commenting out `JWT_SECRET` in `.env`, and the server stopped with a clear message.

**Result:** fixed and pushed, all tests passing. Issues 2 and 3 are in *Known limitations* for now.

### Task 3: A test for the CSV export, which caught a real bug

**What I asked:** the Test Writer (through a plan in the Tasks panel) to add a test that goes through log → claim → approve → handover → CSV export and checks the new "Returned to (name)" and "ID checked" columns.

**What happened:** the new test failed, and the reason was a real bug. The `returnedTo` part of the Item model had no `name` field, so Mongoose was silently dropping the student's name at handover. I'd missed it because the Register page falls back to the student's account name, so it looked fine on screen. The CSV has no fallback, so the column was just blank.

**What I checked myself:**
- I chose to fix the model, not loosen the test, and added `name: String` myself.
- It still failed. Reading the output, the problem was now in the AI's test: it looked for `,yes,`, but our export wraps every cell in quotes (`,"yes",`) so commas in the data can't break the columns. I fixed that line.
- To be sure the test actually checks something, I changed `'yes'` to `'no'` in the export code, watched the test fail, and put it back.

**Result:** 48 tests passing, the name is really saved now, and there's a test that will catch it if it breaks again.

_Code0's plan record for this task is in `.code0/tasks/`._

## Known limitations

- **No rate limiting** on login or register (found in the Code0 security review). The fix would be `express-rate-limit` on the auth routes, plus a temporary lock after repeated failed logins.
- **Uploads are checked by the type the browser reports, not by the file's real contents** (found in the Code0 security review). Helmet's `nosniff` header stops a disguised file from running in the browser. A stronger fix is to check the file's first bytes (for example with the `file-type` package) and delete anything that isn't really a JPG, PNG or WebP.
- **Short passwords are allowed** (6 characters minimum). Common passwords should be rejected.
- **A public photo can give away a hidden detail.** If a brand name is visible in the photo (as on one earphone case during my testing), a fake claimer can read it off the board. Collectors are told to shoot from an angle that hides names, but nothing enforces it.
- **The tests run against a `_test` database on the same Atlas cluster** as the app's data, because the in-memory MongoDB server did not start on my Windows machine. A safety check refuses to run unless the database name ends with `_test`, but a separate cluster would be safer.
- **Photos are stored on the server's disk.** Free hosting can wipe them on restart; cloud storage (Cloudinary or S3) is the fix. Photo links are random and can't be guessed, but they aren't behind a login.
- **Some messages from the server are in English only.** The app's own text is translated.
- **No notifications.** Students check "My claims" to see changes.
- **Weeks are calculated in UTC**, so an item found late on Sunday night (IST) may show in the next week.
- **One claim per student per item, ever.** A student who withdraws a claim can't claim the same item again.
- **No password reset**, and the login token is kept in `localStorage`.

## Future work

- "Report lost" for students, matched against new items
- A side-by-side view when two students claim the same item
- SMS/email/WhatsApp when a claim is approved
- Voice notes for collectors who find typing hard
- Photo-based matching (image similarity) between lost reports and found items
- More languages (only one translation file each)