import * as THREE from "three"

/* The values that the shaders read. Everything that lies on the page shares them, so it is all in the same light. */

const map = () => ({ value: null as THREE.Texture | null })
const number = (value = 0) => ({ value })

export const makeUniforms = () => ({
  noiseMap: map(),
  paperMap: map(),
  flowMap: map(),
  windowMap: map(),
  riverMap: map(),
  riverStep: number(3),
  goldSide: { value: new THREE.Vector3() },

  pageWidth: number(1),
  pageMargin: number(),
  yearLength: number(1),
  firstYear: number(),
  columns: number(6),
  tornFrom: number(),
  tornTo: number(),

  inkFront: number(),
  time: number(),
  flood: { value: new THREE.Vector2() },
  drop: { value: new THREE.Vector3() },

  eye: { value: new THREE.Vector3() },
  focus: { value: new THREE.Vector2(1, 0) },
  daylight: number(1),
  lamp: { value: new THREE.Vector3(0, 0, 1) },
  windowShift: number(),
  folded: number(),
  underMenu: { value: new THREE.Vector2() },
})
export type Uniforms = ReturnType<typeof makeUniforms>

/** Only the page itself needs these. */
export const makePageUniforms = () => ({
  shown: { value: new THREE.Vector2(0, 1e6) },
  picked: { value: new THREE.Vector2() },
  pickedBy: number(),
  foldLength: number(1),
  angle: { value: new Float32Array(40) },
  foldAt: { value: new Float32Array(41) },
})
/** The shadow that the page throws on the desk. */
export const makeDeskUniforms = () => ({ thickness: number(), footprint: { value: new THREE.Vector4() } })
/** The title on the lid, and how much of its gold has been pressed into the cloth. */
export const makeCoverUniforms = () => ({
  title: map(),
  titleReach: number(22),
  stitchesAt: number(),
  pressed: number(1),
})
