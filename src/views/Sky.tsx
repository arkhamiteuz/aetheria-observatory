import { useEffect,useRef } from 'react'
import * as T from 'three'
import { A,catalogReading,daylight,DEG,observer,type Reading } from '../physics/astro'
import { figures,planets,stars,deepSky,type Site } from '../data/catalog'
import { satReading,type Satellite } from '../physics/satellite'
import { disposeScene,seedRandom,skyPosition,starColor } from './common'

export interface SkyLayers {figures:boolean;grid:boolean;ecliptic:boolean;dome:boolean}
interface Props{time:Date;site:Site;bortle:number;layers:SkyLayers;satellites:Satellite[];reading?:Reading;onSelect:(id:string)=>void;reset:number;zoom:number}
const starIndex=new Map(stars.map((s,i)=>[s.id,i]))
const segments=Object.values(figures).flatMap(arms=>arms.flatMap(arm=>arm.slice(1).flatMap((b,i)=>{const a=starIndex.get(String(arm[i])),c=starIndex.get(String(b));return a===undefined||c===undefined?[]:[a,c]})))
function tracks(points:T.Vector3[],color:string,opacity:number){return new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:true,opacity}))}

export default function Sky(props:Props){
 const el=useRef<HTMLDivElement>(null),layer=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props
 useEffect(()=>{
  const host=el.current!, surface=layer.current!
  let r:T.WebGLRenderer
  try{r=new T.WebGLRenderer({alpha:false,antialias:true})}catch{host.classList.add('sky-fallback');return}
  host.append(r.domElement);r.setPixelRatio(Math.min(2,devicePixelRatio))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(76,1,.02,150)
  let a=145,b=32,previous=0,lastSite:Site|undefined,reset=props.reset,zoom=props.zoom,frame=0
  const resize=new ResizeObserver(()=>{if(host.clientHeight){r.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix()}});resize.observe(host)
  const bg=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:skyPosition(-30,210)},pollution:{value:.2}},
   vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 v;uniform vec3 sun;uniform float pollution;void main(){vec3 d=normalize(v);float h=max(0.,d.y);float daylight=smoothstep(-.105,.16,sun.y);float tw=exp(-pow((sun.y+.055)*9.,2.));float sunward=pow(max(0.,dot(d,sun)),4.0);vec3 night=mix(vec3(.025,.048,.084)+pollution*vec3(.11,.062,.05),vec3(.007,.012,.032),pow(h,.5));vec3 day=mix(vec3(.46,.66,.80),vec3(.07,.25,.46),pow(h,.5));vec3 c=mix(night,day,daylight)+tw*pow(1.-h,4.)*(.22+.7*sunward)*vec3(.66,.24,.12);if(d.y<-.026)c=mix(c,vec3(.013,.022,.028),smoothstep(.026,.085,-d.y));gl_FragColor=vec4(c,1.);}`})
  const shell=new T.Mesh(new T.SphereGeometry(108,84,48),bg);shell.renderOrder=-10;scene.add(shell)
  const places=new Float32Array(stars.length*3),tints=new Float32Array(stars.length*3),mags=new Float32Array(stars.length)
  stars.forEach((s,i)=>{const color=starColor(s.bv);tints.set([color.r,color.g,color.b],i*3);mags[i]=s.mag??6})
  const starGeo=new T.BufferGeometry()
  starGeo.setAttribute('position',new T.BufferAttribute(places,3))
  starGeo.setAttribute('tint',new T.BufferAttribute(tints,3));starGeo.setAttribute('mag',new T.BufferAttribute(mags,1))
  const starMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{opacity:{value:1},limit:{value:6},pixel:{value:r.getPixelRatio()}},
   vertexShader:`attribute vec3 tint;attribute float mag;varying vec3 c;varying float brightness;uniform float pixel;uniform float limit;void main(){c=tint;brightness=(1.-smoothstep(limit-.8,limit+.55,mag))*step(-.2,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=pixel*clamp(4.2-mag*.56,1.,5.);}`,
   fragmentShader:`varying vec3 c;varying float brightness;uniform float opacity;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*3.5)*(1.-smoothstep(.69,1.,d))*brightness*opacity*1.24;gl_FragColor=vec4(c,a);}`})
  const dots=new T.Points(starGeo,starMat);dots.frustumCulled=false;scene.add(dots)
  const constGeo=new T.BufferGeometry();const coords=new Float32Array(segments.length*3)
  constGeo.setAttribute('position',new T.BufferAttribute(coords,3))
  const figurines=new T.LineSegments(constGeo,new T.LineBasicMaterial({color:'#559fc5',transparent:true,opacity:.45}));figurines.frustumCulled=false;scene.add(figurines)
  const eclipticGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(145*3),3))
  const ecliptic=new T.Line(eclipticGeo,new T.LineDashedMaterial({color:'#e4ab70',dashSize:1,gapSize:1,transparent:true,opacity:.54}));ecliptic.frustumCulled=false;scene.add(ecliptic)
  const milkyGeo=new T.BufferGeometry();const milkyCount=2600,random=seedRandom(231),milkySource=Array.from({length:milkyCount},()=>[random()*360,(random()+random()+random()-1.5)*23])
  const milkyCoordinates=new Float32Array(milkyCount*3);milkyGeo.setAttribute('position',new T.BufferAttribute(milkyCoordinates,3))
  const milkyMat=new T.PointsMaterial({color:'#a7b3dc',size:.15,opacity:.15,transparent:true,depthWrite:false})
  const milky=new T.Points(milkyGeo,milkyMat);milky.frustumCulled=false;scene.add(milky)
  const grid=new T.Group();scene.add(grid)
  for(let alt=0;alt<=75;alt+=15)grid.add(tracks(Array.from({length:145},(_,i)=>skyPosition(alt,2.5*i,91)),'#6093ac',alt===0?.48:.20))
  for(let az=0;az<360;az+=30)grid.add(tracks(Array.from({length:46},(_,i)=>skyPosition(i*2,az,91)),'#6093ac',.18))
  type Tag={id:string;node:HTMLElement;pos:T.Vector3;enabled:boolean;marker?:T.Mesh}
  const tags:Tag[]=[]
  function label(id:string,name:string,cls:string,pos=new T.Vector3(), clickable=true){
   const node=document.createElement(clickable?'button':'span');node.className='sky-label '+cls;node.textContent=name
   if(clickable)node.addEventListener('click',()=>latest.current.onSelect(id))
   surface.append(node);const t={id,node,pos,enabled:true};tags.push(t);return t as Tag
  }
  for(const [i,d] of ['N','NE','E','SE','S','SW','W','NW'].entries())label('compass',d,'compass',skyPosition(1,i*45,88),false)
  const figureTags=Object.entries(figures).map(([name,arms])=>({tag:label(name.toLowerCase(),name.toUpperCase(),'figure'),index:starIndex.get(String(arms[0][0]))}))
  const bodies=[...planets,...deepSky].map(t=>{
   const tag=label(t.id,t.id==='m31'?'M31':t.id==='m42'?'M42':t.name,t.kind==='deep sky'?'dso':'body')
   const m=new T.Mesh(new T.SphereGeometry(t.id==='moon'||t.id==='sun'?.48:t.kind==='deep sky'?.12:.19,16,12),new T.MeshBasicMaterial({color:t.id==='sun'?'#ffda83':t.id==='mars'?'#ffc4a0':'#e8eafa'}))
   scene.add(m);tag.marker=m;return {t,tag}
  })
  const moving=latest.current.satellites.slice(0,0)
  const satTags=new Map<string,Tag>()
  const streaks=new Map<string,T.Line>()
  const trailColor=new T.LineBasicMaterial({color:'#7de9f8',opacity:.65,transparent:true})
  const dome=new T.Group(),turntable=new T.Group(),shutter=new T.Group()
  dome.position.copy(skyPosition(-8,137,32));scene.add(dome);dome.add(turntable);turntable.add(shutter)
  const dark=new T.MeshStandardMaterial({color:'#101a22',roughness:.92}),trim=new T.MeshStandardMaterial({color:'#2e4249',roughness:.8})
  const base=new T.Mesh(new T.CylinderGeometry(4,4.2,2.7,48),dark);base.position.y=-1.35;dome.add(base)
  const cup=new T.Mesh(new T.SphereGeometry(4,48,24,.13,Math.PI*2-.26,0,Math.PI/2),trim);turntable.add(cup)
  const barrel=new T.Mesh(new T.CylinderGeometry(.30,.47,2.9,16),dark);barrel.rotation.x=Math.PI/2;barrel.position.set(0,0,2.8);shutter.add(barrel)
  const lamp=new T.PointLight('#9ddcff',125,90);lamp.position.set(14,6,24);scene.add(lamp,new T.AmbientLight('#a6b4ce',1.2))
  let drag:PointerEvent|undefined
  const down=(e:PointerEvent)=>{drag=e;r.domElement.setPointerCapture(e.pointerId)}
  const move=(e:PointerEvent)=>{if(!drag)return;a-=e.movementX*.24;b=T.MathUtils.clamp(b+e.movementY*.24,-6,88)}
  const up=()=>{drag=undefined}
  const wheel=(e:WheelEvent)=>{e.preventDefault();camera.fov=T.MathUtils.clamp(camera.fov+e.deltaY*.04,25,106);camera.updateProjectionMatrix()}
  r.domElement.addEventListener('pointerdown',down);r.domElement.addEventListener('pointermove',move);r.domElement.addEventListener('pointerup',up);r.domElement.addEventListener('pointercancel',up);r.domElement.addEventListener('wheel',wheel,{passive:false})
  const projected=new T.Vector3(),direction=new T.Vector3()
  const orient=A.Rotation_GAL_EQJ()
  function draw(){
   frame=requestAnimationFrame(draw);const {site,time,bortle,layers,satellites,reading}=latest.current
   if(reset!==latest.current.reset){a=145;b=32;camera.fov=76;camera.updateProjectionMatrix();reset=latest.current.reset}
   if(zoom!==latest.current.zoom){camera.fov=T.MathUtils.clamp(camera.fov-(latest.current.zoom-zoom)*10,25,106);camera.updateProjectionMatrix();zoom=latest.current.zoom}
   direction.copy(skyPosition(b,a));camera.lookAt(direction);camera.updateMatrixWorld()
   if(!previous||lastSite!==site||Math.abs(+time-previous)>1750){
    previous=+time;lastSite=site
    const sun=A.Equator(A.Body.Sun,time,observer(site),true,true),o=observer(site),hSun=A.Horizon(time,o,sun.ra,sun.dec)
    bg.uniforms.sun.value.copy(skyPosition(hSun.altitude,hSun.azimuth))
    const eq=A.Rotation_EQJ_EQD(time),eqHor=A.Rotation_EQD_HOR(time,o)
    const toSky=(v:A.Vector)=>{const q=A.RotateVector(eqHor,A.RotateVector(eq,v));return new T.Vector3(-q.y,q.z,-q.x)}
    stars.forEach((s,i)=>{const p=toSky(A.VectorFromSphere(new A.Spherical(s.dec!,s.ra!*15,88),time));places.set([p.x,p.y,p.z],i*3)})
    starGeo.getAttribute('position').needsUpdate=true
    for(let i=0;i<segments.length;i++)coords.set(places.subarray(segments[i]*3,segments[i]*3+3),i*3)
    constGeo.getAttribute('position').needsUpdate=true
    const rotate=A.Rotation_ECL_EQJ()
    for(let i=0;i<=144;i++){const p=toSky(A.RotateVector(rotate,A.VectorFromSphere(new A.Spherical(0,i*2.5,87),time)));eclipticGeo.getAttribute('position').setXYZ(i,p.x,p.y,p.z)}
    eclipticGeo.getAttribute('position').needsUpdate=true;ecliptic.computeLineDistances()
    milkySource.forEach(([lon,lat],i)=>{const p=toSky(A.RotateVector(orient,A.VectorFromSphere(new A.Spherical(lat,lon,93),time)));milkyCoordinates.set([p.x,p.y,p.z],i*3)})
    milkyGeo.getAttribute('position').needsUpdate=true
    figureTags.forEach(({tag,index})=>{if(index!==undefined)tag.pos.fromArray(places,index*3)})
    bodies.forEach(({t,tag})=>{const p=catalogReading(t,time,site);if(p){tag.pos.copy(skyPosition(p.alt,p.az,84));tag.marker?.position.copy(tag.pos)}})
    const visibility=1-T.MathUtils.smoothstep(hSun.altitude,-14,-2)
    starMat.uniforms.opacity.value=visibility;milkyMat.opacity=visibility*.18
    const active=satellites.filter(s=>['25544','48274','20580','25338'].includes(s.id))
    for(const s of active)if(!satTags.has(s.id)){
     satTags.set(s.id,label(s.id,s.id==='25544'?'ISS (ZARYA)':s.name.toUpperCase(),'moving'))
     const streak=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(18),3)),trailColor)
     streak.frustumCulled=false;scene.add(streak);streaks.set(s.id,streak)
    }
    moving.splice(0,moving.length,...active)
   }
   for(const sat of moving){
    const tag=satTags.get(sat.id)!,t=satReading(sat,time,site),streak=streaks.get(sat.id)!
    tag.enabled=!!t&&t.lit===true&&t.alt>0&&starMat.uniforms.opacity.value>.05
    streak.visible=tag.enabled
    if(!t||!tag.enabled)continue
    tag.pos.copy(skyPosition(t.alt,t.az,85))
    const buffer=streak.geometry.getAttribute('position')
    for(let i=0;i<6;i++){
     const prior=satReading(sat,new Date(+time-i*2000),site)
     const p=prior&&prior.alt>0&&prior.lit?skyPosition(prior.alt,prior.az,85):tag.pos
     buffer.setXYZ(i,p.x,p.y,p.z)
    }
    buffer.needsUpdate=true
   }
   bg.uniforms.pollution.value=(bortle-1)/8;starMat.uniforms.limit.value=7.8-(bortle-1)*.47
   ;(figurines.material as T.LineBasicMaterial).opacity=.55*starMat.uniforms.opacity.value
   figurines.visible=layers.figures;grid.visible=layers.grid;ecliptic.visible=layers.ecliptic;dome.visible=layers.dome
   if(reading){const aim=reading.az*DEG+Math.PI;const delta=Math.atan2(Math.sin(aim-turntable.rotation.y),Math.cos(aim-turntable.rotation.y));turntable.rotation.y+=delta*.045;shutter.rotation.x+=(T.MathUtils.clamp(-reading.alt*DEG,-Math.PI/2,0)-shutter.rotation.x)*.05}
   for(const t of tags){
    const isBody=t.node.classList.contains('body')||t.node.classList.contains('dso')
    const show=t.enabled&&(t.id==='compass'||t.pos.y>=0)&&t.pos.dot(direction)>0&&(!t.node.classList.contains('figure')||(layers.figures&&starMat.uniforms.opacity.value>.1))&&(!isBody||t.id==='sun'||t.id==='moon'||starMat.uniforms.opacity.value>.13)
    if(t.marker)t.marker.visible=show
    projected.copy(t.pos).project(camera)
    t.node.hidden=!show||Math.abs(projected.x)>1.09||Math.abs(projected.y)>1.08
    if(!t.node.hidden){t.node.style.left=(projected.x*.5+.5)*100+'%';t.node.style.top=(-projected.y*.5+.5)*100+'%'}
   }
   r.render(scene,camera)
  }
  frame=requestAnimationFrame(draw)
  return()=>{cancelAnimationFrame(frame);resize.disconnect();disposeScene(scene);r.dispose();r.domElement.remove();surface.replaceChildren()}
 },[])
 return <><div className="three-surface sky-surface" ref={el} aria-label="Interactive local sky dome"/><div className="map-labels" ref={layer}/></>
}
