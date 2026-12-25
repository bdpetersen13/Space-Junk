import "server-only";

const sdoCredit = "Image: NASA/SDO and the AIA and HMI science teams";
const sohoCredit = "Image: SOHO/LASCO (ESA & NASA)";
const intervalMs = 900_000;

const products = [
  {
    id: "aia-193", title: "AIA 193 Å", provider: "SDO", path: "latest_1024_0193.jpg",
    alt: "The Sun's hot outer atmosphere at 193 angstroms",
    description: "Extreme ultraviolet at 193 Å shows the hot corona. Dark patches are coronal holes, where fast solar wind escapes.",
  },
  {
    id: "aia-171", title: "AIA 171 Å", provider: "SDO", path: "latest_1024_0171.jpg",
    alt: "Loops of illuminated material above the Sun at 171 angstroms",
    description: "Extreme ultraviolet at 171 Å shows bright loops of hot plasma tracing the Sun’s magnetic field.",
  },
  {
    id: "hmi", title: "HMI", provider: "SDO", path: "latest_1024_HMIIC.jpg",
    alt: "The Sun’s visible surface from the Helioseismic and Magnetic Imager",
    description: "This visible-light image shows the Sun’s surface. Sunspots appear as dark patches.",
  },
  {
    id: "lasco-c3", title: "LASCO C3", provider: "SOHO", path: "c3/1024/latest.jpg",
    alt: "SOHO coronagraph view of the space surrounding the Sun",
    description: "The coronagraph blocks the bright solar disc so we can see material streaming away from the Sun, including coronal mass ejections.",
  },
] as const;

export function getSolarImages(now: Date) {
  const sdo = process.env.SDO_IMAGE_BASE_URL || "https://sdo.gsfc.nasa.gov/assets/img/latest";
  const soho = process.env.SOHO_IMAGE_BASE_URL || "https://soho.nascom.nasa.gov/data/realtime";
  return products.map(({ path, ...product }) => {
    const { provider } = product;
    const base = (provider === "SDO" ? sdo : soho).replace(/\/$/, "");
    const url = new URL(`${base}/${path}`);
    url.searchParams.set("t", String(Math.floor(now.getTime() / intervalMs)));
    return { ...product, src: url.href, credit: provider === "SDO" ? sdoCredit : sohoCredit };
  });
}

export type SolarImage = ReturnType<typeof getSolarImages>[number];
