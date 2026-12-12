import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
 plugins:[
  react(),
  tailwindcss(),
  {
   name:'satellite-sgp4-js-only',
   enforce:'pre',
   resolveId(id,importer){
    if(id==='./wasm/index.js'&&importer?.endsWith('/satellite.js/dist/index.js'))return '\0unused-satellite-wasm'
   },
   load(id){if(id==='\0unused-satellite-wasm')return 'export {}'},
  },
 ],
 base:'./',
 build:{rolldownOptions:{output:{codeSplitting:{groups:[
  {name:'ephemeris',test:/astronomy-engine/},
  {name:'ui-runtime',test:/node_modules\/(?:react|react-dom|scheduler)\//},
 ]}}}},
})
