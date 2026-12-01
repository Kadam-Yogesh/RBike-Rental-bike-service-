# RBike design and experience standard

Status: proposed implementation contract, authored after the 2026-12-01 audit. This document does not mean the application currently complies. See [the audit](docs/PROJECT_AUDIT.md) for defects and implementation order.

## 1. Product direction

Professional, minimal, calm and practical. RBike is a transport service, not a collection of showcase dashboards. Prioritize finding a vehicle, understanding a price, completing a request and seeing its status.

MUST = an acceptance requirement. SHOULD = the default unless there is a documented user need. Exceptions must name the component, reason, scope and verification; they must not silently create another theme.

- MUST use one green/neutral visual identity for Rider, Partner and Admin. Roles change permissions and menus, not the design language.
- MUST distinguish real information from unavailable information. No invented statistics, ratings, verification badges, notifications or booking confirmations.
- MUST give each page a clear purpose and each action group one primary action.
- SHOULD remove decoration that competes with information: glass panels, glow, rotating shapes, gradient text, floating chips, oversized introductions on task pages and repeated welcome panels.
- MUST retain working behavior and preserve existing database fields during visual migration. A style change is not permission for a schema migration or data deletion.

## 2. Vocabulary and capabilities

| Display term | Meaning | Compatibility boundary |
| --- | --- | --- |
| Rider | Person renting a bike or requesting a shared ride | Existing `accountType: user` maps to portal `rider` |
| Partner | Person listing and managing bikes | Existing `accountType: owner` maps to portal `partner`; approval is a separate state |
| Admin | Platform operator | Existing `role: admin` maps to portal `admin` |
| Ride Publisher | Membership that grants publishing credits | Existing subscription audience `rider` remains stored unchanged |
| Passenger | Membership that grants booking discounts | Existing subscription audience `passenger` remains stored unchanged |

- Brand spelling is **RBike**. Use sentence case in headings, buttons and menu labels.
- URLs use `role=rider`, `role=partner`, `role=admin`. Legacy aliases may be accepted only by a central compatibility adapter.
- Do not replace every occurrence of `user`, `owner` or `rider` blindly: database references, legal ownership and membership audiences have different meanings.
- Permission and eligibility come from the server. Partner approval, bike approval and membership entitlement are distinct conditions.
- Publishing eligibility requires an explicit product/backend decision: the current backend requires an approved rental, while the UI advertises publishing to Partners. Do not imply either role alone qualifies until this conflict is resolved.

## 3. Visual tokens

One canonical token set must own colors, typography, spacing, radius, elevation and layers. Page styles MUST consume tokens, not redefine them. Mobile/native may translate tokens to its platform, but must retain their semantic meaning.

```css
:root {
  --font-sans: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
  --color-brand: #08733e;
  --color-brand-hover: #065c32;
  --color-brand-deep: #0b2e22;
  --color-brand-soft: #e7f5ea;
  --color-background: #f6f8f7;
  --color-surface: #ffffff;
  --color-text: #18332a;
  --color-muted: #52665d;
  --color-border: #d6e1da;
  --color-control-border: #789184;
  --color-success: #17603a;
  --color-success-soft: #e7f5ea;
  --color-warning: #86510b;
  --color-warning-soft: #fff4da;
  --color-danger: #a52b2b;
  --color-danger-soft: #fff0ee;
  --color-info: #285a75;
  --color-info-soft: #edf5fa;
  --text-xs: .75rem;   /* 12px, metadata only */
  --text-sm: .875rem;  /* 14px */
  --text-base: 1rem;   /* 16px */
  --text-lg: 1.125rem; /* 18px */
  --text-xl: 1.25rem;  /* 20px */
  --text-2xl: 1.5rem;  /* 24px */
  --text-3xl: 2rem;    /* 32px */
  --space-1: .25rem;
  --space-2: .5rem;
  --space-3: .75rem;
  --space-4: 1rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-12: 3rem;
  --radius-control: .5rem;
  --radius-card: .75rem;
  --radius-dialog: 1rem;
  --shadow-card: 0 2px 8px rgb(11 46 34 / 4%);
  --shadow-overlay: 0 16px 48px rgb(11 46 34 / 18%);
  --control-height: 2.75rem;
  --sidebar-width: 15rem;
  --content-max: 80rem;
  --layer-header: 20;
  --layer-drawer: 40;
  --layer-dialog: 60;
  --layer-toast: 80;
}
```

- Base text is 16px with 1.5 line height. All controls inherit the same font. Only one font family is intentionally loaded; listed system fonts are fallback faces, not additional design choices.
- Page headings: 32px desktop, 26px mobile, weight 700. Section headings: 24px/20px. Card titles: 18px/600. Body: 16px/400. Labels and buttons: 14–16px/600. Metadata: 12–14px, never 10px form labels.
- Normal letter spacing throughout; small section overlines may use at most .06em. Avoid all-uppercase paragraphs and compressed headings.
- One-pixel borders; use shadows sparingly. No shadows on every nested container. Badges may be pill-shaped; ordinary buttons must not look like filter chips.
- Green means an action or selected state. Red means danger/error, amber means attention. Do not use orange as a second brand or purple as an Admin theme.
- Verify actual color pairings: target 4.5:1 for normal text, 3:1 for large text and essential non-text controls. A palette alone is not proof of accessibility.

## 4. Layout and navigation

### Public shell

- Same logo, navbar and footer on landing, bike browse, ride browse, memberships and terms.
- Logo: compact green mark containing `R`, followed by uninterrupted `Bike` wordmark. One shared implementation; normal spacing; accessible name `RBike home`.
- Primary navigation: Find a bike, Ride sharing, Memberships, How it works. The last link targets the real landing section `index.html#how-it-works`.
- Logged out: show Login. Logged in: show the verified role's Dashboard and Logout. Never show both login and logout. Admin entry can remain a modest tertiary route on the landing page.
- Below 900px, expose a labeled Menu button and an operable drawer; do not simply hide links. Footer contains terms and genuine support/contact links, not more primary CTAs.

### Dashboard shell

- Rider, Partner and Admin share a sidebar/topbar structure and component styles. Only menu items and content change.
- Desktop: 240px sidebar; content bounded by 1280px; 32px content gutters. Mobile: 16px gutters, topbar plus drawer, no permanent horizontal menu strip.
- Sidebar uses `height: 100dvh`; scroll its menu, not its logout footer. Sign out is a ghost button visible at the bottom of the open drawer/sidebar even at short heights.
- Menus use 20px inline SVG icons, 1.75–2px stroke, one style. Decorative icons are hidden from assistive technology; icon-only buttons require labels.
- Show one active menu state. Admin navigation displays only the selected section; overview metrics belong on Overview unless a metric is relevant to that section.
- Header: page title, brief context if needed, and one profile entry. Remove the notification button until a real inbox/action and unread source exist.
- Profile summary banners and decorative greetings are not substitutes for useful content. Avoid repeating Profile in header, large banner and multiple CTAs.

## 5. Button and control discipline

| Variant | Use | Examples |
| --- | --- | --- |
| Primary | Next step for the current task | Continue, Submit request, Save profile |
| Secondary | Alternative action within the same task | View details, Back |
| Ghost/text | Low-emphasis navigation or dismissal | Cancel, Sign out |
| Destructive | Reviewed, explicit destructive action | Delete bike, Delete account |

- One filled primary button per form/dialog/action group. Repeated list items may each have one contextual action; the page header must not add redundant copies.
- Every button MUST perform an implemented action and reflect eligibility/state. Do not render a disabled prototype feature as product navigation.
- Hide actions irrelevant to the role. For temporarily unavailable actions, show a concise explanation and the relevant next step instead of a row of unexplained disabled buttons.
- Before approval: application status and next step. After approval: Add bike. After submission: submission status. No simultaneous competing onboarding and management CTAs.
- Destructive actions are secondary until selected; confirm the object and consequence in a dialog. Do not use red as the normal Sign out color.
- Use buttons for actions and anchors for navigation. No `href="#"`, clickable noninteractive text, or implicit browser-global `event` handlers.
- No routine native `alert`/`prompt` chains. Use inline errors, confirmations, or toasts as appropriate.

## 6. Forms, feedback and dialogs

- Each field has a persistent associated label. Placeholder is a brief example, not the only label or instructions. Inputs fill their grid column and have `min-width: 0`.
- Controls share a 44px height, border, radius and font. Touch targets are at least 44px. Keyboard focus has a visible 2px outline with offset; do not remove outlines without an equivalent.
- Validate on submit and after field interaction; keep entered values. Mark invalid fields with `aria-invalid` and connect errors with `aria-describedby`.
- Busy state disables duplicate submission, changes the submit label, and always restores controls on error in `finally`. A failed request must offer retry.
- Success is specific to the result: `Booking request submitted` is not `Booking confirmed`. Starting navigation is not a successful reservation.
- Toasts are supplementary, not the only place to explain a blocking error. Success toasts may dismiss after about 4 seconds; actionable errors remain until addressed/dismissed.
- Dialogs use native `<dialog>` or equivalent focus trapping, Escape/cancel, focus restoration, accessible heading and scroll containment. Avoid nested dialogs.
- File fields expose accepted formats, size limits, preview, Replace and Remove. Keep upload controls keyboard accessible; do not hide a required field in a way that prevents focus.

## 7. Bikes, booking and pricing

- Available bikes use 3 columns at viewport widths >=1100px, 2 at >=700px and 1 below 700px. If a desktop sidebar makes cards too narrow, collapse the sidebar earlier; never squeeze form controls to honor a column count.
- Card anatomy: 16:10 full-width cover image; small positioned category badge; title; factual specs; Partner name; clear hourly/daily price; one contextual next action. No colored empty image bands.
- Do not claim `Verified Partner` without an explicit verification signal. Do not infer engine capacity from a model name or manufacture missing details.
- Use category/type-appropriate SVG placeholders: scooter, motorbike, electric, bicycle. Image errors must fall back once, including immediately failed cached images. Encode SVG once; verify visual output, not just a `data:` prefix.
- Prefer a single booking configuration surface. If inline plan/duration is retained, carry the exact choice through to checkout without forcing it to be chosen again.
- Show `Total ₹X` for valid plan × duration; clarify estimate versus server-confirmed total. Validation and server limits must match. Show membership discounts, deposits or other charges only from actual applicable policy/data.
- Checkout sequence: select bike → review plan/duration/price → necessary identity fields → submit request → approval status → payment when eligible. Agreements and contact links are secondary after request creation, not competing primary actions.
- Real API empty/error states MUST NOT become fake bookable inventory. Explicit isolated demo mode may use clearly labeled fixtures and must block real transactions.
- Never silently replace a valid but incorrect vehicle photo with an unrelated image. Flag the data issue; obtain authorization before changing records.

## 8. Maps and location

- A map is optional supporting information, not the primary dashboard decoration. Do not call inventory `near you` unless proximity is actually calculated; otherwise use `Available bikes` with the chosen area.
- Default Pune view may contain tiles only. No route, endpoints, distance, live-location label or popups until the user supplies locations and receives a successful result.
- From/To stack on mobile and retain labels. Request device location only through an explicit Use my location action.
- Load the mapping library's CSS as well as its JS. Keep attribution readable (11px minimum as a map exception), controls within map bounds and map layers below app navigation/dialogs.
- Route requests need loading, timeout, cancellation/stale-response protection and failure states. Clear an old route when its inputs change or a new route fails.
- Name the route estimate honestly; a driving route is not a verified two-wheeler route. Provider availability/terms and deployment readiness must be assessed before production use.
- Route inputs must not imply filtering or booking pickup/drop-off unless connected to those workflows. Otherwise label the feature `Route estimate`.

## 9. Lists, tables and states

- Every remote list distinguishes Loading, Empty, Error and Loaded; zero is not an error fallback. Skeleton geometry matches final content and does not animate under reduced-motion preference.
- Empty: explain what is missing and provide at most one useful next action. Error: plain-language explanation and Retry. Never tell ordinary customers to start the backend.
- Admin tables use valid `table/thead/tbody/tr` structure, descriptive headings and aligned currency. Pagination/filtering should replace unbounded rows. Mobile uses a contained horizontal table scroller or readable record cards, not page-wide overflow.
- Status badges always include text. Translate machine values such as `driver_approved` to clear copy such as `Awaiting Admin review`.
- Counts and revenue must name their scope: approved bikes versus all submissions; captured payments versus Partner earnings; rental requests versus active rentals.

## 10. Page purpose and action budget

| Page | Primary purpose/action | Remove or conditionally show |
| --- | --- | --- |
| Landing | Browse bikes; select portal when needed | Unverified stats/ratings, redundant role CTAs, excessive floating decoration |
| Auth | Submit selected Login/Register form | Admin Register; repeated portal selection once chosen except one Change portal link |
| Bikes | Compare bikes → View details | Duplicated policy gates; plans repeated across multiple dialogs |
| Rider dashboard | See current journeys; Find a bike when none | Inert bell, duplicate profile banner, fake inventory, unrelated marketing panels |
| Account | Edit profile; current booking action by state | Hardcoded security claims, duplicated dashboard navigation, payment when ineligible |
| Booking details | Submit rental request | Unrelated navigation, multiple success CTAs with equal emphasis |
| Ride sharing | Find a ride; eligible role/capability tabs | Driver/Passenger dashboard jargon; publish form for ineligible accounts |
| Memberships | Compare Ride Publisher/Passenger plans | Unexplained disabled purchase actions; customer-facing Admin editor |
| Partner | Application next step OR fleet management | Add bike before approval; availability actions presented as approval |
| Add bike | Submit listing | Four unnecessary mandatory pricing choices if product supports fewer; generic trait fields without meaning |
| Admin | Review selected queue/record | Unrelated sections/metrics; decorative shortcuts repeating every sidebar entry |
| Agreements | Read/download actual record | Unverified tax/signature/payment claims; wrong-role Back to dashboard |
| Terms | Read applicable policy | Forced registration CTA for logged-in readers; dead anchors |

Changing which rental plans are required needs an API/product contract update; this table is not authorization to discard required server fields.

## 11. Implementation ownership

- Target web shared assets: repository `public/css/theme.css` (tokens/base/components), `public/js/layout.js` (public/dashboard shells), `public/js/auth-guard.js` (verified session and navigation policy). Serve these explicitly as `/css/theme.css` and `/js/...`; existing pages remain in `frontend/` during incremental migration.
- `layout.js` must not verify roles independently; it consumes the shared verified session. Protected pages wait for verification before rendering private content or requesting protected data. Public pages remain usable without a session.
- Use `/api/auth/me` as the canonical web verification contract. Wrong-role navigation goes to that verified role's home, not logout. Preserve safe relative return URLs only; reject off-origin or executable destinations.
- Every migrated page loads the shared CSS deterministically in the head. No runtime theme-loader injection, CSS generated inside JS, inline colors/fonts or page-wide alternate tokens.
- Page CSS may own local grid/layout rules only; scope selectors to a page/component. Avoid bare `nav`, `button`, `.brand` or `.card` rules in feature stylesheets.
- Modules or explicit scopes prevent top-level lexical collisions. Centralize API/error handling, currency/date formatting, role mapping, icons and image fallbacks.
- Migrate one page at a time and remove its obsolete dependencies as part of that migration. Do not stack a new override on top of three old themes. Do not delete legacy files until all consumers are identified.
- Decide and document the production web frontend first. Static HTML and Expo must not be selected silently by the presence of a build directory. Preserve mobile functionality; align its semantic tokens and routes in a separately verified pass.
- Keep UI/API untrusted strings out of raw HTML and inline handlers. Styling consolidation must not introduce injection paths.

## 12. Definition of done

A page is not complete because a CSS file exists, a screenshot was requested or backend unit tests pass.

1. Confirm its purpose, visible actions and all permission states against this standard.
2. Verify the real stylesheet/script loading order; zero uncaught browser exceptions.
3. Exercise success, validation, loading, empty, API error and expired-session states. Verify wrong-role routing and logout/back navigation for protected pages.
4. Verify keyboard navigation, focus, labels, dialog behavior, readable contrast and reduced motion.
5. Test at actual 390px and 1440px CSS viewport widths, plus the 700px/1100px grid boundaries and a short-height sidebar. Record `innerWidth`, `innerHeight`, DPR and `scrollWidth`; a filename does not prove viewport size. CSS content must not overflow the viewport, except deliberately contained scrollers.
6. Save screenshots after fonts and required assets settle; inspect them. Record pixel dimensions and verify they agree with viewport × DPR; full-page height may grow.
7. Separate fixture-backed UI checks from real authenticated API/database integration. Mocked login does not prove role security or a successful reservation.
8. Report each requirement as PASS, FAIL or BLOCKED with evidence. Never treat BLOCKED as PASS. Any prior uncertain result must be corrected.
9. Check shared consumers for regressions. No database field rename, secret exposure or record mutation as a side effect.

The standard must be reviewed alongside each future UI change. If a component fails its requirements, fix or explicitly defer it; do not describe the whole page as complete.
