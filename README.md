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
- **Item**: *public*: category, title, area, colour, description, photoPath, photoPublic · *staff only*: foundAt, `hidden { exactSpot, brand, marks }` (`select: false`), collectedBy · *workflow*: status, approvedClaim, returnedTo `{ student, rollNumber, at, by }`, disposal, history `[{ action, by, at, note }]`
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
git clone https://github.com/<your-username>/campus-lost-and-found.git
cd campus-lost-and-found

cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit .env: set MONGO_URI and JWT_SECRET

cd ../client
npm install
```

| `server/.env` | Example | Purpose |
| --- | --- | --- |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/lostfound` | Database |
| `JWT_SECRET` | a long random string | Signs login tokens |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `PORT` | `5000` | API port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |

**Demo data (optional, only fills an empty database):**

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
npm test            # unit + API tests against a temporary in-memory MongoDB
```

The first `npm test` downloads a MongoDB binary (about 100 MB), so give it a minute.

**Unit tests** (`tests/unit/rules.test.js`): public view never contains hidden fields; week instead of exact date; hidden photos; claim limits; "lost before found"; roll-number matching; disposal after 60 days; status changes; CSV escaping.

**API tests** (`tests/api/`):
- auth: sign-up, roll number in capitals, duplicates, the same 401 for a wrong password and an unknown email, a student can't sign up as staff
- roles: students and collectors get 403 on desk routes
- logging: automatic time and collector, photo upload, non-image rejected, valuables hidden
- board: hidden details, exact time and collector are never sent
- the whole journey: claim → review → approve → handover (wrong roll and missing ID check refused) → history recorded
- claim rules: second claim, 4th open claim, required answers, reject needs a reason, withdraw only your own
- register, CSV export, disposal rules, invalid and unknown ids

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

_The item pictures in the screenshots are simple sample drawings._ Demo video: _(add link)_

## 8. AI development experience: Code0

<!-- Fill in with what you ACTUALLY did. See CODE0_TASKS.md. -->

I used the **Code0 (CodeZero)** VS Code extension with _(provider/model)_. _(2–3 sentences: where it helped, where you had to correct it.)_

## 9. Code0 activities

| # | Task | How Code0 helped | What I verified myself | Outcome |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

## Known limitations

- **Photos are on the server's disk.** Free hosting (e.g. Render) can wipe them on restart; cloud storage (Cloudinary/S3) is the fix. Photo URLs are random and unguessable but not behind a login, so a hidden photo's link would still open if someone had it.
- **No rate limiting** on login or claims yet.
- **Server messages are in English.** The app's own text is translated, but some validation messages that come from the API are not.
- **No notifications.** Students check "My claims" to see changes.
- **Weeks are calculated in UTC**, so an item found late on Sunday night (IST) may show in the next week.
- **One claim per student per item, ever.** A student who withdraws a claim cannot claim the same item again.
- **No password reset**, and the JWT is kept in `localStorage`.

## Future work

- "Report lost" for students, matched against new items
- A side-by-side view when two students claim the same item
- SMS/email/WhatsApp when a claim is approved
- Voice notes for collectors who find typing hard
- Photo-based matching (image similarity) between lost reports and found items
- More languages (only one translation file each)

## License

MIT
