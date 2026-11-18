# WPC Hub (prototype) — source

Live prototype: https://claude.ai/artifact/FDj8nmD2CoVFfa6XskrMkY (private; share from its Share menu).

## Files
- index.html — page shell (published body)
- css/app.css — tokens, base, shell, components, views, responsive
- js/domain.js — pure business rules: workflow, guards, signatures, stages, validation, duplicates, conflicts, sort/paginate
- js/store.js — shared database adapter: subscriptions, audited writes, optimistic concurrency, reference counter, signatures
- js/ui.js — reusable components: data table, fields, badges, panels, dialogs, toasts, icons
- js/views.js — one render function per module
- js/app.js — routing, UI state, commands, forms, minutes autosave + conflict dialog
- tests/domain.test.mjs — unit tests (20): `node --test tests/domain.test.mjs`
- tests/e2e.cjs + tests/mock-runtime.js — end-to-end, responsive, accessibility (needs Playwright + axe-core)
- js/demo-seed.js — builds the fictional example record relative to today's date (seed.json is a snapshot of its output)
- js/vendor/jspdf.umd.min.js — jsPDF 2.5.1 (MIT), shipped with the app so PDFs work without an outside script host
- tests/seed.fixture.json — the small fixed record the end-to-end tests run against

## Data collections
items, meetings, minutes (id = meetingId__itemId), actions, signatures (one doc per person), requests (one doc per requester, written only by them), intake (secretary decisions on requests), audit, config/roster (incl. quorum), counters/refs. File attachments use the assets capability (secretaries only; PDF, images, text).

## Demo on GitHub Pages
When the page runs on `*.github.io` (or with `?demo` in the URL), `js/demo-runtime.js` replaces the claude.ai runtime:
fictional seed data, saved only in the visitor's browser, nothing shared between people, no file uploads.
A banner says so and lets the presenter switch role (Secretary, Chairman, Member, Requester, Viewer) or reset the data.
On claude.ai the file does nothing. Real committee work uses the claude.ai version.

## v4 (Nov 2026)
- New light design (Plus Jakarta Sans headings, Inter text).
- Minutes: one agenda item at a time with a numbered rail, or "All items".
- Present mode: one request per screen for the committee; meeting pack and single request sheet as PDF (jsPDF 2.5.1 from cdnjs, loaded on demand).
- "Email members": prepares the email with the accepted items for the viewer's email app or clipboard. WPC Hub does not send email.
- Attendance sign-in link (e.g. DocuSign) per meeting, https only. WPC Hub links to it; it does not read signatures from DocuSign.
- Reports page (js/reports.js): period summary, decision log, meetings, follow-up by responsible, activity log; Word and CSV downloads.

## v5 (Nov 2026)
- Each agenda item opens a full **Request file**: department, category, responsible, positions, grade, budget, effective date, full request text, documents, earlier decisions and open follow-up from earlier meetings.
- **Record the decision** is now four numbered steps: discussion, outcome, decision wording, follow-up actions.
- **What happens now** box under the meeting stepper: numbered steps for the person's role at the current stage, and who the meeting is waiting on.
- Minutes and the report download as **PDF** (fixes the blank screen phones show for the Word file). Word stays as a secondary button.
- Minutes PDF and Word now include cost, responsible and subcategory per item.
- **Email members → Open in Outlook** opens a filled Outlook on the web compose window. Nothing is sent automatically; the user presses Send.

## v6 (Nov 2026): redesign and review against the requirements
- **One light look with a navy frame.** The app no longer follows the device's dark mode, so every laptop, phone and projector shows the same screen.
- **Committee home**: next meeting with its agenda, a role-aware "Needs your attention" list, key figures, where every item stands, items by category, decisions per meeting, outcomes, departments, charter measures, latest decisions and follow-up due next.
- **Meetings**: cards for meetings in progress, a meeting header with the date, stage and primary action, and a step track.
- **Present**: opens on a cover with the agenda and totals; each item shows the request, key facts, earlier decisions, open follow-up and the committee decision. Works on a phone.
- **Minutes on screen**: "Draft minutes" / "Minutes vN" opens the formal document inside the app (summary of decisions, one section per item, signatures). PDF and Word are downloads from there.
- **Phone layout**: bottom tab bar and a slide-in menu.
- **Example record**: six monthly meetings, 21 items, minutes, actions and signatures, dated relative to today. Demo people are role names, not real people.
- jsPDF is shipped with the app instead of loaded from a CDN.

## v7 (15 Nov 2026): one page set per role

- Name is now **WPC**. Explanatory captions are hidden. Every page has a back arrow and uses the full width.
- **Requester**: one page, "My requests": figures for their own requests (open, approved, rejected, closed, withdrawn), the request form with supporting documents, and the request history with status and committee decision.
- **Chairman / Member**: Home (item figures, then the meeting with "Present the agenda"), Agenda items, Review and signatures, Reports, History.
- **Secretary**: Home (current and last meeting), Requests, Agenda items, Meetings, Dashboard, Actions, Review and signatures, Reports, History.
- Closed, withdrawn and rejected items leave the Agenda items list and appear in History.
- Attachments from a request are copied to the agenda item when a secretary accepts it. In the GitHub demo attached files stay in the browser tab only.
- The demo no longer offers "View as Viewer".
- An organisation logo appears only when `img/logo.png` is published beside the page. The file is not in this repository.

## v8 (2026-11-15)
- "Users and permissions" page and menu link removed. Committee members and quorum are now a card at the bottom of the Meetings page (secretary only); the two data exports moved to the History page header.
- Annual cost removed from every screen, form, presentation slide, request sheet and CSV export. Old stored values are ignored.
- Visual restyle only (css/app.css tokens + "v8" block, fonts in index.html): light blue, powder blue, white and teal; Manrope for English and IBM Plex Sans Arabic for Arabic; light sidebar with teal active item; rounded cards; round icon tiles; powder-blue banners.

## v9 (2026-11-18)
- Every portal opens on Home with a large plant photo, including the Requester (Home + My requests).
- One click: Home figures open their page (Request items, Open agenda items, Overdue actions, Pending signatures; requester figures open My requests filtered), agenda lines on the meeting banner open the item, every request row opens the full request.
- Captions and helper text removed everywhere, including the "What happens now" guide and the reminder text under the Chairman on the Signatures tab.
- Change log (item and meeting) and Activity log (History and Reports) are Secretary only.
- History: "Result" is now "State", with a new "Owner" column.
- Decision outcomes are Approved, Rejected, Re-evaluation and On hold. Older values are mapped on load (Approved with conditions and Endorsed by circulation → Approved; Deferred and Recommended to EXCO → On hold; Returned for clarification → Re-evaluation).
- Present: each item is followed by the requester's attachments as slides. PDF pages step one by one like PowerPoint (pdf.js 3.11.174 in js/vendor, main-thread worker); images fill the slide; other files open outside. "Present" also sits on every agenda item and attachment. PowerPoint files should be saved as PDF.
- After circulation an email to members opens automatically with the minutes version and every decision outcome, a "Minutes (PDF) to attach" button and the signing link. "Email minutes" stays on the meeting. WPC does not send email itself (Outlook / mail app / copy).
- Meetings have an optional "Minutes signing link (DocuSign)". When set, Sign / Approve open DocuSign and WPC records the signature after confirmation. This is a link, not an API integration.
- The signing banner is always the last block, under the minutes (meeting page and minutes viewer).
- One-click "Report (PDF)" on Home (year to date). Follow-up by responsible and the activity log appear in reports only for secretaries.
- Demo: fictional PDF presentations in demo/ are attached to the November agenda items and one requester request. Demo data key is now wpc-hub-demo-v3 (old demo data resets once).

## v9.1 (2026-11-18): reminders on follow-up actions
- New actions take an optional "Responsible email". If an action has none, WPC reuses the email from another action with the same Responsible, or the secretary types it once in the reminder (it is then saved).
- Actions page (secretary): "Send reminder" on every open action and "Remind all overdue" (one email per Responsible). The email opens ready in Outlook or the mail app with the item, action, meeting, due date and days overdue; the secretary presses Send. WPC records the reminder (Reminded column, activity log).

## v9.2 (2026-11-18): tidier PDFs
- Meeting pack, minutes and committee report share one PDF style that matches the app: light blue header with the logo, teal section headings, rounded fact cards of equal height, tables with a teal header row, striped rows, aligned number columns and coloured outcome and signature labels.
- Minutes: each item starts with a numbered header, then facts, request, discussion, a coloured decision box and its actions table. Meeting pack: a ruled "Committee decision" box with the four outcomes to tick. Every page ends with a footer and "Page x of y".
