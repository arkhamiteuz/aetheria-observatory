# Aetheria Observatory

A local-first orbital tracker, topocentric sky dome, real observation viewer, and astrophotography simulator.

## Preview

[Open live demo](https://arkhamiteuz.github.io/aetheria-observatory/)

[![Aetheria Observatory interface](docs/preview.jpg)](https://arkhamiteuz.github.io/aetheria-observatory/)

## Run

Requires Node.js 22.12+ or a current Node.js LTS release, npm, and a WebGL 2–capable browser.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Run `npm test` for the physics suite and `npm run build` to create the static site in `dist/`. Serve that directory over HTTP to run the production build. The source archive excludes generated files and dependencies.

## Observation archive

**Archive** opens by default in the telescope for targets with bundled photographs. Use the image zoom controls, the mouse wheel, or **+** and **−** to zoom. Drag or use arrow keys to pan a zoomed photograph. **0** fits the image. When several observations are available, their instrument buttons switch between observations of the same object. Each record lists the instrument, observation or publication date, wavelength information, credit, and primary source. **JPEG** downloads the bundled copy. The official source provides the highest-resolution downloads where available.

The archive includes true observations and published composites from Hubble, Webb, Roman, SDO, and LRO. The app bundles delivery-size JPEGs and applies only image position and scale in the viewer. Archive records retain their original observation date as the simulation clock moves. **Simulation** opens the eyepiece, optics controls, and simulated live stacking.

Image-level credits and source links are in `src/data/observations.ts` and visible in the viewer. ESA/Hubble and ESA/Webb images are supplied under their [CC BY 4.0 terms of use](https://esahubble.org/copyright/). NASA imagery and credits follow the linked primary source pages.

## Observe

- Change the observing site to recalculate the sky, satellite look angles, and passes. Custom coordinates use the browser time zone for **Tonight 22:00**. The date picker accepts UTC.
- The telescope initially opens on Saturn and remembers its own target. Use the category buttons and **Telescope target** selector to choose a solar-system body, a featured star, a nebula, a galaxy, a cluster, or a satellite. **Full catalog** and **Ctrl+K** or **Cmd+K** search every target. **Detail preview** frames the selected object for inspection and supports **Preview brightness**. **True field** restores the selected optics’ field scale. Unlock tracking to pan or watch a satellite cross the field while time runs.
- The pass table defaults to visible passes. Disable **Visible only** to include daylight and shadow passes. **Next ISS Pass** jumps to the next geometric pass culmination.
- **Start Live Stack** enters sensor mode. Each completed sub-exposure updates the running average and luminance histogram. **Export Astro-Photo** downloads the current image with its acquisition settings and UTC metadata.

## Data and precision

- Solar-system and eclipse calculations use [Astronomy Engine](https://github.com/cosinekitty/astronomy). Tests compare refracted Sun, Moon, and Saturn horizon coordinates with [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) for a fixed Seoul observing time. The eclipse shortcut compares the next global solar and lunar eclipses.
- [CelesTrak GP](https://celestrak.org/NORAD/documentation/gp-data-formats.php) supplies OMM elements for [satellite.js](https://github.com/shashwatak/satellite-js) SGP4 propagation. The browser cache has a two-hour refresh interval. Bundled records were retrieved on **2026-12-12 UTC**. Cached and bundled elements keep propagating when the feed is unavailable, with increasing uncertainty as simulation time moves away from the element epoch. The telemetry panel shows the epoch for the selected spacecraft.
- [NASA NeoWs](https://api.nasa.gov/) supplies close-approach rows when its public demo endpoint responds. The detailed feed and five bundled [JPL Small-Body Database](https://ssd-api.jpl.nasa.gov/doc/sbdb.html) objects supply osculating elements for direction markers. The globe uses a two-body approximation and compressed display distances. Long-term trajectories and close-encounter positions require a numerical ephemeris.
- `src/data/stars.json` and the fainter targets in `src/data/deepFieldStars.json` are selections of HYG v4.1 by David Nash / Astronomy Nexus. It preserves coordinates, apparent magnitude, B−V, and distance for the included entries. This derivative catalog is licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Original HYG data](https://github.com/astronexus/HYG-Database/tree/main/hyg/CURRENT)
- The Earth combines a [World Atlas](https://github.com/topojson/world-atlas) 2048 × 1024 map with locally bundled [Three.js Earth texture assets](https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets), including NASA Blue Marble and night-light imagery. Cloud texture movement is illustrative.
- Additional deep-sky targets include the [Lagoon Nebula (ESO)](https://www.hq.eso.org/public/images/potw1016a/) and the [Horsehead dark dust nebula (SIMBAD)](https://simbad.harvard.edu/simbad/sim-id?Ident=Barnard+33).
- Telescope materials, deep-sky brightness response, spacecraft attitude, and camera noise are procedural. Their presentation approximates observing conditions. The optical field, projected satellite motion, physical telescope formulas, and Galilean moon positions use the selected time and settings. The exposures and PNG exports are simulated astrophotographs.

## License

The project source code is licensed under the [MIT License](LICENSE). Third-party images, textures, and datasets follow the source terms and credits in [Observation archive](#observation-archive) and [Data and precision](#data-and-precision).
