# Design system

Minimal, image-led, editorial. One typeface (Arial), one weight. Hierarchy comes only from **size, colour and spacing**.

The styling is **Tailwind CSS 4**. Tokens live in `src/input.css`; markup uses Tailwind utility classes and variants (`hover:`, `md:`, `aria-[current=page]:`, `group-data-[page=inner]/page:` ...). The compiled file `style.css` is committed, so GitHub Pages serves it as is: **no build runs on the server**.

## Rebuild the CSS after changing styles

```bash
tailwindcss -i src/input.css -o style.css --minify
```

(Installed with `brew install tailwindcss`. Changing Are.na content never needs this.)

## Seven rules for every page

1. **Nothing is louder than the name.** Three sizes: 18 (name, titles, home text), 14 (text, menu), 12 (copyright, footer, captions).
2. **One typeface, one weight.** Arial, never bold. Menu, page titles, tags and dates in lowercase; photo titles and sentences stay as typed.
3. **Text belongs to a photo.** Three columns; text sits beside a photo, level with its bottom edge, or right under it. On a phone: photo first, text under.
4. **Photo pages never crop.** Only the work pages do.
5. **Dots introduce, colour shows.** One-colour dots for images that lead somewhere; compressed colour when the photo itself is the subject.
6. **The page is grey, the photos bring the colour.** No coloured buttons, boxes or lines. Links are underlined.
7. **Every photo has a weight limit.** Colour 100 KB, dots 15 KB, loaded on scroll.

## Photo journal

- Source: the Are.na photos channel. One block = one post: block title -> title exactly as written (only `.jpg` and the `_web` of compressed copies are removed), description -> text.
- Date: read from the name to order the posts (`Jardin public 29/08/26`, `beirut, 2019`, `C001-LB-PARIS-MAI-2015-4`). It is shown separately only when the name has no date: then it is the day the photo was added.
- Copyright: on Are.na, each description ends with `© Margaux Chalançon`. The site hides that line, because the footer already says it. A last line crediting someone else (`© Name`) is shown under the photo, small and grey, on the right.
- Index: four lists of words with counts, **feeling, subject, place, year**. Words from different columns combine; a list without words is hidden. The choice is in the address (`#/photos?feeling=calm&place=paris`).
- Feelings and subjects are channels placed inside the photos channel: `feeling: calm` is a feeling, `sea` a subject. A photo has the word when it is in both channels. Photos that are only in a tag channel are not published. Keep feelings to 5 to 8 words.
- Place and year are read from the name (`C003-BEY-MARS-2017-1` -> lebanon, 2017); place codes are translated by `PLACES` in `scripts/sync_arena.py`. A channel `place: beirut` replaces the place in the name.
- Layout: the words, the count and "shuffle" stand in their own column under the name, and nothing else goes in it (on a phone: above the photos). From 1280px, the same width stays empty on the right. Between them, a scrapbook: photos of four sizes fitted closely together, without rows or columns. When a block has a description, it is shown under its photo (14). No title.
- Chance: the order, the size (about 1 in 10 is very large) and small shifts are drawn once per visit, and again with "shuffle". The space between two photos is at least 14px on a phone, 44px on a big screen; two photos never touch or overlap, and there are never more than four side by side.
- One photo: the whole photo fits in the window, with an arrow on each side at mid-height; title (18), words (14) and tags underneath. Previous and next follow the page the visitor comes from: the same random order, and only the words chosen there. The keys ← → and Esc work too.
- The site shows its own small copies (`images/photos/`, made by `scripts/light_copy.py`), never the Are.na address, because that address leads to the full original.

## Rules

- **Spacing is always Tailwind's 4px scale**: `p-1`=4, `p-2`=8, `p-3`=12, `p-4`=16, `p-6`=24, `p-8`=32 ... No half steps (`p-0.5`, `p-1.5`) and no arbitrary pixel values for spacing.
- **Colours are Tailwind palette values through three roles** (never raw hex):
  - `text-ink` = neutral-900: titles, active nav, image names
  - `text-ink-2` = neutral-700: reading text, captions
  - `text-ink-3` = neutral-500: muted text (inactive nav, credits, counters, footer); 4.5:1 on the background, so still accessible
  - `bg-paper` = stone-50: page background
- **Text styles** are named utilities and work with variants (`hover:type-ui`, `md:type-title`):

| Utility | Tailwind size | Colour | Used for |
|---|---|---|---|
| `type-title` | `text-lg` (18px) | ink | Every page, project and post title |
| `type-body` | `text-sm` (14px), relaxed | ink-2 | Descriptions, about me |
| `type-ui` | `text-sm` (14px) | ink-3 | Navigation, buttons |
| `type-meta` | `text-xs` (12px) | ink-2 | Captions, credits, counters |
| `type-micro` | `text-xs` (12px) | ink-3 | Footer |
| wordmark | `text-lg` (18px), tight | ink (home) / ink-3 (inner) | "margaux chalançon" |

## Page states (variants driven by `data-` attributes on `<body>`)

- `data-page="home"`: name in full ink, nav in ink-2. The photo is the content.
- `data-page="inner"`: name and nav fade to ink-3; the **current section is the only nav item in ink + underlined**; no title is larger than the name. Hover restores full ink.
- `data-fit="true"` (carousels, viewer): the page never scrolls; the image scales to the space between header, caption and footer. Otherwise the page scrolls only when content is taller than the screen.
- Footer is sticky at the bottom of the window.
- Mobile first: `md:` (768px) switches to the desktop layout.

## Project pages

- Grid with rows of equal height (`[--row-h:148px]` mobile, `md:[--row-h:232px]`); images keep their proportions, no crops, read left to right in order.
- Click opens the viewer (`#/project/<slug>/<n>`); arrows, swipe and ← → keys move; Esc or "close" returns to the grid at the same scroll position.

## Image order in projects

In each project's Are.na channel, start a block's **title** with a number: `1`, `2 sea`, `3. harbour`, `4 - night`. Numbered blocks come first in numeric order; the number is removed from the displayed name. Unnumbered blocks follow in their Are.na order. Four-digit numbers (years, filenames) are not treated as order numbers.
