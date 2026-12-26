# Viewer row and choice layouts — design

## Intent

Parity sub-project B. Viewer users want projects to use two row settings that
ICC-Neo ignores today: the row template (`row.template`) and half-width rows
(`row.width`). In a sample of 156 readable projects from the public index, about
50 used row templates and 7 used half-width rows.

Choice templates (`obj.template`) are already read, but their side layouts do not
behave well. Checked in the browser on 2026-12-26:

- The image column is always a third of the card, whatever the image's size. A
  small image is scaled up.
- A side layout with no image leaves that third empty.
- Cards keep the side layout however narrow they are.

## Goals

- Image-left, image-right and image-bottom row templates have a visible effect.
- Choice side layouts follow the same image column rules as rows.
- Flagged rows sit two to a line on wide screens.

## Non-goals

- Pixel fidelity with the legacy viewer.
- Backpack row layout, which is due a redesign and stays as it is.
- Button rows, which belong to a later sub-project.
- Editor support.

## Behaviour

### Row templates

| `template` | Layout |
|---|---|
| `1`, missing or unknown | image, then title and text |
| `2` | title and text on the left, image on the right |
| `3` | image on the left, title and text on the right |
| `4` | title and text, then image |

- Choices always come below the image, title and text.
- Side layouts apply above 1000px. Below that they look like template `1`.
- In a side layout the image has its own column beside both title and text:

  ```
  [image] [title]
  [image] [text ]
  ```

- The image column is only as wide as the image needs. Title and text take the
  rest.
- The image column never exceeds half the row. The project's row image width
  setting (`rowImageWidth`) lowers that limit when it is under 50%.
- The image is centred vertically against the title and text.
- A side layout with no image to show (none set, or row images hidden) gives the
  title and text the full width.
- Row background and border stay around the title and text only, as in
  template `1`.

### Choice templates

| `template` | Layout |
|---|---|
| `1`, missing or unknown | image, then title and text |
| `2` | image on the left, title and text on the right |
| `3` | title and text on the left, image on the right |

The numbers for `2` and `3` are the reverse of the row ones, as in the legacy
data.

- The image column follows the row rules: only as wide as the image needs, at
  most half the card (`objectImageWidth` lowers that limit when under 50%),
  centred vertically, and absent when there is no image to show.
- Where the project fixes the image height, the image's width follows its
  proportions up to the column limit, then the object-fit setting applies.
- Addons stay in the text column.
- A card narrower than 300px uses template `1`. This looks at the card, not the
  window, because cards in a row of many are narrow on any screen.
- The backpack shows choices with these layouts too, since it draws the same
  cards.

### Half-width rows

- A row with `width` set takes half the line on screens wider than 1200px, and
  the full width otherwise.
- Consecutive half-width rows pair up. A single one takes the left half.
- A row hidden by its requirements leaves no gap.
- Choices keep the row's "choices per row" setting, relative to the half row,
  as in the legacy viewer.

## Approaches

1. **CSS responsive rules (chosen).** A class per template and for half width;
   media queries do the breakpoints. No script, nothing to recompute on resize.
2. **Window width in JavaScript,** as the legacy viewer does. Same result, with
   listeners and re-renders for nothing.

## Constraints

- Logic goes in `app/lib`; components only apply it.
- `template` and `width` are added to the V1 row type and schema. Existing
  projects without them behave as before.

## Left to the builder

Class names, how the existing per-row style variables map onto the side layouts,
and the test layout.
