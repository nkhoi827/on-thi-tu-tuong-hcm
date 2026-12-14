# Design System: TTHCM — Minimalist Kahoot & Exam Prep

## 1. Visual Theme & Atmosphere
A restrained, editorial academic workspace paired with a focused, distraction-free Kahoot game stage ("Linear / Notion study calm meets refined Kahoot geometry"). Density is balanced and concise (4/10): strict progressive disclosure, generous whitespace, and at most one primary call-to-action per view. No visual clutter, no floating cartoon shapes, no neon glows, and zero decorative emojis.

## 2. Color Palette & Roles
- **Architectural Off-White** (`#F7F7F8`) — Primary canvas background for Lobby, Exam, Essay, and Question Bank views.
- **Pure Surface** (`#FFFFFF`) — Elevated reading cards, modal popovers, and chapter panels.
- **Hairline Border** (`#E4E4E7`) — Crisp `1px` structural borders separating surfaces without heavy drop shadows.
- **Deep Charcoal Ink** (`#18181B`) — Primary headings, question statements, and core prose (never pure `#000000`).
- **Muted Slate** (`#71717A`) — Secondary metadata, chapter counters, keyboard hints, and subtitles.
- **Royal Slate Indigo** (`#2D2268`) — Singular primary brand accent for active tab indicators, primary buttons, and progress bars.
- **Midnight Focus Stage** (`#141229`) — Immersive full-viewport backdrop reserved exclusively for active Kahoot gameplay.
- **Calibrated Kahoot Answer Pads (Gameplay Only)**:
  - **Pad A (Triangle)**: Crimson (`#D92643`) with `#9E182E` 4px tactile bottom edge.
  - **Pad B (Diamond)**: Cobalt (`#1B64C2`) with `#124587` 4px tactile bottom edge.
  - **Pad C (Circle)**: Warm Amber (`#C88A08`) with `#8F6204` 4px tactile bottom edge.
  - **Pad D (Square)**: Forest Emerald (`#1F823A`) with `#145926` 4px tactile bottom edge.

## 3. Typography Rules
- **Headlines**: `Plus Jakarta Sans` — tight tracking (`-0.02em`), confident weight contrast (`700`), restrained scale.
- **Body & Vietnamese Content**: `Be Vietnam Pro` — crisp Vietnamese diacritics, `1.6` line-height, `68ch` max reading measure.
- **Numbers, Timers & Counters**: `JetBrains Mono` — tabular numerals for `45:00` countdowns, chapter indices (`01`–`06`), question counters (`14 / 88`), and streaks/scores.
- **Banned**: `Inter`, generic system serif fonts (`Times New Roman`, `Georgia`), and oversized gradient display text.

## 4. Component Stylings
- **Navigation Tabs**: Pure typographic segmented tabs with subtle active pill or underline. Zero icons inside navigation tabs.
- **Buttons**: Flat, disciplined hierarchy. Maximum one solid Royal Slate Indigo (`#2D2268`) primary button per view; secondary actions use quiet `1px` hairline outline or plain text links. Tactile 4px 3D bottom edges are strictly reserved for the 4 Kahoot answer pads during gameplay.
- **Cards**: Clean `12px` rounded corners, `1px` Hairline Border (`#E4E4E7`), whisper-soft elevation only when separating focus stages.
- **Progressive Disclosure**: Gameplay preferences (shuffle, timer, auto-advance) live inside a compact gear popover; essay draft boxes and keyword checklists start collapsed or tucked cleanly inside the detail pane.

## 5. Layout Principles
- Fullscreen focus isolation in Kahoot gameplay and 45-minute Exam Room: hide global top navigation so attention stays 100% on the prompt and answers.
- Desktop Asymmetric Splits (`72% / 28%`) for Exam Room and Essay Master–Detail views.
- Clean 2-column architectural grid for the 6 chapters on Desktop, collapsing cleanly to 1 column below `768px` with zero horizontal overflow.

## 6. Anti-Patterns (Strictly Banned)
- **ZERO Unicode emojis anywhere** in navigation, headings, buttons, badges, or stats.
- **No decorative icons next to text buttons or tab labels** — let typography carry clarity. Only permit the 4 pure geometric marks (`Triangle`, `Diamond`, `Circle`, `Square`) inside Kahoot answer pads and at most 2–3 minimal `1.5px` monochrome utility stroke icons (Audio, Settings, Bookmark).
- **No exposed checkbox strips** above quiz stages.
- **No competing multi-color action buttons** on dashboards.
- **No bloated marketing hero paragraphs** or fabricated metrics.
