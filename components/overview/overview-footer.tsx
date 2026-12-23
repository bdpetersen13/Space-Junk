import styles from "./overview.module.css";

const issTelemetry = { name: "WhereTheISS.at", href: "https://wheretheiss.at/" };
const panelSources = {
  apod: [{ name: "NASA APOD", href: "https://www.nasa.gov/get-involved/astronomy-picture-of-the-day-apod/" }],
  "overview-now": [issTelemetry, { name: "NOAA SWPC", href: "https://www.spaceweather.gov/" }],
  neows: [{ name: "NASA NeoWs", href: "https://api.nasa.gov/#NeoWS" }],
  "overview-tile-earth": [
    { name: "NASA EONET", href: "https://eonet.gsfc.nasa.gov/" },
    { name: "USGS", href: "https://earthquake.usgs.gov/earthquakes/" },
    { name: "GDACS", href: "https://www.gdacs.org/" },
    { name: "NOAA Global Monitoring Laboratory", href: "https://gml.noaa.gov/ccgg/trends/" },
  ],
  "overview-tile-orbit": [{ name: "CelesTrak", href: "https://celestrak.org/" }],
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
