export const emptyDsnFeedXml = `<?xml version="1.0" encoding="UTF-8"?>
<dsn>
  <station name="gdscc" friendlyName="Goldstone" timeUTC="1797745716000" timeZoneOffset="-28800000.0" />
  <station name="mdscc" friendlyName="Madrid" timeUTC="1797745716000" timeZoneOffset="3600000.0" />
  <station name="cdscc" friendlyName="Canberra" timeUTC="1797745716000" timeZoneOffset="39600000.0" />
  <timestamp>1797745716000</timestamp>
</dsn>`;

export const sitesOnlyDsnConfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <sites>
    <site name="gdscc" friendlyName="Goldstone">
      <dish name="DSS14" friendlyName="DSS 14" type="70M" />
      <dish name="DSS26" friendlyName="DSS 26" type="34M" />
    </site>
    <site name="mdscc" friendlyName="Madrid">
      <dish name="DSS63" friendlyName="DSS 63" type="70M" />
      <dish name="DSS54" friendlyName="DSS 54" type="34MHEF" />
    </site>
    <site name="cdscc" friendlyName="Canberra">
      <dish name="DSS43" friendlyName="DSS 43" type="70M" />
      <dish name="DSS34" friendlyName="DSS 34" type="34MHEF" />
    </site>
  </sites>
  <spacecraftMap />
</config>`;

export const dsnConfigFixtureXml = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <sites>
    <site name="gdscc" friendlyName="Goldstone">
      <dish name="DSS14" friendlyName="DSS 14" type="70M" />
      <dish name="DSS24" friendlyName="DSS 24" type="34M" />
      <dish name="DSS26" friendlyName="DSS 26" type="34M" />
    </site>
    <site name="mdscc" friendlyName="Madrid">
      <dish name="DSS63" friendlyName="DSS 63" type="70M" />
      <dish name="DSS54" friendlyName="DSS 54" type="34MHEF" />
    </site>
    <site name="cdscc" friendlyName="Canberra">
      <dish name="DSS43" friendlyName="DSS 43" type="70M" />
      <dish name="DSS34" friendlyName="DSS 34" type="34MHEF" />
    </site>
  </sites>
  <spacecraftMap>
    <spacecraft name="jwst" explorerName="jwst" friendlyName="James Webb Space Telescope" />
    <spacecraft name="vgr1" explorerName="vgr1" friendlyName="Voyager 1" />
    <spacecraft name="jno" explorerName="juno" friendlyName="Juno" />
    <spacecraft name="eurc" explorerName="clipper" friendlyName="Europa Clipper" />
  </spacecraftMap>
</config>`;

/**
 * Feed with targets JWST, VGR1 (on two dishes), DSN, TEST (id=99), plus an idle dish and empty windSpeed="".
 * Satisfies AC-DSP-01 (2 distinct real spacecraft) and AC-DSP-02 (all rtlt="-1").
 */
export const dsnAc01FeedXml = `<?xml version="1.0" encoding="UTF-8"?>
<dsn>
  <station name="gdscc" friendlyName="Goldstone" timeUTC="1797745716000" timeZoneOffset="-28800000.0" />
  <dish name="DSS26" azimuthAngle="133" elevationAngle="58" windSpeed="12.4" isMSPA="false" isArray="false" isDDOR="false" activity="Spacecraft Telemetry, Tracking, and Command">
    <downSignal active="true" signalType="data" dataRate="28000000" frequency="0" band="K" power="-91" spacecraft="JWST" spacecraftID="-170" />
    <downSignal active="true" signalType="data" dataRate="40000" frequency="0" band="S" power="-114" spacecraft="JWST" spacecraftID="-170" />
    <upSignal active="true" signalType="data" dataRate="0" frequency="0" band="S" power="0.1" spacecraft="JWST" spacecraftID="-170" />
    <downSignal active="false" signalType="none" dataRate="0" frequency="0" band="X" power="-480" spacecraft="JWST" spacecraftID="-170" />
    <target name="JWST" id="170" uplegRange="-1" downlegRange="-1" rtlt="-1" />
  </dish>
  <dish name="DSS14" azimuthAngle="0" elevationAngle="90" windSpeed="" isMSPA="false" isArray="false" isDDOR="false" activity="Engineering Upgrades">
    <target name="DSN" id="0" uplegRange="-1" downlegRange="-1" rtlt="-1" />
  </dish>
  <dish name="DSS24" azimuthAngle="180" elevationAngle="45" windSpeed="5.0" isMSPA="false" isArray="false" isDDOR="false" activity="Idle" />
  <station name="mdscc" friendlyName="Madrid" timeUTC="1797745716000" timeZoneOffset="3600000.0" />
  <dish name="DSS63" azimuthAngle="212" elevationAngle="34" windSpeed="8.1" isMSPA="false" isArray="false" isDDOR="false" activity="Spacecraft Telemetry, Tracking, and Command">
    <downSignal active="true" signalType="data" dataRate="160" frequency="0" band="X" power="-158" spacecraft="VGR1" spacecraftID="-31" />
    <target name="VGR1" id="31" uplegRange="-1" downlegRange="-1" rtlt="-1" />
  </dish>
  <dish name="DSS54" azimuthAngle="110" elevationAngle="22" windSpeed="6.0" isMSPA="false" isArray="false" isDDOR="false" activity="System Integration Testing">
    <target name="TEST" id="99" uplegRange="-1" downlegRange="-1" rtlt="-1" />
  </dish>
  <station name="cdscc" friendlyName="Canberra" timeUTC="1797745716000" timeZoneOffset="39600000.0" />
  <dish name="DSS43" azimuthAngle="45" elevationAngle="61" windSpeed="15.2" isMSPA="false" isArray="false" isDDOR="false" activity="Spacecraft Telemetry, Tracking, and Command">
    <downSignal active="true" signalType="data" dataRate="160" frequency="0" band="X" power="-159" spacecraft="VGR1" spacecraftID="-31" />
    <target name="VGR1" id="31" uplegRange="-1" downlegRange="-1" rtlt="-1" />
  </dish>
  <timestamp>1797745716000</timestamp>
</dsn>`;

export const dsnJunoFeedXml = `<?xml version="1.0" encoding="UTF-8"?>
<dsn>
  <station name="gdscc" friendlyName="Goldstone" timeUTC="1797745716000" timeZoneOffset="-28800000.0" />
  <dish name="DSS26" azimuthAngle="140" elevationAngle="52" windSpeed="4" isMSPA="false" isArray="false" isDDOR="false" activity="Spacecraft Telemetry, Tracking, and Command">
    <downSignal active="true" signalType="data" dataRate="18200" frequency="0" band="X" power="-134" spacecraft="JNO" spacecraftID="-61" />
    <target name="JNO" id="61" uplegRange="-1" downlegRange="-1" rtlt="-1" />
  </dish>
  <station name="mdscc" friendlyName="Madrid" timeUTC="1797745716000" timeZoneOffset="3600000.0" />
  <station name="cdscc" friendlyName="Canberra" timeUTC="1797745716000" timeZoneOffset="39600000.0" />
  <timestamp>1797745716000</timestamp>
</dsn>`;

export const horizonsFleetDefaults: Record<string, { target: string; delta: number; deldot: number }> = {
  "-31": { target: "Voyager 1 (spacecraft) (-31)", delta: 173.478124970796, deldot: 12.0980743 },
  "-32": { target: "Voyager 2 (spacecraft) (-32)", delta: 145.483280365321, deldot: 24.1381102 },
  "-98": { target: "New Horizons (spacecraft) (-98)", delta: 67.2547250761139, deldot: 23.9970412 },
  "-49": { target: "Lucy (spacecraft) (-49)", delta: 6.07601139234632, deldot: -12.3831045 },
  "-61": { target: "Juno (spacecraft) (-61)", delta: 4.75389887232744, deldot: -25.0502218 },
  "-96": { target: "Parker Solar Probe (spacecraft) (-96)", delta: 1.44642662953066, deldot: 23.9681123 },
  "-255": { target: "Psyche (spacecraft) (-255)", delta: 1.37424110112488, deldot: -11.7820194 },
  "-144": { target: "Solar Orbiter (spacecraft) (-144)", delta: 0.58821350175321, deldot: 2.3801142 },
  "-159": { target: "Europa Clipper (spacecraft) (-159)", delta: 0.10938661617034, deldot: 12.0580441 },
  "-170": { target: "James Webb Space Telescope (spacecraft) (-170)", delta: 0.01138151698756, deldot: 0.0015 },
};

export function makeHorizonsResponse(command: string, overrideDelta?: number, overrideDeldot?: number) {
  const cleanId = command.replace(/^'|'$/g, "");
  const entry = horizonsFleetDefaults[cleanId] ?? {
    target: `Spacecraft (${cleanId})`,
    delta: 1.0,
    deldot: 0.5,
  };
  const delta = overrideDelta ?? entry.delta;
  const deldot = overrideDeldot ?? entry.deldot;
  return {
    signature: { source: "NASA/JPL Horizons API", version: "1.2" },
    result: [
      "*******************************************************************************",
      `Target body name: ${entry.target}                {source: JPL}`,
      "Center body name: Earth (399)                                    {source: DE441}",
      "*******************************************************************************",
      " Date__(UT)__HR:MN                 delta      deldot",
      "*******************************************************************************",
      "$$SOE",
      ` 2026-Dec-23 00:00     ${delta.toFixed(12)}  ${deldot.toFixed(7)}`,
      "$$EOE",
      "*******************************************************************************",
    ].join("\n"),
  };
}

export const horizonsNoEphemerisResponse = {
  signature: { source: "NASA/JPL Horizons API", version: "1.2" },
  result: "No ephemeris for target \"Voyager 1\" after A.D. 2040-JAN-01 00:00:00.0000 CT",
};

export const tapVotableErrorXml = `<?xml version="1.0" encoding="UTF-8"?>
<VOTABLE version="1.3" xmlns="http://www.ivoa.net/xml/VOTable/v1.3">
  <RESOURCE type="results">
    <INFO name="QUERY_STATUS" value="ERROR">ORA-00904: "RELEASEDATE": invalid identifier</INFO>
  </RESOURCE>
</VOTABLE>`;

export const tapTotalFixture = [{ n: 6488 }];

export const tapMethodsFixture = [
  { discoverymethod: "Transit", n: 4803 },
  { discoverymethod: "Radial Velocity", n: 1207 },
  { discoverymethod: "Microlensing", n: 296 },
  { discoverymethod: "Imaging", n: 99 },
  { discoverymethod: "Transit Timing Variations", n: 29 },
  { discoverymethod: "Eclipse Timing Variations", n: 17 },
  { discoverymethod: "Astrometry", n: 17 },
];

export const tapYearsFixture = [
  { disc_year: 2024, n: 260 },
  { disc_year: 2025, n: 246 },
  { disc_year: 2026, n: 399 },
];

export const marsPerseveranceFixture = {
  images: [
    {
      imageid: "NLF_2073_0819501234_000ECM_N0990000NCAM00500_01_295J",
      sol: 2073,
      date_taken_utc: "2026-12-20T01:39:25.382",
      credit: "NASA/JPL-Caltech",
      title: "Mars Perseverance Sol 2073: Left Navigation Camera",
      caption: "NASA's Mars Perseverance rover acquired this raw image using its onboard Left Navigation Camera.",
      camera: { instrument: "NAVCAM_LEFT", filter_name: "OPEN" },
      image_files: {
        small: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/ncam/NLF_2073_small.jpg",
        medium: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/ncam/NLF_2073_medium.jpg",
        large: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/ncam/NLF_2073_large.jpg",
        full_res: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/ncam/NLF_2073.png",
      },
      sample_type: "Full",
      link: "https://mars.nasa.gov/mars2020/multimedia/raw-images/NLF_2073",
    },
    {
      imageid: "SIF_2073_0819501999_000ECM_N0990000SRLC00100_01_295J",
      sol: 2073,
      date_taken_utc: "2026-12-20T02:14:10.100",
      credit: "NASA/JPL-Caltech",
      title: "Mars Perseverance Sol 2073: SHERLOC WATSON",
      caption: "Close-up abrasion target frame from SHERLOC WATSON.",
      camera: { instrument: "SHERLOC_WATSON", filter_name: "OPEN" },
      image_files: {
        small: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/srlc/SIF_2073_small.jpg",
        medium: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/srlc/SIF_2073_medium.jpg",
        large: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/srlc/SIF_2073_large.jpg",
        full_res: "https://mars.nasa.gov/mars2020-raw-images/pub/ods/surface/sol/02073/ids/edr/browse/srlc/SIF_2073.png",
      },
      sample_type: "Full",
      link: "https://mars.nasa.gov/mars2020/multimedia/raw-images/SIF_2073",
    },
  ],
  per_page: 6,
  total_results: 583088,
  page: 0,
  mission: "mars2020",
};

export const marsCuriosityFixture = {
  images: [
    {
      imageid: "5108MR0261230001204567C00_DXXX",
      sol: 5108,
      date_taken_utc: "2026-12-19T22:08:11",
      credit: "NASA/JPL-Caltech/MSSS",
      title: "Sol 5108: Mast Camera (Mastcam)",
      caption: "Curiosity Mastcam right-eye outcrop mosaic frame on Mount Sharp.",
      camera: { instrument: "MAST_RIGHT", filter_name: "MASTCAM_R0_CLEAR" },
      image_files: {
        small: "https://mars.nasa.gov/msl-raw-images/msss/05108/mcam/5108MR026123-thm.jpg",
        medium: "https://mars.nasa.gov/msl-raw-images/msss/05108/mcam/5108MR026123-br.jpg",
        large: "https://mars.nasa.gov/msl-raw-images/msss/05108/mcam/5108MR026123-br2.jpg",
        full_res: "https://mars.nasa.gov/msl-raw-images/msss/05108/mcam/5108MR026123.png",
      },
      sample_type: "Full",
      link: "https://mars.nasa.gov/raw_images/1405108/",
    },
  ],
  per_page: 6,
  total_results: 1245090,
  page: 0,
  mission: "msl",
};
