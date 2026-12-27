# Design

One idea runs through the site: **ferrofluid**, a black liquid that answers a magnet. The visitor's pointer is the magnet. Every page change is the same liquid moving.

## Type
- **Climate Crisis** (variable, `YEAR` 1979 to 2050) for titles, the name and the index. Titles melt as you scroll away.
- **Google Sans Flex** for everything else. 16px or larger, lines under 75 characters.

## Colour
Set per theme in `src/ui/themes.ts`: Rust, Cobalt, Moss, Graphite.
- `a`, `b`, `c`, `d`: chapter backgrounds. `d` is always near black.
- `pop`: the drop inside buttons.
- Text is picked by contrast, never by hand. Every chapter passes 4.5:1 in every theme.

## Motion
- Scroll raises a liquid front between chapters. Links, themes and the index open as a drop from where you clicked.
- Reduced motion stops the idle movement and the melting titles.

## Rules
- Each project is shown by a working object, not a screenshot in a card.
- Few words, sentence case, no em dashes, no gradient text, no loading screen, no custom pointer.
- Sound is off until asked for.
- Phones have no dot rail; "All work" does that job.

## Checks while developing
- `?calm` shows the reduced-motion page, `?nogl` the page without 3D.
- In the console, `contrast(i)` lists low-contrast text in chapter `i`; an empty list is a pass.
