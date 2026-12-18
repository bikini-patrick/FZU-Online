import { randomUUID } from 'node:crypto'

// 只中转同房间、双方已加入的音频协商。白名单重建，避免转发来源、任意附加字段或媒体数据。
function payload(m) {
  if (m.description && !m.candidate) {
    const { type, sdp } = m.description
    if (!['offer', 'answer'].includes(type) || typeof sdp !== 'string' || sdp.length > 15000) return
    const media = sdp.split(/\r\n|\r|\n/).filter(line => line.startsWith('m='))
    if (media.length === 1 && media[0].startsWith('m=audio ')) return { description: { type, sdp } }
  } else if (m.candidate && !m.description) {
    const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = m.candidate
    if (typeof candidate !== 'string' || candidate.length > 1024 || !/^(?:candidate:[^\r\n]+)?$/.test(candidate)) return
    if (sdpMid != null && (typeof sdpMid !== 'string' || sdpMid.length > 64)) return
    if (sdpMLineIndex != null && sdpMLineIndex !== 0) return
    if (usernameFragment != null && (typeof usernameFragment !== 'string' || usernameFragment.length > 256)) return
    return { candidate: { candidate, sdpMid, sdpMLineIndex, usernameFragment } }
  }
}

// 名单变更不能像高频位置快照那样跳帧，否则旧通话可能残留。
function deliver(entry, body) {
  const s = entry.socket
  if (s?.readyState !== 1) return
  if (s.bufferedAmount >= 256 * 1024) return s.close(1013)
  s.send(JSON.stringify({ type: 'voice', ...body }))
}

const limit = 7, radius = 20
const player = e => e.game.players?.get(e.id)
const team = (e, now) => e.game.voiceTeam(e.id, now)

function distance(a, b) {
  if (a.game !== b.game || a.voice.channel !== b.voice.channel) return
  if (a.voice.channel === 'team') return a.voice.team === b.voice.team ? 0 : undefined
  const p = player(a), q = player(b)
  // Each indoor floor has its own inside id and reuses the same local coordinates.
  if (!p || !q || p.inside !== q.inside) return
  const metres = Math.hypot(p.x - q.x, p.y - q.y)
  if (metres <= radius) return metres
}

function roster(entry, force = false) {
  const { channel, links, joinSeq } = entry.voice
  function member(e, link, metres) {
    const { id, session, muted, joinSeq } = e.voice
    return { id, name: player(e)?.name, session, joinSeq, muted, link,
      distance: channel === 'nearby' ? metres : undefined }
  }
  const members = [member(entry, undefined, 0)]
  for (const { peer, link, metres } of links.values()) members.push(member(peer, link, metres))
  const snapshot = JSON.stringify(members)
  if (!force && entry.voice.snapshot === snapshot) return
  entry.voice.snapshot = snapshot
  deliver(entry, { action: 'roster', channel, joinSeq, members })
}

// Pair symmetrically, so neither WebRTC endpoint ever negotiates an unwanted
// stream. Preserve existing links within a small distance margin to avoid churn.
// New arrivals in a crowd get a first connection before filling spare slots.
function pair(active) {
  const edges = []
  const graph = new Map(active.map(e => [e, new Map()]))
  for (const [i,a] of active.entries()) {
    for (let j=i+1; j<active.length; j++) {
      const b = active[j], d = distance(a,b)
      if (d === undefined) continue
      const old = a.voice.links.get(b.id)
      const link = old?.peer === b && b.voice.links.get(a.id)?.link === old.link ? old.link : undefined
      edges.push({ a, b, link, metres: Math.round(d), rank: link ? d-2 : d })
    }
  }
  edges.sort((a,b) => a.rank-b.rank)
  for (const first of [true,false]) {
    for (const {a,b,link,metres} of edges) {
      const left = graph.get(a), right = graph.get(b)
      if (left.size >= limit || right.size >= limit || left.has(b.id)) continue
      if (first && left.size && right.size) continue
      const key = link ?? randomUUID()
      left.set(b.id, { peer:b, link:key, metres })
      right.set(a.id, { peer:a, link:key, metres })
    }
  }
  for (const [entry, links] of graph) {
    // Keep the UI and the serialized roster stable when two peers swap order.
    entry.voice.links = new Map([...links].sort(([a],[b]) => a < b ? -1 : 1))
    roster(entry)
  }
}

export function voiceRelay(sessions) {
  function refresh(now = Date.now()) {
    const active = []
    for (const e of sessions.values()) {
      if (!e.voice) continue
      if (e.socket?.readyState !== 1 || player(e)?.offline) {
        delete e.voice
        continue
      }
      if (e.voice.channel === 'team' && e.voice.team !== team(e,now)) {
        const { joinSeq, session } = e.voice
        delete e.voice
        deliver(e, { action:'error', fatal:true, joinSeq, session, message:'已离开小队，组队语音已关闭。' })
        continue
      }
      active.push(e)
    }
    if (active.length) pair(active)
  }

  function leave(entry, now = Date.now()) {
    delete entry.voice
    // A non-participating leader may also have just disbanded the team.
    refresh(now)
  }

  function receive(entry, m, now, bytes) {
    const v = entry.voice
    const seq = Number.isSafeInteger(m.joinSeq) && m.joinSeq>0 ? m.joinSeq : 0
    const error = (message, fatal = false) => deliver(entry, {
      action:'error', message, fatal, joinSeq: m.action === 'join' ? seq : v?.joinSeq
    })
    if (m.action === 'leave') {
      if (!v || (m.session && m.session !== v.session) || (seq && seq !== v.joinSeq)) return
      leave(entry,now)
      return deliver(entry, { action:'roster', channel:v.channel, joinSeq:v.joinSeq, members:[] })
    }
    let q = entry.voiceQuota
    if (!q || now >= q.until) q = entry.voiceQuota = { until: now + 5000, joins:0, opens:0, signals:0, bytes:0 }
    if (m.action === 'join') {
      if (v && seq < v.joinSeq) return
      if (v && seq === v.joinSeq && v.channel === (m.channel ?? 'nearby')) return roster(entry,true)
      if (v) leave(entry,now)
      if (++q.joins > 10) return error('语音操作过于频繁',true)
      const channel = m.channel ?? 'nearby'
      if (!['team','nearby'].includes(channel)) return error('请选择附近或组队语音。',true)
      const group = channel === 'team' ? team(entry,now) : undefined
      if (channel === 'team' && !group) return error('请先加入小队。',true)
      entry.voice = { id:entry.id, channel, team:group, session:randomUUID(), joinSeq:seq,
        muted:m.muted !== false, links:new Map() }
      return refresh(now)
    }
    if (!v || v.session !== m.session) return
    if (m.action === 'signal') {
      const edge = v.links.get(m.to), peer = edge?.peer
      if (!peer?.voice || peer.voice.session !== m.toSession || m.link !== edge.link) return
      // Check against the live game as well as the last roster (between ticks).
      // Retire the link now if a signal hit the boundary between two ticks.
      // Otherwise a rapid return could reuse a link whose only offer was lost.
      if (distance(entry,peer) === undefined || player(entry)?.offline || player(peer)?.offline ||
          (v.channel === 'team' && (v.team !== team(entry,now) || v.team !== team(peer,now)))) return refresh(now)
      if (++q.signals > 120 || (q.bytes += bytes) > 144 * 1024) return error('语音协商过于频繁')
      const data = payload(m)
      if (!data) return error('仅支持语音协商')
      return deliver(peer, { action:'signal', from:entry.id, session:v.session, toSession:peer.voice.session,
        link:edge.link, ...data })
    }
    if (m.action === 'mute' && typeof m.muted === 'boolean') {
      if (v.muted === m.muted) return
      // Always permit muting. Reject excessive push-to-talk opens by closing voice.
      if (!m.muted && ++q.opens > 24) {
        leave(entry,now)
        return error('语音操作过于频繁',true)
      }
      v.muted = m.muted
      roster(entry)
      for (const { peer } of v.links.values()) roster(peer)
    } else error('语音操作无效')
  }
  return { receive, leave, refresh }
}
