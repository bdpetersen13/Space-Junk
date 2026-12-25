export type MeteorShowerEntry = {
  name: string;
  code: string;
  activity: readonly [from: string, to: string];
  peakDate: string;
  peakNoteUtc?: string;
  zhr: number | "Var";
  zhrPlus?: boolean;
  radiant: {
    raDeg: number;
    decDeg: number;
  };
  validFor: 2027;
  source: "IMO Meteor Shower Calendar 2027, Table 5";
};

export const IMO_2027_VALID_FOR = 2027 as const;
export const IMO_2027_SOURCE = "IMO Meteor Shower Calendar 2027, Table 5" as const;

export const meteorShowers2027: readonly MeteorShowerEntry[] = [
  {
    name: "Quadrantids",
    code: "010 QUA",
    activity: ["Dec 28", "Jan 12"],
    peakDate: "2027-01-04",
    peakNoteUtc: "shortly after 03h UTC",
    zhr: 80,
    zhrPlus: true,
    radiant: { raDeg: 230, decDeg: 49 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "April Lyrids",
    code: "006 LYR",
    activity: ["Apr 14", "Apr 30"],
    peakDate: "2027-04-23",
    peakNoteUtc: "01h 40m UTC",
    zhr: 18,
    radiant: { raDeg: 271, decDeg: 34 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "η-Aquariids",
    code: "031 ETA",
    activity: ["Apr 19", "May 28"],
    peakDate: "2027-05-06",
    zhr: 50,
    radiant: { raDeg: 338, decDeg: -1 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Southern δ-Aquariids",
    code: "005 SDA",
    activity: ["Jul 12", "Aug 23"],
    peakDate: "2027-07-31",
    zhr: 25,
    radiant: { raDeg: 340, decDeg: -16 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "α-Capricornids",
    code: "001 CAP",
    activity: ["Jul 03", "Aug 15"],
    peakDate: "2027-07-31",
    zhr: 5,
    radiant: { raDeg: 307, decDeg: -10 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Perseids",
    code: "007 PER",
    activity: ["Jul 17", "Aug 24"],
    peakDate: "2027-08-13",
    zhr: 110,
    zhrPlus: true,
    radiant: { raDeg: 48, decDeg: 58 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Draconids",
    code: "009 DRA",
    activity: ["Oct 06", "Oct 10"],
    peakDate: "2027-10-09",
    zhr: 5,
    radiant: { raDeg: 263, decDeg: 56 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Orionids",
    code: "008 ORI",
    activity: ["Oct 02", "Nov 07"],
    peakDate: "2027-10-22",
    zhr: 20,
    radiant: { raDeg: 95, decDeg: 16 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Southern Taurids",
    code: "002 STA",
    activity: ["Sep 20", "Nov 20"],
    peakDate: "2027-11-06",
    zhr: 7,
    radiant: { raDeg: 52, decDeg: 15 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Northern Taurids",
    code: "017 NTA",
    activity: ["Oct 20", "Dec 10"],
    peakDate: "2027-11-13",
    zhr: 5,
    radiant: { raDeg: 58, decDeg: 22 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Leonids",
    code: "013 LEO",
    activity: ["Nov 06", "Nov 30"],
    peakDate: "2027-11-18",
    zhr: 15,
    zhrPlus: true,
    radiant: { raDeg: 152, decDeg: 22 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Geminids",
    code: "004 GEM",
    activity: ["Dec 04", "Dec 20"],
    peakDate: "2027-12-14",
    zhr: 150,
    radiant: { raDeg: 112, decDeg: 33 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
  {
    name: "Ursids",
    code: "015 URS",
    activity: ["Dec 17", "Dec 26"],
    peakDate: "2027-12-23",
    peakNoteUtc: "around 04h UTC",
    zhr: 10,
    radiant: { raDeg: 217, decDeg: 76 },
    validFor: IMO_2027_VALID_FOR,
    source: IMO_2027_SOURCE,
  },
];
