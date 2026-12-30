/** Without a graphics chip the book would take many seconds for every picture. Computers that run automatic checks often have none. */
export function hasGraphicsChip(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  const named = gl.getExtension("WEBGL_debug_renderer_info")
  const chip = String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension("WEBGL_lose_context")?.loseContext()
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip)
}
