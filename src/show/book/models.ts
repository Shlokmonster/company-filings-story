import * as THREE from "three"
import { LID, type CoverSize } from "./cover"
import type { Folds } from "./folds"
import type { Layout } from "./layout"
import { fontAt } from "./measure"
import { edgeDistance } from "./letters"
import { canvasOf } from "./textures"

/* The shapes on the desk: the long strip of paper, and the book it comes out of. */

const ROWS = 6

/** One strip of paper, cut into folds. The shader needs to know for every point which fold it is on. */
export function paperStrip({ width, margin }: Layout, { first, count, length }: Folds): THREE.BufferGeometry {
  const position: number[] = []
  const along: number[] = []
  const direction: number[] = []
  const fold: number[] = []
  const index: number[] = []
  for (let k = 0; k < count; k++) {
    for (let row = 0; row <= ROWS; row++)
      for (const x of [-margin - 10, width + margin + 10]) {
        const at = (row / ROWS) * length
        position.push(x, 0, first + k * length + at)
        along.push(at)
        direction.push(k % 2 ? -1 : 1)
        fold.push(k)
      }
    for (let row = 0; row < ROWS; row++) {
      const p = (k * (ROWS + 1) + row) * 2
      index.push(p, p + 2, p + 1, p + 1, p + 2, p + 3)
    }
  }
  const strip = new THREE.BufferGeometry()
  strip.setAttribute("position", new THREE.Float32BufferAttribute(position, 3))
  strip.setAttribute("along", new THREE.Float32BufferAttribute(along, 1))
  strip.setAttribute("direction", new THREE.Float32BufferAttribute(direction, 1))
  strip.setAttribute("fold", new THREE.Float32BufferAttribute(fold, 1))
  strip.setIndex(index)
  return strip
}

const PART = { lid: 0, base: 1, pages: 2 }
type Paint = (uniforms: Record<string, THREE.IUniform>) => THREE.Material

/** The closed book: a lid that opens, the pages and the board under them. */
export function bookModel({ width, margin }: Layout, cover: CoverSize, thickness: number, paint: Paint) {
  const { deep, edge, board, fold } = cover
  const wide = width + (margin + edge) * 2
  const box = (part: keyof typeof PART, [w, h, d]: [number, number, number], y: number, z: number) => {
    const shape = new THREE.BoxGeometry(w, h, d).translate(0, y, d / 2)
    const mesh = new THREE.Mesh(shape, paint({ board: { value: new THREE.Vector3(w, d, PART[part]) } }))
    mesh.position.z = z
    mesh.frustumCulled = false
    return mesh
  }
  const paper = thickness - board - 1
  const lid = new THREE.Group()
  lid.position.set(0, LID, -edge)
  lid.add(box("lid", [wide, board, deep], board / 2, 0))
  const book = new THREE.Group()
  book.add(
    box("base", [wide, board, deep], board / 2 - thickness, -edge),
    box("pages", [width + margin * 2 - 4, paper, fold - 3], -paper / 2 - 0.8, 1),
    lid,
  )
  return { book, lid }
}

/** The title, ready to be pressed into the cover. */
export function titlePicture(
  lines: string[],
  size: number,
  reach: number,
  { width, margin }: Layout,
  cover: CoverSize,
) {
  const [wide, tall] = [width + (margin + cover.edge) * 2, cover.deep]
  const sharp = Math.min(1.5, 1900 / wide)
  const [canvas, g] = canvasOf(Math.round(wide * sharp), Math.round(tall * sharp))
  g.scale(sharp, sharp)
  g.font = fontAt("display", size)
  g.textAlign = "center"
  lines.forEach((line, i) => {
    const row = i - (lines.length - 1) / 2
    g.fillText(line, wide / 2, tall / 2 + row * size * 1.04 + size * 0.31)
  })
  return edgeDistance(canvas, reach * sharp)
}
