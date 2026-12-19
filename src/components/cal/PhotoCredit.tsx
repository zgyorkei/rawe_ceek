import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { artOf, creditParts } from '../../lib/circuitArt';
import { placePopover, type Spot } from '../../lib/popPlace';
import type { Round } from '../../lib/raceData';
import ExternalLink from '../ExternalLink';

// The photo credit (RW.VIEWS.PHOTO-CREDITS.MAKE, the user's pick A on the design page: "the small info button for the
// photo credit"). One real button per picture:
//   variant "mark": the small round "i" beside the day number in a month cell (and on the day card of a phone);
//   variant "line": the "i" with a short line, "Photo: author, licence", at the foot of a list banner or a weekend
//   card's header; a tap on it opens the full credit.
// The full credit is a small popover (the file, its author, the licence and its link, the file's page and the change
// made) that sits under the button, over the cells and cards that would clip it (it is drawn in the calendar's frame,
// not inside the cell), as wide as the card on a phone. A second tap, Escape, a tap outside, a scroll or a resize
// closes it. Its links open in a new browser tab (ExternalLink). The picture itself stays decoration for a screen
// reader; the credit is this button's, in the day sheet's foot and on About.

export function PhotoCredit({ round, variant }: { round: Round; variant: 'mark' | 'line' }) {
  const picture = artOf(round)?.picture ?? null;
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = host !== null;

  const close = useCallback((back: boolean) => {
    setHost(null);
    setSpot(null);
    if (back) btn.current?.focus();
  }, []);

  // Under the button, inside the calendar's frame; measured before the first paint.
  useLayoutEffect(() => {
    const b = btn.current;
    const p = pop.current;
    if (!host || !b || !p) return;
    const cell = b.closest<HTMLElement>('.cell, .lh, .wh') ?? b;
    setSpot(placePopover(b.getBoundingClientRect(), host.getBoundingClientRect(), cell.getBoundingClientRect(), p.offsetHeight, host.dataset.mode === 'narrow'));
  }, [host]);

  // Focus moves into the popover once it is shown (a hidden element cannot take it), so a keyboard or a screen reader lands on the credit.
  useEffect(() => {
    if (spot) pop.current?.focus({ preventScroll: true });
  }, [spot]);

  // The ways out: Escape, a tap or click outside, a scroll, a resize.
  useEffect(() => {
    if (!host) return undefined;
    const inside = (t: EventTarget | null) => t instanceof Node && (btn.current?.contains(t) || pop.current?.contains(t));
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(true); };
    const down = (e: PointerEvent) => { if (!inside(e.target)) close(false); };
    const scroll = (e: Event) => { if (!inside(e.target)) close(false); };
    const away = () => close(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down, true);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', away);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', down, true);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', away);
    };
  }, [host, close]);

  if (!picture) return null;
  const c = creditParts(picture);
  const name = variant === 'line' ? `${c.short}, show the full credit` : `Photo credit, ${round.city}`;

  // The popover is at the end of the calendar's frame, so Tab would skip it: leaving it at either end returns to the button.
  const tab = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const links = [...e.currentTarget.querySelectorAll('a')];
    const at = document.activeElement;
    const first = links[0] ?? e.currentTarget;
    const last = links[links.length - 1] ?? e.currentTarget;
    if ((!e.shiftKey && at === last) || (e.shiftKey && (at === first || at === e.currentTarget))) {
      e.preventDefault();
      close(true);
    }
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`pc ${variant}${open ? ' on' : ''}`}
        aria-label={name}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close(false) : setHost(btn.current?.closest<HTMLElement>('.rw') ?? null))}
      >
        <i className="pci" aria-hidden="true">i</i>
        {variant === 'line' && <span className="pcs">{c.short}</span>}
      </button>
      {host &&
        createPortal(
          <div
            ref={pop}
            id={id}
            className="pcp"
            role="dialog"
            aria-label={`Photo credit, ${round.city}`}
            tabIndex={-1}
            style={spot ? { left: spot.left, top: spot.top, width: spot.width } : { left: 0, top: 0, visibility: 'hidden' }}
            onKeyDown={tab}
          >
            <strong>{c.title}</strong>
            <p>by {c.author}</p>
            <p>
              {c.licence}
              {c.licenceUrl && (
                <>
                  {' '}(<ExternalLink href={c.licenceUrl} aria-label={`${c.licence} licence, opens in a new tab`}>licence</ExternalLink>)
                </>
              )}
              {c.page && (
                <>
                  {' · '}
                  <ExternalLink href={c.page} aria-label="File page on Wikimedia Commons, opens in a new tab">file page</ExternalLink>
                </>
              )}
            </p>
            <p>{c.via}</p>
          </div>,
          host,
        )}
    </>
  );
}
