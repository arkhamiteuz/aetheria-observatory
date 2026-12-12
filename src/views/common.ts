import * as T from 'three'
import { DEG } from '../physics/astro'
export function earthPosition(lat:number,lon:number,r=1){
 const a=lat*DEG,b=lon*DEG
 return new T.Vector3(r*Math.cos(a)*Math.cos(b),r*Math.sin(a),-r*Math.cos(a)*Math.sin(b))
}
export function skyPosition(alt:number,az:number,r=1){
 const a=alt*DEG,b=az*DEG
 return new T.Vector3(r*Math.cos(a)*Math.sin(b),r*Math.sin(a),-r*Math.cos(a)*Math.cos(b))
}
export function disposeScene(scene:T.Scene){
 scene.traverse(o=>{
  if(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points){
   o.geometry.dispose()
  }
 })
 const materials=new Set<T.Material>(),textures=new Set<T.Texture>()
 scene.traverse(o=>{
  if('material' in o){
   const list=(Array.isArray(o.material)?o.material:[o.material]) as T.Material[]
   for(const m of list){
    if(!m||materials.has(m))continue
    materials.add(m)
    for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v)
    if(m instanceof T.ShaderMaterial) for(const v of Object.values(m.uniforms))if(v.value instanceof T.Texture)textures.add(v.value)
   }
  }
 })
 for(const m of materials)m.dispose()
 for(const t of textures)t.dispose()
}
export function seedRandom(seed:number){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
export const starColor=(bv=0.65)=>new T.Color(bv<0?'#a5c9ff':bv<0.35?'#d0e1ff':bv<0.76?'#fff5df':bv<1.28?'#ffcd98':'#ff9c68')
