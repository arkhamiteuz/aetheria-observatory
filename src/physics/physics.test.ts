import { describe,expect,it } from 'vitest'
import { observerSites,stars,figures } from '../data/catalog'
import { A,bodyReading,nextEclipse,tonight } from './astro'
import { bundledSats,predictPasses,satReading,passIds } from './satellite'
import { fallbackNeo,neoReading } from './neo'
import { optics,limitingMagnitude,stackSnr } from './telescope'
const time=new Date('2026-12-12T06:00:00Z'),site=observerSites[0]
describe('Astronomical ephemeris',()=>{
 it.each([
  [A.Body.Sun,19.378436,217.446997],
  [A.Body.Moon,28.258926,180.517391],
  [A.Body.Saturn,16.027674,101.625948],
 ] as const)('computes %s topocentric coordinates', (body,alt,az)=>{
  const reading=bodyReading(body,time,site)
  expect(reading.alt).toBeCloseTo(alt,2)
  expect(reading.az).toBeCloseTo(az,2)
  expect(reading.distance).toBeGreaterThan(0)
  expect(reading.angular).toBeGreaterThan(0)
 })
 it('returns a bounded lunar illuminated fraction and finite libration',()=>{
  for(let i=0;i<32;i++){
   const date=new Date(+time+i*86400000),body=A.Illumination(A.Body.Moon,date),lib=A.Libration(date)
   expect(body.phase_fraction).toBeGreaterThanOrEqual(0)
   expect(body.phase_fraction).toBeLessThanOrEqual(1)
   expect(Math.abs(lib.elat)).toBeLessThan(9)
   expect(Math.abs(lib.elon)).toBeLessThan(10)
  }
 })
 it('finds a future eclipse and resolves local 22:00 in the observing time zone',()=>{
  expect(+nextEclipse(time).date).toBeGreaterThan(+time)
  expect(tonight(time,site).toISOString()).toBe('2026-12-12T13:00:00.000Z')
  expect(tonight(new Date('2026-07-01T08:00:00Z'),observerSites[4]).toISOString()).toBe('2026-07-02T02:00:00.000Z')
 })
 it('includes a real bright-star catalog and every constellation endpoint',()=>{
  expect(stars.length).toBeGreaterThan(300)
  expect(stars.find(t=>t.name==='Sirius')?.ra).toBeCloseTo(6.7525,4)
  const ids=new Set(stars.map(s=>Number(s.id)))
  expect(Object.values(figures).flat(2).filter(id=>!ids.has(id))).toEqual([])
 })
})
describe('SGP4 and fallback trajectories',()=>{
 it.each(passIds)('propagates %s and predicts five future passes',id=>{
  const s=bundledSats.find(s=>s.id===id)!
  expect(s).toBeDefined()
  const state=satReading(s,time,site)!
  expect(Object.values(state).filter(n=>typeof n==='number').every(Number.isFinite)).toBe(true)
  expect(Math.abs(state.latitude!)).toBeLessThan(90)
  expect(Math.abs(state.longitude!)).toBeLessThan(180)
  expect(state.altitude).toBeGreaterThan(200)
  const passes=predictPasses(s,time,site)
  expect(passes).toHaveLength(5)
  for(const p of passes){
   expect(+p.rise).toBeGreaterThanOrEqual(+time)
   expect(+p.peak).toBeGreaterThan(+p.rise)
   expect(+p.set).toBeGreaterThan(+p.peak)
   expect(p.alt).toBeGreaterThan(0)
  }
 })
 it('finds sunlit nighttime ISS passes',()=>{
  const passes=predictPasses(bundledSats.find(s=>s.id==='25544')!,time,site,true)
  expect(passes).toHaveLength(5)
  expect(passes.every(p=>p.visible&&p.sunlit)).toBe(true)
 })
 it('evaluates each of the five JPL fallback small-body orbits',()=>{
  expect(fallbackNeo).toHaveLength(5)
  for(const neo of fallbackNeo)expect(neoReading(neo,time,site)?.distance).toBeGreaterThan(0)
 })
})
describe('Telescope and camera',()=>{
 it('computes magnification, exit pupil, Dawes limit and true field',()=>{
  const small=optics(70,700,15,false),large=optics(400,3200,15,false),barlow=optics(70,700,15,true)
  expect(small.mag).toBe(700/15)
  expect(small.pupil).toBeCloseTo(1.5)
  expect(small.dawes).toBeCloseTo(116/70)
  expect(large.dawes).toBeLessThan(small.dawes)
  expect(barlow.mag).toBe(small.mag*2)
  expect(barlow.field).toBeLessThan(small.field)
  expect(optics(200,1200,15,false,'Full-Frame').field).toBeCloseTo(1.7187,4)
 })
 it('reduces limiting magnitude with light pollution and improves stacked SNR',()=>{
  expect(limitingMagnitude(1)-limitingMagnitude(9)).toBeGreaterThan(3)
  for(let n=1;n<=20;n++)expect(stackSnr(n+1)).toBeGreaterThan(stackSnr(n))
  expect(stackSnr(16)).toBe(4)
 })
})
