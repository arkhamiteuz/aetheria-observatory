import { lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState,type ReactNode } from 'react'
import { Activity,Aperture,ArrowDownToLine,ArrowRight,ArrowUpRight,ChevronDown,ChevronRight,Clock3,Compass,Crosshair,Earth,Focus,Images,Layers3,LocateFixed,MapPin,Maximize,Minus,Orbit,PanelTop,Pause,Play,Plus,Radio,Satellite as SatelliteIcon,Search,Signal,SlidersHorizontal,Sparkles,Sun,Target as TargetIcon,Telescope as TelescopeIcon,Volume2,VolumeX,X } from 'lucide-react'
import { observations,observationImage } from './data/observations'
import { stars,deepSky,planets,constellations,observerSites,type Site,type Target } from './data/catalog'
import { A,AU,catalogReading,daylight,DEG,nextEclipse,riseSet,tonight,wrap,type Reading } from './physics/astro'
import { bundledSats,loadSatellites,passIds,predictPasses,satReading,type Pass } from './physics/satellite'
import { fallbackNeo,jdDate,moonDistance,neoReading,neoVector,nextApproach,todayNeo,type Neo } from './physics/neo'
import { filters,limitingMagnitude,optics,sensors,stackSnr,telescopes } from './physics/telescope'
import { earthPosition } from './views/common'
import type { GlobeLayers } from './views/Globe'
import type { SkyLayers } from './views/Sky'
import type { OpticalSettings } from './views/Telescope'
const Globe=lazy(()=>import('./views/Globe'))
const Sky=lazy(()=>import('./views/Sky'))
const Telescope=lazy(()=>import('./views/Telescope'))
const Archive=lazy(()=>import('./views/Archive'))
type Mode='orbit'|'sky'|'scope'
type Popup='search'|'location'|'layers'|'passes'|'neo'|'date'|null
const modes=[{id:'orbit',name:'Orbital Globe',icon:Earth},{id:'sky',name:'Sky Dome',icon:Compass},{id:'scope',name:'Telescope & Astro-Cam',icon:TelescopeIcon}] as const
const viewTitles={orbit:['ORBITAL OPERATIONS','Orbital Globe','Real-time Earth and near-Earth object tracking'],sky:['LOCAL SKY','Sky Dome','Observer-relative celestial coordinates'],scope:['OPTICAL SYSTEM','Telescope & Astro-Cam','Virtual eyepiece and live-stack imaging']}
const defaultOptics:OpticalSettings={aperture:200,focal:1200,eyepiece:15,barlow:false,space:false,seeing:1.4,bortle:5,filter:'None (Visible)',camera:false,sensor:'APS-C',track:true,inspect:true,brightness:1.3,gain:800,exposure:2,auto:true,contrast:1.2,reflector:true}
const staticTargets=[...planets,...deepSky,...constellations,...stars]
const featuredStars=['Sirius','Canopus','Arcturus','Vega','Capella','Rigel','Betelgeuse','Polaris','Aldebaran','Antares','Spica','Deneb','Altair'].flatMap(name=>stars.filter(star=>star.name===name))
const opticalCategories=['Solar system','Stars','Nebulae','Galaxies','Clusters','Satellites'] as const
type OpticalCategory=typeof opticalCategories[number]
function opticalCategory(target:Target):OpticalCategory|undefined{
 if(target.kind==='planet')return 'Solar system'
 if(target.kind==='star')return 'Stars'
 if(target.kind==='satellite')return 'Satellites'
 const detail=target.detail?.toLowerCase()||''
 if(detail.includes('galax'))return 'Galaxies'
 if(detail.includes('cluster'))return 'Clusters'
 if(target.kind==='deep sky')return 'Nebulae'
}
const number=(value:number|undefined, digits=2)=>value!==undefined&&Number.isFinite(value)?value.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}):'—'
const utc=(d:Date)=>d.toISOString().slice(11,19)
const stamp=(d:Date|undefined)=>d?d.toISOString().slice(5,16).replace('T',' ')+' UTC':'—'
const longitude=(n:number)=>number(Math.abs(n),4)+'° '+(n<0?'W':'E')
const latitude=(n:number)=>number(Math.abs(n),4)+'° '+(n<0?'S':'N')
const pad=(n:number)=>String(n).padStart(2,'0')
const hms=(n:number)=>{const sec=Math.round(n*3600)%86400;return pad(Math.floor(sec/3600))+'h '+pad(Math.floor(sec/60)%60)+'m '+pad(sec%60)+'s'}
const plainClock=(d:Date)=>new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(d).toUpperCase()
const distances=(d:number|undefined)=>d===undefined?['—','']:d>AU*63241? [number(d/(AU*63241),2),'ly']:d>AU*.05?[number(d/AU,4),'AU']:[number(d,1),'km']
const kindIcon=(t:Target)=>t.kind==='satellite'?SatelliteIcon:t.kind==='deep sky'||t.kind==='star'?Sparkles:t.kind==='asteroid'?Orbit:t.kind==='constellation'?Focus:TargetIcon
function Section({title,icon,extra,children,className=''}:{title:string;icon?:ReactNode;extra?:ReactNode;children:ReactNode;className?:string}){
 return <section className={'panel '+className}><div className="panel-head"><span>{icon}{title}</span>{extra}</div>{children}</section>
}
function Metric({label,value,unit,color}:{label:string;value:string;unit?:string;color?:string}){
 return <div className="metric"><span>{label}</span><strong style={{color}}>{value}{unit&&value!=='—'&&<small> {unit}</small>}</strong></div>
}
function Switch({label,check,onClick}:{label:string;check:boolean;onClick:()=>void}){
 return <button type="button" className="switch-row" role="switch" aria-checked={check} onClick={onClick}><span>{label}</span><i className={check?'on':''}/></button>
}
function Range({label,value,min,max,step=1,unit,onChange}:{label:string;value:number;min:number;max:number;step?:number;unit?:string;onChange:(v:number)=>void}){
 return <label className="range"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)}/></label>
}
function useClock(){
 const [time,setTime]=useState(()=>new Date()),[live,setLive]=useState(true),[playing,setPlaying]=useState(true),[speed,setSpeed]=useState(1)
 const anchor=useRef({sim:Date.now(),wall:Date.now()})
 const sample=useCallback(()=>live?Date.now():anchor.current.sim+(playing?(Date.now()-anchor.current.wall)*speed:0),[live,playing,speed])
 useEffect(()=>{const id=window.setInterval(()=>setTime(new Date(sample())),250);return()=>clearInterval(id)},[sample])
 const change=(stamp:number,l:boolean,p:boolean,s:number)=>{
  anchor.current={wall:Date.now(),sim:stamp};setTime(new Date(stamp));setLive(l);setPlaying(p);setSpeed(s)
 }
 return {time,live,playing,speed,sync:()=>change(Date.now(),true,true,1),jump:(d:Date)=>change(+d,false,false,speed),toggle:()=>change(sample(),false,!playing,speed),rate:(s:number)=>change(sample(),false,true,s)}
}
let soundContext:AudioContext|undefined
function ping(enabled:boolean,frequency=460){
 if(!enabled)return
 try{
  const audio=soundContext??=new AudioContext()
  void audio.resume();const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  osc.frequency.setValueAtTime(frequency,t);osc.frequency.exponentialRampToValueAtTime(frequency*1.23,t+.14)
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.035,t+.034);gain.gain.exponentialRampToValueAtTime(.0001,t+.21)
  osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.22)
 }catch{/* Audio availability is optional. */}
}
function initialScopeTarget(){
 const id=location.hash.split('/')[1]
 return location.hash.startsWith('#telescope/')&&Object.hasOwn(observations,id)?id:'saturn'
}

export default function App(){
 const clock=useClock(),time=clock.time
 const [mode,setMode]=useState<Mode>(()=>location.hash.split('/')[0]==='#telescope'?'scope':'orbit'),[split,setSplit]=useState(false),[splitOrigin,setSplitOrigin]=useState<'orbit'|'sky'>('orbit')
 const [site,setSite]=useState<Site>(observerSites[0]),[satellites,setSatellites]=useState(bundledSats),[source,setSource]=useState('BUNDLED ELEMENTS')
 const [neos,setNeos]=useState<Neo[]>([]),[mapTarget,setMapTarget]=useState('25544'),[scopeTarget,setScopeTarget]=useState(initialScopeTarget),[category,setCategory]=useState<OpticalCategory>(()=>{const initial=staticTargets.find(t=>t.id===initialScopeTarget());return initial&&opticalCategory(initial)||'Solar system'}),[popup,setPopup]=useState<Popup>(null),[query,setQuery]=useState('')
 const [archivePreferred,setArchivePreferred]=useState(true),[archiveChoice,setArchiveChoice]=useState<Record<string,string>>({})
 const [globeLayers,setGlobeLayers]=useState<GlobeLayers>({orbits:true,grid:true,clouds:true,vectors:false,asteroids:false})
 const [skyLayers,setSkyLayers]=useState<SkyLayers>({figures:true,grid:true,ecliptic:true,dome:true})
 const [settings,setSettings]=useState<OpticalSettings>(defaultOptics),[preset,setPreset]=useState(1),[stack,setStack]=useState(false)
 const [count,setCount]=useState(0),[hist,setHist]=useState<number[]>([]),[revision,setRevision]=useState(0),[reset,setReset]=useState(0),[zoom,setZoom]=useState(0)
 const [sound,setSound]=useState(false),[toast,setToast]=useState(''),[passId,setPassId]=useState('25544'),[visibleOnly,setVisibleOnly]=useState(true)
 const [dateInput,setDateInput]=useState(''),[latInput,setLatInput]=useState(''),[lonInput,setLonInput]=useState(''),[heightInput,setHeightInput]=useState('')
 const [passStart,setPassStart]=useState(()=>new Date()),[passBusy,setPassBusy]=useState(false),[passes,setPasses]=useState<Pass[]>([])
 const photo=useRef<HTMLCanvasElement|null>(null),search=useRef<HTMLInputElement>(null), viewport=useRef<HTMLDivElement>(null)
 const registerExport=useCallback((canvas:HTMLCanvasElement|null)=>{photo.current=canvas},[])
 const setOpt=<K extends keyof OpticalSettings>(key:K,value:OpticalSettings[K])=>setSettings(previous=>({...previous,[key]:value}))
 const viewingScope=mode==='scope'||split, baseMode=mode==='scope'?splitOrigin:mode
 const selected=viewingScope?scopeTarget:mapTarget
 const updateScopeTarget=(id:string)=>{
  setScopeTarget(id)
  const item=targetList.find(t=>t.id===id),group=item&&opticalCategory(item)
  if(group)setCategory(group)
 }
 const targetList=useMemo(()=>[...satellites,...neos,...fallbackNeo,...staticTargets],[satellites,neos])
 const target=targetList.find(t=>t.id===selected)||planets[1]
 const archiveRecords=observations[target.id]||[]
 const archiveRecord=archiveRecords.find(record=>record.id===archiveChoice[target.id])||archiveRecords[0]
 const archived=!!(viewingScope&&archivePreferred&&archiveRecord)
 const scopeSimulation=viewingScope&&!archived
 const sat=satellites.find(s=>s.id===selected)
 const neo=[...neos,...fallbackNeo].find(n=>n.id===selected)
 const viewKind=mode==='scope'&&!split?'scope':baseMode
 const [eyebrow,title,subtitle]=viewTitles[viewKind]
 const currentDay=new Date().toISOString().slice(0,10)
 const readings=useCallback((t:Target,when:Date)=>{
  const s=satellites.find(s=>s.id===t.id)
  if(s)return satReading(s,when,site)
  const n=[...neos,...fallbackNeo].find(n=>n.id===t.id)
  return n?neoReading(n,when,site):catalogReading(t,when,site)
 },[satellites,neos,site])
 const reading=useMemo(()=>readings(target,time),[readings,target,time])
 const dateBlock=Math.floor(+time/60000)
 const [rise,set]=useMemo(()=>{
  const at=new Date(dateBlock*60000)
  if(!sat)return riseSet(target,at,site)
  const pass=predictPasses(sat,at,site,false,1,3)[0]
  return [pass?.rise,pass?.set]
 },[target,sat,dateBlock,site])
 const light=useMemo(()=>daylight(time,site),[time,site])
 const lst=wrap(A.SiderealTime(time)*15+site.lon)/15
 const resultTime=new Date(dateBlock*60000)
 const opt=optics(settings.aperture,settings.focal,settings.eyepiece,settings.barlow,settings.camera?settings.sensor:undefined)
 const moon=useMemo(()=>A.Libration(time),[time]), moonPhase=useMemo(()=>A.Illumination(A.Body.Moon,time),[time])
 const [dist,distUnit]=distances(reading?.distance)
 const orbitSats=useMemo(()=>satellites.filter(s=>passIds.includes(s.id)||['25338','24876'].includes(s.id)||s.name.startsWith('STARLINK')||s.id===mapTarget),[satellites,mapTarget])
 const asteroids=useMemo(()=>[...neos,...fallbackNeo].flatMap(n=>{
  const t=new Date(dateBlock*60000),v=neoVector(n,t)
  if(!v)return []
  const eq=A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(t),v))
  const direction=earthPosition(eq.dec,eq.ra*15-A.SiderealTime(t)*15,Math.min(3.5,1.29+Math.log10(1+eq.dist*AU/moonDistance)*.55))
  return [{id:n.id,name:n.name.toUpperCase(),position:direction}]
 }),[dateBlock,neos])
 useEffect(()=>{
  let active=true
  const update=()=>void loadSatellites().then(result=>{if(active){setSatellites(result.sats);setSource(result.source)}})
  update();const id=window.setInterval(update,7200000)
  return()=>{active=false;clearInterval(id)}
 },[])
 useEffect(()=>{let active=true;void todayNeo(new Date(currentDay+'T12:00:00Z')).then(items=>{if(active)setNeos(items)});return()=>{active=false}},[currentDay])
 useEffect(()=>{
  const shortcut=(e:KeyboardEvent)=>{if(e.key.toLowerCase()==='k'&&(e.ctrlKey||e.metaKey)){e.preventDefault();setQuery('');setPopup('search')}if(e.key==='Escape')setPopup(null)}
  window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut)
 },[])
 useEffect(()=>{if(popup==='search')search.current?.focus()},[popup])
 useEffect(()=>{if(toast){const t=window.setTimeout(()=>setToast(''),4500);return()=>clearTimeout(t)}},[toast])
 useEffect(()=>{
  if(popup!=='passes')return
  const s=satellites.find(s=>s.id===passId);if(!s)return
  setPassBusy(true)
  const id=window.setTimeout(()=>{setPasses(predictPasses(s,passStart,site,visibleOnly));setPassBusy(false)},40)
  return()=>clearTimeout(id)
 },[popup,site,satellites,passId,passStart,visibleOnly])
 const openSearch=()=>{setQuery('');setPopup('search')}
 const results=useMemo(()=>{
  const q=query.toLowerCase().trim()
  if(!q)return ['sun','moon','saturn','jupiter',featuredStars[0]?.id,'m42','b33','m31','m45','25544'].map(id=>targetList.find(t=>t.id===id)!).filter(Boolean)
  return targetList.filter(t=>[t.name,t.id,t.detail,t.id==='25544'?'iss zarya':t.id==='48274'?'css tiangong':t.id==='20580'?'hst hubble':''].some(s=>s?.toLowerCase().includes(q))).slice(0,30)
 },[query,targetList])
 function select(id:string,slew=false){
  if(!slew){setMapTarget(id);if(split)updateScopeTarget(id);return}
  updateScopeTarget(id)
  if(mode!=='scope')setSplitOrigin(mode)
  setMode('scope');setOpt('track',true);setPopup(null);ping(sound)
 }
 function switchMode(id:Mode){
  if(id!=='scope')setSplitOrigin(id)
  setMode(id)
 }
 function setObserver(next:Site){setSite(next);setReset(v=>v+1);setPopup(null);ping(sound,390);setToast('Observer set to '+next.name)}
 function openPasses(){setPassId(passIds.includes(selected)?selected:'25544');setPassStart(time);setPopup('passes')}
 function jumpPass(pass:Pass,id:string){clock.jump(pass.peak);setMapTarget(id);if(viewingScope)updateScopeTarget(id);setPopup(null);setToast('Simulation set to pass culmination');ping(sound,520)}
 function nextIss(){
  const iss=satellites.find(s=>s.id==='25544')
  const pass=iss&&predictPasses(iss,time,site,false,1)[0]
  if(pass)jumpPass(pass,'25544');else setToast('No ISS pass found within the prediction window')
 }
 function toggleArchive(enabled:boolean){
  setArchivePreferred(enabled)
  if(enabled)setStack(false)
 }
 function fullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen()
  else void viewport.current?.requestFullscreen().catch(()=>setToast('Fullscreen is unavailable'))
 }
 function handleFrame(n:number,histogram:number[]){setCount(n);setHist(histogram);if(n>0)ping(sound,655)}
 function toggleStack(){
  if(!stack){setOpt('camera',true);setRevision(v=>v+1)}
  setStack(!stack)
 }
 function exportPhoto(){
  if(!photo.current){setToast('Open the telescope to capture an image');return}
  const image=photo.current,c=document.createElement('canvas')
  const sensor=sensors[settings.sensor]
  const fieldHeight=settings.camera?Math.round(image.height*sensor[1]/sensor[0]):image.height
  c.width=image.width*2;c.height=fieldHeight*2+130
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#081019';ctx.fillRect(0,0,c.width,c.height)
  if(!settings.camera){ctx.save();ctx.beginPath();ctx.arc(image.width,image.height,image.width*.49,0,2*Math.PI);ctx.clip()}
  ctx.drawImage(image,0,(image.height-fieldHeight)/2,image.width,fieldHeight,0,0,image.width*2,fieldHeight*2)
  if(!settings.camera)ctx.restore()
  const y=fieldHeight*2
  ctx.fillStyle='#45d6ed';ctx.fillRect(0,y,c.width,2)
  ctx.font='bold 22px monospace';ctx.fillText('AETHERIA OBSERVATORY  /  '+target.name.toUpperCase(),26,y+38,c.width-52)
  ctx.fillStyle='#a7becd';ctx.font='17px monospace'
  ctx.fillText(`${telescopes[preset]?.name||'Custom optics'}  •  ${settings.aperture} mm  •  ${count?count+' × '+settings.exposure+' s':'Eyepiece'}  •  Bortle ${settings.space?'space':settings.bortle}`,26,y+72,c.width-52)
  ctx.fillText(site.name+'  '+latitude(site.lat)+'  '+longitude(site.lon)+'  •  '+time.toISOString().slice(0,19)+' UTC',26,y+102,c.width-52)
  const a=document.createElement('a')
  a.download='aetheria-'+target.id+'-'+time.toISOString().slice(0,10)+'.png'
  a.href=c.toDataURL('image/png');document.body.append(a);a.click();a.remove();setToast('Astro-photo exported')
 }
 const scopeView=archived&&archiveRecord?<Archive key={archiveRecord.id} records={archiveRecords} selected={archiveRecord} onSelect={id=>setArchiveChoice(o=>({...o,[target.id]:id}))} onFullscreen={fullscreen}/>
  :<Telescope target={target} site={site} time={time} reading={reading} settings={settings} stack={stack} revision={revision} onFrame={handleFrame} registerExport={registerExport}/>
 const archiveHighlights=['saturn','m42','b33','m57','m51','omega'].flatMap(id=>targetList.filter(t=>t.id===id))
 const showScope=mode==='scope'&&!split
 const opticalTargets=category==='Stars'?[...new Map([...featuredStars,...(target.kind==='star'?[target]:[])].map(t=>[t.id,t])).values()]:[...planets,...deepSky,...satellites].filter(t=>opticalCategory(t)===category)
 const trackingNames:Record<string,string>={'25544':'ISS (ZARYA)','48274':'Tiangong CSS','20580':'Hubble Space Telescope','25338':'NOAA 15','24876':'GPS BIIR-2'}
 const quickTargets=mode==='orbit'?orbitSats.slice().sort((a,b)=>{const order=['25544','48274','20580','25338','24876'];const rank=(id:string)=>order.includes(id)?order.indexOf(id):99;return rank(a.id)-rank(b.id)}).slice(0,5):[planets[1],planets[5],planets[6],deepSky[1],deepSky[0],...satellites.filter(s=>s.id==='25544')]
 const skyCondition=light>=-.833?'Daylight':light>=-6?'Civil twilight':light>=-12?'Nautical twilight':light>=-18?'Astronomical twilight':'Astronomical night'
 const appro=neo&&nextApproach(neo,time)
 function choosePreset(index:number){
  setPreset(index)
  const p=telescopes[index]
  if(p)setSettings(past=>({...past,aperture:p.aperture,focal:p.focal,space:index===4,reflector:index>0}))
 }
 return <div className="app">
  <header className="topbar">
   <button className="brand" onClick={()=>{switchMode('orbit');setSplit(false);setReset(v=>v+1)}} aria-label="Aetheria home"><span className="brand-mark"><Orbit size={29} strokeWidth={1.5}/></span><span><b>AETHERIA</b><small>O B S E R V A T O R Y</small></span></button>
   <nav aria-label="Observatory views">{modes.map(({id,name,icon:Icon})=><button key={id} onClick={()=>switchMode(id)} className={mode===id?'active':''} aria-current={mode===id?'page':undefined}><Icon size={16}/><span>{name}</span></button>)}</nav>
   <div className="top-actions"><button className="search-key" onClick={openSearch}><Search size={15}/><span>Find a target</span><kbd>⌘ K</kbd></button><button className={'icon-button split-btn '+(split?'on':'')} onClick={()=>setSplit(v=>!v)} aria-label="Toggle split view" title="Split view" aria-pressed={split}><PanelTop size={17}/></button><button className="icon-button" onClick={()=>{setSound(v=>!v);ping(!sound)}} aria-label={sound?'Mute audio':'Enable audio'} title={sound?'Mute audio':'Enable audio'}>{sound?<Volume2 size={17}/>:<VolumeX size={17}/>}</button></div>
  </header>
  <main>
   <div className="page-head"><div><div className="eyebrow"><span/>{eyebrow}</div><h1>{title}</h1><p>{archived?'Published observations from space telescopes':subtitle}</p></div><div className="status-cluster"><span className={archived?'live-status archive-status':'live-status'}><i/>{archived?'ARCHIVE IMAGE':clock.live?'LIVE FEED':'SIMULATION'}</span><span className="page-clock"><Clock3 size={14}/>{utc(time)} <b>UTC</b></span></div></div>
   <div className={'workspace '+(viewingScope?'scope-layout':'')}>
    <aside className="side-left">
     <Section title="OBSERVING SITE" icon={<MapPin size={14}/>} className="site-panel">
      <button className="location-button" onClick={()=>{setLatInput(String(site.lat));setLonInput(String(site.lon));setHeightInput(String(site.height));setPopup('location')}}><span><b>{site.name}</b><small>{site.country}</small></span><ChevronDown size={15}/></button>
      <div className="coordinate-line"><span>LAT <b>{latitude(site.lat)}</b></span><span>LON <b>{longitude(site.lon)}</b></span></div>
     </Section>
     {archived?<Section title="OBSERVATION PICKS" icon={<Images size={14}/>} className="archive-picks">
      {archiveHighlights.map(t=><button className={target.id===t.id?'active':''} key={t.id} onClick={()=>select(t.id,true)}><img src={observationImage(observations[t.id][0])} alt="" loading="lazy"/><span><b>{t.name}</b><small>{observations[t.id][0].observatory.replace(' Space Telescope','')}</small></span><ChevronRight size={13}/></button>)}
     </Section>:viewingScope ? <Section title="OPTICAL TRAIN" icon={<SlidersHorizontal size={14}/>} className="config">
      <label>TELESCOPE PRESET<select aria-label="Telescope preset" value={preset} onChange={e=>choosePreset(+e.target.value)}>{telescopes.map((p,i)=><option key={p.name} value={i}>{p.name}</option>)}<option value={-1}>Custom optics</option></select></label>
      <Range label="Aperture" min={50} max={2400} value={settings.aperture} unit=" mm" onChange={v=>{setPreset(-1);setOpt('aperture',v)}}/>
      <Range label="Focal length" min={300} max={57600} step={10} value={settings.focal} unit=" mm" onChange={v=>{setPreset(-1);setOpt('focal',v)}}/>
      <label>{settings.camera?'CAMERA SENSOR':'EYEPIECE'}{settings.camera?<select aria-label="Camera sensor" value={settings.sensor} onChange={e=>setOpt('sensor',e.target.value as OpticalSettings['sensor'])}>{Object.keys(sensors).map(s=><option key={s}>{s}</option>)}</select>:<select aria-label="Eyepiece" value={settings.eyepiece} onChange={e=>setOpt('eyepiece',+e.target.value)}>{[32,15,9,4].map(s=><option key={s} value={s}>{s} mm · 50° AFOV</option>)}</select>}</label>
      <Switch label="2× Barlow" check={settings.barlow} onClick={()=>setOpt('barlow',!settings.barlow)}/>
      <Switch label="Camera sensor mode" check={settings.camera} onClick={()=>{setOpt('camera',!settings.camera);if(settings.camera)setStack(false)}}/>
      <Switch label="Space telescope" check={settings.space} onClick={()=>setOpt('space',!settings.space)}/>
     </Section> : <Section title={mode==='orbit'?'TRACKED OBJECTS':'QUICK TARGETS'} icon={<SatelliteIcon size={14}/>} extra={<span className="panel-count">{String(quickTargets.length).padStart(2,'0')}</span>}>
      <div className="object-list">{quickTargets.map(t=>{const Icon=kindIcon(t);return <button className={'object-row '+(selected===t.id?'selected':'')} key={t.id} onClick={()=>select(t.id)}><span className={'object-icon tint-'+(['25544','48274','20580','25338','24876'].indexOf(t.id)+1)}><Icon size={16}/></span><span className="object-title"><b>{trackingNames[t.id]||t.name}</b><small>{t.kind==='satellite'?'NORAD '+t.id:t.detail||t.kind}</small></span>{selected===t.id?<i className="selected-dot"/>:<ChevronRight className="unselected-arrow" size={13}/>}</button>})}</div>
      <button className="panel-link" onClick={openSearch}><Search size={13}/> Browse object catalog <ChevronRight size={13}/></button>
     </Section>}
     {!archived&&<Section title={viewingScope?'OBSERVING CONDITIONS':'QUICK ACTIONS'} icon={viewingScope?<Sun size={14}/>:<Activity size={14}/>}>
      {viewingScope?<div className="config inset">
       <Range label="Bortle class" min={1} max={9} value={settings.bortle} onChange={v=>setOpt('bortle',v)}/>
       <Range label="Preview brightness" min={.7} max={2.2} step={.1} value={settings.brightness} unit="×" onChange={v=>setOpt('brightness',v)}/>
       <Range label="Seeing" min={.5} max={4} step={.1} value={settings.seeing} unit={'″'} onChange={v=>setOpt('seeing',v)}/>
       <label>OPTICAL FILTER<select aria-label="Optical filter" value={settings.filter} onChange={e=>setOpt('filter',e.target.value as OpticalSettings['filter'])}>{filters.map(f=><option key={f}>{f}</option>)}</select></label>
      </div>:<div className="quick-actions"><button onClick={openPasses}><Clock3 size={15}/><span>Pass predictions</span><ArrowUpRight size={13}/></button><button onClick={()=>setPopup('neo')}><Orbit size={15}/><span>Near-Earth objects</span><ArrowUpRight size={13}/></button></div>}
     </Section>}
    </aside>
    <div className="center-column">
     {viewingScope&&<section className="optical-selector" aria-label="Telescope targets">
      <div className="target-families" role="group" aria-label="Target categories">{opticalCategories.map(item=><button key={item} type="button" aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}</button>)}</div>
      <div className="optical-selection">
       <label><Crosshair size={15}/><select aria-label="Telescope target" value={opticalTargets.some(t=>t.id===scopeTarget)?scopeTarget:''} onChange={e=>{if(e.target.value)select(e.target.value,true)}}>
        <option value="" disabled>Choose a target</option>{opticalTargets.map(t=><option key={t.id} value={t.id}>{trackingNames[t.id]||t.name}{observations[t.id]?' · Archive':''}</option>)}
       </select></label>
       <button className="optical-catalog" onClick={openSearch}><Search size={15}/> Full catalog</button>
       <div className="image-mode" role="group" aria-label="Telescope image source"><button type="button" aria-pressed={archived} disabled={!archiveRecord} title={archiveRecord?'Show archive observation':'No bundled observation for this target'} onClick={()=>toggleArchive(true)}><Images size={14}/> Archive</button><button type="button" aria-pressed={!archived} onClick={()=>toggleArchive(false)}><TelescopeIcon size={14}/> Simulation</button></div>
       {!archived&&<button className="optical-detail" type="button" aria-pressed={settings.inspect} onClick={()=>setOpt('inspect',!settings.inspect)}><Focus size={15}/> {settings.inspect?'Detail preview':'True field'}</button>}
      </div>
     </section>}

     <div className={'view-frame '+(showScope?'scope-frame':'')+(split?' split':'')+(archived?' has-archive':'')} ref={viewport}>
      {showScope&&archived?<Suspense fallback={<div className="view-loading">Loading archive</div>}>{scopeView}</Suspense>:<div className="view-inner">
       <Suspense fallback={<div className="view-loading"><Aperture size={22}/> Initializing optics</div>}>
        {showScope?scopeView:baseMode==='orbit'?<Globe time={time} site={site} satellites={orbitSats} selected={mapTarget} layers={globeLayers} reset={reset} zoom={zoom} onSelect={select} asteroids={asteroids}/>:<Sky time={time} site={site} layers={skyLayers} satellites={orbitSats} reading={reading} onSelect={select} reset={reset} zoom={zoom} bortle={settings.bortle}/>}
       </Suspense>
       <div className="viewport-label"><div><i/>{showScope?(settings.camera?'CCD SENSOR':'OPTICAL EYEPIECE'):baseMode==='orbit'?'EARTH OBSERVATION':'HORIZONTAL SKY'}</div><span>{showScope?(target.name+(settings.inspect&&reading&&reading.alt<0?' · BELOW HORIZON':'')):baseMode==='orbit'?'EARTH-CENTERED · FIXED FRAME':'TOPOCENTRIC · ALT / AZ'}</span></div>
       <div className="viewport-controls">
        {showScope?<><button title="Auto-track lock" aria-label="Auto-track lock" className={settings.track?'on':''} onClick={()=>setOpt('track',!settings.track)}><Crosshair size={17}/></button><button title="Toggle detail view" aria-label="Toggle detail view" className={settings.inspect?'on':''} onClick={()=>setOpt('inspect',!settings.inspect)}><Focus size={17}/></button></>:<>
         <button title="View layers" aria-label="View layers" onClick={()=>setPopup(popup==='layers'?null:'layers')}><Layers3 size={17}/></button>
         <button title="Center view" aria-label="Center view" onClick={()=>setReset(v=>v+1)}><Crosshair size={17}/></button>
         <div className="zoom-group"><button title="Zoom in" aria-label="Zoom in" onClick={()=>setZoom(v=>v+1)}><Plus size={17}/></button><button title="Zoom out" aria-label="Zoom out" onClick={()=>setZoom(v=>v-1)}><Minus size={17}/></button></div>
        </>}
        <button title="Fullscreen viewport" aria-label="Fullscreen viewport" onClick={fullscreen}><Maximize size={16}/></button>
       </div>
       {popup==='layers'&&<div className="layer-pop"><b>DISPLAY LAYERS</b>{baseMode==='orbit'?(Object.entries(globeLayers) as [keyof GlobeLayers,boolean][]).map(([k,v])=><Switch key={k} label={{orbits:'Orbital paths',grid:'Coordinate grid',clouds:'Cloud cover',vectors:'Sun / Moon vectors',asteroids:'Asteroid markers'}[k]} check={v} onClick={()=>setGlobeLayers(s=>({...s,[k]:!v}))}/>):(Object.entries(skyLayers) as [keyof SkyLayers,boolean][]).map(([k,v])=><Switch key={k} label={{figures:'Constellations',grid:'Alt/Az grid',ecliptic:'Ecliptic',dome:'Observatory dome'}[k]} check={v} onClick={()=>setSkyLayers(s=>({...s,[k]:!v}))}/>)}</div>}
       <div className="viewport-foot">{showScope?<><span><i className={settings.track?'green':'amber'}/>{settings.track?'TRACKING LOCKED':'FREE PAN'}</span><span>{settings.inspect?'DETAIL VIEW':'TRUE FIELD'} · {number(opt.field,3)}°{settings.camera?' × '+number(opt.vertical,3)+'°':''}</span></>:baseMode==='orbit'?<><span><i className="cyan"/> Orbit path</span><span><i className="violet"/> Satellite</span><span><i className="green"/> Observer</span></>:<><span><i className="cyan"/> Constellation</span><span><i className="amber"/> Ecliptic</span><span>{skyCondition}</span></>}</div>
       <span className="interaction-hint">{showScope?'Drag when unlocked':baseMode==='orbit'?'Drag to rotate · Scroll to zoom':'Drag to look · Scroll to zoom'}</span>
       <div className="corner tl"/><div className="corner tr"/><div className="corner bl"/><div className="corner br"/>
      </div>}
      {split&&<div className={'split-optical'+(archived?' split-archive':'')}><Suspense fallback={<div className="view-loading">Initializing optics</div>}>{scopeView}</Suspense>{!archived&&<div className="viewport-label"><div><i/> TELESCOPE</div><span>{target.name}</span></div>}</div>}
     </div>
     {!(showScope&&archived)&&<div className="view-data"><span><Signal size={13}/>{showScope?'OPTICAL SIMULATION':baseMode==='orbit'?'SGP4 PROPAGATION':'ASTRONOMY ENGINE'}</span><span className="data-right">{showScope?`LIMITING MAG ${number(limitingMagnitude(settings.space?1:settings.bortle),1)}`:baseMode==='orbit'?`${satellites.length} OBJECTS IN CATALOG`:`${stars.length.toLocaleString()} CATALOG STARS`}</span></div>}
     {scopeSimulation&&<Section className="stack-panel" title="LIVE STACK" icon={<Aperture size={14}/>} extra={<span className={'stack-state '+(stack?'on':'')}>{stack?'ACQUIRING':'STANDBY'}</span>}>
      <div className="stack-actions"><button className="primary" onClick={toggleStack}>{stack?<Pause size={15}/>:<Play size={15}/>} {stack?'Stop Live Stack':'Start Live Stack'}</button><button className="secondary" onClick={exportPhoto}><ArrowDownToLine size={15}/> Export Astro-Photo</button></div>
      <div className="stack-settings"><label>SUB-EXPOSURE<select aria-label="Sub-exposure" value={settings.exposure} onChange={e=>setOpt('exposure',+e.target.value)}>{[2,5,15].map(v=><option key={v} value={v}>{v} s</option>)}</select></label><label>GAIN / ISO<select aria-label="Gain / ISO" value={settings.gain} onChange={e=>setOpt('gain',+e.target.value)}>{[100,200,400,800,1600,3200,6400].map(v=><option key={v}>{v}</option>)}</select></label><Range label="Contrast" value={settings.contrast} min={.5} max={4} step={.1} onChange={v=>setOpt('contrast',v)}/><Switch label="Auto-stretch" check={settings.auto} onClick={()=>setOpt('auto',!settings.auto)}/></div>
      <div className="hist-div"><div className="histogram" aria-label="Exposure histogram">{hist.map((v,i)=><i key={i} style={{height:(Math.log10(v+1)/Math.log10(Math.max(...hist)+1)*100||0)+'%'}}/>)}</div><span>{count} FRAMES · {count*settings.exposure}s · SNR ×{stackSnr(count).toFixed(2)}</span></div>
     </Section>}
    </div>
    <aside className="side-right">
     <Section title={archived?"CURRENT SKY COORDINATES":"TARGET TELEMETRY"} icon={<Crosshair size={14}/>} extra={<i className="head-dot"/>} className="telemetry">
      <div className="target-head"><span className="target-icon">{target.kind==='satellite'?<SatelliteIcon size={26}/>:<TargetIcon size={25}/>}</span><div><b>{trackingNames[target.id]||target.name}</b><small>{target.kind==='satellite'?'NORAD '+target.id+' · '+(Number(target.id)===24876?'MEO':'LEO'):target.detail||target.kind.toUpperCase()}</small></div></div>
      <div className="track-status"><i/>{archived?(reading&&reading.alt>=0?'ABOVE HORIZON':'BELOW HORIZON'):viewingScope?(settings.track?'TRACKING LOCKED':'FREE PAN'):'TRACKING ACTIVE'}</div>
      {scopeSimulation?<div className="metric-grid optics-metrics"><Metric label={settings.camera?'FOCAL LENGTH':'MAGNIFICATION'} value={number(settings.camera?settings.focal*(settings.barlow?2:1):opt.mag,settings.camera?0:1)} unit={settings.camera?'mm':'×'}/><Metric label="TRUE FIELD" value={number(opt.field*60,2)} unit="′"/><Metric label="DAWES' LIMIT" value={number(opt.dawes,2)} unit="″"/><Metric label="EXIT PUPIL" value={number(opt.pupil,2)} unit="mm"/><Metric label="LIGHT GATHER" value={number(opt.light,0)} unit="×"/><Metric label="LIMITING MAG" value={number(limitingMagnitude(settings.space?1:settings.bortle),1)}/></div>:sat&&<div className="metric-grid satellite-metrics"><Metric label="ALTITUDE" value={number(reading?.altitude,1)} unit="km" color="var(--cyan)"/><Metric label="VELOCITY" value={number(reading?.speed,2)} unit="km/s" color="var(--cyan)"/><Metric label="INCLINATION" value={number(sat.record.inclo/DEG,2)} unit="°"/><Metric label="ORBITAL PERIOD" value={number(sat.period,1)} unit="min"/></div>}
      <div className="position-block"><h3>{sat&&!viewingScope?'GROUND POSITION':'APPARENT POSITION'}</h3>
       {sat&&!viewingScope&&<><div><span>Latitude</span><b>{reading?.latitude===undefined?'—':latitude(reading.latitude)}</b></div><div><span>Longitude</span><b>{reading?.longitude===undefined?'—':longitude(reading.longitude)}</b></div></>}
       <div><span>Right ascension</span><b>{reading?hms(reading.ra):'—'}</b></div><div><span>Declination</span><b>{number(reading?.dec)}°</b></div>
       <div><span>Altitude / Azimuth</span><b>{reading?number(reading.alt,1)+'° / '+number(reading.az,1)+'°':'—'}</b></div>
       <div><span>Distance</span><b>{dist} {distUnit}</b></div>
       {(!sat||viewingScope)&&<><div><span>Angular size</span><b>{reading?.angular?number(reading.angular,2)+'″':'—'}</b></div><div><span>Apparent magnitude</span><b>{number(reading?.mag,1)}</b></div><div><span>Relative speed</span><b>{reading?.speed?number(reading.speed,2)+' km/s':'—'}</b></div></>}
       {(!sat||viewingScope)&&<><div><span>Rise</span><b>{stamp(rise)}</b></div><div><span>Set</span><b>{stamp(set)}</b></div></>}
       {sat&&<div><span>Sunlight</span><b>{reading?.lit===undefined?'—':reading.lit?'Sunlit':'Earth shadow'}</b></div>}
       {target.id==='moon'&&<><div><span>Illuminated</span><b>{number(moonPhase.phase_fraction*100,1)}%</b></div><div><span>Libration</span><b>{number(moon.elon,1)}° / {number(moon.elat,1)}°</b></div></>}
       {neo&&<><div><span>Diameter</span><b>{number(neo.diameter,0)} m</b></div><div><span>Encounter</span><b>{appro?stamp(jdDate(appro[0])):'—'}</b></div><div><span>Miss distance</span><b>{appro?number(appro[1]*AU/moonDistance)+' LD':'—'}</b></div><div><span>Encounter speed</span><b>{appro?number(appro[2])+' km/s':'—'}</b></div><div><span>Hazard class</span><b>{neo.hazard?'PHA':'—'}</b></div></>}
      </div>
      <div className="track-button-wrap"><button className="primary track-button" onClick={()=>{if(archived)toggleArchive(false);select(selected,true)}} disabled={!!neo&&!neo.elements}><TelescopeIcon size={16}/> {archived?'Open optical simulation':viewingScope?'Slew & Track':'Track in Telescope'}<ArrowRight size={15}/></button></div>
     </Section>
     <Section title="SKY CONDITIONS" icon={<Sun size={14}/>} className="conditions">
      <div className="conditions-body"><div><span>Local sky</span><b><i className={light>0?'amber':'violet'}/>{skyCondition}</b></div><div><span>Sidereal time</span><b>{hms(lst)}</b></div><div><span>Moon illumination</span><b>{number(moonPhase.phase_fraction*100,0)}%</b></div>{sat&&<div><span>Element epoch</span><b>{stamp(sat.epoch)}</b></div>}</div>
     </Section>
    </aside>
   </div>
   <section className="time-bar" aria-label="Simulation time">
    <div className="time-stamp"><Clock3 size={20}/><div><span>SIMULATION TIME</span><strong>{plainClock(time)} <b>{utc(time)}</b> <small>UTC</small></strong></div></div>
    <div className="time-controls"><button onClick={clock.sync} className={'live-control '+(clock.live?'on':'')}><i/> LIVE</button><button className="icon-button" onClick={clock.toggle} aria-label={clock.playing?'Pause time':'Play time'} title={clock.playing?'Pause time':'Play time'}>{clock.playing?<Pause size={15}/>:<Play size={15}/>}</button><select aria-label="Time speed" value={clock.speed} onChange={e=>clock.rate(+e.target.value)}>{[1,10,60,1000,10000].map(s=><option key={s} value={s}>{number(s,0)}×</option>)}</select><button className="icon-button date-button" onClick={()=>{setDateInput(time.toISOString().slice(0,16));setPopup('date')}} aria-label="Set date and time" title="Set date and time"><Clock3 size={15}/></button></div>
    <div className="time-jumps"><button onClick={()=>{clock.jump(tonight(time,site));setToast('Simulation set to 22:00 in '+site.name)}}>Tonight 22:00</button><button onClick={nextIss}>Next ISS Pass</button><button onClick={()=>{const e=nextEclipse(time);clock.jump(e.date);setToast(e.name+' · '+stamp(e.date))}}>Next Eclipse</button></div>
   </section>
   <footer><span><i/> SYSTEMS OPERATIONAL</span><span><Radio size={12}/> {source} <em/> NASA NeoWs · HYG · Astronomy Engine</span></footer>
  </main>
  {toast&&<div role="status" className="toast"><i/>{toast}<button aria-label="Dismiss status" onClick={()=>setToast('')}><X size={14}/></button></div>}
  {popup&&popup!=='layers'&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPopup(null)}}>
   <section className={'modal '+(popup==='passes'||popup==='neo'?'wide':'')} role="dialog" aria-modal="true" aria-label={{search:'Target search',location:'Observing site',passes:'Satellite pass predictions',neo:'Near-Earth objects',date:'Set simulation time'}[popup]}>
    <div className="modal-head"><b>{{search:'Find a target',location:'Observing site',passes:'Satellite pass predictions',neo:'Near-Earth objects',date:'Set simulation time'}[popup]}</b><button className="icon-button" onClick={()=>setPopup(null)} aria-label="Close dialog"><X size={19}/></button></div>
    {popup==='search'&&<><div className="modal-search"><Search size={19}/><input ref={search} placeholder="Search for a satellite, planet, star or deep-sky object" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results[0]){const t=results[0];if(t.kind!=='asteroid'||(t as Neo).elements)select(t.id,true);else{setMapTarget(t.id);switchMode('orbit');setSplit(false);setPopup(null)}}}}/><kbd>ESC</kbd></div><div className="search-results">{results.length?results.map(t=>{
      const Icon=kindIcon(t),r=readings(t,resultTime),available=t.kind!=='asteroid'||!!(t as Neo).elements
      return <button key={t.id} onClick={()=>{if(available)select(t.id,true);else{setMapTarget(t.id);switchMode('orbit');setSplit(false);setPopup(null)}}}><Icon size={19}/><span><b>{t.name}</b><small>{t.kind.toUpperCase()}{t.detail?' · '+t.detail:''}</small></span><small className={r&&r.alt>0?'green-text':''}>{r?r.alt>0?'ABOVE HORIZON':'BELOW HORIZON':'APPROACH DATA'}</small><ArrowRight size={15}/></button>
     }):<p>No catalog objects match “{query}”.</p>}</div></>}
    {popup==='location'&&<div className="modal-content"><div className="site-options">{observerSites.map(s=><button key={s.name} onClick={()=>setObserver(s)} className={site.name===s.name?'on':''}><MapPin size={15}/><b>{s.name}</b><small>{s.country}</small><ChevronRight size={14}/></button>)}</div><button className="secondary wide-button" onClick={()=>{if(!navigator.geolocation){setToast('Geolocation is unavailable');return}navigator.geolocation.getCurrentPosition(p=>setObserver({name:'Current location',country:'Browser geolocation',lat:p.coords.latitude,lon:p.coords.longitude,height:p.coords.altitude??0,zone:Intl.DateTimeFormat().resolvedOptions().timeZone}),()=>setToast('Location permission or position unavailable'),{timeout:8000})}}><LocateFixed size={16}/> Use my location</button><form className="custom-site" onSubmit={e=>{e.preventDefault();setObserver({name:'Custom site',country:'Geodetic coordinates',lat:+latInput,lon:+lonInput,height:+heightInput,zone:Intl.DateTimeFormat().resolvedOptions().timeZone})}}><label>LATITUDE<input required type="number" min="-90" max="90" step="any" value={latInput} onChange={e=>setLatInput(e.target.value)}/></label><label>LONGITUDE<input required type="number" min="-180" max="180" step="any" value={lonInput} onChange={e=>setLonInput(e.target.value)}/></label><label>ELEVATION (m)<input required type="number" min="-500" max="12000" step="any" value={heightInput} onChange={e=>setHeightInput(e.target.value)}/></label><button className="primary">Set site</button></form></div>}
    {popup==='date'&&<form className="modal-content date-form" onSubmit={e=>{e.preventDefault();const d=new Date(dateInput+'Z');if(Number.isFinite(+d)){clock.jump(d);setPopup(null)}}}><label>DATE & TIME (UTC)<input type="datetime-local" required value={dateInput} onChange={e=>setDateInput(e.target.value)}/></label><button className="primary">Set simulation time</button></form>}
    {popup==='passes'&&<div className="modal-content"><div className="table-top"><select aria-label="Pass satellite" value={passId} onChange={e=>setPassId(e.target.value)}>{passIds.map(id=><option key={id} value={id}>{trackingNames[id]}</option>)}</select><Switch label="Visible only" check={visibleOnly} onClick={()=>setVisibleOnly(v=>!v)}/></div>{passBusy?<p>Calculating passes for {site.name}…</p>:passes.length?<div className="table-wrap"><table><thead><tr><th>RISE</th><th>CULMINATION</th><th>SET</th><th>MAX EL.</th><th>AZ.</th><th>LIGHT</th><th/></tr></thead><tbody>{passes.map(p=><tr key={+p.peak}><td>{stamp(p.rise)}</td><td>{stamp(p.peak)}</td><td>{stamp(p.set)}</td><td>{number(p.alt,1)}°</td><td>{number(p.az,1)}°</td><td className={p.visible?'green-text':''}>{p.visible?'Visible':p.sunlit?'Sunlit':'Shadow'}</td><td><button className="secondary" onClick={()=>jumpPass(p,passId)}>Jump to pass</button></td></tr>)}</tbody></table></div>:<p>No matching passes in the next 14 days.</p>}<p className="modal-note">{site.name} · Visibility requires sunlit spacecraft, elevation ≥5°, and Sun below −6°.</p></div>}
    {popup==='neo'&&<div className="modal-content"><p className="modal-note">{neos.length?'NASA NeoWs · '+currentDay+' UTC · ':''}JPL close-approach catalog</p><div className="table-wrap"><table><thead><tr><th>OBJECT</th><th>ENCOUNTER UTC</th><th>MISS DIST.</th><th>DIAMETER</th><th>VELOCITY</th><th>HAZARD</th></tr></thead><tbody>{[...neos,...fallbackNeo].map(n=>{const a=nextApproach(n,time);return <tr key={n.id}><td><button className="text-button" onClick={()=>{setMapTarget(n.id);switchMode('orbit');if(split)updateScopeTarget(n.id);setPopup(null)}}>{n.name}<ArrowUpRight size={12}/></button></td><td>{a?stamp(jdDate(a[0])):'—'}</td><td>{a?number(a[1]*AU/moonDistance,2)+' LD':'—'}</td><td>{number(n.diameter,0)} m</td><td>{a?number(a[2],2)+' km/s':'—'}</td><td>{n.hazard?<span className="hazard">PHA</span>:'—'}</td></tr>})}</tbody></table></div></div>}
   </section>
  </div>}
 </div>
}
