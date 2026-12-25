export const satcatHeader = "OBJECT_NAME,OBJECT_ID,NORAD_CAT_ID,OBJECT_TYPE,OPS_STATUS_CODE,OWNER,LAUNCH_DATE,LAUNCH_SITE,DECAY_DATE,PERIOD,INCLINATION,APOGEE,PERIGEE,RCS,DATA_STATUS_CODE,ORBIT_CENTER,ORBIT_TYPE";

const records = {
  25544: "ISS (ZARYA),1998-067A,25544,PAY,+,ISS,1998-11-20,TYMSC,,92.91,51.63,422,412,399.0524,,EA,ORB",
  101512: "SHENZHOU-24,2026-123A,101512,PAY,+,PRC,2026-10-20,JSC,,92.91,41.63,412,402,12.5,,EA,ORB",
};

export function satcatFixture(id: number) {
  const record = records[id as keyof typeof records];
  return record ? `${satcatHeader}\r\n${record}\r\n` : `${satcatHeader}\r\n`;
}
