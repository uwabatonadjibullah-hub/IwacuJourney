import { useMemo } from 'react'
import type { ChapterId } from '../config/journey'
import { PaintedLayer } from './layers'
import { placeholderScenes } from './placeholderArt'

/** PLACEHOLDER. Draws a chapter's coded artwork layers until the owner's photos arrive. */
export default function PaintedScene({ id, index }: { id: ChapterId; index: number }) {
  const defs = useMemo(() => placeholderScenes[id] ?? [], [id])
  return (
    <>
      {defs.map((d, i) => (
        <PaintedLayer key={i} chapter={index} layer={i} {...d} />
      ))}
    </>
  )
}
