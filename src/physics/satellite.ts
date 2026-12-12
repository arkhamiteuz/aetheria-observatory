import {json2satrec,propagate,gstime,eciToEcf,eciToGeodetic,ecfToLookAngles,degreesLat,degreesLong,geodeticToEcf,sunPos,jday,shadowFraction} from 'satellite.js'
import type { Site,Target } from '../data/catalog'
import {daylight,DEG,wrap,type Reading} from './astro'
import {fallbackOmm} from '../data/fallbackOmm'
export type Omm=Parameters<typeof json2satrec>[0]
export type Satellite=Target & { record:ReturnType<typeof json2satrec>; period:number; epoch:Date }
export const names:Record<string,string>={'25544':'International Space Station','48274':'Tiangong Space Station','20580':'Hubble Space Telescope','25338':'NOAA 15','24876':'GPS BIIR-2'}
export const passIds=['25544','48274','20580']
export const curatedQueries=['CATNR=20580','CATNR=25338','CATNR=24876','NAME=STARLINK-1008','CATNR=61202','CATNR=61243']
export function makeSatellites(data: Omm[]): Satellite[] {
 return data.flatMap(omm=>{
  try {
   const id=String(omm.NORAD_CAT_ID),record=json2satrec(omm),epoch=new Date(/Z$/.test(omm.EPOCH)?omm.EPOCH:omm.EPOCH+'Z')
   if(!Number.isFinite(+epoch)||!Number.isFinite(record.no)||record.no<=0) return []
   return [{id, name:names[id]||omm.OBJECT_NAME,detail:omm.OBJECT_NAME, kind:'satellite' as const,record,epoch,period:1440/Number(omm.MEAN_MOTION)}]
  }catch{return []}
 })
}
export const bundledSats=makeSatellites(fallbackOmm)
const endpoint='https://celestrak.org/NORAD/elements/gp.php?'
const ttl=7200000
export async function loadSatellites() {
 const key='aetheria-omm-v1'
 let prior:Omm[]=[]
 try {
  const cached=JSON.parse(localStorage.getItem(key)||'null') as {time:number;data:Omm[]}|null
  if(cached?.data){prior=cached.data;if(Date.now()-cached.time<ttl) return {sats:merge(prior),source:'CELESTRAK CACHE'}}
 }catch{/* Storage may be disabled. */}
 const responses=await Promise.allSettled(['GROUP=stations',...curatedQueries].map(async query=>{
  const response=await fetch(endpoint+query+'&FORMAT=JSON',{signal:AbortSignal.timeout(5500)})
  if(!response.ok) return []
  const data:unknown=await response.json()
  return Array.isArray(data) ? data as Omm[] : []
 }))
 const fetched=responses.flatMap(r=>r.status==='fulfilled'?r.value:[])
 if(makeSatellites(fetched).length){
  const data=[...prior,...fetched]
  const merged=[...new Map(data.map(omm=>[String(omm.NORAD_CAT_ID),omm])).values()]
  try{localStorage.setItem(key,JSON.stringify({time:Date.now(),data:merged}))}catch{/* Storage may be disabled. */}
  return {sats:merge(merged),source:'CELESTRAK LIVE'}
 }
 return {sats:merge(prior),source:prior.length?'CACHED ELEMENTS':'BUNDLED ELEMENTS'}
}
function merge(omm:Omm[]){
 const sats=new Map(bundledSats.map(s=>[s.id,s]))
 for(const s of makeSatellites(omm)){if(!sats.has(s.id)||+s.epoch>=+sats.get(s.id)!.epoch)sats.set(s.id,s)}
 return [...sats.values()]
}
export function orbitPoint(s:Satellite,time:Date,frame:Date=time){
 const result=propagate(s.record,time)
 if(!result || !Number.isFinite(result.position.x))return
 return eciToEcf(result.position,gstime(frame))
}
const observerGd=(site:Site)=>({latitude:site.lat*DEG,longitude:site.lon*DEG,height:site.height/1000})
export function satReading(s:Satellite,time:Date,site:Site): Reading | undefined {
 const v=propagate(s.record,time)
 if(!v || !Number.isFinite(v.position.x))return
 const gmst=gstime(time), ecf=eciToEcf(v.position,gmst), geo=eciToGeodetic(v.position,gmst), obs=observerGd(site)
 const look=ecfToLookAngles(obs,ecf), origin=geodeticToEcf(obs)
 const x=ecf.x-origin.x,y=ecf.y-origin.y,z=ecf.z-origin.z
 return {alt:look.elevation/DEG,az:wrap(look.azimuth/DEG),ra:wrap((Math.atan2(y,x)+gmst)/DEG)/15,dec:Math.atan2(z,Math.hypot(x,y))/DEG,
 distance:look.rangeSat,speed:Math.hypot(v.velocity.x,v.velocity.y,v.velocity.z),latitude:degreesLat(geo.latitude),longitude:degreesLong(geo.longitude),altitude:geo.height,angular:2*Math.atan2((s.id==='25544'?0.109:0.025)/2,look.rangeSat)/DEG*3600,lit:shadowFraction(sunPos(jday(time)).rsun,v.position)<0.99}
}
export interface Pass {rise:Date;peak:Date;set:Date;alt:number;az:number;visible:boolean;sunlit:boolean}
export function predictPasses(s:Satellite,time:Date,site:Site,visibleOnly=false,count=5,days=14):Pass[]{
 const limit=+time+days*86400000, step=30000, obs=observerGd(site), passes:Pass[]=[]
 const elevation=(t:number)=>{const ecf=orbitPoint(s,new Date(t));return ecf?ecfToLookAngles(obs,ecf).elevation/DEG:-90}
 const horizon=(a:number,b:number,rise:boolean)=>{while(b-a>500){const m=(a+b)/2;if((elevation(m)>0)===rise)b=m;else a=m}return (a+b)/2}
 let rise:number|undefined,previous=elevation(+time),best=0,bestAt=0, visible=false,sunlit=false
 for(let t=+time+step;t<=limit&&passes.length<count;t+=step){
  const alt=elevation(t)
  if(alt>0&&previous<=0){rise=horizon(t-step,t,true);best=0;visible=false;sunlit=false}
  if(rise!==undefined&&alt>0){
   if(alt>best){best=alt;bestAt=t}
   const date=new Date(t), state=satReading(s,date,site)
   if(state?.lit){sunlit=true;if(alt>=5&&daylight(date,site)<-6)visible=true}
  }
  if(rise!==undefined&&alt<=0&&previous>0){
   const set=horizon(t-step,t,false)
   if(!bestAt || bestAt<rise)bestAt=(rise+set)/2
   let a=Math.max(rise,bestAt-step),b=Math.min(set,bestAt+step)
   while(b-a>500){const l=(2*a+b)/3,r=(a+2*b)/3;if(elevation(l)<elevation(r))a=l;else b=r}
   const peak=new Date((a+b)/2), state=satReading(s,peak,site)
   if(state&&(!visibleOnly||visible))passes.push({rise:new Date(rise),peak,set:new Date(set),alt:state.alt,az:state.az,visible,sunlit})
   rise=undefined;bestAt=0
  }
  previous=alt
 }
 return passes
}
