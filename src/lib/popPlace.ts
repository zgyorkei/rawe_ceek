// Where a small popover sits (the photo credit's, RW.VIEWS.PHOTO-CREDITS.MAKE): under its button, or over it when there
// is no room under it, and always inside the calendar's frame. Pure, so a test can check it without a browser.

export interface Box { left: number; top: number; right: number; bottom: number }
export interface Spot { left: number; top: number; width: number }

export const POP_GAP = 6;
export const POP_MARGIN = 8;
/** The popover's width on a wide window (a month cell is far narrower and the popover covers its neighbours). */
export const POP_WIDTH = 280;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * `anchor` is the button, `frame` the calendar, `host` the cell, banner or card the button belongs to, all in viewport
 * coordinates; the answer is relative to `frame`. On a narrow window (a phone) the popover is the host's width and
 * starts at its edge ("full card width under the picture"); on a wide one it is POP_WIDTH wide, its right edge at the
 * button's, pulled back inside the frame.
 */
export function placePopover(anchor: Box, frame: Box, host: Box, height: number, narrow: boolean): Spot {
  const room = frame.right - frame.left - 2 * POP_MARGIN;
  const width = Math.max(0, Math.min(narrow ? host.right - host.left : POP_WIDTH, room));
  const wanted = narrow ? host.left : anchor.right - width;
  const left = clamp(wanted, frame.left + POP_MARGIN, frame.right - POP_MARGIN - width);
  const below = anchor.bottom + POP_GAP;
  const above = anchor.top - POP_GAP - height;
  const fitsBelow = below + height <= frame.bottom - POP_MARGIN;
  const top = fitsBelow || above < frame.top + POP_MARGIN ? clamp(below, frame.top + POP_MARGIN, Math.max(frame.top + POP_MARGIN, frame.bottom - POP_MARGIN - height)) : above;
  return { left: left - frame.left, top: top - frame.top, width };
}
