# Fasting Best.me — updated flow · prototype

Clickable prototype of the updated quiz funnel (mobile 390) inside an iPhone frame, with the review notes
next to every step: what changed against the current flow and why.

This is a design prototype, not the live Best.me site: payments are simulated, nothing is sent or charged.

## Run it

Open `index.html` in a browser. No build step, no server, no dependencies; it also works from `file://`.

To serve it locally instead: `python3 -m http.server 8000`, then open <http://localhost:8000>.

## How to use

| Control | What it does |
|---|---|
| The phone | The product itself: tap options, type answers, drag the slider, sign, pay. The frame scales to the window; on a screen narrower than 480 px it is dropped and the prototype fills the screen. |
| Phones (under 700 px) | The top bar keeps the name, the Prototype label, the step counter and one **Notes** button. It opens a bottom panel with the notes of the current step and every switch: notes on / off, previous / next step, the list of all steps, Restart. |
| ← → (buttons or keys) | Step through all 52 states. `→` skips a step and uses the example profile; a step left with an invalid value also falls back to it. |
| Steps (left) | Jump to any step. The dot colour is the step status. |
| Notes: On / Off | Show the notes panel, or hide it for a clean demo. |
| Restart | Clears all answers; the notes switch stays. |

A step can be opened directly: `index.html#45` (paywall), `index.html#46` (checkout sheet), `index.html?notes=off#34`.

## What is in the flow

48 steps in 11 stages, plus four extra states of the checkout and exit sheets (46b, 46c, 47b, 47c).
The example follows the Female path: Anna, 34, anna@example.com.

Statuses: **Changed** (content changed), **New** (did not exist), **Moved** (same screen, new position),
**Progress only** (only the progress indicator changed), **Unchanged**. Removed screens of the current flow
(039, 043, 050–052) are not in the prototype; their notes are attached to the step that follows them.

Hypothesis codes (H1–H10, F1–F4) refer to the hypotheses document of the project. `UX` marks usability fixes from the design review.

## What is real and what is simulated

- Real logic: answers, validation, BMI and both markers on the BMI scale, healthy weight range, goal date
  (pace × weight to lose), plan choice, renewal line and checkout summary, countdown timer without reset,
  health recap that depends on the answers.
- The primary button of a screen (Continue, Send my plan, Yes / No, Open my plan) is pinned to the bottom edge on every screen;
  long content scrolls under it. Enter in a field does the same as the button. The paywall keeps its own timer bar.
- A tap on the empty email field opens a simulated AutoFill sheet: one tap fills the example address.
- The goal weight field is pre-filled, as in the client's flow: with the suggested weight once you type your own
  weight, or with the example goal while the example profile is in use.
- Simulated: payments (any card works; a number ending in `0002` is declined), the scratch card,
  the loader. Nothing is sent anywhere and nothing is stored.
- The checkout shows the iPhone case (Apple Pay first). Apple Pay and PayPal buttons are stand-ins for the official SDK buttons.
- The card fields have autofill switched off so a browser does not offer a real saved card. Production attributes
  (`cc-number`, `cc-exp`, `cc-csc`) are listed in the note of step 46b.

## Data and assumptions

- Units are metric by default (kg, cm). The Metric / Imperial switch stays on the height and weight steps
  and converts every value on later screens. With 5 ft 6 in and 175 lb it gives the numbers of the client's
  capture (BMI 28.2, range 115-152 lb).
- The current flow was captured in pounds. Quotes of it in the notes are shown in kilograms
  (9 lb → 4 kg, 15 lb → 7 kg, 44 lb → 20 kg, "2 lb per week" → "1 kg per week"); the client's own metric
  wording should be checked on the site.
- "Today" is fixed to 27 Nov 2026 (the date of the capture) so that dates match the Figma file and the notes.
  Change `FLOW.today` in `js/flow.js` to use another date.
- Example profile: Anna, 34, 168 cm, 79 → 68 kg. Steady pace 0.75 kg per week → 10 Mar 2027;
  after the "a bit faster" update → 3 Mar 2027 on every later screen.
- Prices are the client's: 1 week trial $18 → $7, 1 month $39 → $16, 3 months $95 → $37.
  The trial renews at $39.00 (from the client's checkout); the renewal period is not stated there.
  Next charge: 7 days after today for the trial, one or three calendar months for the other plans.
- Texts of unchanged screens are the client's, typos included ("Do you want have more energy…",
  "10 AM – 12 AM or later").
- Everything in `[square brackets]` is a placeholder the client has to confirm.

## Files

```
index.html        page shell: bar, steps list, iPhone frame, notes panel
css/app.css       tokens (same names as the Figma variables), prototype chrome, iPhone frame, screens
css/fonts.css     Mulish variable font (SIL Open Font License 1.1), embedded
js/flow.js        data only: stages, steps, plans, notes
js/app.js         screen templates, state, actions
assets/img        images and icons exported from the Figma file
PRODUCT.md        product context for design tooling (users, offer, open questions); not used by the page
```

To change copy or a note, edit `js/flow.js` or the template of the screen in `js/app.js` (section 4).

## In sync with Figma

The screens follow the updated-flow page of the Figma file as of 29 Nov 2026: 390 × 844, 16 px side
margins, 24 px between blocks, the Quiz header (110 px with sections, 56 px logo only, 74 px with the four-step bar;
it stays at the top while a long screen scrolls), the 104 px Pinned bar with 36 px side margins (it sits right above
the keyboard on a phone), 14 px button labels, and the component sizes of the library (Option card 64, Unit field,
Segmented control 318, Plan card, Promo banner, sheets).

Figma variables carry their CSS names in Dev Mode (`var(--background-page)`, `var(--space-16)` …): the variable
path with `/` replaced by `-`.

Where the prototype differs from the mockups on purpose:

- The checkout sheets carry a "Prototype: …" notice, so nobody takes them for a real payment form.
- Live states: the loader ticks its rows one by one, the scratch card shows confetti and the countdown only after
  it is scratched, the signature is whatever you draw.
- The "Your new BMI" label sits in the middle of the scale, as in Figma, and moves with the marker only when
  the marker is far from the middle.

## Accessibility

Sheets are labelled dialogs: they take the focus when they open and close on Esc. Every control has a visible keyboard focus ring.
Small controls (sheet close and back, the Back button, the consent row, the Metric / Imperial switch) have a tap area of at least 44 px.
The colours are the current Best.me design system; several of its pairs are below WCAG AA for small text
(white 14 px label on the primary button: 2.6:1). That is a finding for the client, not changed here.

## Not in the prototype

Desktop layout (paywall column 480 px, checkout modal 440 px), 3DS and network-error states,
real analytics events (F2). They are described in the notes of steps 46–46c.
What happens when the offer timer reaches 00:00 is not decided: the prototype keeps the price.

Checked in Chrome: desktop, and phone widths 320–430 px with touch emulation (every step, no horizontal overflow). Safari and Firefox were not tested.
