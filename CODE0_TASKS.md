# Code0 activities: plan and log

> Working notes for the Frigga assessment. Do these yourself in Code0, then copy what really happened
> into sections 8–9 of the README. Delete this file before submitting, or keep it as a dev log.

Frigga wants 3–5 activities, each with **how Code0 helped → what you verified yourself → the outcome**.
Each task below is real, unfinished work in this repo, so your write-up will be true.

**Set up first:** install CodeZero → `CodeZero: Sign In` → connect OpenRouter → sidebar **Files → +** →
add this folder → wait for indexing. Commit after each activity with a clear message.

---

## 1. First real test run + fixing what breaks (Chat / Bug Hunter): do this first
The API tests in `server/tests/api/` have **never been run against a real database** (MongoDB couldn't be
downloaded where the code was written). Run them:

```bash
cd server && npm test
```

- If everything passes: still ask Code0's **Test Writer** to review `tests/api/workflow.test.js` for missing cases (e.g. a desk user editing an item that was already returned), and add one or two.
- If something fails: paste the failure into Code0 Chat, let it explain the cause, and fix it.
- **Verify:** re-run the tests, and read the fix line by line. Can you explain why it failed?
- **Write-up example:** "Ran the API suite for the first time; N tests failed because …; Code0 traced it to …; I changed …; now X/X pass."

## 2. Understand the claim flow (Chat + Functions / Code Graph)
Ask: *"Trace what happens when desk staff click 'Approve: ready to collect', from ClaimReviewPage.jsx to MongoDB."*
Open **Functions** on `approveClaim` and the **Graph** on `claim.controller.js`.
- **Verify:** follow it yourself: `ClaimReviewPage.approve` → `claimsApi.approve` → `claim.routes.js` (requireAuth → requireRole('desk') → approveRules → validate) → `approveClaim` → other pending claims rejected → item `ready_to_collect` → history entry.
- **Outcome:** you can draw this on a whiteboard in the interview. That covers the 5% "independent understanding" score.

## 3. Security review (Security Reviewer agent)
Run **Security Reviewer** on `server/`. Likely findings, and what to do about each:
- **No rate limiting:** add `express-rate-limit` on `/api/auth/login` and `/api/auth/register` (e.g. 10 attempts / 15 min / IP), and on `POST /api/claims`. Turn it off when `NODE_ENV === 'test'`.
- **Hidden photos are reachable by URL:** decide whether to fix (serve photos through an authenticated route) or document. It's already listed under Known limitations.
- **Verify:** try 11 logins quickly (Postman or a small test) and expect `429`.

## 4. Feature: "Report lost" for students (Planned mode)
Ask Code0 in **Planned mode** to add: students report a lost item (category, area, colour, date, description), and desk staff see a "Lost reports" list with any found items that match on category + area + colour.
- **Watch for:** a new `LostReport` model, student-only create and desk-only list routes, validation, a translation key for every new label in both `en.js` and `hi.js`.
- **Verify:** create a report as Rahul, log a matching item as Ramesh, and check the desk sees the match. Add one API test.

## 5. Refactor (Chat, Normal mode)
`npx oxlint src` in `client/` warns "setState inside effect" on 8 pages, because each page repeats the same load / loading / error pattern. Ask Code0 to extract a small `useApi(loadFn)` hook and use it in two pages.
- **Verify:** the warnings drop for those pages, and the pages still load, show errors and retry.

---

## Log template

```
### Activity N: <title>
- Prompt / agent used:
- What Code0 produced:
- What I checked or changed myself:
- Result (tests, commit, screenshot):
```
