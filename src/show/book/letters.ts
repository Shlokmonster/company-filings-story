import * as THREE from "three"
import commonShader from "./shaders/common.glsl?raw"
import wordFragment from "./shaders/word.frag.glsl?raw"
import wordVertex from "./shaders/word.vert.glsl?raw"
import type { Mark } from "./marks"
import { fontAt } from "./measure"
import { canvasOf } from "./textures"

/** A mark that lies on the page, ready to be drawn. */
export interface Word {
  mark: Mark
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  /** How far ink has soaked in, and how much a pen has written, from 0 to 1. */
  soaked: { value: number }
  written: { value: number }
  box: { left: number; right: number; top: number; bottom: number }
}

const KIND = { ink: 0, pen: 1, stamp: 2 }

/** The paper lets this through where it is empty: the colours of a picture are already multiplied by how solid they are. */
export const OVER_PAPER = {
  transparent: true,
  premultipliedAlpha: true,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const

/** Turns a mark into a small sheet on the page. It stores the distance to the edge of every letter, so ink can creep into the shape. */
export function makeWord(mark: Mark, shared: Record<string, THREE.IUniform>): Word {
  const { x, y, size, text, turn = 0 } = mark
  const sharp = size >= 120 ? 1 : size > 60 ? 1.5 : 2.5
  const reach = Math.min(16, size * 0.07 + 4)
  const pad = reach + 5
  const [left, top, right, bottom] = (mark.room ?? inkOf(mark)).map((side) => side + pad)

  const [canvas, g] = canvasOf(Math.ceil((left + right) * sharp), Math.ceil((top + bottom) * sharp))
  g.scale(sharp, sharp)
  g.translate(left, top)
  if (text) {
    g.font = fontAt(mark.font!, size)
    g.fillText(text, 0, 0)
  }
  mark.draw?.(g)

  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const corners = [
    [-left, -top],
    [right, -top],
    [-left, bottom],
    [right, bottom],
  ].map(([dx, dy]) => [x + dx * cos - dy * sin, y + dx * sin + dy * cos])
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      corners.flatMap(([px, py]) => [px, 0, py]),
      3,
    ),
  )
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
  geometry.setIndex([0, 2, 1, 1, 2, 3])

  const [soaked, written] = [{ value: 0 }, { value: 0 }]
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: wordVertex,
    fragmentShader: `${commonShader}\n${wordFragment}`,
    uniforms: {
      ...shared,
      soaked,
      written,
      letters: { value: edgeDistance(canvas, reach * sharp) },
      reach: { value: reach },
      kind: { value: KIND[mark.kind] },
      tint: { value: new THREE.Vector3(...mark.tint) },
      slant: { value: mark.id === "correction" ? 0.12 : 0 },
    },
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    ...OVER_PAPER,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  mesh.visible = false
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])]
  const box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
  return { mark, mesh, soaked, written, box }
}

export function removeWord({ mesh }: Word) {
  mesh.geometry.dispose()
  mesh.material.uniforms.letters.value.dispose()
  mesh.material.dispose()
  mesh.removeFromParent()
}

/** How far the letters of a text reach around the point where it begins. */
function inkOf({ text, font, size }: Mark): [number, number, number, number] {
  const [, g] = canvasOf(1, 1)
  g.font = fontAt(font!, size)
  const m = g.measureText(text!)
  return [
    m.actualBoundingBoxLeft,
    m.actualBoundingBoxAscent,
    m.actualBoundingBoxRight,
    m.actualBoundingBoxDescent,
  ]
}

const FAR = 1e20

/**
 * A picture of how far every point is from the edge of a letter: grey on the edge, lighter inside, darker outside.
 * The method is Felzenszwalb and Huttenlocher's distance transform, first down every column and then along every row.
 */
export function edgeDistance(canvas: HTMLCanvasElement, reach: number): THREE.DataTexture {
  const { width, height } = canvas
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, width, height).data
  const count = width * height
  const [outside, inside] = [new Float64Array(count), new Float64Array(count)]
  for (let i = 0; i < count; i++) {
    const solid = pixels[i * 4 + 3] / 255
    outside[i] = solid === 1 ? 0 : solid === 0 ? FAR : Math.max(0, 0.5 - solid) ** 2
    inside[i] = solid === 1 ? FAR : solid === 0 ? 0 : Math.max(0, solid - 0.5) ** 2
  }
  const longest = Math.max(width, height)
  const work = {
    values: new Float64Array(longest),
    from: new Float64Array(longest + 1),
    lowest: new Uint16Array(longest),
  }
  for (const field of [outside, inside]) {
    for (let x = 0; x < width; x++) nearest(field, x, width, height, work)
    for (let y = 0; y < height; y++) nearest(field, y * width, 1, width, work)
  }
  const grey = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const distance = Math.sqrt(inside[i]) - Math.sqrt(outside[i])
    grey[i] = Math.max(0, Math.min(255, 127.5 + (distance / reach) * 127.5))
  }
  const picture = new THREE.DataTexture(grey, width, height, THREE.RedFormat)
  picture.minFilter = picture.magFilter = THREE.LinearFilter
  picture.unpackAlignment = 1
  picture.needsUpdate = true
  return picture
}

interface Work {
  values: Float64Array
  /** Where each parabola starts to be the lowest one, */
  from: Float64Array
  /** and which one that is. */
  lowest: Uint16Array
}

/** Replaces the values along one line with the squared distance to the nearest edge on it. */
function nearest(
  field: Float64Array,
  start: number,
  step: number,
  length: number,
  { values, from, lowest }: Work,
) {
  for (let i = 0; i < length; i++) values[i] = field[start + i * step]
  lowest[0] = 0
  from[0] = -FAR
  from[1] = FAR
  for (let i = 1, k = 0; i < length; i++) {
    let meet: number
    do {
      const j = lowest[k]
      meet = (values[i] + i * i - values[j] - j * j) / (i - j) / 2
    } while (meet <= from[k] && --k > -1)
    lowest[++k] = i
    from[k] = meet
    from[k + 1] = FAR
  }
  for (let i = 0, k = 0; i < length; i++) {
    while (from[k + 1] < i) k++
    const j = lowest[k]
    field[start + i * step] = values[j] + (i - j) ** 2
  }
}
