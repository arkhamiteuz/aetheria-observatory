export const telescopes = [
  { name: '70mm Beginner Refractor', aperture: 70, focal: 700 },
  { name: '200mm Dobsonian', aperture: 200, focal: 1200 },
  { name: '280mm Observatory SCT', aperture: 280, focal: 2800 },
  { name: '400mm Pro Astrograph', aperture: 400, focal: 3200 },
  { name: 'Orbital Space Telescope', aperture: 2400, focal: 57600 },
]
export const sensors = { 'Full-Frame': [36,24], 'APS-C': [23.6,15.7], 'Planetary CMOS': [7.4,5] }
export const filters = ['None (Visible)', 'H-alpha Narrowband', 'O-III / UHC', 'Infrared False-Color', 'Lunar ND'] as const
export type Filter = typeof filters[number]
export function optics(aperture: number, focal: number, eyepiece: number, barlow: boolean, sensor?: keyof typeof sensors) {
  const effective = focal * (barlow ? 2 : 1)
  const mag = effective / eyepiece
  const fieldStop = Math.min(27, 2 * eyepiece * Math.tan(25 * Math.PI / 180))
  const angle = (mm: number) => 2 * Math.atan(mm / (2 * effective)) * 180 / Math.PI
  return { mag, field: angle(sensor ? sensors[sensor][0] : fieldStop), vertical: angle(sensor ? sensors[sensor][1] : fieldStop), dawes: 116 / aperture, light: (aperture / 7) ** 2, pupil: aperture / mag }
}
export function limitingMagnitude(bortle: number) { return [7.8,7.3,6.8,6.3,5.8,5.4,4.9,4.4,4][Math.min(8, Math.max(0, Math.round(bortle) - 1))] }
export function stackSnr(frames: number, singleFrameSnr = 1) { return Math.sqrt(Math.max(0, frames)) * singleFrameSnr }
