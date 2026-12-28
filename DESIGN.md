# Design

The site opens above the clouds and rides down into twelve places. Each of the twelve holds one real thing Raghav made, built from its own repository, and you can use it. Quiet, photographic, precise.

## Rules
- One place per chapter: its own light, weather and materials. No shared studio, no shared floor.
- The object in it works. If it can't be touched, scrubbed or switched, it doesn't belong.
- Each place is entered in its own way. The way in comes from the place it leads to.
- Motion follows the hand. Scroll, drag and pointer drive it directly; springs are critically damped, nothing bounces.
- Few words. Sentence case. No em dashes, no gradient text, no custom pointer.
- The loading page is a sunrise, in plain HTML and CSS. The sun stands as high as the work is done: fonts, then the first scene. It finishes exactly where the scene's own sun is (`sunOnPage` in `summit.ts`), so one becomes the other. Never add waiting time to it, and keep the name on screen from the start.
- Claims must be checkable in the repository.

## Places
| Chapter | Place | Object | Way in |
|---|---|---|---|
| Welcome | Above the clouds at sunrise | A cable car that opens its doors and rides down | Mist |
| Raghav | A lake at dawn | The name, with a piece of every project built into the letters | Down through the cloud |
| StreamShield | A bright room at midday | A monitor, and the second screen your viewers get | Blinds turn |
| Aegis-Raksha | Hills at blue hour | The wearable, its real screens, and the relays behind it | Radio rings |
| NavDrishti | A road tunnel | A car, its lane, and where bare sensors think it is | Tunnel mouth |
| Agrostat | A field in late sun | A cut block of soil, wheat and the probe | Light at the tunnel's end |
| AnxiouslyOptimized | Inside a PC | Cooler, memory, the things being cleaned | Fan blades |
| YTM Player | A shelf in the evening | The player card as a real device | Equalizer bars |
| Client sites | A drive-in in the desert | The screen, with two reels | Film slips in the gate |
| Zenflow | A window in the rain | Glass you can wipe, a timer you can start | Water runs down |
| Notes | A reading room | A drawer of index cards | A page turns |
| Desk | A room at night | The desk, keys live | Keys press |
| Contact | The same lake at night | Lanterns you set afloat | The waterline rises |

## Type
- **BBH Hegarty** for titles: one heavy, wide weight. Never fake a bolder or slanted one.
- **Host Grotesk** for everything else. 17 px body, 600 for controls.

## Light and lens
The places should look photographed. Reach for these before adding another object.
- Light comes from a real sky photograph (`env-*`), with one key light and soft contact-hardening shadows (`shadows.ts`).
- Surfaces are scanned: colour, normal and roughness together, plus wear and dust from noise (`pbr`, `mat` in `kit.ts`). A plain flat colour reads as a cartoon.
- Water, wet ground and polish reflect what is really there. Leaves, wax and paper let light through.
- Every picture then goes through one camera (`lensPass`): contact shading, haze, a little depth of field, motion blur, a grade per place, and film grain at 24 frames a second.

## Page effects
All of them follow the scroll or the hand, and all of them are small.
- The camera moves in on the cable car as you leave it. Text sits on two layers that drift by a few pixels.
- Lead text rises line by line. The current title rolls in the pill beside the logo, which opens the menu.
- Links with somewhere to go show a small picture of it, beside the links and never over the words.
- The list opens as a circle from the button you pressed. The badge on the first page turns with the scroll.

## Colour
The places bring the colour. The interface has two: ink `#0c0e11` and paper `#f6f4ee`. Each chapter names which one its text uses, and text keeps at least 4.5:1 against the picture behind it in all three looks (natural, film, mono). Where a place is too busy, a soft shade of the opposite colour sits behind the text (`--shade`, `--low` on small screens); `contrast(i)` in the dev console checks it.

## Navigation
One bar at the bottom, always there. Each chapter is a small drawn object. The marker slides and opens with the scroll itself, so it is also the progress. Drag along it to travel. The round button beside it opens everything as a list.

## Scrolling
The page keeps the browser's own scroll. The wheel is smoothed, and when you stop between two places the page finishes the move. Arrow keys, Page and Space go one place at a time. With reduced motion there is no smoothing and places cross-fade.

## Getting places ready
Places are built one at a time in the background, nearest first (`prepare` in `stage.ts`): shaders off to the side, then one photograph per tick, then one drawing nobody sees. A place is never drawn before it is ready. If you get there first, the last picture stays and the way in plays once it is. Building a place in the middle of a frame froze the page for seconds and could make the driver reset, so keep it this way.

## When 3D is missing
The same page reads as plain type on paper and ink. If the graphics card drops the picture, the page returns to the same place; if it happens twice within a minute, it stays plain for that visit. Some graphics drivers reset under any long, heavy 3D drawing, even a stock three.js scene. Fewer frames, lighter effects and dropping single effects did not prevent it in tests, so the way back matters: keep it working.
