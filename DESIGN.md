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
| Client sites | A drive-in in the desert | The screen, showing films of three client sites | Film slips in the gate |
| Zenflow | A window in the rain | Glass you can wipe, a timer you can start | Water runs down |
| Notes | A reading room | A drawer of index cards | A page turns |
| Desk | A room at night | The desk, keys live | Keys press |
| Contact | The same lake at night | Lanterns you set afloat | The waterline rises |

## Type
- The name on the first page is artwork, not type: Carattere's letters (Open Font License) as outlines, with a cable car, wheat, a mountain and birds drawn by the same broad nib. It is inline in `index.html`, so it is there before anything loads. The mask `#pen` holds the middle line of every stroke and writes it once, then is removed.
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
The places bring the colour. The interface has two: ink `#0c0e11` and paper `#f6f4ee`. One more, the sun `#e4502a`, belongs to the name and the logo and is used nowhere else. Each chapter names which one its text uses, and text keeps at least 4.5:1 against the picture behind it in all three looks (natural, film, mono). Where a place is too busy, a soft shade of the opposite colour sits behind the text (`--shade`, `--low` on small screens); `contrast(i)` in the dev console checks it.

## Logo
The written R with a sun behind it. The sun stands where it would in the place you are in, and in the night places it is a moon (`src/ui/mark.ts`). It moves with the scroll and goes once round when you point at it. Never set the R in another font, and never put anything between it and the sun.

## Buttons
Buttons are drops of glass. The stage draws its own picture again inside each one: bent at the rim, softened, a little brighter where the light falls (`GlassPass`). Only the buttons' own points are drawn, never the whole screen. With still pictures the browser softens the picture instead.
Three heights: 50 for a button, 56 for the bar and the round ones, 46 for what lies inside a bar. The corner is Apple’s, not a pill: a curve that starts early and tightens slowly (`corner-shape: superellipse(1.7)`), so the short ends still have a flat part. It is set once at the top of `style.css`, in four sizes: inside a bar, a button, a bar, a card. An inner corner is the outer one less the gap. Browsers without that curve get a plain arc that looks as soft. The stage draws the same curve (`CURVE` in `glass.ts`), so change both together. Only the badge is a circle.

A button does something here. A link goes somewhere else and is underlined, so a place has one strong button.
The tint is in the middle and thins out at the rim. It is never thinner than its words need: 4.5:1 over plain black and plain white.
Pressing swells the button and sends one wave out from the finger. Pulling stretches it, and what it gains in width it loses in height. Letting go lets it ring once or twice. With reduced motion only the light changes.

## Navigation
One bar at the bottom, always there. Each chapter is a small drawn object. The marker slides and opens with the scroll itself, so it is also the progress. Drag along it to travel. The round button beside it opens everything as a list.

## Scrolling
The page keeps the browser's own scroll. The wheel is smoothed, and when you stop between two places the page finishes the move. Arrow keys, Page and Space go one place at a time. With reduced motion there is no smoothing and places cross-fade.

## Getting places ready
Places are built one at a time in the background, nearest first (`prepare` in `stage.ts`): shaders off to the side, then one photograph per tick, then one drawing nobody sees. A place is never drawn before it is ready. If you get there first, the last picture stays and the way in plays once it is. Building a place in the middle of a frame froze the page for seconds and could make the driver reset, so keep it this way.

## When 3D is missing
The same thirteen places are shown as finished pictures (`src/ui/album.ts`, `src/media/view-*.webp`, each with a tall one for phones). Scrolling, the bar, the list and the looks work as before; only the things you press inside a place are left out. The pictures appear when the browser has no graphics card to draw with, when the card drops the 3D once, when the last visit ended without tidying up (the browser or computer went down), or when someone picks Still pictures in the menu. The menu also holds the way back to 3D. Without scripts, each place is its picture with the words on a card.

Remake the pictures when a place changes, at 1600 by 900 and 720 by 1440, a third of the way into its stay.

## How much it may draw
A page can't stop a graphics driver from failing, so the 3D stays far from the point where one does, and the pictures are the safety net. Keep both.

- `src/gl/load.ts` watches the card. Nothing is drawn until the last picture is finished, and the card then rests for more than half as long as that picture took. Quality starts low (0.85 million points) and rises to 1.6 million only while the card's own clock shows it is easy. One picture over 0.2 seconds, or a steady 11 thousandths, lowers it.
- Three slow pictures in half a minute, or one that is still not done after 0.6 seconds (4 while a place is being readied), end the 3D and show the pictures. The machine is remembered and gets only light 3D if somebody asks for it again.
- At most three places are on the card: the one in view and its neighbours. The rest are taken off (`free` in `stage.ts`) before anything new is sent, and come back exactly as they were. Whatever a place makes beyond its objects (a target, a film, a light picture) has to be handed to `own` in `media.ts`, or it is never given back.
- One window draws at a time. Another one, or one hidden for 20 seconds, keeps its last picture and gives its memory back.
- `src/ui/pace.ts`: 60 to 90 drawings a second while something moves, 30 while a place only breathes, none after a minute untouched or 12 seconds behind another window.
- Shadow maps are redrawn every other time while moving, and once per picture. Soft shadows read the map 21 times a point, not more.
- The next place is only readied after ten quick pictures in a row.
