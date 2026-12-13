import { chapters } from '../config/journey'
import { ImageLayer } from './layers'

const ch = chapters[1]

/** Chapter 2. Hubble nebula and deep field images drifting past the star field. */
export default function UniverseScene({ index }: { index: number }) {
  return (
    <>
      <ImageLayer chapter={index} layer={0} src={ch.assets.deepField} additive pos={[0.62, -0.06]} size={[1.0, 0.873]} weight={0.88} edge={[0.25, 0.25]} drift={[0.02, 0.01, 60]} opacity={0.85} />
      <ImageLayer chapter={index} layer={1} src={ch.assets.carina} additive pos={[-0.5, -0.14]} size={[1.7, 1.155]} weight={1.15} edge={[0.3, 0.3]} drift={[0.03, 0.015, 70]} opacity={0.9} />
    </>
  )
}
