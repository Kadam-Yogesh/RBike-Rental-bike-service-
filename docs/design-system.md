# RBike design system

The static web pages use the shared tokens, base rules, components and layout in `frontend/css/` and `frontend/layout.js`. The Expo client uses the matching light and dark palettes, Inter family, and 12/16/24 px component radii from `mobile/constants/theme.ts`.

## Brand and type

| Token | Value | Use |
| --- | --- | --- |
| Deep forest | `#0B2E22` | Dashboard navigation, footer and high contrast areas |
| Primary green | `#0E7A45` | Primary actions, links and selected states |
| Mint | `#D9F2E3` | Soft emphasis and selected surfaces |
| Light surface | `#F5FAF6` | Page backgrounds |
| White | `#FFFFFF` | Cards, forms and overlays |
| Ink | `#10231A` | Headings and main text |
| Muted | `#5C6F64` | Supporting text |
| Warning | `#7A4E00` | Warning text on `#FFF6DB` |
| Danger | `#B42318` | Error text on `#FEF3F2` |
| Info | `#175CD3` | Informational text on `#EFF8FF` |

All pages use Inter. Type tokens are 12, 14, 16, 18, 24, 32 and 48 px. Body line height is 1.5; heading line height is 1.15 and headings use weight 700. `tokens.css` contains the spacing scale from 4 to 64 px, a 1200 px content maximum, 12/16/24 px radii, layered shadows and focus-ring tokens.

## Shared components

`components.css` styles buttons and size/variant classes, labeled controls, cards, badges/status pills, tables, tabs, modal surfaces, drawers, toasts, skeletons, EmptyState, Avatar and SectionHeader. Use the `rb-` classes for new markup. Existing markup receives the same palette through the global compatibility selectors until its page-specific components are migrated.

`window.RBikeUI` in `layout.js` provides DOM helpers for inline SVG icons, initials, status pills, section headers, empty states and accessible toast messages. Generated icon paths share a 1.8 px stroke. The shared shell creates the public navigation/footer or an authenticated dashboard sidebar/topbar with role-specific navigation. The mobile sidebar opens as an accessible drawer.

## Accessibility and motion

Primary, muted and semantic text colors are paired with light or deep surfaces to meet WCAG AA contrast. Inputs inherit the shared font and have visible focus rings. Layout controls expose accessible names and expanded state. Landing sections use a short fade-up reveal; skeleton shimmer and hover transitions respect `prefers-reduced-motion`.

Responsive browser captures at 1440, 820 and 390 px are saved in `docs/screens/`.
