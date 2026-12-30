import { clamp, mix } from "../curves"
import type { Camera } from "./camera"
import type { CoverSize } from "./cover"
import type { Folds } from "./folds"
import type { Layout } from "./layout"
import type { Lens } from "./lens"
import type { Overlay } from "./overlay"
import type { Placed } from "./place"

/** Everything that belongs to one size of the screen. */
export interface Stand {
  layout: Layout
  placed: Placed
  cover: CoverSize
  folds: Folds
  lens: Lens
  camera: Camera
  overlay: Overlay
}

/** Remembers where the reader is, in a way that still makes sense after a phone has been turned on its side. */
export function bookmark(at: number, { camera, placed, layout }: Stand): (now: Stand) => number {
  const between = (a: number, b: number) => clamp((at - a) / (b - a))
  if (at < camera.opened) return (now) => between(0, camera.opened) * now.camera.opened
  if (at >= camera.penFrom && at < camera.penTo) {
    const share = between(camera.penFrom, camera.penTo)
    return (now) => mix(now.camera.penFrom, now.camera.penTo, share)
  }
  if (at < camera.lifts) {
    const view = camera.viewAt(at)
    const far = placed.stops.map((stop) => Math.abs(stop - view))
    const nearest = far.indexOf(Math.min(...far))
    const off = (view - placed.stops[nearest]) / layout.yearLength
    return (now) => now.camera.scrollFor(now.placed.stops[nearest] + off * now.layout.yearLength)
  }
  if (at < camera.ends)
    return (now) => mix(now.camera.lifts, now.camera.ends, between(camera.lifts, camera.ends))
  return (now) => now.camera.ends + at - camera.ends
}
