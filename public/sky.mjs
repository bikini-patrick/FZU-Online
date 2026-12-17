// Sky and scenery keep separate colour curves without copying a multisampled
// canvas. The engine leaves sky samples at the depth clear value of 1.
const field = `#version 300 es
out float altitude;
void main() {
  vec2 uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  altitude = uv.y;
  gl_Position = vec4(uv * 2. - 1., 1., 1.);
}`

const tint = `#version 300 es
precision highp float;
in float altitude;
uniform vec3 bias, glow;
out vec4 outColor;
void main() {
  float horizon = 1. - smoothstep(.48, 1.04, altitude);
  outColor = vec4(bias + glow * horizon, 0.);
}`

// Each drop is a narrow triangle strip. Its depth controls apparent fall speed,
// length and occlusion against nearby characters, roofs and walls.
const drops = `#version 300 es
uniform vec2 size;
uniform float time, brightness;
out vec2 uv;
out float opacity;
vec3 random3(float id) {
  highp uvec3 code = uint(id)*uvec3(41u,263u,619u)+uvec3(857u,3169u,9001u);
  code=(code*code+113u*code.yzx) % 65521u;
  code=(code*code.zxy+259u*code) % 65521u;
  return vec3(code)/65521.;
}
void main() {
  vec3 r = random3(float(gl_InstanceID));
  float d = 1.5 + 18. * r.z * r.z;
  float speed = (4.6 + 1.7*r.x) / d;
  float wind = .135 + .042 * sin(.77 * time);
  float phase = r.y + time * speed;
  float y = 1.08 - 1.16 * fract(phase);
  float aspect = size.y / size.x;
  float x = fract(r.x + floor(phase) * .381966 - y * wind * aspect);
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float len = .009 + .017 * speed;
  float width = max(1.4, size.y * (.0012 + .00051 * speed));
  vec2 offset = vec2((uv.x - .5) * width / size.x, 0.)
              + (uv.y - .5) * len * vec2(-wind * aspect, 1.);
  // Same perspective depth as engine.js (near .12 m, far 6500 m).
  gl_Position = vec4((vec2(x,y) + offset) * 2. - 1., 1.0000369 - .2400044 / d, 1.);
  opacity = (.19 + .22 * (1. - r.z)) * brightness;
}`

const streak = `#version 300 es
precision highp float;
in vec2 uv;
in float opacity;
out vec4 outColor;
void main() {
  float edge = 1. - abs(uv.x * 2. - 1.);
  float fade = smoothstep(0., .18, uv.y) * (1. - uv.y);
  outColor = vec4(.81, .92, 1., opacity * fade * edge);
}`

function program(gl, vs, fs) {
  const p = gl.createProgram()
  for (const [kind, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  return p
}

const smooth = x => {
  const t = Math.max(0, Math.min(1, x))
  return t*t*(3-2*t)
}

export function createSky(gl) {
  const grade = program(gl, field, tint)
  const rain = program(gl, drops, streak)
  const bias = gl.getUniformLocation(grade, 'bias'), glow = gl.getUniformLocation(grade, 'glow')
  const time = gl.getUniformLocation(rain, 'time'), size = gl.getUniformLocation(rain, 'size')
  const brightness = gl.getUniformLocation(rain, 'brightness')

  // The main pass owns the sun, clouds, window lighting and distance fog.
  // This is a shallow lens veil plus wind-driven near rain, not a second sky.
  return function gradeFrame(hour, weather, t, inside, options={}) {
    if (inside) return
    const elevation = 6 - Math.abs(hour - 12)
    const day = options.daylight ?? smooth((elevation + .75)/2)
    const wet = weather === 'rain'
    const cloud = wet ? 1 : weather === 'cloudy' ? .45 : 0
    const amber = (1-smooth(Math.abs(elevation)/1.9)) * (1-.78*cloud)
    const cool = (1-day)*.016
    if (!cloud && !amber && !cool) return
    const q = options.quality ?? 2
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
    gl.viewport(0,0,w,h)
    gl.bindVertexArray(null)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFuncSeparate(gl.ONE, gl.CONSTANT_COLOR, gl.ZERO, gl.ONE)
    gl.useProgram(grade)
    const mist = cloud * (.018 + .031*day)
    gl.depthFunc(gl.GREATER)
    gl.blendColor(1-mist, 1-mist-amber*.009, 1-mist-amber*.019, 1)
    gl.uniform3f(bias, .010*amber + .22*mist, .005*amber + .34*mist, .38*mist + cool*.24)
    gl.uniform3f(glow, .15*mist, .19*mist, .24*mist)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthFunc(gl.LEQUAL)
    if (wet) {
      gl.useProgram(rain)
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
      gl.uniform2f(size, w, h)
      gl.uniform1f(time, t % 8192)
      gl.uniform1f(brightness, .55 + .45*day)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(2250, Math.ceil((260+196*q)*w/h)))
    }
    gl.blendColor(0,0,0,0)
    gl.disable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ZERO)
    gl.depthMask(true)
    gl.useProgram(null)
  }
}
