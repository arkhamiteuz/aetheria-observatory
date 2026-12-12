import { useEffect,useRef,type CSSProperties } from 'react'
import { A,DEG,AU,catalogReading,observer,type Reading } from '../physics/astro'
import { stars,type Site,type Target } from '../data/catalog'
import rawFields from '../data/deepFieldStars.json'
import { limitingMagnitude,optics, type Filter, sensors } from '../physics/telescope'
import { seedRandom } from './common'

export interface OpticalSettings {aperture:number;focal:number;eyepiece:number;barlow:boolean;space:boolean;seeing:number;bortle:number;filter:Filter;camera:boolean;sensor:keyof typeof sensors;track:boolean;inspect:boolean;brightness:number;gain:number;exposure:number;auto:boolean;contrast:number;reflector:boolean}
interface Props{target:Target;site:Site;time:Date;reading?:Reading;settings:OpticalSettings;stack:boolean;onFrame:(n:number,histogram:number[])=>void;revision:number;registerExport:(canvas:HTMLCanvasElement|null)=>void}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const targetSeed=(name:string)=>[...name].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0),9)
const deepFields=Object.fromEntries(Object.entries(rawFields).map(([id,rows])=>[
 id,(rows as [string,number,number,number,number][]).map(([id,ra,dec,mag,bv]):Target=>({id,name:id,kind:'star',ra,dec,mag,bv})),
]))
const colors:Record<string,string>={m31:'#b9a5cd',m42:'#bb557e',m45:'#70a6e9',m57:'#6dccbe',m1:'#bc765e',m51:'#b0abda',omega:'#ddd1ae'}
function noise(x:number,y:number){
 const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
 const h=(i:number,j:number)=>{const r=Math.sin(i*942.76+j*73.53)*43758.5453;return r-Math.floor(r)}
 const smooth=(k:number)=>k*k*(3-2*k)
 return (h(a,b)*(1-smooth(u))+h(a+1,b)*smooth(u))*(1-smooth(v))+(h(a,b+1)*(1-smooth(u))+h(a+1,b+1)*smooth(u))*smooth(v)
}
function glow(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string){
 const g=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,r));g.addColorStop(0,color);g.addColorStop(1,'transparent')
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
const ringAngle=-.23
function drawPlanet(ctx:CanvasRenderingContext2D,target:Target,r:number,time:Date,site:Site){
 const id=target.id
 const info=A.Illumination(target.body!,time),sun=A.Equator(A.Body.Sun,time,observer(site),true,true)
 const body=A.Equator(target.body!,time,observer(site),true,true)
 const dra=(sun.ra-body.ra)*15*DEG,sd=sun.dec*DEG,bd=body.dec*DEG
 const pa=Math.atan2(Math.cos(sd)*Math.sin(dra),Math.sin(sd)*Math.cos(bd)-Math.cos(sd)*Math.sin(bd)*Math.cos(dra))
 const physicalPhase=info.phase_angle*DEG
 const lx=-Math.sin(pa)*Math.sin(physicalPhase),ly=-Math.cos(pa)*Math.sin(physicalPhase),lz=Math.cos(physicalPhase)
 const lib=id==='moon'?A.Libration(time):undefined
 const size=Math.max(2,Math.ceil(r*2)), img=ctx.createImageData(size,size)
 const rot=((+time/3600000)/(id==='jupiter'?9.925:id==='mars'?24.622:10.55)*Math.PI*2)%(2*Math.PI)
 const craterRand=seedRandom(5873)
 const craters=Array.from({length:82},()=>[craterRand()*2-1,craterRand()*2-1,.015+craterRand()**3*.11])
 const tilt=id==='saturn'?Math.max(.026,Math.abs(Math.sin((info.ring_tilt??2)*DEG))) :0
 const rings=(front:boolean)=>{
  if(id!=='saturn')return
  ctx.save();ctx.rotate(ringAngle)
  for(let j=0;j<72;j++){
   const rr=r*(1.26+j*.016),division=j>33&&j<38
   ctx.beginPath();ctx.ellipse(0,0,rr,rr*tilt,0,front?0:Math.PI,front?Math.PI:Math.PI*2)
   ctx.lineWidth=Math.max(.48,r*.016);ctx.strokeStyle=division?'rgba(59,45,43,.53)':`rgba(${j%4===0?'253,221,163':'181,146,102'},${.18+Math.sin(j*.2)**2*.40})`;ctx.stroke()
  }
  ctx.restore()
 }
 rings(false)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let xx=(x+.5)/size*2-1,yy=(y+.5)/size*2-1
  const d=xx*xx+yy*yy;if(d>=1)continue
  const z=Math.sqrt(1-d),j=(y*size+x)*4
  const light=Math.max(0,lx*xx+ly*yy+lz*z)
  let red=209,green=194,blue=166,variation=1
  if(id==='moon'){
   const a=xx*Math.cos(lib!.elon*DEG)+z*Math.sin(lib!.elon*DEG),b=yy*Math.cos(lib!.elat*DEG)-z*Math.sin(lib!.elat*DEG)
   const n=noise(a*5+21,b*5+21)*.55+noise(a*14+24,b*14+24)*.25+noise(a*48+61,b*48+61)*.2
   variation=.66+n*.67-(noise(a*2+9,b*2+9)>.59?.20:0)
   for(const [cx,cy,cr] of craters){if(Math.abs(a-cx)>cr*1.25||Math.abs(b-cy)>cr*1.25)continue;const dd=Math.hypot(a-cx,b-cy)/cr;if(dd<1.16)variation+=dd>.81?(1-Math.abs(dd-1)*4)*(.12+(a-cx)/cr*.18):-.14*(1-dd)}
   red=201;green=196;blue=189
  }else if(id==='mars'){
   const n=noise(Math.atan2(xx,z)*2+rot,yy*4+16)*.73+noise(xx*13+rot,yy*13+41)*.27
   variation=.56+n*.64
   red=222;green=115;blue=70
   if(Math.abs(yy+.05)>.81+noise(xx*13+11,yy*13+41)*.075){red=222;green=213;blue=199}
  }else if(id==='jupiter'||id==='saturn'){
   const lat=yy+xx*.07,lon=Math.atan2(xx,z)
   const band=(Math.sin(lat*22+noise(lon*4+rot,lat*16)*.68)+Math.sin(lat*39)*.38)*.5
   const n=noise(lon*15+rot,lat*41)*.12
   variation=(id==='jupiter'?.98+.35*band:1.01+.23*band)+n
   red=id==='jupiter'?222:217;green=id==='jupiter'?190:189;blue=id==='jupiter'?165:131
   const spot=Math.hypot(Math.atan2(Math.sin(lon+rot-1.8),Math.cos(lon+rot-1.8))/.29,(lat-.29)/.105)
   if(id==='jupiter'&&spot<1) {red+=20;green-=38*(1-spot);blue-=47*(1-spot);variation+=Math.sin(spot*30)*.065}
   const ringY=yy*Math.cos(ringAngle)-xx*Math.sin(ringAngle)
   if(id==='saturn'&&ringY>.08&&ringY<.19)variation*=.80
  }else if(id==='sun'){
   red=255;green=165;blue=49
   const fine=noise(xx*117,yy*117),granulation=noise(xx*65,yy*65),active=noise(xx*8+18,yy*7+22)*.85+noise(xx*31+18,yy*29+22)*.15
   variation=.77+fine*.22+granulation*.26
   if(active>.75&&Math.abs(yy)<.51)variation*=1-Math.min(.71,(active-.75)*7)
  }else if(id==='mercury'||id==='pluto'){
   const rock=noise(xx*8+23,yy*9+23)*.75+noise(xx*43+19,yy*43+27)*.25
   red=id==='pluto'?201:181;green=id==='pluto'?175:166;blue=id==='pluto'?151:151;variation=.63+rock*.51
  }
  else if(id==='venus'){red=232;green=218;blue=178;variation=.85+.21*noise(xx*9+5,yy*7+8)}
  else if(id==='uranus'||id==='neptune'){red=102;green=id==='uranus'?195:146;blue=230}
  const brightness=(.045+.955*(id==='sun'?z**.3:light**.67))*variation
  img.data[j]=red*brightness;img.data[j+1]=green*brightness;img.data[j+2]=blue*brightness;img.data[j+3]=Math.min(255,(1-d)*size*255)
 }
 const bitmap=document.createElement('canvas');bitmap.width=size;bitmap.height=size;bitmap.getContext('2d')!.putImageData(img,0,0)
 ctx.drawImage(bitmap,-r,-r,r*2,r*2);rings(true)
 if(id==='jupiter'){
  const g=A.GeoVector(A.Body.Jupiter,time,true),eq=A.EquatorFromVector(g),ra=eq.ra*15*DEG,dec=eq.dec*DEG
  const toward=new Date(+time-g.Length()*499004.8)
  for(const [i,m] of Object.values(A.JupiterMoons(toward)).entries()){
   const dx=(-Math.sin(ra)*m.x+Math.cos(ra)*m.y)*AU/69911*r,dy=(-Math.cos(ra)*Math.sin(dec)*m.x-Math.sin(ra)*Math.sin(dec)*m.y+Math.cos(dec)*m.z)*AU/69911*r
   if(Math.hypot(dx,dy)<r*.99)continue
   glow(ctx,-dx,-dy,Math.max(2,r*.05),['#efd3a8','#fbefda','#d5c2b6','#b59f8d'][i])
  }
 }
}
const cloudTextures=new Map<string,HTMLCanvasElement>()
function nebulaTexture(id:string,filter:Filter,quality:number){
 const key=[id,filter,quality.toFixed(2)].join(':')
 const existing=cloudTextures.get(key)
 if(existing)return existing
 const side=360,canvas=document.createElement('canvas');canvas.width=side;canvas.height=side
 const ctx=canvas.getContext('2d')!,pixels=ctx.createImageData(side,side)
 const exp=Math.exp, horse=id==='b33',lagoon=id==='m8'
 const ha=filter==='H-alpha Narrowband',oxygen=filter==='O-III / UHC',infrared=filter==='Infrared False-Color'
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const x=2*(i+.5)/side-1,y=2*(j+.5)/side-1
  const p=noise(x*4+31,y*4+17),q=noise(x*9+68,y*9+25),f=noise(x*27+132,y*25+51)
  const grain=noise(x*79+16,y*82+37),filament=p*.28+q*.31+f*.27+grain*.14
  const fold=Math.sin(q*9+x*10-y*3+f*3)
  const left=exp(-((x+.33)**2*5+(y+x*.64+.08)**2*27))
  const right=exp(-((x-.34)**2*4+(y-x*.54+.12)**2*17))
  const core=exp(-(x*x*23+(y+.03)**2*38))
  const arc=exp(-((Math.hypot(x*.96,y*1.44)-.53+q*.09)**2)*40)
  const lagoonRift=1-.82*exp(-((x-y*.44+q*.18-.06)**2)*126)
  const cloud=horse?exp(-(x*x*1.6+(y+.10)**2*3))*(.52+left*.31):lagoon?(left*.78+right*.96+core*.46)*lagoonRift:left*.59+right*.68+core*.98+arc*.15
  const intensity=quality*cloud*(.20+filament*.9+Math.max(0,fold)*f*.31)
  const blueGas=horse?.06:Math.min(1,core*.91+(lagoon?.12:.26)*f)
  const rank=(j*side+i)*4
  pixels.data[rank]=oxygen?38+blueGas*34:infrared?227:ha?242:219-59*blueGas
  pixels.data[rank+1]=ha?47+blueGas*36:oxygen?179+blueGas*47:infrared?73+blueGas*46:75+155*blueGas
  pixels.data[rank+2]=infrared?86+blueGas*54:oxygen?223:ha?79+blueGas*49:130+118*blueGas
  pixels.data[rank+3]=clamp(intensity*250,0,247)
 }
 ctx.putImageData(pixels,0,0)
 if(horse){
  ctx.save();ctx.scale(side/2,side/2);ctx.translate(1,1)
  ctx.globalCompositeOperation='destination-out';ctx.filter='blur(2px)'
  ctx.beginPath();ctx.moveTo(-.86,.67)
  ctx.bezierCurveTo(-.66,.52,-.46,.47,-.34,.39);ctx.bezierCurveTo(-.28,.20,-.37,.01,-.23,-.18)
  ctx.lineTo(-.19,-.33);ctx.lineTo(-.11,-.24);ctx.bezierCurveTo(.02,-.26,.11,-.17,.14,-.13)
  ctx.lineTo(.34,-.043);ctx.bezierCurveTo(.37,.03,.31,.11,.21,.12);ctx.lineTo(.03,.09)
  ctx.bezierCurveTo(-.02,.19,.05,.35,.24,.44);ctx.bezierCurveTo(.45,.47,.65,.51,.85,.67)
  ctx.lineTo(.85,1);ctx.lineTo(-.86,1);ctx.closePath();ctx.fill();ctx.restore()
 }
 if(cloudTextures.size>=10)cloudTextures.clear()
 cloudTextures.set(key,canvas)
 return canvas
}
function drawStar(ctx:CanvasRenderingContext2D,bv:number,mag:number,reflector:boolean,detail:boolean){
 const tint=bv<.15?'#bed8ff':bv<.75?'#f7e7c9':'#ffb676'
 const power=clamp((6-mag)/8,.28,1)
 if(detail){
  ctx.globalAlpha=.22+power*.19;glow(ctx,0,0,45,tint)
  if(reflector){
   for(const angle of [0,Math.PI/2]){
    ctx.save();ctx.rotate(angle)
    const ray=ctx.createLinearGradient(-53,0,53,0)
    ray.addColorStop(0,'transparent');ray.addColorStop(.5,tint);ray.addColorStop(1,'transparent')
    ctx.fillStyle=ray;ctx.fillRect(-53,-.65,106,1.3);ctx.restore()
   }
  }
  ctx.globalAlpha=.9;glow(ctx,0,0,11,tint)
 }
 ctx.globalAlpha=power;glow(ctx,0,0,detail?4.5:3.3,'#fff9ed')
}
function drawDeep(ctx:CanvasRenderingContext2D,id:string,r:number,quality:number,filter:Filter){
 const random=seedRandom(targetSeed(id)),color=colors[id]||'#b2c2de'
 const ha=filter==='H-alpha Narrowband',oiii=filter==='O-III / UHC', infrared=filter==='Infrared False-Color'
 ctx.save();ctx.globalCompositeOperation='screen';ctx.rotate(id==='m31'?-.48:id==='m42'?-.31:.22)
 if(id==='m42'||id==='m8'||id==='b33'){
  ctx.drawImage(nebulaTexture(id,filter,quality),-r,-r,2*r,2*r)
  if(id==='m42'){
   ctx.globalAlpha=quality*.39;glow(ctx,0,-r*.035,r*.14,'#bce8eb')
   ctx.globalAlpha=quality;for(const [x,y] of [[-3,3],[2,2],[1,-3],[-2,-2]])glow(ctx,x,y,2.5,'#fff3df')
  }
 }else if(id==='m31'||id==='m51'){
  ctx.scale(1,id==='m31'?.32:.71)
  const n=950
  for(let i=0;i<n;i++){
   const arm=i%2*Math.PI,t=random()*5.7,dr=r*(.04+t*.158),a=t*1.54+arm+(random()-.5)*.94
   const x=dr*Math.cos(a),y=dr*Math.sin(a),fraction=dr/r
   if(random()<.16&&fraction>.24&&fraction<.72)continue
   ctx.globalAlpha=quality*(.045+.20*(1-fraction));glow(ctx,x,y,r*(.04+.065*random()),i%5===0?'#4f92cf':color)
  }
  ctx.globalAlpha=quality*.8;glow(ctx,0,0,r*.34,'#ffdfb4')
  if(id==='m51'){ctx.globalAlpha=quality*.56;glow(ctx,.74*r,.42*r,r*.25,'#f2cdb6')}
 }else if(id==='m45'||id==='omega'){
  const number=id==='m45'?48:370
  for(let i=0;i<number;i++){
   const a=random()*2*Math.PI,d=(id==='m45'?Math.sqrt(random()):random()**2)*r
   const x=Math.cos(a)*d,y=Math.sin(a)*d
   ctx.globalAlpha=quality*(.22+random()*.58)
   if(i<9&&id==='m45'){glow(ctx,x,y,r*.20,'#2a76b7');glow(ctx,x,y,r*.065,'#447fbd')}
   ctx.fillStyle=i%6===0?'#fee3b9':'#c0d8ff';ctx.beginPath();ctx.arc(x,y,.32+(i<9?1.4:0)+random()*.95,0,Math.PI*2);ctx.fill()
  }
 }else{
  for(let i=0;i<820;i++){
   const a=random()*2*Math.PI,f=random(),warp=noise(a*2,7)
   const ring=id==='m57'
   const d=(ring?.56+(f-.5)*.29:Math.sqrt(f)*(.48+.42*warp))*r
   const x=Math.cos(a)*d+.1*r*Math.sin(2*a),y=Math.sin(a)*d*(ring?.72:.84)
   const filament=noise(x/r*13+13,y/r*13+12)
   if(filament<.23)continue
   let shade=ha?(i%3===0?'#d7373c':'#e36a66'):oiii?(i%4===0?'#4cbddc':'#42b89a'):infrared?(i%2===0?'#ab3f58':'#eb985e'):i%3===0?'#51adc2':color
   if(ring&&f>.57&&!ha)shade='#ae4a63'
   ctx.globalAlpha=quality*(.028+filament*.115)
   glow(ctx,x,y,r*(.026+random()*.096),shade)
  }
 }
 ctx.restore()
}
type Point3=[number,number,number]
interface IssFace { vertices:Point3[]; rgb:[number,number,number]; grid?:boolean }
const issFaces:IssFace[]=[]
function box(x:number,y:number,z:number,w:number,h:number,d:number,rgb:IssFace['rgb']){
 const a:Point3=[x-w/2,y-h/2,z-d/2],b:Point3=[x+w/2,y-h/2,z-d/2],c:Point3=[x+w/2,y+h/2,z-d/2],e:Point3=[x-w/2,y+h/2,z-d/2]
 const f:Point3=[a[0],a[1],z+d/2],g:Point3=[b[0],b[1],z+d/2],j:Point3=[c[0],c[1],z+d/2],k:Point3=[e[0],e[1],z+d/2]
 for(const vertices of [[a,b,c,e],[g,f,k,j],[f,a,e,k],[b,g,j,c],[f,g,b,a],[e,c,j,k]])issFaces.push({vertices,rgb})
}
function moduleAlongY(x:number,y:number,z:number,r:number,length:number,rgb:IssFace['rgb']){
 const angle=(j:number)=>j*Math.PI/5
 const v=(a:number,at:number):Point3=>[x+r*Math.cos(a),y+at,z+r*Math.sin(a)]
 const from=-length/2,to=length/2
 const front:Point3[]=[],back:Point3[]=[]
 for(let j=0;j<10;j++){
  const a=angle(j),b=angle(j+1)
  front.push(v(a,from));back.push(v(a,to))
  issFaces.push({vertices:[v(a,from),v(a,to),v(b,to),v(b,from)],rgb})
 }
 issFaces.push({vertices:front.reverse(),rgb},{vertices:back,rgb})
}
box(0,0,0,1.98,.066,.07,[173,173,157])
for(let x=-.86;x<=.88;x+=.16)box(x,0,0,.033,.105,.103,[178,181,173])
for(const wing of [-.87,-.62,.62,.87])for(const y of [-.43,.14]){
 const vertices:Point3[]=[[wing-.081,y,.027],[wing+.081,y,.027],[wing+.081,y+.28,.034],[wing-.081,y+.28,.034]]
 issFaces.push({vertices,rgb:[105,96,85],grid:true})
 box(wing,y+.14,.013,.009,.28,.008,[182,159,117])
}
moduleAlongY(0,0,.075,.095,.36,[220,215,199])
moduleAlongY(-.155,.08,.09,.069,.23,[200,205,201])
moduleAlongY(.15,.12,.066,.054,.26,[205,211,202])
moduleAlongY(0,.23,.10,.057,.17,[190,198,196])
moduleAlongY(.03,-.19,.076,.046,.13,[205,209,201])
box(.32,.045,.045,.22,.10,.085,[176,191,199])
box(-.32,.046,.030,.17,.08,.081,[211,216,200])
box(.075,.064,.178,.065,.148,.047,[216,220,210])
function drawSatellite(ctx:CanvasRenderingContext2D,r:number,time:Date){
 const t=+time/1000,az=.53*Math.sin(t*.19),el=.32+.51*Math.sin(t*.12),roll=-.59+.22*Math.sin(t*.21)
 const transform=([x,y,z]:Point3):Point3=>{
  const a=Math.cos(az)*x+Math.sin(az)*z,b=-Math.sin(az)*x+Math.cos(az)*z
  const c=Math.cos(el)*y-Math.sin(el)*b,d=Math.sin(el)*y+Math.cos(el)*b
  return [a*Math.cos(roll)-c*Math.sin(roll),a*Math.sin(roll)+c*Math.cos(roll),d]
 }
 const faces=issFaces.map(face=>({face,v:face.vertices.map(transform)})).sort((a,b)=>a.v.reduce((n,p)=>n+p[2],0)/a.v.length-b.v.reduce((n,p)=>n+p[2],0)/b.v.length)
 for(const {face,v} of faces){
  const u=v[1].map((n,i)=>n-v[0][i]),w=v[2].map((n,i)=>n-v[0][i])
  const normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
  const bright=.56+.48*Math.abs((normal[0]*-.43+normal[1]*-.54+normal[2]*.72)/(Math.hypot(...normal)||1))
  ctx.beginPath()
  v.forEach(([x,y],i)=>i?ctx.lineTo(x*r,y*r):ctx.moveTo(x*r,y*r))
  ctx.closePath();ctx.fillStyle='rgb('+face.rgb.map(c=>Math.round(c*bright)).join(',')+')';ctx.fill()
  ctx.strokeStyle='rgba(201,211,210,.25)';ctx.lineWidth=.52;ctx.stroke()
  if(face.grid){
   ctx.strokeStyle='rgba(225,194,150,.48)'
   for(let i=1;i<11;i++){
    const t=i/11
    ctx.beginPath();ctx.moveTo((v[0][0]+(v[3][0]-v[0][0])*t)*r,(v[0][1]+(v[3][1]-v[0][1])*t)*r)
    ctx.lineTo((v[1][0]+(v[2][0]-v[1][0])*t)*r,(v[1][1]+(v[2][1]-v[1][1])*t)*r);ctx.stroke()
   }
  }
 }
}
export default function Telescope(props:Props){
 const canvas=useRef<HTMLCanvasElement>(null),latest=useRef(props);latest.current=props
 useEffect(()=>{
  const targetCanvas=canvas.current!,ctx=targetCanvas.getContext('2d')!
  const size=560
  targetCanvas.width=size;targetCanvas.height=size
  const source=document.createElement('canvas');source.width=size;source.height=size
  const image=source.getContext('2d',{willReadFrequently:true})!,sum=new Float32Array(size*size*3)
  let previous='',anchor:Reading|undefined,nextFrame=0,count=0,frame=0,drag=false,px=0,py=0,last=0, histogram:number[]=[]
  const noiseRandom=seedRandom(8881)
  const down=(event:PointerEvent)=>{drag=true;targetCanvas.setPointerCapture(event.pointerId)}
  const move=(event:PointerEvent)=>{if(drag&&!latest.current.settings.track){px+=event.movementX*size/targetCanvas.clientWidth;py+=event.movementY*size/targetCanvas.clientHeight}}
  const up=()=>{drag=false}
  targetCanvas.addEventListener('pointerdown',down);targetCanvas.addEventListener('pointermove',move);targetCanvas.addEventListener('pointerup',up);targetCanvas.addEventListener('pointercancel',up)
  latest.current.registerExport(targetCanvas)
  function draw(ms:number){
   frame=requestAnimationFrame(draw)
   const {target,settings:s,time,site,stack,onFrame,reading,revision}=latest.current
   const key=JSON.stringify([target.id,s.aperture,s.focal,s.eyepiece,s.barlow,s.bortle,s.filter,s.exposure,s.gain,s.camera,s.inspect,s.track,revision,site.lat,site.lon])
   if(key!==previous){count=0;sum.fill(0);nextFrame=ms+s.exposure*1000;previous=key;anchor=reading;px=py=0;histogram=[];onFrame(0,[])}
   if(ms-last<115&&!stack)return
   if(ms-last<190&&stack)return
   last=ms
   const opt=optics(s.aperture,s.focal,s.eyepiece,s.barlow,s.camera?s.sensor:undefined)
   const B=s.space?0:(s.bortle-1)/8
   const filterDark=s.filter==='H-alpha Narrowband'?.28:s.filter==='O-III / UHC'?.48:1
   const driftSun=target.kind==='satellite'&&!s.track&&reading&&anchor
   const deltaAz=driftSun?((reading.az-anchor!.az+540)%360-180)*Math.cos(anchor!.alt*DEG):0,deltaAlt=driftSun?reading.alt-anchor!.alt:0
   const pixelPerDegree=size/opt.field
   const angular=reading?.angular||(target.kind==='satellite'?25:1)
   const detailSize=target.kind==='deep sky'?1.04:target.id==='saturn'?.39:target.id==='jupiter'?.29:target.kind==='satellite'?.58:.62
   const zoom=s.inspect&&target.kind!=='star'?detailSize*opt.field/(angular/3600):1
   const r=clamp((angular/3600)*pixelPerDegree*zoom*.5,1,size*.99)
   const skyLevel=3+Math.round(B*(s.inspect?15:33)*filterDark)
   image.fillStyle=`rgb(${skyLevel},${skyLevel+2},${skyLevel+7})`;image.fillRect(0,0,size,size)
   const limit=limitingMagnitude(s.space?1:s.bortle)+Math.min(5,2.5*Math.log10(opt.light))+(stack?Math.log10(1+count)*1.35:0)
   const originRa=reading?.ra??target.ra??0,originDec=reading?.dec??target.dec??0
   image.save();image.translate(size/2+px,size/2+py)
   if(target.kind!=='satellite'){
    const fieldStars=deepFields[target.id]
    const scale=target.kind==='deep sky'?pixelPerDegree*zoom:pixelPerDegree
    for(const star of fieldStars?[...stars,...fieldStars]:stars){
     if(star.id===target.id||(star.mag??7)>limit||Math.abs(star.dec!-originDec)*scale>size)continue
     const p=catalogReading(star,time,site);if(!p)continue
     const x=-((p.ra-originRa+36)%24-12)*15*Math.cos(originDec*DEG)*scale,y=(originDec-p.dec)*scale
     if(Math.abs(x)>size||Math.abs(y)>size)continue
     image.globalAlpha=clamp((limit-(p.mag??6))/5,.07,.95)
     const warm=(star.bv??0)>.7
     glow(image,x,y,Math.max(1.55,4.1-(star.mag??5)*.38),warm?'#ffe2ae':'#d9ebff')
     if(s.reflector&&(star.mag??6)<3){image.strokeStyle='#a9c8f1';image.lineWidth=.45;image.beginPath();image.moveTo(x-9,y);image.lineTo(x+9,y);image.moveTo(x,y-9);image.lineTo(x,y+9);image.stroke()}
    }
   }
   image.globalAlpha=s.filter==='Lunar ND'?.51:1
   if(target.kind==='deep sky'){
    const signal=clamp((s.inspect?.78:.44)+Math.log10(s.aperture/70)*.35-B*(s.inspect?.38:.67)*filterDark+(stack?.12:0),.055,1.15)
    drawDeep(image,target.id,r,signal,s.filter)
   }else if(target.body){
    drawPlanet(image,target,r,time,site)
   }else if(target.kind==='satellite'){
    image.translate(deltaAz*pixelPerDegree,-deltaAlt*pixelPerDegree)
    if(reading?.lit===false)image.globalAlpha=s.inspect?.65:.17
    drawSatellite(image,r,time)
   }else if(target.kind==='star'){
    drawStar(image,target.bv??.65,target.mag??5,s.reflector,s.inspect)
   }
   image.restore()
   ctx.clearRect(0,0,size,size)
   const see=s.space?0:s.seeing, blur=Math.min(s.inspect?1.8:5,Math.hypot(see,opt.dawes)*pixelPerDegree/3600*zoom*.52)
   const brightness=s.inspect?s.brightness:1
   if(stack||count){
    const pixels=image.getImageData(0,0,size,size),add=stack&&ms>=nextFrame
    const gain=Math.sqrt(s.gain/400),duration=Math.sqrt(s.exposure/2)
    if(add){count++;nextFrame=ms+s.exposure*1000}
    const bins=Array.from({length:36},()=>0)
    for(let i=0,j=0;i<pixels.data.length;i+=4,j+=3){
     for(let c=0;c<3;c++){
      const sample=add||!count?pixels.data[i+c]+(noiseRandom()+noiseRandom()+noiseRandom()+noiseRandom()-2)*(7+Math.sqrt(pixels.data[i+c])*3+B*13)*gain/duration:0
      if(add)sum[j+c]+=sample
      const value=count?sum[j+c]/count:sample
      const corrected=s.auto?Math.pow(Math.max(0,value-skyLevel*.7)/255,.87)*284:value
      pixels.data[i+c]=clamp(((corrected-13)*s.contrast+13)*brightness,0,255)
     }
     if(add)bins[Math.min(35,Math.floor((pixels.data[i]*.21+pixels.data[i+1]*.72+pixels.data[i+2]*.07)/256*36))]++
    }
    if(add){histogram=bins;onFrame(count,histogram)}
    ctx.putImageData(pixels,0,0)
   }else{
    ctx.filter=`brightness(${brightness})${blur>.12?' blur('+blur+'px)':''}`
    ctx.drawImage(source,Math.sin(ms*.014)*see*.16,Math.cos(ms*.011)*see*.16);ctx.filter='none'
   }
   const vignette=ctx.createRadialGradient(size/2,size/2,size*.18,size/2,size/2,size*.72)
   vignette.addColorStop(0,'transparent');vignette.addColorStop(1,s.inspect?'#0006':'#000a');ctx.fillStyle=vignette;ctx.fillRect(0,0,size,size)
  }
  frame=requestAnimationFrame(draw)
  return()=>{cancelAnimationFrame(frame);targetCanvas.removeEventListener('pointerdown',down);targetCanvas.removeEventListener('pointermove',move);targetCanvas.removeEventListener('pointerup',up);targetCanvas.removeEventListener('pointercancel',up);latest.current.registerExport(null)}
 },[])
 const [w,h]=sensors[props.settings.sensor]
 return <div className={'eyepiece '+(props.settings.camera?'sensor':'')} style={{'--sensor-ratio':w/h} as CSSProperties}><canvas aria-label="Simulated telescope image" ref={canvas}/><span className="reticle" aria-hidden="true"/></div>
}
