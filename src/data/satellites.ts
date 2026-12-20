import * as satellite from "satellite.js";

export type SpaceObject = {
  id: string;
  name: string;
  operator: string;
  type: string;
  country: string;
  status: "Active" | "Tracking" | "Warning";
  altitude: number;
  speed: number;
  inclination: number;
  period: number;
  x: number;
  y: number;
  z: number;
  lat: number;
  lon: number;
  tle1: string;
  tle2: string;
};

const DEMO = [
  { id:"25544",name:"ISS (ZARYA)",operator:"NASA / Roscosmos",type:"Space station",country:"International",altitude:408,inclination:51.6,period:92.9 },
  { id:"44713",name:"STARLINK-3124",operator:"SpaceX",type:"Communications",country:"USA",altitude:550,inclination:53.2,period:95.7 },
  { id:"43013",name:"TERRA-1",operator:"NASA",type:"Earth observation",country:"USA",altitude:705,inclination:98.2,period:98.8 },
  { id:"25338",name:"NOAA-21",operator:"NOAA",type:"Weather",country:"USA",altitude:833,inclination:98.7,period:101.4 },
  { id:"48274",name:"COSMOS-2481",operator:"Russian Space Forces",type:"Navigation",country:"Russia",altitude:820,inclination:98.1,period:101.2 },
  { id:"50984",name:"JAXA-2025",operator:"JAXA",type:"Research",country:"Japan",altitude:600,inclination:97.5,period:96.5 }
];

const DEMO_TLE = [
  ["1 25544U 98067A   25001.50000000  .00010000  00000+0  18000-3 0  9990","2 25544  51.6400 120.0000 0005000  80.0000 280.0000 15.50000000123456"],
  ["1 44713U 19074A   25001.50000000  .00001000  00000+0  80000-4 0  9990","2 44713  53.2000 210.0000 0001000  50.0000 310.0000 15.06000000123456"],
  ["1 43013U 98020A   25001.50000000  .00000100  00000+0  50000-4 0  9990","2 43013  98.2000  30.0000 0001000  20.0000 340.0000 14.50000000123456"],
  ["1 25338U 98030A   25001.50000000  .00000100  00000+0  50000-4 0  9990","2 25338  98.7000  80.0000 0010000  20.0000 340.0000 14.20000000123456"],
  ["1 48274U 21001A   25001.50000000  .00001000  00000+0  70000-4 0  9990","2 48274  98.1000 150.0000 0010000  30.0000 330.0000 14.10000000123456"],
  ["1 50984U 22001A   25001.50000000  .00001000  00000+0  70000-4 0  9990","2 50984  97.5000 250.0000 0010000  40.0000 320.0000 14.80000000123456"]
];

type GPRecord = {
  OBJECT_NAME?: string;
  NORAD_CAT_ID?: number | string;
  OBJECT_TYPE?: string;
  TLE_LINE1?: string;
  TLE_LINE2?: string;
};

let cached: SpaceObject[] = [];
let lastFetch = 0;

function classify(name: string, objectType: string) {
  const n = name.toUpperCase();
  if (n.includes("ISS")) return "Space station";
  if (n.includes("STARLINK") || n.includes("ONEWEB")) return "Communications";
  if (n.includes("NOAA") || n.includes("METEOR") || n.includes("GOES")) return "Weather";
  if (n.includes("GPS") || n.includes("GLONASS") || n.includes("GALILEO")) return "Navigation";
  if (n.includes("DEBRIS") || objectType === "DEBRIS") return "Debris";
  return "Satellite";
}

function makeObject(name: string, id: string, tle1: string, tle2: string): SpaceObject | null {
  try {
    const satrec = satellite.twoline2satrec(tle1, tle2);
    const now = new Date();
    const result = satellite.propagate(satrec, now);
    if (!result || typeof result === "boolean" || typeof result.position === "boolean") return null;

    const p = result.position;
    const velocity = result.velocity;
    if (!p || !velocity) return null;

    const r = Math.sqrt(p.x*p.x + p.y*p.y + p.z*p.z);
    if (!Number.isFinite(r) || r < 6378) return null;

    const gmst = satellite.gstime(now);
    const geo = satellite.eciToGeodetic(p, gmst);
    const altitude = r - 6378.137;
    const speed = Math.sqrt(velocity.x**2 + velocity.y**2 + velocity.z**2);

    const inclination = Number(tle2.slice(8, 16).trim()) || 0;
    const period = satrec.no > 0 ? 2*Math.PI/satrec.no : 0;

    return {
      id,
      name,
      operator: name.toUpperCase().includes("STARLINK") ? "SpaceX" :
        name.toUpperCase().includes("ISS") ? "NASA / Roscosmos" : "Various operators",
      type: classify(name, ""),
      country: "International",
      status: "Active",
      altitude: Math.round(altitude),
      speed: Number(speed.toFixed(2)),
      inclination,
      period: Number(period.toFixed(1)),
      // ECI coordinates converted to Three.js scene coordinates.
      x: p.x / 6378.137 * 1.25,
      y: p.z / 6378.137 * 1.25,
      z: -p.y / 6378.137 * 1.25,
      lat: Number((geo.latitude * 180 / Math.PI).toFixed(3)),
      lon: Number((geo.longitude * 180 / Math.PI).toFixed(3)),
      tle1,
      tle2
    };
  } catch {
    return null;
  }
}

export async function loadSatellites(force = false): Promise<{objects:SpaceObject[];live:boolean;message:string}> {
  if (!force && cached.length && Date.now()-lastFetch < 60000) {
    return {objects:updatePositions(cached),live:lastFetch>0,message:"Cached orbital data"};
  }

  try {
    const response = await fetch(
      "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=json",
      { signal: AbortSignal.timeout(12000) }
    );
    if (!response.ok) throw new Error("CelesTrak returned HTTP " + response.status);

    const records = await response.json() as GPRecord[];
    const valid = records
      .filter(r => r.TLE_LINE1 && r.TLE_LINE2 && r.OBJECT_NAME)
      .map(r => makeObject(
        r.OBJECT_NAME!,
        String(r.NORAD_CAT_ID ?? r.OBJECT_NAME),
        r.TLE_LINE1!,
        r.TLE_LINE2!
      ))
      .filter((x): x is SpaceObject => x !== null);

    if (!valid.length) throw new Error("No valid orbital records received");

    cached = valid;
    lastFetch = Date.now();
    return {objects:updatePositions(cached),live:true,message:"Live CelesTrak orbital data"};
  } catch (error) {
    const fallback = DEMO.map((item,index) => {
      const [tle1,tle2] = DEMO_TLE[index];
      return makeObject(item.name,item.id,tle1,tle2);
    }).filter((x): x is SpaceObject => x !== null);

    return {
      objects:fallback.length ? updatePositions(fallback) : [],
      live:false,
      message:error instanceof Error ? error.message : "Live source unavailable"
    };
  }
}

export function updatePositions(objects: SpaceObject[]) {
  return objects.map(object => {
    const updated = makeObject(object.name,object.id,object.tle1,object.tle2);
    return updated ?? object;
  });
}

export const demoDirectory = DEMO;