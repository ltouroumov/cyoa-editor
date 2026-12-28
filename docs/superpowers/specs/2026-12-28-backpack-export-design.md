# Backpack image and HTML export

## Intent

Players save their build for later reference and share it, for example on
Discord or Reddit. HTML and Markdown are preferred for being small and
searchable; the image is what gets posted.

The current exports fail at this:

- Builds larger than the canvas limit are cut off (`lib/viewer/render.ts`).
- Images can be missing, or fail to render at all.
- The patched `dom-to-svg` dependency no longer does what the patch was for.
- "Download HTML" sometimes ends in a blank page.

Builds can hold thousands of choices, so size is a normal case, not an edge.

## Goals

- An image export that completes and contains the whole build, at any size.
- An HTML export that downloads a working file.
- Both look like today's export and follow the "hide images", "hide text" and
  "show disabled addons" settings.

## Non-goals

- A single stitched image for large builds (such files often cannot be opened).
- A proxy or any server-side rendering.
- A new compact layout.
- Changes to the Markdown or build-code exports.

## Anti-goals

- An export that silently drops choices or cuts a card in half.
- One unreadable image making the whole export fail.

## What we know about the causes

Read from the code, not reproduced:

- The capture iframe has the browser's default 300×150 size, and `ViewImage`
  only loads an image once it intersects the viewport. Capture waits one tick.
- The export page is an empty document filled in by script, so some "Save As"
  formats save the empty original. A failure while filling it (for example
  reading a cross-origin stylesheet's rules) would also leave it blank.
- `cyoa.ltouroumov.ch` sends `Access-Control-Allow-Origin: *`, so CORS does not
  block that project's images. Other hosts may.
- The legacy viewer uses `html2canvas` with no CORS workaround.

## Approaches

1. **Capture the DOM, rebuilt around a maintained library.** Keeps the project's
   styling and existing components. Risk: library and browser quirks. **Chosen.**
2. **Draw the image ourselves on a canvas.** Full control, but a second renderer
   that must copy every style feature. Too much to build and keep up.
3. **Screenshot on a server.** Reliable and ignores CORS, but needs hosting and
   receives players' builds and pictures.

## Image export

- **Width:** 2000px on every device. Responsive classes depend on the viewport,
  so the drawing surface must itself be 2000px wide. A sized off-screen iframe
  is the expected way; this replaces the earlier "without the iframe" idea.
- **Parts:** at most about 8000px tall. Cuts fall only between lines of cards,
  regardless of rows, so a large backpack row spans several parts. A row's
  header appears once and is not left alone at the bottom of a part. Build notes
  come at the end. A single line taller than the limit gets its own part, scaled
  down if it exceeds what the browser can draw.
- **Memory:** at most one part's pixels and embedded images are held at a time;
  only compressed PNGs accumulate.
- **Images:** every image in a part is loaded before capture, including
  backgrounds and images inside text. One that cannot be read becomes a
  placeholder. At the end the player is told how many were replaced.
- **Progress:** "Rendering part N of M" with a Cancel button.
- **Download:** one part gives `backpack-<date>.png`. More give
  `backpack-<date>.zip` holding `backpack-01.png`, `backpack-02.png`, …
- **Errors:** a failure shows a message; nothing fails silently.
- The button loses "(Beta)".

## HTML export

- "Download HTML" downloads one `.html` file. No new tab, no "Save As".
- The file needs no script and contains its styles.
- Images keep the project's original data, remote URL or data URL; uploaded
  pictures likewise. Cached copies are not substituted for a URL.
- Remote images therefore need a connection to display.

Details settled while writing (please check):

- Relative image and font paths are made absolute, or a saved file could not
  find them.
- An image with a relative path in a project loaded from disk has no address, so
  the cached copy is embedded; if there is none, it is left out.
- With "hide remote images" on, neither export includes remote images.

## Cleanup

Remove `dom-to-svg`, its patch in `.yarn/patches`, `public/export.html`, and
`canvas-size` if nothing still needs it.

## Code layout

Planning parts from measured line positions, the image reference rules and file
naming go in `app/lib/viewer`, with unit tests. DOM and component work stays in
the composable.

## Left to the builder

- **The capture library.** First task: try `modern-screenshot`, `snapdom` and
  `html-to-image` on a large V17 build in Chrome, Firefox and Safari, checking
  fonts, gradients, backgrounds, images and time per part. If none is good
  enough, stop and return to the approaches above.
- The zip library.
- How line positions are measured and how a part is assembled.

## Chosen library

`@zumer/snapdom`, with `fflate` for the zip. On one 1985×7709 part of the V17
project in Chromium: snapdom 1.2s, html-to-image 3.7s, modern-screenshot 17s;
all three matched a browser screenshot. Firefox and Safari are not yet checked.

## Done when

With a V17 build of over 1,000 choices, the image export finishes and every
choice appears exactly once, whole, with its image. The downloaded HTML opens
from disk and shows the same build. Row background images may show a seam
between parts; that is accepted.
