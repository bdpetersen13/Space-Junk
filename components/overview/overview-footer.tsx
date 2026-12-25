import styles from "./overview.module.css";

const issTelemetry = { name: "WhereTheISS.at", href: "https://wheretheiss.at/" };
const launchLibrary = { name: "Launch Library 2", href: "https://thespacedevs.com/llapi" };
const noaaSwpc = { name: "NOAA SWPC", href: "https://www.spaceweather.gov/" };
const jplCneos = { name: "NASA/JPL CNEOS", href: "https://cneos.jpl.nasa.gov/" };
const imoShowers = { name: "IMO Meteor Shower Calendar", href: "https://www.imo.net/meteor-shower-calendar-2027/" };
const usgs = { name: "USGS", href: "https://earthquake.usgs.gov/earthquakes/" };
const gdacs = { name: "GDACS", href: "https://www.gdacs.org/" };
const noaaNhc = { name: "NOAA NHC", href: "https://www.nhc.noaa.gov/" };
const celestrak = { name: "CelesTrak", href: "https://celestrak.org/" };
const astronomyEngine = { name: "astronomy-engine", href: "https://github.com/cosinekitty/astronomy" };
const panelSources = {
  apod: [{ name: "NASA APOD", href: "https://www.nasa.gov/get-involved/astronomy-picture-of-the-day-apod/" }],
  "overview-alerts": [noaaSwpc, gdacs, noaaNhc, usgs],
  "overview-now": [issTelemetry, noaaSwpc, launchLibrary],
  "overview-timeline": [launchLibrary, jplCneos, celestrak, noaaSwpc, gdacs, usgs, imoShowers, astronomyEngine],
  neows: [jplCneos],
  "overview-tile-near-earth": [jplCneos],
  "overview-tile-sky": [imoShowers],
  "overview-tile-earth": [
    { name: "NASA EONET", href: "https://eonet.gsfc.nasa.gov/" },
    usgs,
    gdacs,
    { name: "NOAA Global Monitoring Laboratory", href: "https://gml.noaa.gov/ccgg/trends/" },
  ],
  "overview-tile-orbit": [celestrak],
  "overview-tile-launches-crew": [launchLibrary],
  "overview-tile-deep-space": [
    { name: "NASA DSN Now", href: "https://eyes.nasa.gov/apps/dsn-now/dsn.html" },
    { name: "JPL Horizons", href: "https://ssd.jpl.nasa.gov/horizons/" },
    { name: "Roman Space Telescope", href: "https://science.nasa.gov/mission/roman-space-telescope" },
  ],
};

export function OverviewFooter({ panels }: { panels: readonly (keyof typeof panelSources)[] }) {
  const sources = new Map(panels.flatMap((id) => panelSources[id]).map((source) => [source.href, source]));
  sources.set("https://svs.gsfc.nasa.gov/2915/", {
    name: "NASA Blue Marble", href: "https://svs.gsfc.nasa.gov/2915/",
  });

  return (
    <footer className={styles.footer}>
      <h2 className={styles.sectionHeading}>Data sources</h2>
      <ul>
        {Array.from(sources.values(), ({ name, href }) => <li key={href}><a href={href}>{name}</a></li>)}
        <li><a href="#how-this-works">How this works</a></li>
      </ul>
      <section id="how-this-works" aria-labelledby="how-this-works-heading">
        <h2 className={styles.sectionHeading} id="how-this-works-heading">How this works</h2>
        <p>This page refreshes every 30 seconds while it’s visible. Panels share cached data and follow each source’s update schedule.</p>
      </section>
    </footer>
  );
}
