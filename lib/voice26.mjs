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

export function voiceRelay(sessions) {
  function roster(game, target) {
    const room = Array.from(sessions.values()).filter(e => e.game === game && e.socket)
    const members = room.flatMap(e => e.voice ? [e.voice] : [])
    const message = { action: 'roster', members }
    if (target) {
      if (members.length) deliver(target, message)
    } else for (const peer of room) deliver(peer, message)
  }

  function leave(entry) {
    if (!entry.voice) return
    delete entry.voice
    roster(entry.game)
  }

  function receive(entry, m, now, bytes) {
    const error = message => deliver(entry, { action: 'error', message })
    if (m.action === 'leave') return leave(entry)
    let quota = entry.voiceQuota
    if (!quota || now >= quota.until) quota = entry.voiceQuota = { until: now + 5000, controls: 0, signals: 0, bytes: 0 }
    if (m.action === 'signal') {
      if (++quota.signals > 120 || (quota.bytes += bytes) > 144 * 1024) return error('语音协商过于频繁')
      if (!entry.voice || entry.voice.session !== m.session) return error('请先加入房间语音')
      const peer = Array.from(sessions.values()).find(e => e.game === entry.game && e.id === m.to)
      if (!peer?.voice || peer === entry || peer.voice.session !== m.toSession) return error('对方不在本房间语音中')
      const data = payload(m)
      if (!data) return error('仅支持语音协商')
      return deliver(peer, { action: 'signal', from: entry.id, session: entry.voice.session, ...data })
    }
    if (++quota.controls > 16) return error('语音操作过于频繁')
    if (m.action === 'join') {
      if (entry.voice) return roster(entry.game, entry)
      entry.voice = { id: entry.id, muted: m.muted !== false, session: randomUUID() }
      if(Number.isSafeInteger(m.joinSeq)&&m.joinSeq>0)entry.voice.joinSeq=m.joinSeq
    } else if (m.action === 'mute' && entry.voice && m.session === entry.voice.session && typeof m.muted === 'boolean') {
      if (entry.voice.muted === m.muted) return
      entry.voice.muted = m.muted
    } else return error('语音操作无效')
    roster(entry.game)
  }
  return { receive, leave, sync: entry => roster(entry.game, entry) }
}
