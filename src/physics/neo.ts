import { A,AU,DEG,observer,wrap,type Reading } from './astro'
import type { Site,Target } from '../data/catalog'
import catalog from '../data/neo.json'
export type Approach=[number,number,number]
export type Elements=Record<'epoch'|'a'|'e'|'i'|'om'|'w'|'ma'|'n',number>
export interface Neo extends Target {hazard:boolean;diameter:number;elements?:Elements;approaches:Approach[]}
export const fallbackNeo=catalog as Neo[]
const orbitalKeys={epoch:'epoch_osculation',a:'semi_major_axis',e:'eccentricity',i:'inclination',om:'ascending_node_longitude',w:'perihelion_argument',ma:'mean_anomaly',n:'mean_motion'} as const
function parseElements(values?:Record<string,string>):Elements|undefined{
 if(!values||values.equinox!=='J2000')return
 const elements=Object.fromEntries(Object.entries(orbitalKeys).map(([key,input])=>[key,Number(values[input])])) as Elements
 return Object.values(elements).every(Number.isFinite)&&elements.a>0&&elements.e>=0&&elements.e<1?elements:undefined
}
const day=86400000
export const moonDistance=384400
export const jdDate=(jd:number)=>new Date((jd-2440587.5)*day)
export function nextApproach(neo:Neo,time:Date){return neo.approaches.find(a=>+jdDate(a[0])>=+time)||neo.approaches.at(-1)}
export async function todayNeo(time:Date):Promise<Neo[]>{
 const date=time.toISOString().slice(0,10),key='aetheria-neo-detailed-'+date
 try{
  const cached=JSON.parse(localStorage.getItem(key)||'null') as {stamp:number;data:Neo[]}|null
  if(cached&&Date.now()-cached.stamp<43200000)return cached.data
 }catch{/* Storage may be disabled. */}
 try{
  const response=await fetch('https://api.nasa.gov/neo/rest/v1/feed?start_date='+date+'&end_date='+date+'&detailed=true&api_key=DEMO_KEY',{signal:AbortSignal.timeout(6000)})
  if(!response.ok)return []
  const result=await response.json()
  const items=(result.near_earth_objects?.[date]||[]) as {neo_reference_id:string;name:string;orbital_data?:Record<string,string>;is_potentially_hazardous_asteroid:boolean;estimated_diameter:{meters:{estimated_diameter_min:number;estimated_diameter_max:number}};close_approach_data:{epoch_date_close_approach:number;miss_distance:{astronomical:string};relative_velocity:{kilometers_per_second:string}}[]}[]
  const data:Neo[]=items.map(n=>({id:'feed-'+n.neo_reference_id,name:n.name,kind:'asteroid',elements:parseElements(n.orbital_data),hazard:n.is_potentially_hazardous_asteroid,diameter:(n.estimated_diameter.meters.estimated_diameter_min+n.estimated_diameter.meters.estimated_diameter_max)/2,approaches:n.close_approach_data.map(c=>[c.epoch_date_close_approach/day+2440587.5,+c.miss_distance.astronomical,+c.relative_velocity.kilometers_per_second])}))
  try{localStorage.setItem(key,JSON.stringify({stamp:Date.now(),data}))}catch{/* Storage may be disabled. */}
  return data
 }catch{return []}
}
export function neoVector(neo:Neo,time:Date){
 const o=neo.elements
 if(!o)return
 const m=wrap(o.ma+o.n*(+time/day+2440587.5-o.epoch))*DEG
 let anomaly=m
 for(let j=0;j<10;j++)anomaly-=(anomaly-o.e*Math.sin(anomaly)-m)/(1-o.e*Math.cos(anomaly))
 const x=o.a*(Math.cos(anomaly)-o.e),y=o.a*Math.sqrt(1-o.e*o.e)*Math.sin(anomaly)
 const w=o.w*DEG,l=o.om*DEG,i=o.i*DEG
 const xp=x*Math.cos(w)-y*Math.sin(w),yp=x*Math.sin(w)+y*Math.cos(w)
 const v=A.RotateVector(A.Rotation_ECL_EQJ(),new A.Vector(xp*Math.cos(l)-yp*Math.cos(i)*Math.sin(l),xp*Math.sin(l)+yp*Math.cos(i)*Math.cos(l),yp*Math.sin(i),new A.AstroTime(time)))
 const earth=A.HelioVector(A.Body.Earth,time)
 return new A.Vector(v.x-earth.x,v.y-earth.y,v.z-earth.z,v.t)
}
export function neoReading(neo:Neo,time:Date,site:Site):Reading|undefined{
 const v=neoVector(neo,time);if(!v)return
 const obs=observer(site),top=A.ObserverVector(time,obs,false)
 const eq=A.RotateVector(A.Rotation_EQJ_EQD(time),new A.Vector(v.x-top.x,v.y-top.y,v.z-top.z,v.t))
 const {ra,dec,dist}=A.EquatorFromVector(eq),hv=A.Horizon(time,obs,ra,dec,'normal')
 const a=neoVector(neo,new Date(+time-60000))!,b=neoVector(neo,new Date(+time+60000))!
 return {ra,dec,alt:hv.altitude,az:hv.azimuth,distance:dist*AU,angular:2*Math.atan2(neo.diameter/2000,dist*AU)/DEG*3600,speed:Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)*AU/120}
}
