import rawStars from './stars.json'
import { Body } from 'astronomy-engine'

export type Kind = 'planet' | 'star' | 'deep sky' | 'constellation' | 'satellite' | 'asteroid'
export interface Target { id: string; name: string; kind: Kind; ra?: number; dec?: number; mag?: number; bv?: number; distance?: number; angular?: number; detail?: string; body?: Body }
export const stars: Target[] = (rawStars as [string,string,number,number,number,number,number][]).map(([id,name,ra,dec,mag,bv,pc]) => ({id,name,kind:'star',ra,dec,mag,bv,distance:pc*206264.806}))
export const planets: Target[] = [Body.Sun,Body.Moon,Body.Mercury,Body.Venus,Body.Mars,Body.Jupiter,Body.Saturn,Body.Uranus,Body.Neptune,Body.Pluto].map(body => ({id:body.toLowerCase(),name:body,kind:'planet',body}))
export const deepSky: Target[] = [
 ['m31','M31 Andromeda Galaxy',0.7123,41.269,3.44,220*60,2.537e6,'Spiral galaxy'],
 ['m42','M42 Orion Nebula',5.5881,-5.3911,4,85*60,1344,'Emission nebula'],
 ['m45','M45 Pleiades',3.79,24.117,1.6,110*60,444,'Open cluster'],
 ['m57','M57 Ring Nebula',18.8931,33.0285,8.8,84,2300,'Planetary nebula'],
 ['m1','M1 Crab Nebula',5.5756,22.0145,8.4,360,6500,'Supernova remnant'],
 ['m51','M51 Whirlpool Galaxy',13.49797,47.1953,8.4,672,23e6,'Interacting spiral galaxy'],
 ['omega','Omega Centauri',13.4467,-47.4795,3.7,2160,17090,'Globular cluster'],
 ['m8','M8 Lagoon Nebula',18.06028,-24.38723,6,5400,5200,'Emission nebula'],
 ['b33','B33 Horsehead Nebula',5.683056,-2.458333,undefined,480,1300,'Dark dust nebula'],
].map(([id,name,ra,dec,mag,angular,ly,detail])=>({id:String(id),name:String(name),kind:'deep sky',ra:Number(ra),dec:Number(dec),mag:mag===undefined?undefined:Number(mag),angular:Number(angular),distance:Number(ly)*63241.077,detail:String(detail)}))

export const figures: Record<string, number[][]> = {
 Orion:[[27989,26311,26727,27366,24436,25930,25336,26207,27989],[24436,25930,26311],[25336,25930,26311,26727]],
 'Ursa Major':[[67301,65378,62956,59774,54061,53910,58001,59774]],
 Cassiopeia:[[746,3179,4427,6686,8886]],
 Scorpius:[[78820,78401,78265],[78401,80112,80763,82396,82514,82729,84143,86228,87073,86670,85927]],
 Cygnus:[[102098,100453,97165,95947],[100453,102488],[100453,100351]],
 Leo:[[49669,49583,50583,50335,48455,47908],[50583,54872,57632,54879,54872]],
 Taurus:[[25428,20889,21421,26451],[21421,20894,20205,18724,15900],[20889,20648,20455,20205]],
 Crux:[[60718,61084],[62434,59747]],
 Andromeda:[[677,3092,5447,9640],[5447,4436,3881]],
 Lyra:[[91262,91971,92420,93194,92791,91971]],
}
export const constellations: Target[] = Object.entries(figures).flatMap(([name,arms]) => {
  const t = stars.find(s=>s.id===String(arms[0][0]))
  return t ? [{id:name.toLowerCase(),name,kind:'constellation' as const,ra:t.ra,dec:t.dec}] : []
})
export const observerSites = [
 {name:'Seoul',country:'South Korea',lat:37.5665,lon:126.978,height:38,zone:'Asia/Seoul'},
 {name:'Tashkent',country:'Uzbekistan',lat:41.2995,lon:69.2401,height:455,zone:'Asia/Tashkent'},
 {name:'Tokyo',country:'Japan',lat:35.6762,lon:139.6503,height:40,zone:'Asia/Tokyo'},
 {name:'London',country:'United Kingdom',lat:51.5072,lon:-0.1276,height:25,zone:'Europe/London'},
 {name:'New York',country:'United States',lat:40.7128,lon:-74.006,height:10,zone:'America/New_York'},
 {name:'Atacama Observatory',country:'Chile',lat:-23.005,lon:-67.759,height:5058,zone:'America/Santiago'},
 {name:'Mauna Kea',country:'Hawaii',lat:19.8207,lon:-155.4681,height:4205,zone:'Pacific/Honolulu'},
]
export type Site = typeof observerSites[number]
