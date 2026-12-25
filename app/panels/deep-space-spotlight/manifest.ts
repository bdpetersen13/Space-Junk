export type SpotlightEntry = {
  id: string;
  mission: string;
  title: string;
  releasedOn: string;
  media:
    | { kind: "image"; src: string; width?: number; height?: number }
    | { kind: "video"; pageUrl: string; posterSrc?: string };
  alt: string;
  summary: string;
  credit: string;
  articleUrl: string;
  apodDate?: string;
  addedOn: string;
};

const ROMAN_MISSION = "Nancy Grace Roman Space Telescope";
const RELEASE_DATE = "2026-12-07";
const ADDED_ON = "2026-12-23";
const WP_UPLOADS = "https://www.nasa.gov/wp-content/uploads/2026/12";
const ROMAN_ARTICLES = "https://science.nasa.gov/missions/roman-space-telescope";

export const SPOTLIGHT_UPDATED_ON = ADDED_ON;

export const spotlightManifest: readonly SpotlightEntry[] = [
  {
    id: "roman-first-seven",
    mission: ROMAN_MISSION,
    title: "Roman's first images (collage)",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/roman-first-7.jpg`,
      width: 1920,
      height: 1080,
    },
    alt: "Collage of the first seven wide-field infrared views and coronagraph demonstration from NASA's Nancy Grace Roman Space Telescope.",
    summary: "Roman's first-light showcase spans nearby star-forming nebulae, our galaxy's crowded core, a distant galaxy cluster with spectra, and direct starlight suppression. Together these wide-field infrared views preview surveys that map vast regions of sky far faster than earlier space telescopes.",
    credit: "NASA, Caltech/IPAC, STScI; Image Processing: Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Joseph DePasquale (STScI), Dario Fadda (STScI), Vihang Mehta (Caltech/IPAC), Maxime Rizzo (NASA Goddard), Garreth Ruane (JPL), Joon Seo (JPL)",
    articleUrl: "https://www.nasa.gov/news-release/nasa-releases-first-images-from-nancy-grace-roman-space-telescope/",
    addedOn: ADDED_ON,
  },
  {
    id: "roman-carina",
    mission: ROMAN_MISSION,
    title: "Carina Nebula Complex",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/carina-crop.jpg`,
      width: 1920,
      height: 1200,
    },
    alt: "Infrared mosaic of glowing dust pillars, cavities, and dense star fields across the Carina Nebula Complex.",
    summary: "Roman assembled this billion-pixel mini mosaic of the Carina Nebula in just nine hours, a survey that would have taken earlier space observatories more than a month. Infrared light pierces obscuring dust to expose young stars sculpting surrounding gas clouds.",
    credit: "NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Alyssa Pagan (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)",
    articleUrl: `${ROMAN_ARTICLES}/nasas-roman-sees-stellar-melting-pot-in-carina-nebula-complex`,
    apodDate: "2026-12-08",
    addedOn: ADDED_ON,
  },
  {
    id: "roman-milky-way-core",
    mission: ROMAN_MISSION,
    title: "Milky Way core",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/galactic-center-crop.jpg`,
      width: 1920,
      height: 1200,
    },
    alt: "Dense tapestry of hundreds of millions of stars and dark dust filaments surrounding the central bulge of the Milky Way.",
    summary: "Spanning 28 Roman fields of view, this panorama resolves roughly 300 million stars toward the heart of the Milky Way. Part of this region will be monitored repeatedly during the Galactic Bulge Time-Domain Survey.",
    credit: "NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)",
    articleUrl: `${ROMAN_ARTICLES}/nasas-roman-reveals-milky-way-heart-home-of-monster-black-hole/`,
    apodDate: "2026-12-10",
    addedOn: ADDED_ON,
  },
  {
    id: "roman-lmc",
    mission: ROMAN_MISSION,
    title: "Large Magellanic Cloud core",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/lmc-crop.jpg`,
      width: 1920,
      height: 1200,
    },
    alt: "Packed stellar bar and dust lanes in the central region of the Large Magellanic Cloud dwarf galaxy.",
    summary: "Originally observed as an instrument calibration target, the Large Magellanic Cloud was imaged deeper to resolve its crowded central bar of stars. Roman's wide detector captures millions of neighboring stars in a single pointing.",
    credit: "NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)",
    articleUrl: `${ROMAN_ARTICLES}/nasas-roman-captures-oddball-stars-blinking-in-large-magellanic-cloud/`,
    addedOn: ADDED_ON,
  },
  {
    id: "roman-fornax-a",
    mission: ROMAN_MISSION,
    title: "Ghostly galaxy Fornax A",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/fornax-a-crop.jpg`,
      width: 1920,
      height: 1200,
    },
    alt: "Elliptical galaxy NGC 1316 surrounded by faint tidal shells beside companion spiral galaxy NGC 1317.",
    summary: "Located about 65 million light-years away, NGC 1316 (Fornax A) displays faint outer shells and dust lanes left by past galactic mergers alongside neighboring spiral NGC 1317. Roman's wide field captures both galaxies and their extended halo structure in one frame.",
    credit: "NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)",
    articleUrl: `${ROMAN_ARTICLES}/in-single-new-image-nasas-roman-captures-galaxy-in-flux`,
    addedOn: ADDED_ON,
  },
  {
    id: "roman-abell-3128",
    mission: ROMAN_MISSION,
    title: "Abell 3128 galaxy cluster",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/abell3128-crop.jpg`,
      width: 1920,
      height: 1200,
    },
    alt: "Wide-field infrared view of hundreds of golden and blue galaxies clustered across Abell 3128.",
    summary: "Abell 3128 gathers several hundred galaxies roughly 800 million light-years from Earth against a backdrop of even more distant systems. It is the only release in Roman's first-light set that pairs wide-field imaging with slitless spectroscopy.",
    credit: "NASA, Caltech/IPAC, STScI; Image Processing: Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Joseph DePasquale (STScI), Dario Fadda (STScI), Vihang Mehta (Caltech/IPAC), Maxime Rizzo (NASA-GSFC)",
    articleUrl: `${ROMAN_ARTICLES}/nasas-roman-reveals-cosmic-confetti-sprinkled-in-distant-galaxy-cluster/`,
    addedOn: ADDED_ON,
  },
  {
    id: "roman-orion",
    mission: ROMAN_MISSION,
    title: "Orion Nebula",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "image",
      src: `${WP_UPLOADS}/orion-crop.jpg`,
      width: 1920,
      height: 1200,
    },
    alt: "Eight-field infrared mosaic of swirling gas ridges, dark globules, and newborn stars across the Orion Nebula.",
    summary: "Eight Roman fields of view were stitched together to trace widespread star birth across the Orion Nebula and its outskirts. Infrared wavelengths reveal embedded protostars and cool substellar objects hidden in visible light.",
    credit: "NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard)",
    articleUrl: `${ROMAN_ARTICLES}/nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth`,
    addedOn: ADDED_ON,
  },
  {
    id: "roman-beta-carinae",
    mission: ROMAN_MISSION,
    title: "Nearby star Beta Carinae (coronagraph video)",
    releasedOn: RELEASE_DATE,
    media: {
      kind: "video",
      pageUrl: `${ROMAN_ARTICLES}/nasas-roman-successfully-masks-glare-of-nearby-star-beta-carinae`,
    },
    alt: "Coronagraph Instrument sequence demonstrating active suppression of bright starlight around nearby star Beta Carinae.",
    summary: "Roman's Coronagraph Instrument used deformable mirrors and precision masks to cancel the glare of naked-eye star Beta Carinae in space. The demonstration validates active wavefront control technologies needed by future observatories to image faint rocky worlds.",
    credit: "NASA, JPL, Caltech/IPAC, STScI; Image Processing: Garreth Ruane (JPL), Joon Seo (JPL), Robert Hurt (Caltech/IPAC)",
    articleUrl: `${ROMAN_ARTICLES}/nasas-roman-successfully-masks-glare-of-nearby-star-beta-carinae`,
    addedOn: ADDED_ON,
  },
];
