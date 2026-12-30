import * as THREE from "three"
import { clamp, mix } from "../curves"
import type { Shot } from "./camera"
import type { CoverSize } from "./cover"
import type { Folds } from "./folds"
import { goldSide, riverTable, type Layout, type Span } from "./layout"
import type { Lens } from "./lens"
import { makeWord, OVER_PAPER, removeWord, type Word } from "./letters"
import type { Mark } from "./marks"
import { bookModel, paperStrip, titlePicture } from "./models"
import commonShader from "./shaders/common.glsl?raw"
import coverFragment from "./shaders/cover.frag.glsl?raw"
import deskFragment from "./shaders/desk.frag.glsl?raw"
import pageFragment from "./shaders/page.frag.glsl?raw"
import pageVertex from "./shaders/page.vert.glsl?raw"
import solidVertex from "./shaders/solid.vert.glsl?raw"
import { flowTexture, noiseTexture, paperTexture, windowTexture } from "./textures"
import { makeCoverUniforms, makeDeskUniforms, makePageUniforms, makeUniforms } from "./uniforms"

const paint = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader,
    fragmentShader: `${commonShader}\n${fragmentShader}`,
    uniforms,
    side: THREE.DoubleSide,
  })

/** The desk with the book on it, drawn by the graphics chip. */
export class BookScene {
  readonly renderer: THREE.WebGLRenderer
  readonly light = makeUniforms()
  readonly page = makePageUniforms()
  readonly cover = makeCoverUniforms()
  readonly words = new Map<string, Word>()

  private readonly scene = new THREE.Scene()
  private readonly desk: THREE.Mesh
  private readonly paper: THREE.Mesh
  private readonly shadow = makeDeskUniforms()
  private book = new THREE.Group()
  private lid = new THREE.Group()
  private tear: Span | null = null

  private layout!: Layout
  private folds!: Folds
  private lens!: Lens
  private size!: CoverSize

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace // the shaders turn light into colours themselves
    this.renderer.setClearColor(0x120b0d, 1)

    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.desk = new THREE.Mesh(flat, paint(solidVertex, deskFragment, { ...this.light, ...this.shadow }))
    const material = paint(pageVertex, pageFragment, { ...this.light, ...this.page })
    this.paper = new THREE.Mesh(new THREE.BufferGeometry(), Object.assign(material, OVER_PAPER))
    this.paper.renderOrder = 2
    this.desk.frustumCulled = this.paper.frustumCulled = false
    this.scene.add(this.desk, this.paper, this.book)
  }

  /** Draws the paper, the clouds and the window light, piece by piece. A phone can take them away again, and then they are redrawn. */
  *paint(): Generator<void> {
    const { light, renderer } = this
    light.noiseMap.value = noiseTexture(renderer)
    yield
    light.flowMap.value = flowTexture(renderer)
    yield
    light.paperMap.value = yield* paperTexture(renderer)
    yield
    light.windowMap.value = windowTexture()
    yield
  }

  /** Cuts the paper and builds the book for this screen. */
  lay(layout: Layout, folds: Folds, lens: Lens, size: CoverSize) {
    this.layout = layout
    this.folds = folds
    this.lens = lens
    this.size = size
    this.tear = layout.tear
    const { light, page, cover, shadow } = this
    const { small, drop, years, wrong } = layout
    light.pageWidth.value = layout.width
    light.pageMargin.value = layout.margin
    light.yearLength.value = layout.yearLength
    light.firstYear.value = years[0].from
    light.columns.value = small ? 4 : 6
    light.goldSide.value.set(...goldSide(small))
    light.drop.value.set(drop.x, drop.y, 0)
    light.flood.value.set(wrong < 0 ? 0 : (years[wrong].from + years[wrong].to) / 2, 0)
    page.foldLength.value = folds.length
    cover.stitchesAt.value = size.seam
    shadow.thickness.value = small ? 34 : 52

    const { table, count, step } = riverTable(layout)
    light.riverMap.value?.dispose()
    light.riverMap.value = new THREE.DataTexture(table, count, 2, THREE.RGBAFormat, THREE.FloatType)
    light.riverMap.value.needsUpdate = true
    light.riverStep.value = step

    this.paper.geometry.dispose()
    this.paper.geometry = paperStrip(layout, folds)
    this.book.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return
      part.geometry.dispose()
      part.material.dispose()
    })
    this.book.removeFromParent()
    const model = bookModel(layout, size, shadow.thickness.value, (own) =>
      paint(solidVertex, coverFragment, { ...light, ...cover, ...own }),
    )
    this.book = model.book
    this.lid = model.lid
    this.scene.add(this.book)
  }

  /** How sharp the picture is: how many dots are drawn for each pixel of the page. */
  sharpen(dots: number) {
    const { width, height, menu } = this.layout
    this.renderer.setPixelRatio(dots)
    this.renderer.setSize(width, height, false)
    // the graphics chip counts its dots from the bottom of the screen
    this.light.underMenu.value.set((height - menu.from) * dots, (height - menu.to) * dots)
  }

  title(lines: string[], size: number) {
    const { cover } = this
    cover.title.value?.dispose()
    cover.title.value = titlePicture(lines, size, cover.titleReach.value, this.layout, this.size)
  }

  /** Makes every word, and hands them all to the graphics chip, so that nothing stutters while someone reads. */
  *write(marks: Mark[]): Generator<void> {
    this.words.forEach(removeWord)
    this.words.clear()
    for (const mark of marks) {
      const word = makeWord(mark, this.light)
      this.words.set(mark.id, word)
      this.scene.add(word.mesh)
      yield
    }
    for (const { mesh } of this.words.values()) {
      mesh.visible = true
      this.renderer.initTexture(mesh.material.uniforms.letters.value)
    }
    this.renderer.compile(this.scene, this.lens.camera)
    for (const { mesh } of this.words.values()) mesh.visible = false
  }
  compile = () => this.renderer.compileAsync(this.scene, this.lens.camera)

  /** Puts the camera, the lid, the folds and the light where this shot wants them. */
  set({ pose, lid, shown, fold, lamp, daylight, charting }: Shot) {
    const { light, page, folds, layout, lens } = this
    folds.amount = fold
    lens.aim(pose)
    this.lid.rotation.x = -lid
    page.shown.value.set(shown.from, shown.to)
    light.daylight.value = daylight
    light.lamp.value.set(lamp.x, lamp.y, lamp.size)
    light.eye.value.copy(lens.camera.position)
    light.windowShift.value = pose.y * 0.82
    // things close to the lens and far behind the page get blurred, but only when the camera leans
    const blur = pose.lean > 0.01 ? (fold > 0 ? 4 : 22) * Math.sin(pose.lean) : 0
    light.focus.value.set(lens.distance / pose.zoom, blur)

    // in the chart the hole is as wide as the missing year
    if (layout.tear) {
      const year = layout.years[layout.gap]
      const open = clamp(charting / 0.12)
      const stub = layout.yearLength * 0.03
      this.tear = {
        from: mix(layout.tear.from, year.from + stub, open),
        to: mix(layout.tear.to, year.to - stub, open),
      }
    }
    light.tornFrom.value = this.tear?.from ?? 1e7
    light.tornTo.value = this.tear?.to ?? 1e7
  }

  /** Bends the paper at its folds, and works out where its shadow falls. */
  private bend() {
    const { folds, layout, tear } = this
    const { angle, foldAt, shown } = this.page
    angle.value.fill(folds.angle)
    for (let k = 0; k < folds.count; k++) foldAt.value[k] = folds.squeeze(folds.first + k * folds.length)
    this.light.folded.value = Math.min(1, folds.amount * 1.6)

    const from = folds.squeeze(shown.value.x)
    const to = folds.squeeze(Math.min(shown.value.y, layout.length))
    const holeFrom = tear ? Math.min(to, folds.squeeze(tear.from + 20)) : to
    const holeTo = tear && shown.value.y >= tear.to ? Math.max(from, folds.squeeze(tear.to - 10)) : to
    this.shadow.footprint.value.set(from, to, holeFrom, holeTo)
  }

  draw(time: number) {
    const { layout, folds, lens, tear, page } = this
    const { pose } = lens
    this.light.time.value = time
    this.bend()
    const span = (Math.max(layout.width, layout.height) * 9) / Math.min(1, pose.zoom)
    this.desk.scale.set(span, 1, span)
    this.desk.position.set(0, -this.shadow.thickness.value, pose.y)

    // only what can be seen is drawn
    const reach = layout.height / pose.zoom
    const [top, bottom] = [pose.y - reach / 2, pose.y + reach / 2]
    const { x: from, y: to } = page.shown.value
    const flat = pose.lean < 1e-4 && folds.amount === 0 && pose.zoom > 0.999
    const inPaper = top > from + 40 && bottom < Math.min(to, layout.length) - 40
    const atHole = !!tear && bottom > tear.from - 160 && top < tear.to + 160
    this.desk.visible = !(flat && inPaper && !atHole)
    this.book.visible = folds.amount === 0 && pose.y < folds.length + reach * 1.6
    for (const { mesh, soaked, written, box } of this.words.values()) {
      const started = soaked.value > 0.001 || written.value > 0.001
      mesh.visible = folds.amount < 0.62 && started && box.bottom > pose.y - reach && box.top < pose.y + reach
    }
    this.renderer.render(this.scene, lens.camera)
  }
}
