import ExternalLink from '../components/ExternalLink';
import { InstallButton } from '../components/StatusLines';
import SettingsBackup from '../components/SettingsBackup';
import { allCredits, pictureCredit } from '../lib/circuitArt';
import { CREDIT_URL } from '../lib/weather';
import { APP } from '../../app.config';

// About: what the app is, the install, and the notices for what it shows (RW.RESEARCH 4.10): the outlines, the flags,
// the corner pictures (one line each, from the record scripts/circuit-art.mjs stored), the weather. RW.BACKUP: the user's own
// settings, exported to a file and imported from one (components/SettingsBackup.tsx).

export default function About() {
  const credits = allCredits();
  return (
    <section className="about">
      <h1>{APP.title}</h1>
      <p>
        A racing calendar for Formula 1, Formula 2, Formula 3, F1 Academy, the FIA WEC and Formula E, for private use. One
        app on the phone and on the PC: on a PC, install it from Chrome (the install icon in the address bar, or the button
        below) and it opens in its own window with the desktop layout.
      </p>
      <InstallButton />
      <h2>Notifications</h2>
      <p>
        The week ahead on Monday at 09:00, a reminder 1 day and 1 hour before each session, and a finished session&rsquo;s results (with no winner
        named unless you turn that on, as the calendar hides winners by default). Turn them on under Series settings, on each device that should get them;
        which series and kinds go is chosen there too, for every device at once.
      </p>
      <ul className="install-steps">
        <li>Android and a PC: open the app in Chrome, go to Series settings (in the menu) and tap Turn on on this device; Chrome asks once.</li>
        <li>
          iPhone and iPad (iOS 16.4 or later): notifications reach only the app on the Home Screen, never a Safari tab. Open the site in Safari, tap
          Share, then Add to Home Screen, then Add. Open Rawe Ceek from the Home Screen, sign in, go to Series settings (in the menu) and tap Turn on on this device, then
          Allow.
        </li>
      </ul>
      <p>
        Unofficial private fan app, not affiliated with or endorsed by Formula 1, the FIA, Ferrari, the LEGO Group, any
        circuit, team, driver or series. Their marks belong to their owners; the app shows no logo or wordmark.
      </p>
      <SettingsBackup />
      <h2>Credits</h2>
      <ul className="credits">
        <li>
          Track outlines: <ExternalLink href="https://github.com/f1db/f1db">F1DB</ExternalLink>,{' '}
          <ExternalLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</ExternalLink>, SVG assets by Jules Roy; recoloured and resized
          for this app.
        </li>
        {credits.outlines.map(({ key, name, outline }) => (
          <li key={key}>
            {name} outline ({outline.layout}): <ExternalLink href={outline.page}>{outline.source}</ExternalLink>, recoloured.
          </li>
        ))}
        <li>
          Flags: <ExternalLink href="https://github.com/lipis/flag-icons">flag-icons</ExternalLink>, Copyright (c) 2013 Panayiotis Lipiridis, MIT License
          (the text ships in /flags/LICENSE.txt).
        </li>
        <li>
          Font: <ExternalLink href="https://fonts.google.com/specimen/Titillium+Web">Titillium Web</ExternalLink>, Copyright (c) 2009-2011 Accademia di
          Belle Arti di Urbino and students of MA course of Visual design,{' '}
          <ExternalLink href="https://openfontlicense.org">SIL Open Font License 1.1</ExternalLink> (the text ships in /fonts/titillium-web/OFL.txt). An open
          font that gives no right to any Formula 1 or FIA mark.
        </li>
        <li>
          Weather: <ExternalLink href={CREDIT_URL}>Weather data by Open-Meteo.com</ExternalLink>, CC BY 4.0.
        </li>
        {credits.pictures.map(({ key, corner, picture }) => (
          <li key={key}>
            {corner}: <ExternalLink href={picture.page}>{pictureCredit(picture)}</ExternalLink>
            {picture.licenceUrl && <> (<ExternalLink href={picture.licenceUrl}>licence</ExternalLink>)</>}
          </li>
        ))}
      </ul>
    </section>
  );
}
