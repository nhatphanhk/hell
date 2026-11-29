export const MAGNET_RADIUS_PX = 160;
export const BUTTON_PULL = 0.35;
export const LABEL_PULL = 0.55;
export const MAX_LEVEL = 7;

/** Button and label offsets (px) for a pointer at (dx, dy) from the button's rest center. Zero at and beyond the radius. */
export function magnetOffset(dx: number, dy: number): { button: { x: number; y: number }; label: { x: number; y: number } } {
  if (Math.hypot(dx, dy) >= MAGNET_RADIUS_PX) return { button: { x: 0, y: 0 }, label: { x: 0, y: 0 } };
  return {
    button: { x: BUTTON_PULL * dx, y: BUTTON_PULL * dy },
    label: { x: LABEL_PULL * dx, y: LABEL_PULL * dy },
  };
}

/** Next greed level: 1..7, then 0 on the 8th activation. */
export const nextGreed = (level: number): number => (level >= MAX_LEVEL ? 0 : level + 1);

/** Coins in the hoard at a level: 2^level - 1. */
export const hoardFor = (level: number): number => 2 ** level - 1;
