# SmartAttend academic share cards

## Overview
An academic poster series, separate from the application shell. The primary read is one real number or one short quote, with supporting details playing a secondary role. Every template is its own composition. The editor is a separate modal; the existing navigation, document theme, settings and storage stay as they were.

## Colors
The six five-step Colorful palettes are in `art.js`, in this order: base paper, secondary surface, decorative tint, accent and ink. Palette changes apply to the selected template only. Mono derives neutral paper and ink from the palette selection; rose and midnight choose charcoal paper. Duo uses two hue families, with shades only: violet/rose, forest/amber, teal/periwinkle, burgundy/apricot, bronze/teal, and navy/icy cyan. `cardTheme()` resolves semantic roles (`paper`, `surface`, `detail`, `ink`, `a`, `block`, `muted`, `rule`); those roles are local to the card renderer. Editor custom properties are scoped under `.aj-editor`.

## Typography
Locally served Fraunces for Colorful/Duo display text and the academic profile, DM Sans for all labels and the Mono figure. Labels stay short and use heavy enough sans-serif type. `paintCard()` measures dynamic values against their column before drawing. Fonts are subsetted Latin SIL OFL 1.1 and carry their complete notices in `fonts/`; system fallbacks cover other scripts.

## Layout
The logical width is 1080. Story, Portrait and Square use 1920, 1350 and 1080px heights. The art is laid out separately from the editor; vertical anchors and the geometry bounds respond to the aspect ratio. Shared edge margins are 76px; folio text lives on the bottom keyline. In the editor, swipe or tap a neighbour, or use left/right arrows. Controls scroll independently from the preview and action buttons.

## Elevation & Depth
Colorful depth comes from geometric surface overlaps, small localized gradients and print grain. Mono uses weight, negative space and rules, not blur. Duo uses cuts, ends and figure-ground reversal, not multicolour decoration.

## Shapes
Journey: orbital instrument, Swiss index, or two-ink seam. Milestone: hexagonal certificate seal, ruled achievement broadside, or diagonal poster. Daily Practice: circles, square stamps or slanted four-week cells. Words: expressive quotation, typographic proof, or angled knockout. Identity: academic seal, journal cover, or vertical insignia. Chart: shaded line, hairline plot, or columns. Weekly Rhythm: seven-point orbit, horizontal roster, or bands. Year: 12-month atlas laid out on a 3-, 2-, or 4-column index.

## Motion & Micro-interaction
Only the live carousel animates. Neighbours scale and fade on selection. Reduced-motion preference disables smooth scrolling and preview effects. Static exports have no timing or dependency on external resources.

## Voice & Content Strategy
Use attendance, classes and date labels plainly. A missing statistic is not zero. A day with no recorded class is never an absence. Dates describe the selected view. The only authored text is the Words quote set; the user can replace a quote locally.

## Components
Preview and PNG use the same canvas draw call. Full-size active canvases feed Save and Share. Story is drawn from the same selection at its own aspect ratio, without changing the selected size. Main Number and visibility choices stay per template. Sensitive fields are disabled by default and are read into the canvas model only when enabled.

## Do's and Don'ts
- Keep attendance calculations in `logic.js`; do not invent chart history, milestones, GPA or empty records.
- Reserve the percentage track and target line for percentage-visible configurations.
- Don't encode important data in colour alone. Labels accompany target, daily chart mode and heatmap categories.
- Don't publish or send data in the background. Sharing uses a deliberate user action; Story is a manual upload.
- Use the Google Labs DESIGN.md structure, Mono UI's grayscale restraint, Classic Design Systems' Swiss and Minimalism grid discipline, and Vertex's structural rules as references only. No external component source was copied. No runtime library was added.
