import { chapters } from '../config/journey'
import { ImageLayer } from './layers'

const ch = chapters[2]

/** Chapter 3. The Milky Way, face on. The Sun sits at the dive anchor in the Orion Spur. */
export default function MilkyWayScene({ index }: { index: number }) {
  return <ImageLayer chapter={index} layer={0} src={ch.assets.milkyWay} additive pos={[0, 0]} size={[1.3, 1.3]} edge={[0.1, 0.1]} round />
}
