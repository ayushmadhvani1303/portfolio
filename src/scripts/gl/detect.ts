// Kept free of three.js so the main bundle can check for WebGL without loading it.
export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    const g = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!g) return false;
    // A software renderer (no GPU) would make the 3D crawl: show the still renders instead.
    const info = g.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(g.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    return !/swiftshader|llvmpipe|software/i.test(name);
  } catch { return false; }
}
