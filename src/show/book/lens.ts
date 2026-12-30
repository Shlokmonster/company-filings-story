import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three"
import { LENS, readingDistance } from "./cover"
import type { Folds } from "./folds"
import type { Layout } from "./layout"

/** Where the camera is, and how it looks at the page. */
export interface Pose {
  /** The point of the page in the middle of the screen. */
  x: number
  y: number
  /** At 1, one page pixel is one pixel of the screen. */
  zoom: number
  /** How far the camera leans back and how far it has turned, in radians. */
  lean: number
  turn: number
}

const UP = new Vector3(0, 1, 0)
const ACROSS = new Vector3(1, 0, 0)

/** The camera above the desk. It also knows where every point of the page is on the screen. */
export class Lens {
  readonly camera = new PerspectiveCamera(LENS, 1, 10, 60000)
  readonly distance: number
  pose: Pose

  constructor(
    private layout: Layout,
    private folds: Folds,
  ) {
    const { width, height } = layout
    this.distance = readingDistance(height)
    this.camera.aspect = width / height
    this.pose = { x: width / 2, y: 0, zoom: 1, lean: 0, turn: 0 }
    this.aim(this.pose)
  }

  aim(pose: Pose) {
    this.pose = pose
    const { camera } = this
    const distance = this.distance / pose.zoom
    camera.near = distance * 0.04
    camera.far = distance * 14
    camera.updateProjectionMatrix()
    const down = new Quaternion().setFromAxisAngle(ACROSS, -Math.PI / 2 + pose.lean)
    camera.quaternion.setFromAxisAngle(UP, pose.turn).multiply(down)
    const back = new Vector3(0, 0, distance).applyQuaternion(camera.quaternion)
    camera.position.set(pose.x - this.layout.width / 2, 0, pose.y).add(back)
    camera.updateMatrixWorld()
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
  }

  /** Where a point of the page is on the screen. `up` is how high it stands above the desk. */
  project(x: number, y: number, up = 0) {
    const { width, height } = this.layout
    const p = new Vector3(x - width / 2, up, this.folds.squeeze(y)).project(this.camera)
    return { x: (p.x * 0.5 + 0.5) * width, y: (0.5 - p.y * 0.5) * height }
  }

  /** The same view as a CSS transform, so that ordinary text can lie on the paper. */
  css(): string {
    const { width, height } = this.layout
    // CSS measures y downwards, and its page starts at the left edge instead of in the middle
    const toPage = new Matrix4().set(
      ...[1, 0, 0, -width / 2],
      ...[0, 0, 1, 0],
      ...[0, 1, 0, 0],
      ...[0, 0, 0, 1],
    )
    const flip = new Matrix4().makeScale(1, -1, 1)
    const forward = new Matrix4().makeTranslation(0, 0, this.distance)
    const m = forward.multiply(flip).multiply(this.camera.matrixWorldInverse).multiply(toPage)
    const numbers = m.elements.map((n) => n.toFixed(6)).join(",")
    return `translate(${width / 2}px,${height / 2}px) matrix3d(${numbers})`
  }
}
