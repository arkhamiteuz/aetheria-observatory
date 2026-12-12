export interface Observation {
 id:string
 title:string
 observatory:string
 instrument:string
 date:string
 band:string
 credit:string
 source:string
}
const H='https://esahubble.org/images/'
const W='https://esawebb.org/images/'
const N='https://science.nasa.gov/'
const hubble='Hubble Space Telescope'
const webb='James Webb Space Telescope'

export const observations:Record<string,Observation[]> = {
 '32349':[{id:'sirius',title:'Sirius A and its white dwarf companion',observatory:hubble,instrument:'WFPC2',date:'2003–2004',band:'Visible and near-infrared',credit:'NASA, H. E. Bond, E. Nelan, M. Barstow, M. Burleigh, and J. B. Holberg',source:N+'asset/hubble/the-dog-star-sirius-and-its-tiny-companion/'}],
 saturn:[
  {id:'saturn',title:'Saturn in visible light',observatory:hubble,instrument:'WFC3/UVIS',date:'4 Jul 2020',band:'Visible-light composite',credit:'NASA, ESA, A. Simon (Goddard Space Flight Center), M. H. Wong (University of California, Berkeley), and the OPAL Team',source:N+'asset/hubble/saturn-2020/'},
  {id:'saturn-webb',title:'Saturn in infrared',observatory:webb,instrument:'NIRCam',date:'25 Jun 2023',band:'Near-infrared · 3.23 μm',credit:'NASA, ESA, CSA, STScI, M. Tiscareno, M. Hedman, M. El Moutamid, M. Showalter, L. Fletcher, H. Hammel, and J. DePasquale',source:W+'saturn1/'},
 ],
 jupiter:[{id:'jupiter',title:'Jupiter’s auroras and faint rings',observatory:webb,instrument:'NIRCam',date:'27 Jul 2022',band:'Two-filter infrared composite',credit:'NASA, ESA, Jupiter ERS Team; image processing by Ricardo Hueso (UPV/EHU) and Judy Schmidt',source:W+'jupiter-auroras2/'}],
 mars:[{id:'mars',title:'Mars near opposition',observatory:hubble,instrument:'WFC3',date:'May 2016',band:'Optical and near-ultraviolet composite',credit:'NASA, ESA, the Hubble Heritage Team (STScI/AURA), J. Bell (ASU), and M. Wolff (Space Science Institute)',source:H+'heic1609a/'}],
 uranus:[{id:'uranus',title:'Uranus, its rings and moons',observatory:webb,instrument:'NIRCam',date:'Released 18 Dec 2023',band:'Four-filter infrared composite',credit:'NASA, ESA, CSA, STScI',source:W+'weic2332b/'}],
 moon:[{id:'moon',title:'Full Moon photographic mosaic',observatory:'Lunar Reconnaissance Orbiter',instrument:'LROC Narrow Angle Camera',date:'Summer 2018',band:'1,231-frame mosaic',credit:'NASA’s Scientific Visualization Studio',source:N+'resource/moon-mosaic/'}],
 sun:[{id:'sun',title:'Solar disk and flare',observatory:'Solar Dynamics Observatory',instrument:'Atmospheric Imaging Assembly',date:'2 Oct 2014',band:'Extreme-ultraviolet composite',credit:'NASA/SDO',source:N+'svs/sun-emits-mid-level-flare-on-october-2-2014/'}],
 m42:[
  {id:'m42',title:'Orion Nebula and the Trapezium',observatory:hubble,instrument:'ACS',date:'2004–2005',band:'520-exposure optical and near-infrared mosaic',credit:'NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Space Telescope Orion Treasury Project Team',source:H+'heic0601a/'},
  {id:'orion-roman',title:'Orion Nebula panoramic mosaic',observatory:'Nancy Grace Roman Space Telescope',instrument:'Wide Field Instrument',date:'8 Oct 2026',band:'Four-filter composite · eight fields',credit:'NASA, STScI, Caltech/IPAC; image processing: Joseph DePasquale, Robert Hurt, Alyssa Pagan, Dario Fadda and Maxime Rizzo',source:N+'asset/roman/orion-nebula/'},
 ],
 b33:[
  {id:'b33-hubble',title:'Horsehead Nebula full silhouette',observatory:hubble,instrument:'WFC3/IR',date:'Released 19 Apr 2013',band:'Near-infrared composite',credit:'NASA, ESA, and the Hubble Heritage Team (AURA/STScI)',source:H+'heic1307a/'},
  {id:'b33',title:'Horsehead Nebula’s illuminated edge',observatory:webb,instrument:'NIRCam',date:'Released 29 Apr 2024',band:'Eight-filter infrared composite',credit:'ESA/Webb, NASA, CSA, K. Misselt (University of Arizona) and A. Abergel (IAS/University Paris-Saclay, CNRS)',source:W+'weic2411a/'},
 ],
 m57:[{id:'m57',title:'Filaments of the Ring Nebula',observatory:webb,instrument:'NIRCam',date:'Released 21 Aug 2023',band:'Four-filter infrared composite',credit:'ESA/Webb, NASA, CSA, M. Barlow, N. Cox, R. Wesson',source:W+'weic2320b/'}],
 m1:[{id:'m1',title:'Crab Nebula’s filament network',observatory:webb,instrument:'NIRCam and MIRI',date:'Released 30 Oct 2023',band:'Near- and mid-infrared composite',credit:'NASA, ESA, CSA, STScI, T. Temim (Princeton University)',source:W+'weic2326a/'}],
 m8:[{id:'m8',title:'A star-forming region in the Lagoon',observatory:hubble,instrument:'WFC3',date:'12–18 Feb 2018',band:'Four-filter visible-light composite',credit:'NASA, ESA, STScI',source:H+'heic1808a/'}],
 m31:[{id:'m31',title:'Andromeda’s resolved stellar disk',observatory:hubble,instrument:'ACS',date:'Released 5 Jan 2015',band:'PHAT survey mosaic',credit:'NASA, ESA, J. Dalcanton, B. F. Williams, L. C. Johnson, the PHAT team, and R. Gendler',source:H+'heic1502a/'}],
 m51:[{id:'m51',title:'Whirlpool Galaxy and its companion',observatory:hubble,instrument:'ACS',date:'Jan 2005',band:'Visible light and hydrogen-alpha composite',credit:'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)',source:H+'heic0506a/'}],
 m45:[{id:'m45',title:'Merope’s reflection nebula in the Pleiades',observatory:hubble,instrument:'WFPC2',date:'Released 7 Dec 2000',band:'Visible-light observation',credit:'NASA/ESA and The Hubble Heritage Team (STScI/AURA), George Herbig and Theodore Simon (University of Hawaii)',source:H+'opo0036a/'}],
 omega:[{id:'omega',title:'The crowded core of Omega Centauri',observatory:hubble,instrument:'WFC3',date:'Released 9 Sep 2009',band:'Ultraviolet and optical composite',credit:'NASA, ESA, and the Hubble SM4 ERO Team',source:H+'heic0910g/'}],
}
export const observationImage=(observation:Observation)=>import.meta.env.BASE_URL+'archive/'+observation.id+'.jpg'
