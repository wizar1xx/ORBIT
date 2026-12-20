import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight,
  Bell, ChevronDown, CircleHelp, Globe2, LayoutDashboard, Menu,
  Orbit, Radio, Search, Settings, ShieldCheck, Satellite, SlidersHorizontal,
  Sparkles, Target, X, Zap, RefreshCw, Heart, MapPin, Clock3,
  Database, ExternalLink, Sun, Compass, Download, Filter
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
  Bar, BarChart
} from "recharts";
const Globe = lazy(() => import("./components/Globe"));
const SpaceWeather = lazy(() => import("./components/SpaceWeather"));
import { loadSatellites, updatePositions, type SpaceObject } from "./data/satellites";

const events = [
  {color:"green",title:"Orbital data initialized",detail:"CelesTrak connection",time:"System"},
  {color:"blue",title:"Tracking service active",detail:"Satellite propagation",time:"System"},
  {color:"orange",title:"Monitoring initialized",detail:"Orbital monitoring",time:"System"}
];

const chartData = Array.from({length:24},(_,i)=>({
  time:String(i).padStart(2,"0")+":00",
  value:400+Math.round(120*Math.sin(i/3)+Math.random()*45+200)
}));

const missions = [
  {name:"International Space Station",agency:"NASA / Roscosmos / ESA",status:"Active",type:"Human spaceflight",date:"Ongoing"},
  {name:"Artemis Program",agency:"NASA",status:"Planned",type:"Lunar exploration",date:"2026–2027"},
  {name:"James Webb Space Telescope",agency:"NASA / ESA / CSA",status:"Active",type:"Science",date:"Ongoing"},
  {name:"Earth Observation",agency:"ESA",status:"Active",type:"Research",date:"Ongoing"}
];

function App(){
  const [page,setPage]=useState("Dashboard");
  const [objects,setObjects]=useState<SpaceObject[]>([]);
  const [selectedId,setSelectedId]=useState("");
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("All");
  const [sortBy,setSortBy]=useState("altitude");
  const [sortOrder,setSortOrder]=useState("desc");
  const [live,setLive]=useState(false);
  const [sourceMessage,setSourceMessage]=useState("Connecting to orbital data source...");
  const [loading,setLoading]=useState(true);
  const [lastUpdated,setLastUpdated]=useState<Date|null>(null);
  const [favorites,setFavorites]=useState<string[]>(()=>{
    try {
      const saved = localStorage.getItem("orbit-favorites");
      return saved ? JSON.parse(saved) as string[] : [];
    } catch {
      return [];
    }
  });

  useEffect(()=>{
    try {
      localStorage.setItem("orbit-favorites", JSON.stringify(favorites));
    } catch {
      console.warn("Unable to save ORBIT favorites");
    }
  },[favorites]);
  const [onlyFavorites,setOnlyFavorites]=useState(false);
  const [mobileMenu,setMobileMenu]=useState(false);
  const [showSearch,setShowSearch]=useState(false);
  const [period,setPeriod]=useState("24h");
  const [utc,setUtc]=useState(new Date());

  const refresh=useCallback(async(force=false)=>{
    if(force)setLoading(true);
    const result=await loadSatellites(force);
    setObjects(result.objects);
    setLive(result.live);
    setSourceMessage(result.message);
    setLastUpdated(new Date());
    setLoading(false);
    if(!selectedId && result.objects.length)setSelectedId(result.objects[0].id);
  },[selectedId]);

  useEffect(()=>{
    void refresh();
    const timer=window.setInterval(()=>{
      setObjects(old=>updatePositions(old));
      setUtc(new Date());
    },5000);
    const refreshTimer=window.setInterval(()=>void refresh(true),60000);
    return ()=>{window.clearInterval(timer);window.clearInterval(refreshTimer);};
  },[refresh]);

  const selected=objects.find(x=>x.id===selectedId)??objects[0];
  const filtered=useMemo(()=>objects.filter(s=>{
    const match=(s.name+" "+s.operator+" "+s.type+" "+s.id).toLowerCase().includes(search.toLowerCase());
    const typeMatch=filter==="All"||s.type===filter;
    const favMatch=!onlyFavorites||favorites.includes(s.id);
    return match&&typeMatch&&favMatch;
  }),[objects,search,filter,onlyFavorites,favorites]);

  const sortedFiltered=useMemo(()=>{
    const result=[...filtered];
    result.sort((a,b)=>{
      let comparison=0;
      if(sortBy==="name") comparison=a.name.localeCompare(b.name);
      else if(sortBy==="speed") comparison=a.speed-b.speed;
      else comparison=a.altitude-b.altitude;
      return sortOrder==="asc"?comparison:-comparison;
    });
    return result;
  },[filtered,sortBy,sortOrder]);

  const nav=[
    {label:"Dashboard",icon:LayoutDashboard},
    {label:"Satellite Explorer",icon:Satellite},
    {label:"Satellite Map",icon:Globe2},
    {label:"Missions",icon:Target},
    {label:"Analytics",icon:Activity},
    {label:"Space Weather",icon:Sun},
    {label:"Reports",icon:Radio},
    {label:"Settings",icon:Settings}
  ];

  const selectObject=(id:string)=>{
    setSelectedId(id);
    setPage("Satellite Explorer");
    setShowSearch(false);
    setSearch("");
  };

  const toggleFavorite=(id:string)=>{
    setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  };

  const downloadReport=()=>{
    const escapeCSV=(value:unknown)=>{
      const text=String(value??"");
      return '"' + text.replace(/"/g,'""') + '"';
    };
    const rows=[
      ["NORAD ID","Name","Type","Altitude km","Speed km/s","Latitude","Longitude","Inclination"],
      ...objects.map(s=>[s.id,s.name,s.type,s.altitude,s.speed,s.lat,s.lon,s.inclination])
    ];
    const csv="\uFEFF"+rows.map(row=>row.map(escapeCSV).join(",")).join("\r\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="orbit-satellite-report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const pageTitle=page==="Satellite Explorer"?"Satellite Explorer":page;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu?"sidebar-open":""}`}>
        <div className="brand">
          <div className="brand-icon"><Orbit size={34}/></div>
          <div><div className="brand-name">ORBIT<span>.</span></div><div className="brand-sub">SPACE INTELLIGENCE</div></div>
          <button className="mobile-close icon-button" onClick={()=>setMobileMenu(false)}><X/></button>
        </div>
        <div className="workspace-label">MISSION CONTROL</div>
        <nav className="nav-list">
          {nav.map(item=><button key={item.label} onClick={()=>{setPage(item.label);setMobileMenu(false);}} className={`nav-item ${page===item.label?"active":""}`}>
            <item.icon size={18}/><span>{item.label}</span>
            {item.label==="Satellite Explorer"&&<span className="nav-count">{objects.length}</span>}
          </button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="system-card">
            <div className="system-status"><span className="live-dot"/> ORBITAL SYSTEM</div>
            <div className="system-line"><span>Data source</span><strong>{live?"Live":"Fallback"}</strong></div>
            <div className="system-line"><span>Objects loaded</span><strong>{objects.length}</strong></div>
            <div className="system-line"><span>Propagation</span><strong>5 sec</strong></div>
          </div>
          <div className="profile"><div className="avatar">OR</div><div className="profile-copy"><strong>ORBIT Operator</strong><span>Mission analyst</span></div><ChevronDown size={15}/></div>
        </div>
      </aside>
      {mobileMenu&&<div className="mobile-backdrop" onClick={()=>setMobileMenu(false)}/>}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" onClick={()=>setMobileMenu(true)}><Menu/></button>
            <div className="breadcrumb">ORBIT <span>/</span> <strong>{pageTitle}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="search-wrap">
              <Search size={17}/>
              <input value={search} onFocus={()=>setShowSearch(true)} onChange={e=>{setSearch(e.target.value);setShowSearch(true);}} placeholder="Search satellites..."/>
              {search&&<button className="clear-search" onClick={()=>setSearch("")}><X size={14}/></button>}
              {showSearch&&search&&<div className="search-results">
                <div className="search-caption">MATCHING OBJECTS · {filtered.length}</div>
                {filtered.slice(0,8).map(s=><button key={s.id} onClick={()=>selectObject(s.id)}><Satellite size={15}/><span>{s.name}<small>NORAD {s.id}</small></span><ArrowRight size={14}/></button>)}
                {!filtered.length&&<p>No matching objects found.</p>}
              </div>}
            </div>
            <button className="icon-button" onClick={()=>void refresh(true)} title="Refresh orbital data"><RefreshCw size={17}/></button>
            <div className="utc-clock"><span className="live-dot"/><strong>{utc.toISOString().slice(11,19)}</strong> UTC</div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div><div className="eyebrow"><span className="eyebrow-line"/> SPACE INTELLIGENCE PLATFORM</div><h1>{page==="Dashboard"?"Mission":pageTitle} <span>{page==="Dashboard"?"Control.":"."}</span></h1><p>Explore the orbital landscape. Monitor the unknown.</p></div>
            <button className="date-button" onClick={()=>void refresh(true)}><span className="date-indicator"/>{utc.toISOString().slice(0,10)} <RefreshCw size={13}/></button>
          </div>

          {page==="Dashboard"&&<>
            <div className="source-banner">
              <span className={live?"live-dot":"warning-dot"}/>
              <span>{live?"LIVE ORBITAL DATA":"DEMO / FALLBACK MODE"} · {sourceMessage}</span>
              <span className="source-time">{lastUpdated?lastUpdated.toLocaleTimeString():"Connecting..."}</span>
            </div>
            <section className="stats-grid">
              <Stat icon={<Satellite/>} label="Loaded satellites" value={objects.length.toString()} change="Orbital catalog"/>
              <Stat icon={<Orbit/>} label="Objects propagated" value={objects.length.toString()} change="SGP4 calculation"/>
              <Stat icon={<Radio/>} label="Live source" value={live?"ONLINE":"OFFLINE"} change="CelesTrak"/>
              <Stat icon={<Heart/>} label="Favorites" value={favorites.length.toString()} change="Your collection"/>
            </section>

            <section className="dashboard-grid">
              <div className="panel globe-panel">
                <div className="panel-heading"><div><div className="panel-kicker">LIVE ORBITAL VISUALIZATION</div><h2>Earth observation</h2></div><div className="live-pill"><span className={live?"live-dot":"warning-dot"}/>{live?"LIVE DATA":"DEMO MODE"}</div></div>
                <div className="globe-stage"><div className="globe-glow"/><Suspense fallback={<div className="globe-loading"><span className="live-dot"/> Loading orbital visualization...</div>}><Globe objects={objects} selectedId={selected?.id} onSelect={setSelectedId}/></Suspense>
                  {selected&&<div className="orbit-tooltip"><span className="live-dot"/><div><strong>{selected.name}</strong><small>Altitude: {selected.altitude} km</small><small>Velocity: {selected.speed} km/s</small></div></div>}
                  <div className="globe-caption"><span className="coordinate-dot"/> EARTH · ORBITAL MODEL</div>
                </div>
                <div className="globe-footer"><div className="legend"><span className="legend-dot blue"/> Satellite <span className="legend-dot purple"/> Selected orbit</div><button className="text-button" onClick={()=>setPage("Satellite Map")}>EXPLORE MAP <ArrowRight size={14}/></button></div>
              </div>
              <div className="right-stack">
                <div className="panel events-panel"><div className="panel-heading"><div><div className="panel-kicker">SYSTEM ACTIVITY</div><h2>Recent events</h2></div><span className="live-pill">MONITORING</span></div>
                  <div className="event-list">{events.map((e,i)=><div className="event-item" key={e.title}><div className={`event-icon ${e.color}`}><Activity size={16}/></div><div className="event-copy"><strong>{e.title}</strong><span>{e.detail}</span><small>{e.time}</small></div>{i===0&&<span className="event-new">SYSTEM</span>}</div>)}</div>
                </div>
                <div className="panel weather-panel"><div className="weather-top"><div><div className="panel-kicker">SPACE ENVIRONMENT</div><h2>Space weather</h2></div><span className="weather-status">● MONITOR</span></div><div className="weather-content"><div className="sun-visual"><div className="sun-core"/></div><div className="weather-data"><span>External feed</span><strong>Integration planned</strong><small>Solar and geomagnetic data</small><small>Not a live measurement</small></div></div></div>
              </div>
            </section>
            <section className="lower-grid">
              <div className="panel analytics-panel"><div className="panel-heading"><div><div className="panel-kicker">ORBITAL ANALYTICS</div><h2>Tracking overview</h2></div><span className="live-pill">DEMO METRIC</span></div>
                <div className="chart-summary"><strong>{objects.length}</strong><span className="chart-change"><ArrowUpRight size={14}/> Objects</span><small>Loaded from current feed</small></div>
                <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#389dff" stopOpacity={.3}/><stop offset="100%" stopColor="#389dff" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#1c2a40" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="time" tick={{fill:"#72839d",fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:"#72839d",fontSize:10}} axisLine={false} tickLine={false} width={32}/><Tooltip contentStyle={{background:"#101a2b",border:"1px solid #263a57",borderRadius:10,color:"#fff"}}/><Area type="monotone" dataKey="value" stroke="#39a9ff" strokeWidth={2} fill="url(#chartFill)"/></AreaChart></ResponsiveContainer></div>
                <div className="chart-footer"><span>DEMO TREND SERIES</span><span>NOT LIVE COUNTS</span></div>
              </div>
              <div className="panel fleet-panel"><div className="panel-heading"><div><div className="panel-kicker">ORBITAL DIRECTORY</div><h2>Satellite fleet</h2></div><button className="tiny-link" onClick={()=>setPage("Satellite Explorer")}>VIEW ALL <ArrowRight size={13}/></button></div>
                <div className="fleet-list">{objects.slice(0,6).map(s=><button className={`fleet-row ${selected?.id===s.id?"fleet-selected":""}`} key={s.id} onClick={()=>selectObject(s.id)}><span className="status-dot active"/><span className="fleet-name">{s.name}<small>{s.type}</small></span><span className="fleet-alt">{s.altitude}<small> KM</small></span><ArrowRight size={13}/></button>)}</div>
                <div className="fleet-footer"><span>{objects.length} OBJECTS LOADED</span><span className="online-text">● TRACKING</span></div>
              </div>
              <div className="panel featured-panel"><div className="panel-heading"><div><div className="panel-kicker">OBJECT SPOTLIGHT</div><h2>Selected satellite</h2></div><div className="featured-symbol"><Satellite size={19}/></div></div>
                {selected?<div className="featured-body"><div className="featured-title"><div><h3>{selected.name}</h3><span className="active-tag">TRACKING</span></div><button className="icon-button" onClick={()=>toggleFavorite(selected.id)}><Heart size={16} fill={favorites.includes(selected.id)?"currentColor":"none"}/></button></div>
                  <Meta label="NORAD ID" value={selected.id}/><Meta label="OBJECT TYPE" value={selected.type}/><Meta label="ALTITUDE" value={selected.altitude+" km"}/><Meta label="VELOCITY" value={selected.speed+" km/s"}/><Meta label="INCLINATION" value={selected.inclination+"°"}/><Meta label="PERIOD" value={selected.period+" min"}/>
                  <button className="outline-button" onClick={()=>setPage("Satellite Explorer")}>FULL OBJECT PROFILE <ArrowRight size={14}/></button>
                </div>:<p className="empty-state">Waiting for satellite data...</p>}
              </div>
            </section>
          </>}

          {page==="Satellite Explorer"&&<div className="panel explorer-panel">
            <div className="panel-heading"><div><div className="panel-kicker">OBJECT CATALOG</div><h2>Satellite explorer</h2></div><button className="outline-button compact" onClick={downloadReport}><Download size={14}/> EXPORT CSV</button></div>
            <div className="explorer-toolbar"><div className="filter-control"><Filter size={15}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option>{[...new Set(objects.map(o=>o.type))].map(t=><option key={t}>{t}</option>)}</select></div><button className={`filter-fav ${onlyFavorites?"selected":""}`} onClick={()=>setOnlyFavorites(!onlyFavorites)}><Heart size={14}/> Favorites only</button><select className="sort-control" value={sortBy} onChange={e=>setSortBy(e.target.value)} aria-label="Sort satellites"><option value="altitude">Sort: altitude</option><option value="speed">Sort: speed</option><option value="name">Sort: name</option></select><button className="filter-fav" onClick={()=>setSortOrder(old=>old==="asc"?"desc":"asc")} title="Change sort direction">{sortOrder==="asc"?"↑ Ascending":"↓ Descending"}</button><span className="result-count">{sortedFiltered.length} OBJECTS</span></div>
            <div className="explorer-layout"><div className="explorer-list">{sortedFiltered.map(s=><button key={s.id} className={`explorer-row ${selected?.id===s.id?"selected":""}`} onClick={()=>setSelectedId(s.id)}><span className="status-dot active"/><span className="explorer-row-copy"><strong>{s.name}</strong><small>{s.type} · NORAD {s.id}</small></span><span className="fleet-alt">{s.altitude} km</span><ArrowRight size={14}/></button>)}</div>
              {selected&&<div className="object-profile"><div className="profile-orbit-icon"><Satellite size={36}/></div><div className="panel-kicker">OBJECT PROFILE</div><h2>{selected.name}</h2><p>{selected.operator}</p><button className="favorite-action" onClick={()=>toggleFavorite(selected.id)}><Heart size={15} fill={favorites.includes(selected.id)?"currentColor":"none"}/>{favorites.includes(selected.id)?"REMOVE FAVORITE":"ADD TO FAVORITES"}</button>
                <div className="profile-grid"><Meta label="NORAD ID" value={selected.id}/><Meta label="OBJECT TYPE" value={selected.type}/><Meta label="ALTITUDE" value={selected.altitude+" km"}/><Meta label="VELOCITY" value={selected.speed+" km/s"}/><Meta label="INCLINATION" value={selected.inclination+"°"}/><Meta label="ORBITAL PERIOD" value={selected.period+" min"}/><Meta label="LATITUDE" value={selected.lat+"°"}/><Meta label="LONGITUDE" value={selected.lon+"°"}/></div>
                <div className="tle-block"><div className="panel-kicker">TLE LINE 1</div><code>{selected.tle1}</code><div className="panel-kicker">TLE LINE 2</div><code>{selected.tle2}</code></div>
                <div className="profile-note">Position calculated using SGP4 propagation from the displayed orbital elements. Accuracy depends on TLE age.</div>
              </div>}
            </div>
          </div>}

          {page==="Satellite Map"&&<div className="panel map-page-panel"><div className="panel-heading"><div><div className="panel-kicker">INTERACTIVE ORBITAL MODEL</div><h2>Earth satellite tracker</h2></div><span className="live-pill"><span className="live-dot"/> TRACKING</span></div>
            <div className="map-page-layout"><div className="map-large"><Suspense fallback={<div className="globe-loading"><span className="live-dot"/> Loading orbital visualization...</div>}><Globe objects={objects} selectedId={selected?.id} onSelect={setSelectedId}/></Suspense></div><div className="map-directory"><h3>Tracked objects <span>{objects.length}</span></h3>{objects.slice(0,30).map(s=><button className={`directory-row ${selected?.id===s.id?"fleet-selected":""}`} key={s.id} onClick={()=>setSelectedId(s.id)}><span className="status-dot active"/><span>{s.name}<small>{s.altitude} km · {s.type}</small></span><ArrowRight size={14}/></button>)}</div></div>
          </div>}

          {page==="Missions"&&<div className="panel generic-panel"><div className="panel-heading"><div><div className="panel-kicker">MISSION DIRECTORY</div><h2>Space missions</h2></div><span className="live-pill">REFERENCE DATA</span></div><div className="mission-grid">{missions.map(m=><div className="mission-card" key={m.name}><div className="mission-icon"><Target/></div><span className={`mission-status ${m.status.toLowerCase()}`}>{m.status}</span><h3>{m.name}</h3><p>{m.agency}</p><div className="featured-meta"><span>MISSION TYPE</span><strong>{m.type}</strong></div><div className="featured-meta"><span>TIMEFRAME</span><strong>{m.date}</strong></div></div>)}</div></div>}

          {page==="Analytics"&&<div className="panel generic-panel"><div className="panel-heading"><div><div className="panel-kicker">ORBITAL DATA</div><h2>Satellite analytics</h2></div><span className="live-pill">CURRENT CATALOG</span></div><div className="analytics-cards"><div className="analytics-number"><span>Loaded objects</span><strong>{objects.length}</strong><small>Current catalog</small></div><div className="analytics-number"><span>Average altitude</span><strong>{objects.length?Math.round(objects.reduce((a,b)=>a+b.altitude,0)/objects.length):0} km</strong><small>Loaded objects</small></div><div className="analytics-number"><span>Average velocity</span><strong>{objects.length?(objects.reduce((a,b)=>a+b.speed,0)/objects.length).toFixed(2):"0"} km/s</strong><small>Calculated by SGP4</small></div></div><div className="chart-wrap large-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={objects.slice(0,15)}><CartesianGrid stroke="#1c2a40" strokeDasharray="3 5"/><XAxis dataKey="name" hide/><YAxis tick={{fill:"#8ba0ba",fontSize:10}}/><Tooltip contentStyle={{background:"#101a2b",border:"1px solid #263a57",borderRadius:10}}/><Bar dataKey="altitude" fill="#3d9eff" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div><p className="profile-note">Altitude comparison for the currently loaded catalog. Data is derived from the latest available orbital elements.</p></div>}

          {page==="Space Weather"&&<Suspense fallback={<div className="globe-loading">CONNECTING TO NOAA SPACE WEATHER...</div>}><SpaceWeather /></Suspense>}

          {page==="Reports"&&<div className="panel generic-panel"><div className="panel-heading"><div><div className="panel-kicker">DATA EXPORT CENTER</div><h2>Reports & downloads</h2></div><span className="live-pill">READY</span></div><div className="report-card"><div className="report-icon"><Database/></div><div><h3>Satellite catalog export</h3><p>Download current satellite records, orbital parameters and calculated coordinates in CSV format.</p></div><button className="primary-button" onClick={downloadReport}><Download size={15}/> EXPORT CSV</button></div><div className="report-card"><div className="report-icon"><Clock3/></div><div><h3>Orbital data source</h3><p>{sourceMessage}</p><small>Last refresh: {lastUpdated?.toLocaleString()??"Not yet loaded"}</small></div><button className="outline-button compact" onClick={()=>void refresh(true)}><RefreshCw size={14}/> REFRESH</button></div></div>}

          {page==="Settings"&&<div className="panel generic-panel"><div className="panel-heading"><div><div className="panel-kicker">PLATFORM CONFIGURATION</div><h2>Settings</h2></div></div><div className="settings-row"><div><strong>Orbital data provider</strong><p>CelesTrak public GP data endpoint</p></div><span className="live-pill">PUBLIC API</span></div><div className="settings-row"><div><strong>Position propagation</strong><p>SGP4 calculation using Satellite.js</p></div><span className="live-pill">ENABLED</span></div><div className="settings-row"><div><strong>Position refresh</strong><p>Local propagation every 5 seconds; source refresh every 60 seconds</p></div><span className="live-pill">5 SEC</span></div><div className="settings-row"><div><strong>Favorite objects</strong><p>{favorites.length} saved in this browser</p></div><button className="outline-button compact" onClick={()=>setFavorites([])}>CLEAR FAVORITES</button></div><div className="profile-note">Favorites are stored locally in this browser using localStorage. Persistent accounts and cloud synchronization are not connected.</div></div>}

          <footer className="footer"><span>ORBIT SPACE INTELLIGENCE <b>·</b> v2.0</span><span>ORBITAL ELEMENTS <b>·</b> {live?"CELESTRAK":"DEMO FALLBACK"} <b>·</b> SGP4</span></footer>
        </div>
      </main>
    </div>
  );
}

function Stat({icon,label,value,change}:{icon:React.ReactNode;label:string;value:string;change:string}){
  return <div className="panel stat-card"><div className="stat-top"><div className="stat-icon">{icon}</div><span className="stat-period">ORBIT STATUS</span></div><div className="stat-label">{label}</div><div className="stat-bottom"><strong>{value}</strong></div><div className="stat-detail">{change}</div></div>;
}
function Meta({label,value}:{label:string;value:string}){
  return <div className="featured-meta"><span>{label}</span><strong>{value}</strong></div>;
}
export default App;