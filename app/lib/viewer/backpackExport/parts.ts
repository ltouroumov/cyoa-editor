export type Box = { top: number; bottom: number; item: number };

export type Block = {
  top: number;
  bottom: number;
  items: number[];
  /** A header: it must not be the last block of a part. */
  keepWithNext: boolean;
};

const MAX_AREA = 16_000_000;
const MAX_SIDE = 16_384;

/** Cards whose vertical ranges overlap sit on one line and are cut together. */
export function groupLines(boxes: Box[]): Block[] {
  const lines: Block[] = [];
  for (const { item, top, bottom } of boxes) {
    const line = lines.at(-1);
    if (line && top < line.bottom && bottom > line.top) {
      line.top = Math.min(line.top, top);
      line.bottom = Math.max(line.bottom, bottom);
      line.items.push(item);
    } else {
      lines.push({ top, bottom, items: [item], keepWithNext: false });
    }
  }
  return lines;
}

/** Splits blocks, in document order, into parts no taller than `maxHeight`. */
export function planParts(blocks: Block[], maxHeight: number): Block[][] {
  // A header and what follows it move as one unit
  const units: Block[][] = [];
  blocks.forEach((block, i) => {
    if (i > 0 && blocks[i - 1].keepWithNext) units.at(-1)!.push(block);
    else units.push([block]);
  });

  const parts: Block[][] = [];
  for (const unit of units) {
    const part = parts.at(-1);
    if (part && unit.at(-1)!.bottom - part[0].top <= maxHeight) {
      part.push(...unit);
    } else {
      parts.push([...unit]);
    }
  }
  return parts;
}

/** How far a part must shrink for a canvas to hold it. */
export function partScale(width: number, height: number): number {
  return Math.min(
    1,
    Math.sqrt(MAX_AREA / (width * height)),
    MAX_SIDE / width,
    MAX_SIDE / height,
  );
}
