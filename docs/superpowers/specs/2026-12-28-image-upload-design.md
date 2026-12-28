# Player image upload (viewer)

## Intent

Some projects have choices where the player puts in their own picture ("Body",
"Pocket Dimension", a custom companion). In the legacy viewer these are marked
`isImageUpload`. Of 501 public projects read, 28 use it, on 210 choices (206
without scores, 133 with requirements, none with a default image). ICC-Neo
currently treats them as ordinary choices with no way to add a picture.

Players of those projects should be able to add a picture, keep it in their
builds, and share it.

## Goals

- Add, replace and remove a picture on an `isImageUpload` choice, from a file or
  a web link.
- The choice stays a normal choice: selectable, costs points, counts for
  requirements, follows row limits and groups.
- Pictures survive saved builds, backups and build codes (see "Build codes").
- Build codes from the legacy viewer that carry pictures load.

## Non-goals

- Cropping and compression controls (creator tools the legacy viewer reused).
- Editor support.
- Pictures in Text and Markdown exports.
- Adding linked pictures to the offline cache.

## Anti-goals

- Build codes that become huge without the player asking for it.
- A code exported by ICC-Neo that crashes the legacy viewer.

## Approaches

**Picture and selection** (chosen: 1)

1. Adding a picture also selects the choice. One step, right for the common
   free "custom" choice.
2. Fully separate. Nothing is spent without a click on the card, but a player
   can add a picture and find it missing from the backpack.

**Pictures in build codes** (chosen: 1)

1. Links always, uploaded files only on request.
2. Everything, always (legacy). Codes of hundreds of thousands of characters.
3. Links only. Uploaded files could not be shared at all.

## Behaviour

### On the choice

- A choice with `isImageUpload` shows a button: **Add picture**, or **Change
  picture** once it has one. Clicking it does not toggle the choice; clicking
  the card selects and deselects as usual.
- The button is disabled when the choice's requirements are not met. A picture
  already there stays and is shown.
- The button appears on choices in the main view, not in the backpack or search
  results.
- The player's picture replaces the choice's own image wherever the choice is
  shown (main view, backpack, backpack image export, details, search). It follows
  the choice's image layout, filters and "hide object images". The author's
  `imageSourceTooltip` is not shown on it.

### Dialog

- Pick a file (PNG, JPEG, WebP, GIF) or paste an `http(s)` link. Preview, and
  **Remove** when there is a picture.
- A file that cannot be read as an image is refused with a message.

### Selection

- Setting or changing a picture selects the choice if it is not selected (a
  multiple-selection choice goes to 1). If selection is refused (info row, not
  selectable, not enough points, limits), the picture is kept and the choice
  stays unselected.
- Adding a picture never takes anything away: if selecting would deselect
  another choice (full row, `deactivateOtherChoice`, a requirement that stops
  holding), the choice stays unselected. A click on the card still does it.
- A choice that clears the rest of the build when selected
  (`cleanACtivatedOnSelect`) is not selected by adding a picture; only a click on
  the card does that. Clearing done this way is not a reset: pictures are kept.
- Deselecting keeps the picture. Removing the picture leaves the selection as
  it is.
- Resetting the build and switching projects clear all pictures.
- A build holding only pictures counts as non-empty (saving, confirm prompts).

### Shrinking

Done with the browser's canvas; no image library. A file is kept unchanged when
its longest side is at most 1200 px and it is at most 500 KB. Otherwise it is
scaled to at most 1200 px and re-encoded: WebP where the browser can encode it,
else PNG for a PNG source, else JPEG. A re-encoded GIF loses its animation.

### Links

Obey "hide remote images".

### Saved builds

Builds store pictures (files as data URLs) and restore them; backups carry them.

### Build codes

- New format: links go in an `images=` section, base64url JSON of choice id →
  link, like `variables=` and `points=`. Each uploaded file is its own
  `file=<id>:<type>:<base64>` section, so it is not encoded twice.
- Legacy format: an upload choice is written as `id/IMG#<picture>` with every
  comma as `/CHAR#`, and never as a bare `id` (the legacy viewer crashes on a
  bare id of an upload choice). A selected one without a picture to include is
  `id/IMG#` with nothing after it. A picture on an unselected choice is left
  out, because this format would select it.
- Legacy format, multiple-selection upload choice: `id/ON#<n>` only. The legacy
  viewer never reads a picture for such a choice (no public project has one).
- New format: `images=` also carries pictures of unselected choices.
- Links are always included. The export panel offers **Include uploaded
  pictures** (off by default), shown only when the build has uploaded files.
- Loading a code replaces the whole build, pictures included: an uploaded file
  that the code does not carry is gone.
- On import, `images=` and `file=` entries are pictures; legacy `id/IMG#...` entries select
  the choice and set its picture. Only choices that are `isImageUpload` in the
  loaded project get a picture, and only `http(s)` links and base64 PNG, JPEG,
  WebP or GIF data URLs are accepted. Anything else is ignored.

## Constraints

- Logic in `app/lib/viewer`; stores, composables and components only wrap it.
- Pictures are build state held beside the selection; the loaded project is
  never modified.
- Tests run without a DOM, so sizing and format decisions are plain functions
  and only the canvas work touches the browser.

## Left to the builder

Component layout, dialog styling, and module boundaries within the constraints.
