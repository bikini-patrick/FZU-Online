'use strict'
const rows = window.community33
const $ = selector => document.querySelector(selector)
const types = [...new Set(rows.map(row => row.type))]
const drafts = new Map()
const input = $('input')
const note = $('#note')
const manual = $('#manual')
let category = '全部', current

// Plot the game's +Y north coordinates at a uniform scale. No map tiles or network.
function plot(place) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 384 216')
  svg.setAttribute('aria-hidden', 'true')
  const xs = rows.map(r => r.x), ys = rows.map(r => r.y)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const scale = Math.min(316 / (Math.max(...xs) - Math.min(...xs)), 148 / (Math.max(...ys) - Math.min(...ys)))
  function dot({x, y}, radius, fill, stroke) {
    const node = document.createElementNS(svg.namespaceURI, 'circle')
    for (const [key, value] of Object.entries({
      cx: 192 + (x - cx) * scale, cy: 96 - (y - cy) * scale, r: radius, fill, stroke
    })) node.setAttribute(key, value)
    svg.append(node)
  }
  for (const r of rows) dot(r, 3.5, '#538173', '#fff')
  dot(place, 14, '#ffc07666', '#be6230')
  dot(place, 6, '#bf4b13', '#fff')
  return svg
}

const position = row => row.x.toFixed(2) + ', ' + row.y.toFixed(2)
function card(row) {
  const article = $('#card').content.firstElementChild.cloneNode(true)
  const get = selector => article.querySelector(selector)
  article.dataset.type = row.type
  article.dataset.id = row.id
  get('h2').textContent = row.name
  get('.guide').textContent = row.guide
  get('.tag').textContent = row.type
  get('.open span').textContent = row.title
  get('.open').onclick = () => openTask(row)
  const image = get('img'), caption = get('.caption')
  image.onload = () => {
    image.hidden = false
    if (row.id === 'avenue') caption.textContent = '小白车终点 · 图书馆'
    else caption.hidden = true
  }
  image.onerror = () => {
    image.remove()
    get('.view').prepend(plot(row))
    caption.textContent = '集合点示意 · ' + position(row)
  }
  image.alt = (row.id === 'avenue' ? '小白车终点图书馆' : row.name) + ' · V3.3 Ultra 游戏画面'
  image.src = '../checks/comparison33/' + row.camera + '-V3.3-Ultra.png'
  $('#cards').append(article)
  return article
}
const cards = rows.map(card)
function filter() {
  const term = input.value.trim().toLowerCase()
  let count = 0
  rows.forEach((r, i) => {
    const text = [r.name, r.id, r.type, r.title, r.steps, r.guide, r.report, r.model].join(' ').toLowerCase()
    cards[i].hidden = (category !== '全部' && r.type !== category) || !text.includes(term)
    if (!cards[i].hidden) count++
  })
  for (const button of $('#filters').children) button.setAttribute('aria-pressed', button.textContent === category)
  $('#count').textContent = '共 ' + count + ' 项 · 点击问题查看步骤和导出反馈'
  $('#empty').hidden = count > 0
}
for (const type of ['全部', ...types]) {
  const button = document.createElement('button')
  button.textContent = type
  button.onclick = () => { category = type; filter() }
  $('#filters').append(button)
}
$('#total').textContent = rows.length
$('#types').textContent = types.length
input.oninput = filter
$('#reset').onclick = () => { category = '全部'; input.value = ''; filter(); input.focus() }
filter()

function clearStatus() {
  $('#status').textContent = ''
  manual.hidden = true
  manual.value = ''
}
function openTask(row) {
  current = row
  $('#place').textContent = row.name
  $('.meta').textContent = row.type + ' · 游戏集合点 (' + position(row) + ')'
  $('#subject').textContent = row.title
  $('#steps').textContent = row.steps
  $('#report').textContent = row.report
  $('#files').textContent = '模型　' + row.model + '\n导览　community/places/' + row.id + '.json'
  note.value = drafts.get(row.id) || ''
  clearStatus()
  $('#task').showModal()
  $('#task').scrollTop = 0
}
note.oninput = () => { drafts.set(current.id, note.value); clearStatus() }
$('#help').onclick = () => $('#how').showModal()
for (const button of document.querySelectorAll('.close')) button.onclick = () => button.closest('dialog').close()

function markdown() {
  const r = current
  // Indent free-form notes as a Markdown literal, including any embedded markup.
  const record = (note.value.trim() || '设备、资源包与时段：\n实际表现：\n预期表现或建议：')
    .split('\n').map(line => '    ' + line).join('\n')
  return [
    '# 福大 Online V3.3 · ' + r.name + ' · ' + r.type,
    '- 游戏集合点：' + r.id + ' (' + position(r) + ')\n- 模型：' + r.model + '\n- 导览：community/places/' + r.id + '.json',
    '## ' + r.title, r.steps, r.report, '## 试玩记录', record,
    '附图前请遮挡昵称、房间号和聊天内容。', ''
  ].join('\n\n')
}
$('#copy').onclick = async () => {
  const text = markdown(), row = current
  clearStatus()
  try {
    await navigator.clipboard.writeText(text)
    if (row === current && text === markdown()) $('#status').textContent = '任务与记录已复制。'
  } catch {
    if (row !== current || text !== markdown()) return
    $('#status').textContent = '浏览器未允许复制，请手动复制下方已选文字。'
    manual.value = text
    manual.hidden = false
    manual.focus()
    manual.select()
  }
}
$('#save').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([markdown()], {type:'text/markdown;charset=utf-8'}))
  link.download = 'FZU-V3.3-' + current.id + '.md'
  $('#task').append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  clearStatus()
  $('#status').textContent = '已请求保存 ' + link.download + '，请在浏览器下载记录中确认。'
}
