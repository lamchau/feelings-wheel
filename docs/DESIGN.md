# Feelings Wheel design

## Purpose and scope

Feelings Wheel helps people name and reflect on feelings. It works on desktop and mobile. Check-ins stay in the browser and require no account. Use the wheel for reflection, not for diagnosis or in place of therapy.

## Components

| Surface | Layout and interaction |
| --- | --- |
| App shell | A header, theme switch, tab panels, and source links. The `tab` query parameter accepts `explore`, `full-wheel`, and `history`. Browser Back and Forward restore the active tab. |
| Explore | A selection trail and summary sit above 3 columns: family, feeling, and specific feeling. Each column sorts its card buttons by localized label. Previous choices and alternatives stay visible. Save and Start over appear after a specific feeling is selected. |
| Full wheel | An inline SVG shows the same feelings in the reference's clockwise order. The magnifier enlarges the SVG inside a scroll container. To select a feeling, use Explore. |
| History | Backup and retention controls sit above a calendar and a scrollable list. The calendar always marks today. Selecting a day with check-ins filters the list without changing stored entries. |
| Instructions | A standalone guide at `instructions.html`. Keep the `#sources` anchor stable for direct links. |

## Visual language

| Design element | Current rule |
| --- | --- |
| Color roles | Use `--paper` for panels, `--image-bg` for inset surfaces, `--line` for separators, and `--muted` for secondary text. Pair `--active` with `--active-ink` for selected tabs and emphasized actions. Reserve the danger style for clearing history. |
| Feeling colors | `src/palette.mjs` defines `--mood-fill` and `--mood-ink` by family. Reuse the mapping in cards, history, and SVG sectors. Tints can vary by depth; keep text labels so color isn't the only cue. |
| Typography | Use the system sans-serif stack and `clamp()` for fluid headings. Eyebrow labels are small and uppercase. Card labels are bolder than definitions. The guide caps line length at `72ch`. |
| Spacing and shape | The shell is at most `66rem` wide. Reuse `--section-padding`, `--radius`, and `--radius-large`. Keep card shadows separate from focus outlines. |
| Responsive layout | At `40rem` and below, the Explore and History grids stack in DOM order. Keep tabs in 1 row and let labels and action rows wrap. Most primary controls have a `2.75rem` minimum height. |

## Interaction states and accessibility

- **Focus and selection:** Use `:focus-visible` and `--focus` for focus. Use `aria-selected` for tabs and `aria-pressed` for cards and calendar filters. Tabs use roving `tabindex` with Left, Right, Home, and End. Keyboard selection in Explore moves focus to the next column heading or Save.
- **Hover and touch:** On hover-capable devices, increase the color saturation of the hovered card or SVG sector without changing its size or border. Keep selection clear without hover.
- **Feedback:** Label native controls and announce save and backup results in status regions. A failed save keeps the selection and allows a retry. A successful save keeps the button focusable with `aria-disabled` and blocks repeat saves for that selection.
- **Theme and motion:** Follow the system theme until the user picks one. Save their choice when browser storage is available. Check contrast in both themes and honor `prefers-reduced-motion` for the switch.

## Taxonomy and storage

The Calm taxonomy has 7 families, 41 feelings, and 82 specific feelings. Dotted IDs distinguish repeated labels in different branches. Keep labels and definitions in `src/locales/en.mjs`. Stored paths use IDs, so copy changes don't affect them.

Save stores a UTC timestamp and 3 IDs. The calendar and list use local time. The retention limit defaults to 50, with options for 100, 250, or 500. Saves and imports keep the newest entries up to that limit. Changing the limit alone doesn't remove entries.

Version 1 JSON backups contain timestamps and feeling paths. Import validates backups and skips entries with a matching timestamp and path. Clearing history requires confirmation and leaves preferences in place. There is no server backup or device sync.

## Frontend architecture

| Path | Responsibility |
| --- | --- |
| `src/index.html`, `src/instructions.html` | Semantic page markup. The app page mounts native ES modules; the guide needs no JavaScript. |
| `src/app.mjs` | Tab and URL state, theme, and coordination between views. |
| `src/explore.mjs`, `src/full-wheel.mjs`, `src/history-view.mjs` | Explore state and DOM rendering, SVG geometry and rendering, and calendar/list/backup controls, respectively. |
| `src/wheel.mjs`, `src/locales/`, `src/palette.mjs` | Shared taxonomy and path validation, localized copy, and family color mappings. |
| `src/history.mjs` | Local storage and versioned backup validation. No DOM code. |
| `src/styles.css` | Shared CSS tokens, component styles, and responsive rules. |

## Making frontend changes

1. Start with the component and its markup. Give new controls an accessible name, keyboard behavior, and visible interaction states. Keep URL and theme state in the app shell.
2. Reuse color and spacing tokens. Update the taxonomy and locale together, and preserve stored IDs unless the change includes a migration.
3. Check desktop and narrow touch layouts with long labels. Test both themes and keyboard navigation. Run `just check` to test the app and both built pages.

## Build and release

Vite builds both pages into `dist/`. Use relative asset links so both pages work at `/feelings-wheel/`.

GitHub Actions tests pull requests and deploys to Pages after checks pass on `main`. Run `just deploy` to redeploy the remote `main` without pushing local changes.
