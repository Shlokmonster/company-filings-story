import * as THREE from "three"
import noiseBody from "./shaders/noise.glsl?raw"

/*
 * Paper, clouds and window light, drawn once when the book opens.
 * That is quicker than downloading them, and they stay sharp on any screen.
 */

/** A dice that rolls the same numbers every time, so it is the same sheet of paper on every visit. */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return [canvas, canvas.getContext("2d")!] as const
}

/** A picture drawn by the graphics chip itself. `body` works out the colour of one point, at `uv`. */
function bake(
  gl: THREE.WebGLRenderer,
  size: number,
  body: string,
  uniforms: Record<string, THREE.IUniform> = {},
  fine = false,
) {
  const canBeFine =
    gl.extensions.has("EXT_color_buffer_float") || gl.extensions.has("EXT_color_buffer_half_float")
  const target = new THREE.WebGLRenderTarget(size, size, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
    anisotropy: 8,
    type: fine && canBeFine ? THREE.HalfFloatType : THREE.UnsignedByteType,
  })
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader:
      "out vec2 uv0; void main() { uv0 = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `${noiseBody}\nvoid main() { vec2 uv = uv0; ${body} }`,
    uniforms,
    depthTest: false,
    depthWrite: false,
  })
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  sheet.frustumCulled = false
  const scene = new THREE.Scene()
  scene.add(sheet)
  gl.setRenderTarget(target)
  gl.render(scene, new THREE.Camera())
  gl.setRenderTarget(null)
  sheet.geometry.dispose()
  material.dispose()
  return target.texture
}

/** r: slow clouds, g: fine clouds, b: grain, a: the veins that pigment leaves as it dries. */
export const noiseTexture = (gl: THREE.WebGLRenderer) =>
  bake(
    gl,
    512,
    `vec2 bend = vec2(clouds(uv, 3, 3, 91u), clouds(uv, 3, 3, 55u)) * .16;
     float veins = 1. - abs(clouds(uv + bend, 4, 4, 7u)) * 3.4;
     float grain = random(ivec2(gl_FragCoord.xy), 512, 5u) * .5 + random(ivec2(gl_FragCoord.xy) / 2, 256, 9u) * .5;
     result = vec4(clouds(uv, 4, 4, 1u) * .95 + .5, clouds(uv, 14, 3, 23u) * .95 + .5, grain, clamp(veins, 0., 1.));`,
  )

/** Slow, round shapes for liquid. r and g: smooth swells, b: a softer mix, a: the lines a wash leaves behind. */
export const flowTexture = (gl: THREE.WebGLRenderer) =>
  bake(
    gl,
    512,
    `float a = swell(uv * 4., 4, 201u), b = swell(uv * 5., 5, 317u);
     vec2 bend = vec2(swell(uv * 3., 3, 401u), swell(uv * 3., 3, 433u)) * .13;
     bend += vec2(swell(uv * 9., 9, 71u), swell(uv * 9., 9, 83u)) * .028;
     bend += vec2(swell(uv * 24., 24, 19u), swell(uv * 24., 24, 29u)) * .008;
     float tide = fract((swell((uv + bend) * 4., 4, 509u) * .5 + .5) * 2.6);
     float mixed = .5 + a * .3 + swell(uv * 8., 8, 611u) * .2;
     result = vec4(a * .5 + .5, b * .5 + .5, mixed, pow(tide, 5.) * smoothstep(1., .985, tide));`,
    {},
    true,
  )

const PAPER = 1024

/** Handmade paper. r: height, g: how cloudy the pulp is, b: pale fibres, a: dark flecks. */
export function* paperTexture(gl: THREE.WebGLRenderer): Generator<void, THREE.Texture> {
  const [canvas, g] = canvasOf(PAPER, PAPER)
  const roll = dice(11)
  g.fillStyle = "#000"
  g.fillRect(0, 0, PAPER, PAPER)
  g.lineCap = "round"
  g.globalCompositeOperation = "lighter"
  // thousands of fibres, a few hundred at a time, so that the loader keeps moving on a slow phone
  for (let i = 1; i <= 2300; i++) {
    const colour = `rgb(${Math.floor(60 + roll() * 150)} 0 0 / ${0.12 + roll() * 0.4})`
    drawFibre(g, roll, colour, 0.7 + roll() * 1.3, 40 + roll() * 190)
    if (i % 230 === 0) yield
  }
  for (let i = 0; i < 90; i++) {
    const colour = `rgb(0 ${Math.floor(120 + roll() * 120)} 0 / .8)`
    drawFibre(g, roll, colour, 0.8 + roll() * 1.1, 10 + roll() * 46)
  }
  const fibres = new THREE.CanvasTexture(canvas)
  fibres.wrapS = fibres.wrapT = THREE.RepeatWrapping
  fibres.flipY = false
  const paper = bake(
    gl,
    PAPER,
    `vec4 f = texture(fibres, uv);
     float pulp = clouds(uv, 5, 5, 41u), tooth = clouds(uv, 60, 3, 77u);
     result = vec4(clamp(.5 + tooth * .55 + f.r * .34 + pulp * .12, 0., 1.), clamp(.5 + pulp * .9, 0., 1.), f.r, f.g);`,
    { fibres: { value: fibres } },
  )
  fibres.dispose()
  return paper
}

/** One curly fibre. Where it leaves the sheet it comes back in on the other side, so the sheets join without a seam. */
function drawFibre(
  g: CanvasRenderingContext2D,
  roll: () => number,
  colour: string,
  thick: number,
  long: number,
) {
  let [x, y, angle] = [roll() * PAPER, roll() * PAPER, roll() * Math.PI * 2]
  const points = [[x, y]]
  const curl = (roll() - 0.5) * 0.5
  for (let i = 0; i < 9; i++) {
    angle += curl * 0.35 + (roll() - 0.5) * 0.32
    x += (Math.cos(angle) * long) / 9
    y += (Math.sin(angle) * long) / 9
    points.push([x, y])
  }
  g.strokeStyle = colour
  g.lineWidth = thick
  const outside = (numbers: number[], by: number) =>
    Math.max(...numbers) + by < -4 || Math.min(...numbers) + by > PAPER + 4
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])]
  for (const dx of [-PAPER, 0, PAPER])
    for (const dy of [-PAPER, 0, PAPER]) {
      if (outside(xs, dx) || outside(ys, dy)) continue
      g.beginPath()
      for (const [px, py] of points) g.lineTo(px + dx, py + dy)
      g.stroke()
    }
}

/** Late light through a window: soft bars and a few leaves, thrown across the desk. */
export function windowTexture() {
  const size = 512
  const [canvas, g] = canvasOf(size, size)
  const roll = dice(5)
  g.fillStyle = "#fff"
  g.fillRect(0, 0, size, size)
  g.fillStyle = "#000"
  g.save()
  g.translate(size / 2, size / 2)
  g.rotate(-0.42)
  for (const [x, wide] of [
    [-250, 70],
    [-40, 26],
    [150, 26],
    [330, 80],
  ])
    g.fillRect(x, -size, wide, size * 2)
  g.fillRect(-size, -70, size * 2, 24)
  g.restore()
  g.globalAlpha = 0.75
  for (let i = 0; i < 46; i++) {
    g.save()
    g.translate(240 + roll() * 260, roll() * 230 - 40)
    g.rotate(roll() * 6.3)
    g.beginPath()
    g.ellipse(0, 0, 9 + roll() * 9, 30 + roll() * 30, 0, 0, 6.3)
    g.fill()
    g.restore()
  }
  // made blurry by shrinking and growing it, which works in every browser
  let blurred: HTMLCanvasElement = canvas
  for (const s of [256, 128, 64, 34, 64, 128, 256]) {
    const [next, to] = canvasOf(s, s)
    to.imageSmoothingQuality = "high"
    to.drawImage(blurred, 0, 0, s, s)
    blurred = next
  }
  const light = new THREE.CanvasTexture(blurred)
  light.wrapS = light.wrapT = THREE.MirroredRepeatWrapping
  light.minFilter = THREE.LinearFilter
  light.generateMipmaps = false
  return light
}
