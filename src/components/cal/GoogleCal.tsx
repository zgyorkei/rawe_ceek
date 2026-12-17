import { useCallback, useEffect, useState } from 'react';
import { googleAskedLine, googleCalHead, googleErrorLine, googlePlace, googleRunLine, googleWhatLine } from '../../lib/googleCal';
import { googleCalStatus, googleWriteNow, serviceHealth, type GoogleCalStatus, type GoogleWriteNowResult, type ServiceHealth } from '../../lib/localService';

// RW.CAL-SYNC.GOOGLE-API: the calendar panel's "Google Calendar" part. The service on this PC writes the sessions into
// the user's Google Calendar; this part shows whether it is on (or why not), the last write, the last error, and a Write
// now that goes through the service. It asks the local service only once opened: on the deployed site Chrome asks
// whether the page may reach this PC, and that question belongs to someone who opened this part, not to every visit.

export default function GoogleCal() {
  const [open, setOpen] = useState(false);
  const [health, setHealth] = useState<ServiceHealth | null | undefined>(undefined);
  const [status, setStatus] = useState<GoogleCalStatus | null | undefined>(undefined);
  const [asked, setAsked] = useState<GoogleWriteNowResult | null>(null);
  const place = googlePlace(health);
  const here = place.kind === 'here';

  useEffect(() => {
    if (!open) return;
    let live = true;
    const check = () => void serviceHealth().then((h) => { if (live) setHealth(h); });
    check();
    const timer = setInterval(check, 60_000);
    return () => { live = false; clearInterval(timer); };
  }, [open]);

  const refresh = useCallback(() => googleCalStatus().then(setStatus), []);
  useEffect(() => {
    if (!open || !here) return;
    let live = true;
    const check = () => void googleCalStatus().then((s) => { if (live) setStatus(s); });
    check();
    const timer = setInterval(check, status?.running ? 5_000 : 30_000);
    return () => { live = false; clearInterval(timer); };
  }, [open, here, status?.running]);

  const onWriteNow = async () => {
    setAsked(await googleWriteNow());
    await refresh();
  };

  let body: React.ReactNode = null;
  if (open) {
    if (place.kind === 'asking') body = <p className="gcal-line">Asking the local service...</p>;
    else if (place.kind === 'away') body = <p className="gcal-line">{place.text}</p>;
    else if (status === undefined) body = <p className="gcal-line">Asking the sync...</p>;
    else if (status === null) body = <p className="gcal-line">The sync does not answer on this PC yet (it may be starting, or older than this part: restart the service).</p>;
    else {
      const what = googleWhatLine(status);
      body = (
        <>
          <p className={`gcal-line gcal-head ${status.on ? 'on' : 'off'}`}>{googleCalHead(status)}</p>
          {what && <p className="gcal-line">{what}</p>}
          {status.notes.map((n) => <p key={n} className="gcal-line">{n}</p>)}
          <p className="gcal-line">{googleRunLine(status.lastWrite)}</p>
          <p className="gcal-line">{googleErrorLine(status)}</p>
          <p className="gcal-act">
            <button type="button" onClick={() => void onWriteNow()} disabled={!status.on || status.running !== null}>
              {status.running ? 'Writing...' : 'Write now'}
            </button>
            {googleAskedLine(asked) && <span>{googleAskedLine(asked)}</span>}
          </p>
        </>
      );
    }
  }

  return (
    <details className="gcal" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Google Calendar</summary>
      {body}
    </details>
  );
}
