# Feelings Wheel design

## Purpose and scope

The site helps people find words for what they feel and reflect on what might help next. It works on desktop and mobile without an account or a network service for check-ins. It is a tool for reflection, not a diagnostic tool or a substitute for therapy.

## Browse, reference, and reflect

| Surface | Decision and rationale |
| --- | --- |
| Explore | Keep the feeling family, feeling, and specific feeling in separate columns that stack on narrow screens. Earlier choices stay visible so users can compare options or change direction without a Back button. Sort each column by its localized labels and include a short definition on each card. |
| Full wheel | Draw an SVG from the same taxonomy as Explore. Preserve the reference's clockwise order, which differs from Explore's alphabetical order. Provide zoom for legibility instead of enlarging the default view. |
| History | Show saved entries in a local-time calendar and a separately scrollable list. Mark today even when there are no check-ins. Selecting a logged day filters the list; it does not edit the data. |
| Instructions | Keep the reflection guide on a standalone page, with examples and citations for Calm's version and Gloria Willcox's original work. A separate page gives people a shareable link without putting a long guide between them and the wheel. |

Tabs can be linked with `?tab=explore`, `?tab=full-wheel`, or `?tab=history`. The app supports keyboard navigation, uses a shared pastel palette for the wheel, cards, and history, and remembers an explicit light or dark theme choice. Hover changes color without shifting the layout or changing the border; keyboard focus and selection remain distinct.

## Taxonomy and storage

The taxonomy follows the Calm reference: 7 families, 41 feelings, and 82 specific feelings. Dotted IDs encode the full path so repeated labels can refer to different branches. `src/locales/en.mjs` holds English labels and short definitions; saved check-ins use IDs so changing the display language doesn't change stored entries.

A check-in is saved only after an explicit save. The browser stores its UTC timestamp and 3 IDs; the calendar and list display dates and times in the user's local time zone. The default retention limit is 50, with options for 100, 250, or 500. Lowering the limit leaves existing entries intact until the next save or import, when the newest entries are kept up to the limit.

Version 1 JSON backups can be exported and merged back in. Import validates the format and feeling paths, deduplicates matching timestamps and paths, and applies the current retention limit. Clearing history requires confirmation and leaves preferences intact. Browser data can be cleared, and exported backups contain potentially private information. There is no server-side backup or device sync.

## Layout and release

| Path | Responsibility |
| --- | --- |
| `src/` | Both HTML pages, shared CSS, application modules, and strings in `src/locales/`. No browser framework. |
| `scripts/` | Allowlisted local static server. |
| `.github/workflows/` | Automated checks and GitHub Pages deployment. |
| `tests/` | Node tests for taxonomy and geometry; Playwright tests for desktop and mobile navigation, interaction, and check-ins. |
| `docs/` | Project documentation. `docs/reference/` is ignored and keeps local source material out of Git. |

Vite builds both pages from `src/` into `dist/`. Relative asset links work under the `/feelings-wheel/` GitHub Pages path. The `main` branch holds the source. `just check` builds and tests the app locally.

The GitHub Actions workflow checks pull requests and `main`. Only `main` can upload and deploy the build, and the deploy job runs only after the checks succeed. `just deploy` runs the same workflow against the remote `main`; it does not push local changes.
