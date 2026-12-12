import { useEffect,useRef,useState,type KeyboardEvent,type PointerEvent } from 'react'
import { ArrowDownToLine, ArrowUpRight, Focus, Images, Maximize, Minus, Plus } from 'lucide-react'
import { observationImage,type Observation } from '../data/observations'

interface ArchiveProps {
 records:Observation[]
 selected:Observation
 onSelect:(id:string)=>void
 onFullscreen:()=>void
}
const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(min,value))
type View={scale:number;x:number;y:number}
const initialView:View={scale:1,x:0,y:0}

export default function Archive({records,selected,onSelect,onFullscreen}:ArchiveProps){
 const container=useRef<HTMLDivElement>(null)
 const drag=useRef<{id:number;x:number;y:number}|null>(null)
 const [view,setView]=useState<View>(initialView)
 const [bounds,setBounds]=useState({w:1,h:1})
 const [native,setNative]=useState({w:0,h:0})
 const [failed,setFailed]=useState(false)
 const fit=native.w&&native.h?Math.min(bounds.w/native.w,bounds.h/native.h):1
 const width=native.w*fit,height=native.h*fit
 useEffect(()=>{
  const node=container.current!
  const resize=new ResizeObserver(entries=>{
   const {width,height}=entries[0].contentRect
   setBounds({w:width,h:height})
  })
  resize.observe(node)
  return()=>resize.disconnect()
 },[])
 function constrain(scale:number,x:number,y:number):View{
  const roomX=Math.max(0,(width*scale-bounds.w)/2),roomY=Math.max(0,(height*scale-bounds.h)/2)
  return {scale,x:clamp(x,-roomX,roomX),y:clamp(y,-roomY,roomY)}
 }
 function magnify(factor:number,x=0,y=0){
  setView(old=>{
   const scale=clamp(old.scale*factor,1,8),ratio=scale/old.scale
   return constrain(scale,x+(old.x-x)*ratio,y+(old.y-y)*ratio)
  })
 }
 useEffect(()=>{
  const node=container.current!
  const wheel=(e:WheelEvent)=>{
   e.preventDefault()
   const r=node.getBoundingClientRect()
   magnify(Math.exp(-clamp(e.deltaY,-150,150)*.003),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
  }
  node.addEventListener('wheel',wheel,{passive:false})
  return()=>node.removeEventListener('wheel',wheel)
 },[bounds.w,bounds.h,width,height])
 function pointerDown(e:PointerEvent<HTMLDivElement>){
  if(e.button!==0||view.scale===1)return
  e.currentTarget.setPointerCapture(e.pointerId)
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 function pointerMove(e:PointerEvent<HTMLDivElement>){
  const start=drag.current
  if(!start||start.id!==e.pointerId)return
  const dx=e.clientX-start.x,dy=e.clientY-start.y
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}
  setView(old=>constrain(old.scale,old.x+dx,old.y+dy))
 }
 function keyboard(e:KeyboardEvent<HTMLDivElement>){
  if(e.key==='+'||e.key==='='){e.preventDefault();magnify(1.3)}
  else if(e.key==='-'){e.preventDefault();magnify(1/1.3)}
  else if(e.key==='0'){e.preventDefault();setView(initialView)}
  else if(e.key.startsWith('Arrow')){
   e.preventDefault()
   const dx=e.key==='ArrowLeft'?44:e.key==='ArrowRight'?-44:0
   const dy=e.key==='ArrowUp'?44:e.key==='ArrowDown'?-44:0
   setView(old=>constrain(old.scale,old.x+dx,old.y+dy))
  }
 }
 const image=observationImage(selected)
 const transform=constrain(view.scale,view.x,view.y)
 return <div className="archive">
  <div className="archive-view" ref={container} tabIndex={0} aria-label="Archive photograph. Plus and minus zoom, arrow keys pan, zero fits the photograph." onKeyDown={keyboard} style={{touchAction:view.scale>1?'none':'pan-y'}}
   onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onDoubleClick={()=>view.scale>1?setView(initialView):magnify(2)}>
   <img src={image} alt={selected.title} draggable={false}
    onLoad={e=>setNative({w:e.currentTarget.naturalWidth,h:e.currentTarget.naturalHeight})} onError={()=>setFailed(true)}
    style={{width,height,visibility:native.w&&!failed?'visible':'hidden',transform:`translate(${transform.x}px,${transform.y}px) scale(${transform.scale})`}}/>
   {!native.w&&!failed&&<span className="view-loading"><Images size={23}/> Loading observation</span>}
   {failed&&<span className="view-loading">Image unavailable. Open the observatory source below.</span>}
  </div>
  <div className="archive-overlay"><span><Images size={13}/> ARCHIVE OBSERVATION</span><strong>{selected.title}</strong><small>{selected.date}</small></div>
  <div className="viewport-controls archive-controls">
   <div className="zoom-group"><button aria-label="Zoom photograph in" title="Zoom in" disabled={view.scale>=8} onClick={()=>magnify(1.34)}><Plus size={17}/></button><button aria-label="Zoom photograph out" title="Zoom out" disabled={view.scale<=1} onClick={()=>magnify(1/1.34)}><Minus size={17}/></button></div>
   <button aria-label="Fit photograph" title="Fit photograph" onClick={()=>setView(initialView)}><Focus size={17}/></button>
   <button aria-label="Fullscreen photograph" title="Fullscreen photograph" onClick={onFullscreen}><Maximize size={16}/></button>
  </div>
  <span className="archive-scale">{Math.round(view.scale*100)}%</span>
  <div className="archive-source">
   {records.length>1&&<div className="archive-records" role="group" aria-label="Available observations">{records.map(record=><button key={record.id} aria-pressed={record.id===selected.id} onClick={()=>onSelect(record.id)}><span>{record.observatory.replace(' Space Telescope','')}</span><small>{record.instrument}</small></button>)}</div>}
   <div className="archive-credit">
    <div><b>{selected.observatory} <em>·</em> {selected.instrument}</b><span>{selected.band}{native.w>0?` · ${native.w.toLocaleString()} × ${native.h.toLocaleString()} px`:''}</span><small>Image credit: {selected.credit}</small></div>
    <div className="archive-links"><a href={selected.source} target="_blank" rel="noreferrer">Source <ArrowUpRight size={13}/></a><a aria-label="Download archive JPEG" href={image} download={selected.id+'-observation.jpg'}>JPEG <ArrowDownToLine size={13}/></a></div>
   </div>
  </div>
 </div>
}
