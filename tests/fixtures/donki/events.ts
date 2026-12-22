export function cmeEvent(now = Date.now()) {
  const startTime = new Date(now - 3_600_000).toISOString();
  return {
    activityID: `${startTime.slice(0, 19)}-CME-001`,
    startTime,
    sourceLocation: "S12E90",
    note: "A narrow eruption first observed above the eastern limb.",
    link: "https://ccmc.gsfc.nasa.gov/DONKI/events/12345/1/",
    cmeAnalyses: [
      { isMostAccurate: true, submissionTime: new Date(now - 500).toISOString(), speed: 750, halfAngle: 24, type: "C", enlilList: [{ ignored: "test value" }] },
      { isMostAccurate: false, submissionTime: new Date(now).toISOString(), speed: 1_400, halfAngle: 55, type: "O" },
    ],
  };
}

export function flareEvent(now = Date.now()) {
  const beginTime = new Date(now - 3_600_000).toISOString();
  return {
    flrID: `${beginTime.slice(0, 19)}-FLR-001`,
    beginTime,
    peakTime: new Date(now - 3_300_000).toISOString(),
    endTime: new Date(now - 3_000_000).toISOString(),
    classType: "M1.40",
    sourceLocation: "S12E90",
    link: "https://ccmc.gsfc.nasa.gov/DONKI/events/12346/1/",
  };
}
