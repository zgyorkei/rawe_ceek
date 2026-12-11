import ExternalLink from '../components/ExternalLink';
import { InstallButton } from '../components/StatusLines';
import { allCredits, pictureCredit } from '../lib/circuitArt';
import { CREDIT_URL } from '../lib/weather';
import { APP } from '../../app.config';

// About: what the app is, the install, and the notices for what it shows (RW.RESEARCH 4.10): the outlines, the flags,
// the corner pictures (one line each, from the record scripts/circuit-art.mjs stored), the weather.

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
      <p>
        Unofficial private fan app, not affiliated with or endorsed by Formula 1, the FIA, Ferrari, the LEGO Group, any
        circuit, team, driver or series. Their marks belong to their owners; the app shows no logo or wordmark.
      </p>
      <h2>Credits</h2>
      <ul className="credits">
        <li>
          Track outlines: <ExternalLink href="https://github.com/f1db/f1db">F1DB</ExternalLink>,{' '}
          <ExternalLink href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</ExternalLink>, SVG assets by Jules Roy; recoloured and resized
          for this app.
        </li>
        {credits.outlines.filter((o) => !o.startsWith('F1DB')).map((o) => <li key={o}>Le Mans outline (2002 layout): {o}.</li>)}
        <li>
          Flags: <ExternalLink href="https://github.com/lipis/flag-icons">flag-icons</ExternalLink>, Copyright (c) 2013 Panayiotis Lipiridis, MIT License
          (the text ships in /flags/LICENSE.txt).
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
