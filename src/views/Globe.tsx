import { useEffect,useRef } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { feature } from 'topojson-client'
import { geoEquirectangular,geoPath } from 'd3-geo'
import atlas from 'world-atlas/countries-110m.json'
import type { GeometryCollection } from 'topojson-specification'
import type { Site } from '../data/catalog'
import { A,geodirection } from '../physics/astro'
import { orbitPoint,type Satellite } from '../physics/satellite'
import { disposeScene,earthPosition } from './common'

export interface GlobeLayers {orbits:boolean;grid:boolean;clouds:boolean;vectors:boolean;asteroids:boolean}
export interface MapObject {id:string;name:string;position:T.Vector3}
interface Props{time:Date;site:Site;satellites:Satellite[];selected:string;layers:GlobeLayers;onSelect:(id:string)=>void;reset:number;zoom:number;asteroids:MapObject[]}
const ecef=(p:{x:number;y:number;z:number})=>new T.Vector3(p.x,p.z,-p.y).divideScalar(6378.137)
const asset=(path:string)=>import.meta.env.BASE_URL+'textures/'+path
function atlasMap(){
 const c=document.createElement('canvas');c.width=2048;c.height=1024
 const ctx=c.getContext('2d')!
 const path=geoPath(geoEquirectangular().scale(2048/(2*Math.PI)).translate([1024,512]),ctx)
 const countries=feature(atlas,atlas.objects.countries as GeometryCollection)
 ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height)
 ctx.beginPath();path(countries);ctx.fillStyle='#a0a0a0';ctx.fill()
 for(const nation of countries.features){ctx.beginPath();path(nation);ctx.strokeStyle='#e0e0e0';ctx.lineWidth=0.6;ctx.stroke()}
 return new T.CanvasTexture(c)
}
const surfaceVertex=`
varying vec3 n; varying vec3 v; varying vec2 o;
void main(){o=uv; n=normalize(position); v=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const surfaceFragment=`
uniform sampler2D day;uniform sampler2D night;uniform sampler2D atlas;uniform sampler2D clouds;
uniform vec3 sun;uniform float showCloud;uniform float shift;varying vec3 n;varying vec3 v;varying vec2 o;
void main(){
 vec3 norm=normalize(n);vec3 look=normalize(cameraPosition-v);
 float nd=dot(norm,sun),light=smoothstep(-.13,.25,nd),limb=pow(1.-max(0.,dot(norm,look)),3.);
 vec3 img=texture2D(day,o).rgb;float land=texture2D(atlas,o).r;
 vec3 blue=vec3(.019,.075,.15);
 vec3 tint=mix(vec3(.38,.76,1.15),vec3(.65,1.015,1.14),land);
 vec3 bright=blue+img*tint*(.50+.66*max(nd,0.))+vec3(.035,.09,.12)*land;
 vec3 city=texture2D(night,o).rgb;
 vec3 dark=vec3(.014,.028,.050)+img*vec3(.10,.22,.35)+land*vec3(.018,.029,.037)+city*vec3(1.26,.89,.56)*1.16;
 float cloud=texture2D(clouds,vec2(fract(o.x+shift),o.y)).b;
 bright=mix(bright,vec3(.47,.65,.79),pow(cloud,1.27)*showCloud*.88);
 dark+=vec3(.07,.095,.15)*cloud*showCloud;
 float twilight=exp(-abs(nd)*9.);
 vec3 col=mix(dark,bright,light)+vec3(.065,.034,.011)*twilight*.54;
 col+=limb*vec3(.045,.30,.74)*(.46+.50*light);
 gl_FragColor=vec4(col,1.);
}`
function marker(color:string,r=.012){
 return new T.Mesh(new T.SphereGeometry(r,14,10),new T.MeshBasicMaterial({color,depthTest:true}))
}
function line(points:T.Vector3[],color:string,opacity:number){
 return new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:true,opacity}))
}
const colors=['#65e7fd','#c588fc','#64bdff','#e8ad64','#70c5f5','#a993ef','#5faec5']
export default function Globe(props:Props){
 const el=useRef<HTMLDivElement>(null),pins=useRef<HTMLDivElement>(null),current=useRef(props)
 current.current=props
 useEffect(()=>{
  const host=el.current!, labels=pins.current!
  let renderer:T.WebGLRenderer
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch{host.classList.add('globe-fallback');return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));host.append(renderer.domElement)
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(41,1,.01,90)
  camera.position.copy(earthPosition(26,98,3.55))
  const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.minDistance=2;controls.maxDistance=11;controls.rotateSpeed=.47
  const loader=new T.TextureLoader()
  const day=loader.load(asset('day.jpg')),night=loader.load(asset('night.jpg')),clouds=loader.load(asset('clouds.jpg'))
  const mat=new T.ShaderMaterial({vertexShader:surfaceVertex,fragmentShader:surfaceFragment,uniforms:{day:{value:day},night:{value:night},atlas:{value:atlasMap()},clouds:{value:clouds},sun:{value:new T.Vector3()},showCloud:{value:1},shift:{value:0}}})
  scene.add(new T.Mesh(new T.SphereGeometry(1,144,108),mat))
  const glow=new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:surfaceVertex,fragmentShader:`varying vec3 n;varying vec3 v;void main(){float r=pow(max(0.,1.-abs(dot(normalize(n),normalize(cameraPosition-v)))),3.4);gl_FragColor=vec4(.035,.29,.78,r*.62);}`})
  scene.add(new T.Mesh(new T.SphereGeometry(1.044,100,72),glow))
  const grid=new T.Group();scene.add(grid)
  for(let a=-60;a<=60;a+=30)grid.add(line(Array.from({length:145},(_,i)=>earthPosition(a,i*2.5,1.004)),'#8fb8de',.19))
  for(let a=0;a<360;a+=30)grid.add(line(Array.from({length:73},(_,i)=>earthPosition(i*2.5-90,a,1.004)),'#8fb8de',.19))
  const groundGeo = new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(145*3),3))
  const groundTrack=new T.Line(groundGeo,new T.LineDashedMaterial({color:'#60f7d3',dashSize:.027,gapSize:.018,transparent:true,opacity:.66}))
  groundTrack.frustumCulled=false;groundTrack.visible=false;scene.add(groundTrack)
  const sitePin=marker('#52f3cb',.013);scene.add(sitePin)
  const orbits=new T.Group(),satGroup=new T.Group(),neoGroup=new T.Group(),vectors=new T.Group()
  scene.add(orbits,satGroup,neoGroup,vectors)
  const arrowSun=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),1.67,'#ffc18b',.065,.043)
  const arrowMoon=new T.ArrowHelper(new T.Vector3(0,0,1),new T.Vector3(),1.61,'#8faafd',.065,.043)
  vectors.add(arrowSun,arrowMoon)
  type Pin={id:string;el:HTMLDivElement;obj:T.Object3D;surface?:boolean}
  const tag=(id:string,name:string,obj:T.Object3D,cls:string,surface=false)=>{
   const node=document.createElement('div');node.className='map-tag '+cls;node.textContent=name;labels.append(node)
   return {id,el:node,obj,surface}
  }
  const observerTag=tag('site','',sitePin,'observer',true)
  let paths:T.Line[]=[],satPins:Pin[]=[],neoPins:Pin[]=[],previousSats:Satellite[]|undefined,previousNeo:MapObject[]|undefined,pattern=0,lastUpdate=-Infinity,frame=0,oldReset=props.reset,oldZoom=props.zoom,pathTarget=props.selected
  const ray=new T.Raycaster(),p=new T.Vector2();let down=[0,0]
  const pointerDown=(ev:PointerEvent)=>{down=[ev.clientX,ev.clientY]}
  const pointerUp=(ev:PointerEvent)=>{
   if(Math.hypot(ev.clientX-down[0],ev.clientY-down[1])>5)return
   const r=host.getBoundingClientRect()
   p.set((ev.clientX-r.left)/r.width*2-1,1-(ev.clientY-r.top)/r.height*2);ray.setFromCamera(p,camera)
   const hit=ray.intersectObjects([...satGroup.children,...neoGroup.children]).find(hit=>hit.object.visible&&!blocked(hit.object.position))
   if(hit?.object.userData.id)current.current.onSelect(hit.object.userData.id)
  }
  renderer.domElement.addEventListener('pointerdown',pointerDown);renderer.domElement.addEventListener('pointerup',pointerUp)
  const resize=new ResizeObserver(()=>{
   if(!host.clientWidth||!host.clientHeight)return
   renderer.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix()
  });resize.observe(host)
  function blocked(pos:T.Vector3){
   const c=camera.position,d=pos.clone().sub(c),u=-c.dot(d)/d.lengthSq()
   return u>0&&u<.998&&c.clone().addScaledVector(d,u).lengthSq()<.996
  }
  function clear(group:T.Group){
   for(const o of group.children)if(o instanceof T.Mesh||o instanceof T.Line){o.geometry.dispose();(o.material as T.Material).dispose()}
   group.clear()
  }
  const loc=new T.Vector3()
  function put(pin:Pin,show:boolean){
   pin.obj.getWorldPosition(loc)
   if(!show||!pin.obj.visible||blocked(loc)){pin.el.hidden=true;return}
   loc.project(camera)
   if(loc.z>1||Math.abs(loc.x)>1.1||Math.abs(loc.y)>1.1){pin.el.hidden=true;return}
   pin.el.hidden=false;pin.el.style.left=(loc.x*.5+.5)*100+'%';pin.el.style.top=(-loc.y*.5+.5)*100+'%'
  }
  function draw(ms:number){
   frame=requestAnimationFrame(draw);const {site,time,satellites,selected,layers,reset,zoom,asteroids}=current.current
   if(oldReset!==reset){camera.position.copy(earthPosition(site.lat*.62,site.lon-29,3.55));controls.target.set(0,0,0);oldReset=reset}
   if(zoom!==oldZoom){camera.position.setLength(T.MathUtils.clamp(camera.position.length()*Math.pow(1.14,oldZoom-zoom),2,11));oldZoom=zoom}
   controls.update()
   if(previousSats!==satellites){
    clear(orbits);clear(satGroup);satPins.forEach(pin=>pin.el.remove());paths=[];satPins=[];pattern=0;lastUpdate=-Infinity
    satellites.forEach((s,i)=>{
     const col=colors[i%colors.length]; const m=marker(s.id==='25544'?'#83efff':col,s.id==='25544'?.024:.014)
     m.userData.id=s.id;satGroup.add(m)
     satPins.push(tag(s.id,s.id==='25544'?'ISS (ZARYA)':s.id==='48274'?'TIANGONG':s.id==='20580'?'HUBBLE':s.detail||s.name,m,'satellite'))
     const geometry = new T.BufferGeometry()
     geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(145*3),3))
     const ring=new T.Line(geometry,new T.LineBasicMaterial({color:col,transparent:true,opacity:.5}))
     ring.frustumCulled=false;orbits.add(ring);paths.push(ring)
    })
    previousSats=satellites
   }
   if(previousNeo!==asteroids){
    clear(neoGroup);neoPins.forEach(p=>p.el.remove())
    neoPins=asteroids.map(a=>{const m=marker('#f4ac70',.015);m.position.copy(a.position);m.userData.id=a.id;neoGroup.add(m);return tag(a.id,a.name,m,'asteroid')})
    previousNeo=asteroids
   }
   if(Math.abs(+time-lastUpdate)>=250||!Number.isFinite(lastUpdate)){
    const sun=geodirection(A.Body.Sun,time),moon=geodirection(A.Body.Moon,time)
    const sunVec=earthPosition(sun.lat,sun.lon)
    mat.uniforms.sun.value.copy(sunVec);arrowSun.setDirection(sunVec);arrowMoon.setDirection(earthPosition(moon.lat,moon.lon))
    mat.uniforms.shift.value=(+time%172800000)/172800000*.018
    lastUpdate=+time
    satellites.forEach((s,i)=>{
     const pt=orbitPoint(s,time);const o=satPins[i].obj
     o.visible=!!pt;if(pt)o.position.copy(ecef(pt))
    })
   }
   if(!pattern||Math.abs(+time-pattern)>20000||pathTarget!==selected){
    pathTarget=selected
    satellites.forEach((s,i)=>{
     const pos=paths[i].geometry.getAttribute('position')
     for(let j=0;j<=144;j++){
      const pt=orbitPoint(s,new Date(+time+(j/144-.5)*s.period*60000),time)
      const v=pt?ecef(pt):new T.Vector3()
      pos.setXYZ(j,v.x,v.y,v.z)
     }
     pos.needsUpdate=true
    })
    const leading=satellites.find(s=>s.id===selected)
    if(leading){
     const pts=groundGeo.getAttribute('position')
     for(let j=0;j<=144;j++){
      const at=new Date(+time+(j/144-.5)*leading.period*60000)
      const pt=orbitPoint(leading,at)
      const v=pt?ecef(pt).setLength(1.009):new T.Vector3()
      pts.setXYZ(j,v.x,v.y,v.z)
     }
     pts.needsUpdate=true;groundTrack.computeLineDistances()
    }
    pattern=+time
   }
   mat.uniforms.showCloud.value=Number(layers.clouds);grid.visible=layers.grid;orbits.visible=layers.orbits;groundTrack.visible=layers.orbits&&satellites.some(s=>s.id===selected);vectors.visible=layers.vectors
   paths.forEach((orbit,i)=>{
    const id=satellites[i].id
    const primary=id===selected,highlight=['25544','48274','20580','25338','24876'].includes(id)
    orbit.visible=primary||highlight||(i%4===0)
    ;(orbit.material as T.LineBasicMaterial).opacity=primary?.92:highlight?.48:.17
    if(primary)(orbit.material as T.LineBasicMaterial).color.set('#73ebff')
   })
   sitePin.position.copy(earthPosition(site.lat,site.lon,1.012));observerTag.el.textContent=site.name.toUpperCase();put(observerTag,true)
   satPins.forEach((pin,i)=>{pin.el.classList.toggle('selected',pin.id===selected);put(pin,pin.id===selected||['25544','48274','20580'].includes(pin.id)||i===3)})
   neoGroup.visible=layers.asteroids||asteroids.some(a=>a.id===selected)
   neoPins.forEach(pin=>{pin.obj.visible=layers.asteroids||pin.id===selected;put(pin,pin.id===selected||layers.asteroids)})
   renderer.render(scene,camera)
  }
  frame=requestAnimationFrame(draw)
  return ()=>{cancelAnimationFrame(frame);resize.disconnect();controls.dispose();disposeScene(scene);renderer.dispose();renderer.domElement.remove();labels.replaceChildren()}
 },[])
 return <><div className="three-surface" ref={el} aria-label="Interactive 3D Earth"/><div className="map-labels" ref={pins}/></>
}
