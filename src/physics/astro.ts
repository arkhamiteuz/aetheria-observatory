import * as A from 'astronomy-engine'
import type { Site,Target } from '../data/catalog'
export { A }
export const AU = 149597870.7
export const DEG = Math.PI/180
export const wrap = (angle: number) => (angle % 360 + 360) % 360
export const observer = (site: Site) => new A.Observer(site.lat,site.lon,site.height)
export interface Reading { ra:number; dec:number; alt:number; az:number; distance?:number; speed?:number; mag?:number; angular?:number; latitude?:number; longitude?:number; altitude?:number; lit?:boolean }
const radii: Record<string,number> = {Sun:695700,Moon:1737.4,Mercury:2439.7,Venus:6051.8,Mars:3389.5,Jupiter:69911,Saturn:58232,Uranus:25362,Neptune:24622,Pluto:1188.3}
export function bodyReading(body: A.Body, time: Date, site: Site): Reading {
 const obs = observer(site)
 const {ra,dec,dist} = A.Equator(body,time,obs,true,true)
 const {altitude,azimuth} = A.Horizon(time,obs,ra,dec,'normal')
 const mag = A.Illumination(body,time).mag
 const g1=A.GeoVector(body,new Date(+time-30000),true),g2=A.GeoVector(body,new Date(+time+30000),true)
 return {ra,dec,alt:altitude,az:azimuth,distance:dist*AU,mag,angular:2*Math.asin(radii[body]/(dist*AU))/DEG*3600,speed:Math.hypot(g1.x-g2.x,g1.y-g2.y,g1.z-g2.z)*AU/60}
}
export function catalogReading(t:Target,time:Date,site:Site): Reading | undefined {
 if(t.body) return bodyReading(t.body,time,site)
 if(t.ra===undefined || t.dec===undefined) return
 const v = A.RotateVector(A.Rotation_EQJ_EQD(time),A.VectorFromSphere(new A.Spherical(t.dec,t.ra*15,1),time))
 const {ra,dec}=A.EquatorFromVector(v)
 const {altitude,azimuth}=A.Horizon(time,observer(site),ra,dec,'normal')
 return {ra,dec,alt:altitude,az:azimuth,distance:t.distance===undefined ? undefined : t.distance*AU,mag:t.mag,angular:t.angular}
}
export function riseSet(t:Target,time:Date,site:Site) {
 if(t.body) {const o=observer(site);return [1,-1].map(dir=>A.SearchRiseSet(t.body!,o,dir,time,5)?.date)}
 if(t.ra===undefined) return []
 return [true,false].map(rising=>{
   let last=+time, sign=(catalogReading(t,time,site)?.alt??0)>=0
   for(let i=1;i<=288;i++){
     const next=+time+i*600000, above=(catalogReading(t,new Date(next),site)?.alt??0)>=0
     if(sign!==above && above===rising){
       let low=last,high=next
       while(high-low>1000){const mid=(low+high)/2;if(((catalogReading(t,new Date(mid),site)?.alt??0)>=0)===above)high=mid;else low=mid}
       return new Date(high)
     }
     sign=above;last=next
   }
   return undefined
 })
}
export function daylight(time:Date,site:Site) {
 const sun=A.Equator(A.Body.Sun,time,observer(site),true,true)
 return A.Horizon(time,observer(site),sun.ra,sun.dec,'normal').altitude
}
export function nextEclipse(time:Date) {
 const solar=A.SearchGlobalSolarEclipse(time), lunar=A.SearchLunarEclipse(time)
 return [{date:solar.peak.date,name:solar.kind+' solar eclipse'},{date:lunar.peak.date,name:lunar.kind+' lunar eclipse'}].sort((a,b)=>+a.date- +b.date)[0]
}
export function geodirection(body:A.Body,time:Date) {
 const v=A.RotateVector(A.Rotation_EQJ_EQD(time),A.GeoVector(body,time,true))
 return {lat:Math.atan2(v.z,Math.hypot(v.x,v.y))/DEG,lon:wrap(Math.atan2(v.y,v.x)/DEG-A.SiderealTime(time)*15+180)-180}
}
export function tonight(time:Date,site:Site) {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:site.zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(time)
 const get=(type:string)=>Number(parts.find(p=>p.type===type)?.value)
 const wanted=Date.UTC(get('year'),get('month')-1,get('day'),22)
 let stamp=wanted
 const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:site.zone,timeZoneName:'longOffset'})
 for(let i=0;i<2;i++){
  const offset=formatter.formatToParts(new Date(stamp)).find(p=>p.type==='timeZoneName')?.value.match(/GMT([+-])(\d\d):(\d\d)/)
  stamp=wanted-(offset?(offset[1]==='-'?-1:1)*(Number(offset[2])*60+Number(offset[3]))*60000:0)
 }
 return new Date(stamp)
}
