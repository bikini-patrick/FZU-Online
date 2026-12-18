import {fetchResource} from './resources40.mjs'
import {paintVisitorSigns,buildVisitorFloor,studyUp,floorRect,shopStrip} from './buildings.mjs'
// Metre-scale rooms. One static indexed mesh per room and a shared, locally painted atlas.
export const rooms = ['dorm', 'food', 'class', 'study', 'foyer', 'gallery', 'stacks', 'tea', 'mart']
const { sin, cos, PI } = Math
const white = 0xfff9e9, metal = 0x384957, oak = 0xd79c63, walnut = 0x965537
const colors = [0xe5694e, 0x458a92, 0xeab044, 0x344167, 0xf1c89a, 0x709069, 0xb9494e, 0x73acc5]
const SIZE = 2048
const sky = [0, 0, 1024, 512], board = [1024, 0, 1024, 512]
const mural = [0, 512, 768, 384], library = [768, 512, 768, 384], news = [1536, 512, 512, 384]
const motto = [0, 1088, 1024, 160], exitSign = [1024, 1088, 512, 160]
const display = [1536, 1088, 512, 160]
const menu = i => [512 * i, 896, 512, 192]
const floorMap = i => [i * 384, 1280, 384, 384]

function paintAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  let seed = 318
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function dot(x, y, r, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, PI * 2)
    ctx.fill()
  }
  function path(points, color, width) {
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.strokeStyle = ctx.fillStyle = color
    ctx.lineWidth = width
    if (width) ctx.stroke()
    else ctx.fill()
  }
  function text(t, x, y, size, color, weight = 700) {
    ctx.fillStyle = color
    ctx.font = weight + ' ' + size + 'px "Microsoft YaHei",sans-serif'
    ctx.fillText(t, x, y)
  }
  function panel([x, y, w, h], color, draw) {
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.clip()
    rect(0, 0, w, h, color)
    draw()
    ctx.restore()
  }
  function landscape() {
    dot(717, 120, 62, '#fff6cf')
    for (const [x, y] of [[96, 66], [558, 102], [880, 72]]) {
      for (let i = 0; i < 7; i++) dot(x + i * 18, y + rnd() * 18, 25 + rnd() * 22, '#fffef0')
    }
    for (let k = 0; k < 3; k++) {
      const ridge = [[-10, 550]]
      for (let i = -1; i <= 26; i++) ridge.push([i * 42, 154 + k * 60 + rnd() * 34 + sin(i + k) * 28])
      path([...ridge, [1080, 550]], ['#8bbac6', '#6ca29f', '#639078'][k])
    }
    for (let i = 0; i < 5; i++) {
      const x = i * 244 - 116, y = 196 + rnd() * 95
      rect(x, y, 204, 270, '#df9b77')
      rect(x - 4, y, 212, 10, '#fff2d7')
      for (let j = 0; j < 4; j++) {
        rect(x, y + 25 + j * 42, 204, 32, '#ffedd5')
        for (let k = 0; k < 8; k++) rect(x + 8 + k * 24, y + 26 + j * 42, 18, 25, '#66899e')
      }
    }
    for (let i = 0; i < 320; i++) {
      const x = rnd() * 1080
      dot(x, 341 + rnd() * 200 + 41 * sin(x / 84), 15 + rnd() * 40, ['#55916b', '#74aa6e', '#9abd72', '#437763'][i % 4])
    }
  }
  panel(sky, '#92d6f6', landscape)
  panel(board, '#1d554d', () => {
    for (let i = 0; i < 600; i++) rect(rnd() * 1024, rnd() * 512, rnd() * 140, 4, '#b1d9b30a')
    const chalk = '#f3f1d6', lemon = '#ffe193'
    text('高等数学    /    定积分', 46, 80, 47, chalk)
    path([[45, 106], [458, 104]], lemon, 4)
    text('∫₀¹  x² dx   =   ⅓', 70, 231, 68, chalk, 500)
    text('面积  =  lim  Σ f (xᵢ) Δx', 52, 344, 39, lemon, 500)
    text('思考    试用分割求和法验证', 58, 445, 29, chalk)
    path([[574, 387], [947, 387], [931, 377], [947, 387], [931, 397]], chalk, 4)
    path([[628, 425], [628, 94], [618, 110], [628, 94], [638, 110]], chalk, 4)
    const curve = x => [628 + x, 387 - 0.0036 * x * x]
    for (let i = 0; i < 11; i++) path([curve(i * 20), [628 + i * 20, 387]], '#84d5bb', 9)
    path(Array.from({ length: 56 }, (_, i) => curve(5 * i)), lemon, 5)
    text('y = x²', 730, 141, 36, lemon)
    text('0', 593, 422, 28, chalk)
    text('1', 820, 425, 28, chalk)
    text('x', 947, 422, 28, chalk)
  })
  panel(mural, '#f5e9ca', () => {
    dot(590, 146, 96, '#ff9e52')
    path([[0, 324], [427, 188], [505, 232], [703, 120], [790, 213], [790, 400], [0, 400]], '#6aafa4')
    path([[0, 244], [228, 323], [570, 220], [792, 297], [792, 410], [0, 410]], '#286373')
    text('64 号楼', 49, 144, 97, '#243d57', 900)
    text('FUZHOU UNIVERSITY    /    DORM', 52, 197, 22, '#ba5930')
    for (let x = 450; x <= 720; x += 34) path([[x, 295], [x + 16, 250 - 21 * sin(x)], [x + 29, 295]], '#24485a')
  })
  panel(library, '#235154', () => {
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      path([[384 + s * 8, 173 - i * 17], [384 + s * 86, 149 - i * 17], [384 + s * 132, 149 - i * 17]], '#f8cb7c', 8)
    }
    text('福州大学图书馆', 122, 267, 75, '#ffedc1')
    text('F U Z H O U     U N I V E R S I T Y     L I B R A R Y', 133, 323, 21, '#d4b982')
  })
  panel(news, '#bd885b', () => {
    text('校园公告栏', 35, 64, 38, '#fffce8')
    for (let i = 0; i < 4; i++) {
      const x = 32 + (i % 2) * 228, y = 87 + Math.floor(i / 2) * 144
      rect(x, y, 203, 122, ['#fffbe5', '#ffdfad', '#d8edfb', '#faedba'][i])
      dot(x + 105, y + 6, 5, '#a04222')
      text(['社团招新', '校园跑', '本周课表', '学习交流'][i], x + 16, y + 40, 22, '#315364')
      for (let j = 0; j < 4; j++) rect(x + 16, y + 54 + j * 13, 93 + rnd() * 80, 5, '#b5a181')
    }
  })
  for (let i = 0; i < 4; i++) panel(menu(i), ['#a73b2b', '#23645e', '#d27c2b', '#366179'][i], () => {
    text('0' + (i + 1) + '   ' + ['闽味小炒', '鲜汤面馆', '现蒸点心', '轻食沙拉'][i], 22, 83, 44, '#fff4d4')
    text(['荔枝肉   ¥ 9', '鱼丸面   ¥ 8', '烧卖   ¥ 5', '果蔬碗   ¥ 7'][i], 33, 148, 34, '#ffe091')
    dot(419, 95, 81, '#fff8df')
    dot(419, 95, 69, '#e8bb81')
    for (let j = 0; j < 74; j++) {
      const a = rnd() * PI * 2, r = Math.sqrt(rnd()) * 55
      dot(419 + r * cos(a), 95 + r * sin(a), rnd() * 11 + 5, ['#548c44', '#fff3c4', '#df6939', ['#b64629', '#ffdeb0', '#f4d3a6', '#8cc047'][i]][Math.min(3, j % 7)])
    }
  })
  panel(motto, '#943c32', () => text('明 德 至 诚     博 学 远 志', 76, 106, 76, '#ffe6a4'))
  panel(exitSign, '#18865d', () => text('←    出 口    EXIT', 48, 103, 57, '#f7fff0'))
  panel(display, '#123354', () => {
    for (let i = 0; i < 11; i++) rect(25 + rnd() * 80, 7 + 14 * i, 50 + rnd() * 144, 6, i % 2 ? '#e49f69' : '#61d8b1')
    text('FZU', 315, 99, 64, '#ebf7ff')
  })
  paintVisitorSigns({ctx,panel,rect,dot,path,text})
  return ctx
}

export function geometry(id, ctx, faces) {
  const data = [], indices = []
  const index = rooms.indexOf(id), added = index >= 4
  const floor = added ? floorRect(index-4) : floorMap(index), size = floor[2]
  ctx.save()
  ctx.translate(floor[0], floor[1])
  ctx.beginPath()
  ctx.rect(0, 0, size, size)
  ctx.clip()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, size, size)
  ctx.translate(size/2, size/2)
  ctx.scale(size / 14, -size / 16)
  let X = 0, Y = 0, c = 1, s = 0
  function frame(x = 0, y = 0, angle = 0) {
    X = x; Y = y; c = cos(angle); s = sin(angle)
  }
  function shadow(x, y, w, d, opacity = .36) {
    ctx.save()
    ctx.translate(X + x*c - y*s, Y + x*s + y*c)
    ctx.transform(c, s, -s, c, 0, 0)
    ctx.scale(w * .83, d * .83)
    const g = ctx.createRadialGradient(0, 0, .1, 0, 0, 1)
    g.addColorStop(0, 'rgba(42,28,23,' + opacity + ')')
    g.addColorStop(1, 'rgba(42,28,23,0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  function vertex(x, y, z, nx, ny, nz, rgb, mat, u, v) {
    data.push(X + c*x - s*y, Y + s*x + c*y, z, c*nx - s*ny, s*nx + c*ny, nz,
      (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, mat, u, v)
  }
  // The first span runs to the right of a sign, the second runs upwards.
  function face(x, y, z, a, b, rgb, mat = 0, tex) {
    const first = data.length / 12
    faces?.push(first)
    const nx = a[1]*b[2] - a[2]*b[1], ny = a[2]*b[0] - a[0]*b[2], nz = a[0]*b[1] - a[1]*b[0]
    const length = Math.hypot(nx, ny, nz)
    for (let i = 0; i < 4; i++) {
      const u = (i & 1) - .5, v = (i >> 1) - .5
      vertex(x + a[0]*u + b[0]*v, y + a[1]*u + b[1]*v, z + a[2]*u + b[2]*v,
        nx/length, ny/length, nz/length, rgb, mat,
        tex ? (tex[0] + tex[2]*.5 + u*(tex[2]-5))/SIZE : 0,
        tex ? (tex[1] + tex[3]*.5 - v*(tex[3]-5))/SIZE : 0)
    }
    indices.push(first, first+1, first+2, first+1, first+3, first+2)
  }
  function sign(x, y, z, w, h, tex, kind = 4) {
    face(x, y, z, [w, 0, 0], [0, 0, h], 0xffffff, kind, tex)
  }
  function box(x, y, z, w, d, h, rgb, mat = 0) {
    const W = [w,0,0], D = [0,d,0], H = [0,0,h]
    face(x, y, z+h/2, W, D, rgb, mat)
    face(x, y, z-h/2, D, W, rgb, mat)
    face(x+w/2, y, z, D, H, rgb, mat)
    face(x-w/2, y, z, H, D, rgb, mat)
    face(x, y+d/2, z, H, W, rgb, mat)
    face(x, y-d/2, z, W, H, rgb, mat)
  }
  function pot(x, y, z, r, top, h, color, n = 12) {
    const first = data.length / 12
    for (let i = 0; i < n; i++) {
      const a = i * PI*2 / n, dx = cos(a), dy = sin(a)
      vertex(x+r*dx, y+r*dy, z, dx, dy, (r-top)/h, color, 0, 0, 0)
      vertex(x+top*dx, y+top*dy, z+h, dx, dy, (r-top)/h, color, 0, 0, 0)
      vertex(x+top*dx, y+top*dy, z+h, 0, 0, 1, color, 0, 0, 0)
      const a0 = first+i*3, b0 = first+(i+1)%n*3
      indices.push(a0, b0, a0+1, a0+1, b0, b0+1)
      if (i > 0 && i < n-1) indices.push(first+2, a0+2, b0+2)
    }
  }
  function plant(x, y, scale = 1) {
    shadow(x, y, 1.15*scale, 1.15*scale)
    pot(x, y, 0, .22*scale, .32*scale, .52*scale, 0xc87044)
    pot(x, y, .46*scale, .35*scale, .35*scale, .08*scale, 0xf3d5a2)
    pot(x, y, .53*scale, .31*scale, .31*scale, .02*scale, 0x684132)
    for (let i = 0; i < 16; i++) {
      const a = i*2.4, r = scale * (.19 + i%4 * .088)
      const dx = r*cos(a), dy = r*sin(a), h = scale*(1.55 - i%4*.23)
      face(x + dx/2, y + dy/2, .54*scale + h/2,
        [-sin(a)*.16*scale, cos(a)*.16*scale, 0], [dx, dy, h],
        [0x4f9560, 0x32806a, 0x95b848, 0x60a24a][i%4])
    }
  }
  function books(x, y, z, count, seed) {
    for (let i = 0; i < count; i++) {
      const h = .245 + ((i*7+seed)%9) * .012, x0 = x + i*.079
      box(x0, y, z + h/2, .075, .206, h, colors[(i*5+seed+Math.floor(i/3)+Math.floor(i*i*.29+seed*i*.35))%8])
      // Paper spine labels only need a front face. This keeps even the dense
      // reading-room shelves below the 16-bit primitive restart index.
      if (i%3) face(x0,y-.1085,z+.058,[.059,0,0],[0,0,.021],white)
    }
  }
  function desk(x, y, w, d, color = oak, h = .79) {
    shadow(x, y, w+.3, d+.6)
    box(x, y, h-.04, w, d, .08, color, 1)
    box(x, y, h-.14, w-.14, d-.18, .12, metal)
    for (const i of [-1,1]) for (const j of [-1,1]) {
      const a=x+i*(w/2-.09), b=y+j*(d/2-.09)
      box(a, b, (h-.08)/2, .064, .064, h-.08, metal)
      shadow(a, b, .25, .25)
    }
  }
  function chair(x,y,color) {
    shadow(x, y, .8, .8)
    box(x, y, .47, .53, .49, .075, color)
    for (const i of [-1,1]) {
      box(x+i*.206, y+.177, .22, .043, .043, .44, metal)
      box(x+i*.206, y-.186, .45, .043, .043, .9, metal)
    }
    box(x, y-.218, .84, .535, .06, .28, color)
    box(x, y-.25, .91, .23, .012, .023, metal)
  }
  function lamp(x,y,z,color) {
    pot(x, y, z, .13, .114, .035, metal)
    pot(x, y, z, .017, .017, .41, 0xcda253)
    pot(x, y, z+.37, .205, .11, .175, color)
    box(x,y,z+.369,.245,.245,.016,0xffe7a6,5)
  }
  function monitor(x,y,z) {
    box(x, y, z+.018, .31, .22, .036, metal)
    box(x, y, z+.14, .07, .08, .28, metal)
    box(x, y, z+.34, .79, .06, .436, 0x182234)
    sign(x, y-.032, z+.34, .733, .37, display)
    box(x,y-.26,z+.017,.435,.135,.034,0x38445b)
    for (let i = 0; i < 3; i++) box(x, y-.3+i*.04, z+.035, .395,.024,.009,0x667582)
  }

  const warm = id === 'tea' || id === 'study' || id === 'dorm' || id === 'stacks'
  const trim = { class: 0x618b88, food: 0xc76139, dorm: 0x6596a1, study: 0x486f66, stacks:0x2c6a54, foyer:0xb78d52, gallery:0x223d49,tea:0x1d6758,mart:0x21496c }[id]
  face(0,0,0,[14,0,0],[0,16,0], warm ? 0xe7b983 : id==='gallery' ? 0xabbbc2 : 0xe6e1d6, warm ? 6 : 2, floor)
  face(0,0,4.4,[0,16,0],[14,0,0],0xfff7e8,7)
  for (let i=0; i<4; i++) {
    frame(0,0,i*PI/2)
    const y = i%2 ? 7 : 8, w = i%2 ? 16 : 14
    box(0,y+.05,2.2,w,.1,4.4,id==='gallery'?0x385567:0xfff2d9)
    box(0,y-.016,.55,w,.032,1.1,warm ? 0xb77247 : 0xbfd5d0, warm ? 1 : 0)
    box(0,y-.035,1.11,w,.07,.08,trim)
    box(0,y-.035,.08,w,.07,.16,metal)
    box(0,y-.075,4.28,w,.15,.24,white)
    if (i%2) {
      for (const x of [-5.65,-1.88,1.88,5.65]) {
        box(x,6.934,2.53,3.47,.119,2.47,0x4a626a)
        sign(x,6.868,2.53,3.32,2.3,sky,3)
        for (const j of [-1,1]) box(x+j*.55,6.817,2.53,.058,.11,2.36,white)
        box(x,6.804,3.21,3.37,.10,.058,white)
        box(x,6.82,1.28,3.61,.36,.09,white)
        box(x,6.82,3.78,3.6,.32,.16,trim)
        // Shallow blind slats catch the sun and give each window a real reveal.
        for(let j=0;j<3;j++)box(x,6.746,3.627-j*.093,3.388,.162,.024,warm?oak:white)
        for(const d of [-1,1])box(x+1.189*d,6.7,3.527,.019,.023,.372,metal)
      }
    }
  }
  frame(0,0,PI)
  box(0,7.89,1.45,2.9,.22,2.9,metal)
  for (const x of [-.68,.68]) {
    box(x,7.756,1.4,1.33,.086,2.77,oak,1)
    box(x,7.704,1.87,.93,.044,1.23,0x6b8a98)
    box(x*.34,7.607,1.26,.046,.115,.55,0xf9d26c)
    sign(x*5.96,7.95,2.26,2.2,1.65,news)
  }
  sign(0,7.76,3.25,1.32,.39,exitSign)
  frame()
  if(!added) for (const y of [-5.3,-1.7,1.9,5.5]) {
    box(0,y,4.31,14,.21,.18,white)
    for (const x of [-4.4,0,4.4]) {
      box(x,y,4.134,2.18,.44,.135,0x80969c)
      box(x,y,4.051,2.08,.387,.056,0xfff9db,5)
      box(x,y,4.019,.035,.387,.018,white)
    }
  }

  if (added) {
    buildVisitorFloor(id,{frame,box,sign,face,pot,plant,shadow,desk,books,chair,lamp,monitor,oak,walnut,white})
  } else if (id === 'class') {
    box(0,7.82,2.08,8.8,.22,2.56,metal)
    box(0,7.69,2.08,8.61,.055,2.4,0x23594e)
    sign(0,7.654,2.08,5.77,2.34,board)
    for (const i of [-1,1]) {
      box(i*2.93,7.637,2.08,.049,.08,2.46,0x91a8ac)
      sign(i*5.63,7.92,2.18,1.79,1.42,news)
      plant(i*5.31,6.64,.91)
    }
    sign(0,7.81,3.793,5.03,.66,motto)
    box(0,7.53,.89,8.83,.39,.093,white)
    box(-1.16,7.48,.986,.32,.17,.104,0xf1b259)
    shadow(0,6.64,3,1.68)
    box(0,6.69,.55,2.31,.96,1.1,oak,1)
    box(0,6.18,.545,2.11,.086,.86,walnut,1)
    box(0,6.66,1.14,2.58,1.22,.124,0x834733,1)
    for (let i=-8;i<=8;i++) box(i*.117,6.102,.556,.049,.055,.754,oak,1)
    pot(.63,6.65,1.201,.055,.055,.235,0xbb6052)
    monitor(-.578,6.68,1.201)
    for(const d of [-1,1]){
      box(3.52*d,7.485,3.54,1.631,.317,.095,metal)
      box(3.52*d,7.404,3.477,1.487,.153,.035,0xfffeda,5)
      for(let j=0;j<3;j++)box(d*(4.896+.106*j),7.481,.962,.088,.021,.063,j?white:oak)
    }
    // Projector and ceiling mount sit above the orbit camera.
    box(0,.637,4.107,.113,.119,.521,metal)
    box(0,.637,3.801,.826,.601,.192,0xe6eaea)
    box(-.197,.948,3.796,.202,.06,.166,metal)
    box(-.197,.984,3.796,.127,.018,.103,0xbbe9ff,5)
    for(let i=0;i<5;i++)box(-.285+.052*i,.327,3.806,.023,.052,.106,metal)
    for (const side of [-1,1]) for (let row=0;row<5;row++) {
      const x = side*4.46, y = row*1.72-1.89
      desk(x,y,3.94,.73)
      for (let i=-1;i<=1;i++) {
        chair(x+i*1.25,y-.628,0x6e9895)
        if ((i+row+side)%3) {
          box(x+i*1.25,y,.82,.43,.305,.06,colors[(row+3+i)%8])
          box(x+i*1.25,y,.855,.405,.29,.014,white)
        }
      }
    }
  } else if (id === 'food') {
    // Both canteens share geometry. The atlas strip switches with the active site.
    for(const s of [-1,1]){
      box(s*1.315,.171,3.965,.027,.028,.827,metal)
      box(s*4.487,5.839,1.337,.367,.186,.437,metal)
      box(s*4.487,5.727,1.363,.299,.053,.245,0x75d2b4,5)
    }
    box(0,.171,3.462,3.225,.213,.657,0x344853)
    box(0,.171,3.148,3.121,.22,.029,0xffedbf,5)
    sign(0,.048,3.464,3.094,.52,shopStrip(0),10)
    frame(0,.171,PI)
    sign(0,-.129,3.464,3.094,.52,shopStrip(0),10)
    frame()
    for (let i=0;i<4;i++) {
      const x = (i-1.5)*3.32, col = [0xbc5037,0x2b756d,0xe49636,0x466e88][i]
      box(x,7.83,1.8,3.32,.26,3.6,0x678083)
      box(x,7.43,1.12,3.29,.61,.38,metal)
      box(x,7.47,1.99,3.29,.44,.086,white)
      for (let k=-3;k<=3;k++) {
        pot(x+k*.405,7.43,2.05,.117,.159,.23,k%2 ? 0xfff2ce : 0xbc5037)
        box(x+k*.441,6.35,2.785,.421,.68,.27,k%2 ? 0xffe5ad : col)
      }
      box(x,6.57,3.48,3.31,1.16,1.14,col)
      sign(x,5.981,3.48,3.225,1.08,menu(i))
      box(x,6.43,2.615,3.31,.14,.052,0xfff3bf,5)
      for (const j of [-1,1]) box(x+j*1.599,6.46,1.88,.09,.127,1.81,white)
      box(x,6.61,.53,3.31,1.15,1.06,col)
      box(x,6.55,1.041,3.318,1.4,.127,0xf9edcc)
      box(x,6.12,1.56,3.32,.065,.064,metal)
      shadow(x,6.61,3.74,1.82)
      for (let j=0;j<4;j++) {
        const a=x+j*.71-1.065
        box(a,6.56,1.16,.661,.62,.117,metal)
        box(a,6.56,1.228,.585,.53,.029,0xf4bd75)
        for (let k=0;k<9;k++) pot(a+(k%3-1)*.17,6.56+(Math.floor(k/3)-1)*.169,
          1.24,.094,.064,.066+(k%4)*.023,[0xd7532c,0x79a541,0xfcca5c,0xfff3dd][(i+j+k%2)%4],7)
      }
    }
    for (const side of [-1,1]) for (let row=0;row<3;row++) {
      const x=side*4.46, y=row*2.86-1.73
      desk(x,y,3.11,1.1,0xf6dfb4)
      for (const j of [-1,1]) {
        desk(x,y+j*.896,2.91,.434,j===side ? 0xe57848 : 0x5b9d91,.476)
        pot(x+j*.719,y,.79,.17,.237,.084,white)
        pot(x+j*.719,y,.874,.158,.123,.087,0xf2a343)
      }
      box(x,y,.936,.197,.198,.298,0x357d83)
      box(x,y,1.109,.106,.123,.108,white)
      pot(x+.346,y,.791,.087,.087,.186,0x86472d)
      for(let k=0;k<4;k++)box(x+.289+k*.034,y,.997,.015,.016,.349,walnut,1)
      for(const u of [-1,1])box(x+u*1.246,y,.82,.321,.458,.049,0x4e9696)
    }
  } else if (id === 'study') {
    function shelves(x,y,w) {
      box(x,y,1.53,w,.13,3.06,walnut,1)
      shadow(x,y-.25,w+.3,1.32)
      for (const j of [-1,1]) box(x+j*(w/2-.046),y-.203,1.52,.092,.53,3.04,oak,1)
      for (let i=0;i<=7;i++) {
        box(x,y-.21,.089+i*.418,w,.555,.071,oak,1)
        if (i<7) books(x-w*.5+.16,y-.285,.126+i*.418,Math.floor((w-.29)/.079)-i%4,i+Math.round(x+12))
      }
    }
    box(0,7.85,2.13,5.4,.256,4.25,walnut,1)
    for (let i=-20;i<=20;i++) box(i*.13,7.66,2.13,.052,.105,4.25,oak,1)
    // Leave enough space for a 16-bit depth buffer at the far end of the hall.
    box(0,7.54,2.453,4.82,.15,2.49,0xd1a459)
    sign(0,7.413,2.453,4.66,2.33,library)
    for (const side of [-1,1]) {
      for (const x of [3.58,5.55]) shelves(side*x,7.55,1.97)
      plant(side*2.12,6.63)
      // A stencil just in front of each end shelf. Invisible without a private quest.
      face(side*3.58,6.92,2.39,[1.58,0,0],[0,0,1.58],0xffffff,8)
    }
    box(4.59,6.91,3.54,2.924,.097,.746,0xd1a459)
    sign(4.59,6.831,3.54,2.841,.679,studyUp)
    desk(0,6.58,3.16,.98,walnut,1)
    books(-.423,6.671,1.006,11,2)
    for(const s of [-1,1]){
      box(s*1.846,1.321,4.093,.147,10.57,.207,walnut,1)
      box(s*1.846,1.321,3.978,.053,10.48,.033,0xffedbf,5)
      for(const y of [-1.433,2.746]){
        box(s*4.139,y,3.944,.042,.031,.748,metal)
        pot(s*4.139,y,3.283,.379,.151,.338,0x346b58,18)
        box(s*4.139,y,3.281,.49,.493,.039,0xffedbf,5)
      }
    }
    box(0,6.17,.482,3.04,.145,.915,oak,1)
    for (const j of [-1,1]) lamp(j*1.13,6.62,1,0x29785f)
    for (const side of [-1,1]) {
      frame(0,0,-side*PI/2)
      for (let i=0;i<4;i++) shelves((1.9-i*2.03)*side,6.52,2.024)
      for (const j of [-.76,3.42]) {
        const x = -j*side
        desk(x,4.118,3.67,1.094)
        for (const k of [-1,0,1]) {
          chair(x+k*1.137,3.197,0x467166)
          lamp(x+k*1.137,4.382,.79,0x28745d)
          box(x+k*1.137,3.91,.819,.52,.32,.058,walnut)
          box(x+k*1.137,3.91,.858,.5,.315,.021,white)
        }
      }
    }
  } else {
    box(0,7.82,2.34,5.32,.205,2.71,walnut,1)
    sign(0,7.706,2.34,5.15,2.55,mural)
    shadow(0,6.86,4,1.78)
    box(0,7.36,.641,3.968,.372,1.276,0x337784,11)
    // One dorm mesh, four colour schemes, no resource upload on a style change.
    face(0,1.227,.009,[3.797,0,0],[0,7.86,0],0xd3bfa3,13)
    for(const s of [-1,1]){
      face(1.739*s,1.227,.013,[.078,0,0],[0,7.654,0],0x467a77,11)
      face(0,1.227+s*3.785,.013,[3.483,0,0],[0,.083,0],0x467a77,11)
      for(let j=0;j<12;j++)face(1.628*s,-2.122+j*.615,.013,[.083,0,0],[0,.216,0],white)
      plant(3.085*s,-2.494,.706)
      box(s*2.553,7.624,2.54,.074,.078,2.834,0xffe1a5,5)
    }
    for (let i=-1;i<=1;i++) box(i*1.227,6.679,.386,1.199,1.001,.48,0x5ba0a0,12)
    for (const j of [-1,1]) {
      box(j*1.883,6.79,.532,.33,1.323,.927,0x337784,11)
      box(j*1.3,6.968,.887,.635,.247,.56,j>0 ? 0xe88550 : 0xf2c558,12)
      plant(j*2.788,6.81,1.15)
      sign(j*4.946,7.934,2.346,2.64,1.98,news)
      frame(0,0,-j*PI/2)
      for (const [i,center] of [-.923,3.366].entries()) {
        const x=-center*j, col=colors[i+(j+1)]
        shadow(x,4.489,3.315,2.629)
        box(x,4.49,1.913,2.73,1.574,.14,metal)
        box(x,4.49,2.085,2.653,1.507,.207,white)
        box(x-.287,4.49,2.244,2.055,1.465,.191,col,11)
        box(x+.641,4.49,2.34,.286,1.464,.049,0xf8e6c2,12)
        box(x-.045,4.49,1.817,1.811,.04,.033,0xffedba,5)
        for (let k=0;k<3;k++) box(x-.991+k*.166,4.49,2.343,.066,1.472,.012,white)
        box(x+.977,4.49,2.242,.491,1.128,.197,0xfbe8ca)
        for (const a of [-1,1]) for (const b of [-1,1]) {
          box(x+a*1.316,4.49+b*.744,1.324,.08,.08,2.648,metal)
          box(x+a*1.316,4.49,2.47+b*.14,.052,1.51,.056,metal)
        }
        for (const z of [2.414,2.604]) box(x-.301,3.74,z,2.03,.062,.068,metal)
        for (const a of [.738,1.306]) box(x+a,3.682,1.27,.073,.079,2.54,metal)
        for (let k=0;k<7;k++) box(x+1.019,3.684,.255+k*.298,.553,.089,.049,oak,1)
        desk(x-.15,4.55,2.294,.923)
        box(x-.273,4.504,.795,1.362,.756,.009,0x204562,11)
        monitor(x-.359,4.605,.801)
        // Mini succulent and ceramic cover on each desktop.
        pot(x+.138,4.53,.8,.067,.096,.142,j>0?white:0xf4bd76)
        pot(x+.138,4.53,.941,.088,.081,.009,0x6d422f)
        for(let k=0;k<9;k++){
          const a=k*2.4
          face(x+.138+cos(a)*.043,4.53+sin(a)*.043,1.016,
               [-sin(a)*.045,cos(a)*.045,0],[cos(a)*.079,sin(a)*.079,.107+k%3*.034],0x5a8657,14)
        }
        lamp(x-1.02,4.69,.79,col)
        chair(x-.332,3.413,col)
        box(x+.55,4.775,1.343,.654,.429,1.101,walnut,1)
        for (let k=0;k<3;k++) {
          box(x+.552,4.638,.83+k*.353,.683,.362,.039,oak,1)
          books(x+.296,4.447,.85+k*.353,7,k)
        }
        box(x,5.939,1.38,2.671,.835,2.76,oak,1)
      }
      frame()
    }
  }
  ctx.restore()
  return { data: new Float32Array(data), indices: (data.length/12<65536 ? new Uint16Array(indices) : new Uint32Array(indices)) }
}

// Shared by the offline indoor baker and the browser. Quantize to millimetres
// so trig rounding differences between JS engines do not invalidate an atlas.
export function meshKey30(data,indices){
  let hash=2166136261
  for(let i=0;i<data.length;i+=12){
    for(let j=0;j<3;j++)hash=Math.imul(hash^Math.round(data[i+j]*1000),16777619)
  }
  for(let i=0;i<indices.length;i++)hash=Math.imul(hash^indices[i],16777619)
  return hash>>>0
}

const vertex = `#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 paint;
layout(location=3) in vec2 tex;
layout(location=4) in vec2 aoUV30;
out vec2 roomUV30;
uniform mat4 vp;
out vec3 world;
out vec3 n;
out vec2 uv;
flat out vec4 surface;
void main(){
  world=pos;
  n=normal;
  uv=tex;
  roomUV30=aoUV30;
  surface=paint;
  gl_Position=vp*vec4(pos,1.);
}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D atlas;
uniform sampler2D roomMap30;
uniform bool hasRoom30;
in vec2 roomUV30;
uniform vec3 eye;
uniform float daylight, cloud, angle, quiet, shelf, pulse;
uniform vec2 lamps[8];
uniform int lampCount, decor, site;
uniform vec3 fabric;
in vec3 world;
in vec3 n;
in vec2 uv;
flat in vec4 surface;
out vec4 frag;
float noise(vec2 p) {
  highp uvec2 tile = uvec2(ivec2(floor(p*113.)));
  highp uint seed = (tile.x*283u+tile.y*887u+12659u) % 65521u;
  seed = (seed*seed+tile.x*43u+tile.y*31u) % 65521u;
  return float((seed*seed+131u*seed) % 65521u)/65521.;
}
float grout(vec2 p, float thickness) {
  vec2 w=max(fwidth(p),vec2(.0001));
  vec2 b=abs(fract(p+.5)-.5);
  return max(0.,1.-min((b.x-thickness)/w.x,(b.y-thickness)/w.y));
}
void main() {
  int m=int(surface.w);
  vec3 p=world, N=normalize(n), V=normalize(eye-p), albedo=surface.rgb;
  if (dot(N,V)<0.) N=-N;
  vec3 windowLight=mix(vec3(.16,.26,.43),vec3(1.06,1.05,1.03),daylight);
  windowLight *= vec3(1.) - vec3(.33,.26,.2)*cloud;
  if(m==9||m==10){
    vec2 at=uv;
    if(m==10 && site==1)at.x+=384./2048.;
    vec3 surfaceInk=texture(atlas,at).rgb;
    frag=vec4(surfaceInk*(1.09+.12*(1.-daylight))+vec3(.014,.017,.014),1.);
    return;
  }
  if(decor>0){
    if(m==11)albedo=fabric;
    if(m==12)albedo=mix(fabric,vec3(1.,.963,.887),.46);
    if(m==13)albedo=mix(fabric,vec3(.983,.946,.866),.76);
    if(m==14)albedo=mix(vec3(.33,.63,.24),fabric,.39);
  }
  if(m==13){
    vec2 weave=p.xy*vec2(132.,83.);
    albedo*=1.+.069*sin(weave.x)*sin(weave.y)/(1.+fwidth(weave.y));
  }
  if (m==8) {
    if(shelf*p.x<=0.)discard;
    vec2 pos=vec2(abs(p.x)-3.58,p.z-2.39-pulse*.055);
    float r=length(pos);
    float diamond=abs(pos.x)+abs(pos.y);
    if(r>.41 || (r>.285 && abs(r-.351)>.018))discard;
    vec3 badge=mix(vec3(.04,.35,.32),vec3(.12,.67,.53),1.-smoothstep(.0,.29,r));
    if(diamond<.151 || r>.248) badge=vec3(1.,.87,.44)+pulse*.09;
    frag=vec4(badge,1.);
    return;
  }
  if (m==3) {
    vec3 pane = texture(atlas,uv).rgb*windowLight;
    float reflection = pow(1.-abs(dot(N,V)),3.);
    vec3 lamp = vec3(1.,.81,.55)*(.034+.084*reflection)*(1.-daylight*.81);
    frag=vec4(pane+lamp,1.);
    return;
  }
  if (m==5) {
    vec3 glow=mix(albedo,vec3(1.,.894,.676),.55*(1.-daylight));
    if(quiet>.5 && p.z>3.9)glow*=vec3(.24,.28,.37);
    frag=vec4(glow,1.);
    return;
  }
  vec2 floorPos=p.xy+vec2(7.,8.);
  if (m==4) albedo=texture(atlas,uv).rgb;
  if (m==2 || m==6) {
    vec2 grid=floorPos*1.25;
    if(m==6) {
      grid=floorPos*vec2(3.5,.53);
      grid.y+=fract(floor(grid.x)*.361);
    }
    // The painted contact spots are the low-memory fallback. Keep them subtle
    // under a baked table, rather than multiplying two full contact shadows.
    vec3 brush=texture(atlas,uv).rgb;
    if(hasRoom30)brush=mix(vec3(1.),brush,.60);
    albedo*=brush*(.946+.074*noise(floor(grid)));
    albedo*=1.-.18*min(1.,grout(grid,.004));
  }
  if (m==7) albedo*=1.-.1*min(1.,grout(floorPos,.004));
  if (m==6 || m==1) {
    vec2 st=m==6 ? p.xy : vec2(p.z+p.y,p.x+p.y);
    float grain=st.x*123.+sin(st.y*4.+st.x*16.)*2.;
    albedo*=.989+.029*sin(grain)/(1.+fwidth(grain));
  }
  float side=min(7.-abs(p.x),8.-abs(p.y));
  float occlusion=1.-.13*exp(-5.*max(0.,side))-.19*exp(-6.*max(p.z,0.));
  if (m==2 || m==6) occlusion=1.-.23*exp(-4.*side);
  if(hasRoom30&&roomUV30.x>0.){
    float ao=textureLod(roomMap30,roomUV30,0.).r;
    bool floorSurface=m==2||m==6;
    occlusion=mix(1.,occlusion,floorSurface?.35:.57)*(1.-ao*(floorSurface?.72:.44));
  }
  vec3 L=normalize(vec3(angle,-.34,.93)), H=normalize(L+V);
  float diffuse=.12*max(0.,dot(N,L))+.078*N.z+.07*abs(N.x);
  float specular=.067*pow(max(dot(N,H),0.),27.);
  float spill=smoothstep(1.8,6.7,abs(p.x))*.066;
  vec3 light=mix(vec3(.807,.713,.61),vec3(.872,.89,.913),daylight)+diffuse;
  // Ceiling fixtures are aligned with the real 4.4 x 3.6 m grid.
  vec2 delta=vec2(p.x,p.y-.1);
  vec2 lights=clamp(round(delta/vec2(4.4,3.6)),vec2(-1.,-1.5),vec2(1.,1.5));
  lights.y=clamp(floor(delta.y/3.6)+.5,-1.5,1.5);
  vec3 fixture=vec3(lights*vec2(4.4,3.6),4.02);
  vec3 gap=fixture-vec3(delta,p.z);
  vec3 spot = vec3(1.,.834,.557) * (1.-daylight*.68);
  light+=spot*(.087+ .19*max(0.,dot(N,normalize(gap))))/(1.+.16*dot(gap,gap));
  light*=1.-vec3(.066,.05,.031)*cloud*daylight;
  // Indirect light from the window returns and the illuminated counter soffit.
  light+=vec3(.064,.095,.121)*daylight*(1.-cloud*.58)*smoothstep(3.18,6.3,abs(p.x))*max(0.,N.x*sign(p.x));
  vec3 soffit=vec3(max(0.,abs(p.x)-2.28),p.y-6.027,p.z-2.967);
  light+=vec3(.127,.084,.035)*(1.-daylight*.56)/(1.+.51*dot(soffit,soffit));
  if (m==2 || m==6) {
    float sweep = p.y-.425*angle*p.x;
    float beam=abs(fract(sweep/3.76)-.5);
    float stripe=abs(fract(sweep/1.2533)-.5);
    float sun=smoothstep(1.66,5.74,abs(p.x))*(1.-smoothstep(.4,.49,beam))*smoothstep(.01,.068,stripe);
    light+=vec3(.235,.206,.14)*sun*daylight*(1.-cloud*.91);
    // Project reflected ceiling lights onto the polished floor, without an extra render pass.
    vec2 bounce=delta-V.xy*4.02/max(.04,V.z);
    vec2 segment=abs(mod(bounce+vec2(2.2,0.),vec2(4.4,3.6))-vec2(2.2,1.8));
    float reflection=1.-smoothstep(.0,.57,length(max(vec2(0.),segment-vec2(.82,.115))));
    reflection*=(1.-smoothstep(5.7,6.7,abs(bounce.x)))*(1.-smoothstep(6.,7.1,abs(bounce.y)));
    specular+=reflection*(m==6?.043:.088);
    light*=1.-.087*smoothstep(6.15,7.,abs(p.x));

  }
  if(quiet>.5){
    // Four loft desks under the beds. The display and task lamp remain on.
    float localY=p.y-(p.y>1.22?3.366:-.923);
    vec3 desk=vec3(abs(p.x)-4.5,localY*sign(p.x),p.z-1.16);
    vec3 bulb=desk-vec3(.19,1.02,0.);
    vec3 screen=desk-vec3(.06,.36,-.03);
    light=vec3(.22,.28,.39)+vec3(.93,.68,.30)/(1.+6.*dot(bulb,bulb))
            +vec3(.38,.58,.79)/(1.+9.*dot(screen,screen));
    specular*=.14;
  }
  if(shelf*p.x>0.){
    vec3 gapBook=vec3(abs(p.x)-3.58,p.y-6.92,p.z-2.39);
    light+=vec3(.94,.78,.32)*(.98+.23*pulse)/(1.+3.*dot(gapBook,gapBook));
  }
  for(int i=0;i<lampCount;i++){
    vec3 task=vec3(p.xy-lamps[i],p.z-1.18);
    light+=vec3(1.4,1.,.46)/(1.+9.*dot(task,task));
  }
  vec3 rgb=albedo*light*occlusion+vec3(specular+spill*daylight);
  frag=vec4(mix(rgb,vec3(1.,.97,.89),min(.055,length(eye-world)*.0025)),1.);
}`

export function createRooms(gl) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  const location = key => gl.getUniformLocation(program,key)
  const decor=location('decor'),fabric=location('fabric'),site=location('site')
  const palettes=[[.17,.45,.49],[.18,.51,.72],[.16,.45,.304],[.845,.392,.489]]
  const matrix=location('vp'), camera=location('eye'), light=location('daylight')
  const cover=location('cloud'), solar=location('angle')
  const quiet=location('quiet'),shelf=location('shelf'),pulse=location('pulse')
  const lamps=location('lamps[0]'),count=location('lampCount'),positions=new Float32Array(16)
  const meshes = new Map()
  const ctx = paintAtlas()
  const oldVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING)
  const oldBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING)
  for (const id of rooms) {
    const {data,indices} = geometry(id,ctx)
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    const vertices=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    for (const [i,size,offset] of [[0,3,0],[1,3,12],[2,4,24],[3,2,40]]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,48,offset)
    }
    meshes.set(id,{vao,vertices,key:meshKey30(data,indices),uvBytes:data.length/3,count:indices.length,kind:indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT})
  }
  gl.bindVertexArray(oldVAO)
  gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer)
  const atlas = gl.createTexture()
  const oldTexture = gl.getParameter(gl.TEXTURE_BINDING_2D)
  const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.bindTexture(gl.TEXTURE_2D,atlas)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,ctx.canvas)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.bindTexture(gl.TEXTURE_2D,oldTexture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip)
  ctx.canvas.width = 1

  const clearColor = new Float32Array([.86,.9,.97,1])
  const clearDepth = new Float32Array([1])
  // A single room is resident. Fetch lazily, preserving the existing atlas
  // on slow links, unsupported decoders, corrupt files or an exhausted GPU.
  let slot=null
  const enabled=location('hasRoom30'),sampler=location('roomMap30')
  function discard(entry){
    if(entry.buffer){
      const old=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
      const oldBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
      gl.bindVertexArray(entry.mesh.vao)
      gl.disableVertexAttribArray(4)
      // Remove the VAO's retained pointer before deleting its UV buffer.
      gl.bindBuffer(gl.ARRAY_BUFFER,entry.mesh.vertices)
      gl.vertexAttribPointer(4,2,gl.FLOAT,false,48,0)
      gl.bindVertexArray(old)
      gl.bindBuffer(gl.ARRAY_BUFFER,oldBuffer)
      gl.deleteBuffer(entry.buffer)
    }
    if(entry.texture)gl.deleteTexture(entry.texture)
    entry.texture=entry.buffer=null
  }
  function release(){
    if(!slot)return
    slot.controller.abort()
    discard(slot)
    slot=null
  }
  async function acquire(entry){
    const {controller,id,mesh}=entry
    const timeout=setTimeout(()=>controller.abort(),12000)
    try{
      const r=await fetchResource('./rooms30/'+id+'.bin',{signal:controller.signal})
      if(!r.ok||!r.body)throw Error('室内光照不可用')
      const source=r.body.pipeThrough(new DecompressionStream('gzip'))
      const bytes=await new Response(source).arrayBuffer()
      if(slot!==entry||controller.signal.aborted)return
      if(bytes.byteLength!==4+mesh.uvBytes+1024*1024||new DataView(bytes).getUint32(0,true)!==mesh.key)
        throw Error('室内网格已更新')
      const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
      const texture=gl.getParameter(gl.TEXTURE_BINDING_2D),flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL)
      try{
        entry.texture=gl.createTexture()
        entry.buffer=gl.createBuffer()
        if(!entry.texture||!entry.buffer)throw Error('显存不足')
        gl.bindTexture(gl.TEXTURE_2D,entry.texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(bytes,4+mesh.uvBytes))
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
        gl.bindVertexArray(mesh.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,entry.buffer)
        gl.bufferData(gl.ARRAY_BUFFER,new Uint16Array(bytes,4,mesh.uvBytes/2),gl.STATIC_DRAW)
        gl.enableVertexAttribArray(4)
        gl.vertexAttribPointer(4,2,gl.UNSIGNED_SHORT,true,4,0)
        if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('室内光照纹理不可用')
      }finally{
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
        gl.bindTexture(gl.TEXTURE_2D,texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip)
      }
    }catch{
      // A failed request is not retried every frame. Re-entry or toggling can retry.
      if(entry===slot)discard(entry)
    }finally{clearTimeout(timeout)}
  }
  function draw(id,vp,eye,hour=12,options={}) {
    const mesh = meshes.get(id)
    if (!mesh) throw Error('未知室内场景')
    if(!options.bake30||slot?.id!==id)release()
    if(options.bake30&&!slot){
      slot={id,mesh,controller:new AbortController()}
      acquire(slot)
    }
    if(slot?.texture){
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,slot.texture)
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.SCISSOR_TEST)
    gl.clearBufferfv(gl.COLOR,0,clearColor)
    gl.clearBufferfv(gl.DEPTH,0,clearDepth)
    gl.bindTexture(gl.TEXTURE_2D,atlas)
    gl.useProgram(program)
    gl.uniform1i(enabled,slot?.texture?1:0)
    gl.uniform1i(sampler,slot?.texture?1:0)
    gl.bindVertexArray(mesh.vao)
    gl.uniformMatrix4fv(matrix,false,vp)
    gl.uniform3fv(camera,eye)
    const style=id==='dorm'&&Number.isInteger(options.decor)&&options.decor>0&&options.decor<4?options.decor:0
    gl.uniform1i(decor,style)
    gl.uniform3fv(fabric,palettes[style])
    gl.uniform1i(site,options.site==='rose'?1:0)
    gl.uniform1f(light,options.daylight ?? Math.max(0,Math.min(1,.46-cos(hour*PI/12)*1.84)))
    gl.uniform1f(cover,options.weather==='rain'?1:options.weather==='cloudy'?.58:0)
    gl.uniform1f(solar,cos((hour-6)*PI/12))
    gl.uniform1f(quiet,id==='dorm'&&(hour>=23||hour<6)?1:0)
    gl.uniform1f(shelf,id==='study'?(options.shelf||0):0)
    gl.uniform1f(pulse,sin((options.time||0)*3))
    const n=id==='study'?Math.min(8,options.lamps?.length||0):0
    gl.uniform1i(count,n)
    for(let i=0;i<n;i++){
      positions[i*2]=Math.sign(options.lamps[i].x)*4.382
      positions[i*2+1]=options.lamps[i].y
    }
    if(n)gl.uniform2fv(lamps,positions)
    gl.drawElements(gl.TRIANGLES,mesh.count,mesh.kind,0)
    // The avatar pass needs the intact room depth and LEQUAL.
    gl.bindVertexArray(null)
    gl.bindTexture(gl.TEXTURE_2D,null)
    if(slot?.texture){
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,null)
      gl.activeTexture(gl.TEXTURE0)
    }
    gl.useProgram(null)
    return !!slot?.texture
  }
  draw.release30=release
  return draw
}
