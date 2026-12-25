import { useEffect, useRef, useState } from 'react'

export default function GroupCall({ user }) {
  const [call, setCall] = useState(null)
  const [streams, setStreams] = useState({})
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const socket = useRef(null)
  const current = useRef(null)
  const media = useRef(null)
  const peers = useRef({})
  const waiting = useRef({})

  const update = (value) => { current.current = value; setCall(value) }

  function send(to, signal) {
    if (socket.current.readyState !== WebSocket.OPEN) return
    socket.current.send(JSON.stringify({ type: 'call', to, text: JSON.stringify(signal) }))
  }

  const others = () => current.current.members.filter((m) => m !== user.username)

  function drop(name) {
    peers.current[name]?.close()
    delete peers.current[name]
    setStreams((old) => {
      const next = { ...old }
      delete next[name]
      return next
    })
  }

  function end(tell = true) {
    if (current.current && tell) others().forEach((m) => send(m, { kind: 'g-leave', room: current.current.room }))
    Object.keys(peers.current).forEach(drop)
    media.current?.getTracks().forEach((t) => t.stop())
    media.current = null
    waiting.current = {}
    setMuted(false)
    setCameraOff(false)
    update(null)
  }

  function connect(name) {
    drop(name)
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
    const room = current.current.room
    peers.current[name] = pc
    media.current.getTracks().forEach((t) => pc.addTrack(t, media.current))
    pc.onicecandidate = (e) => e.candidate && send(name, { kind: 'g-ice', room, candidate: e.candidate })
    pc.ontrack = (e) => setStreams((old) => ({ ...old, [name]: e.streams[0] }))
    pc.onconnectionstatechange = () => pc.connectionState === 'failed' && drop(name)
    return pc
  }

  async function addWaiting(name) {
    for (const c of waiting.current[name] || []) await peers.current[name].addIceCandidate(c)
    delete waiting.current[name]
  }

  async function openMedia(info) {
    update(info)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: info.video })
      if (current.current !== info) {
        stream.getTracks().forEach((t) => t.stop())
        return false
      }
      media.current = stream
      return true
    } catch {
      window.alert('Camera or microphone not available')
      end()
      return false
    }
  }

  async function start(group, video) {
    if (current.current) return
    const info = { room: group.id, name: group.name, members: group.members, video, ringing: false }
    if (!(await openMedia(info))) return
    others().forEach((m) => send(m, { kind: 'g-ring', room: info.room, name: info.name, members: info.members, video }))
  }

  async function accept() {
    const info = { ...current.current, ringing: false }
    if (!(await openMedia(info))) return
    others().forEach((m) => send(m, { kind: 'g-join', room: info.room }))
  }

  async function handle(from, s) {
    if (s.kind === 'g-ring') {
      if (!current.current) update({ room: s.room, name: s.name, members: s.members, video: s.video, ringing: true, from })
      return
    }
    const now = current.current
    if (!now || now.room !== s.room || !now.members.includes(from)) return
    if (now.ringing) {
      if (s.kind === 'g-leave' && from === now.from) end(false)
      return
    }
    if (!media.current) return

    if (s.kind === 'g-join') {
      const pc = connect(from)
      await pc.setLocalDescription(await pc.createOffer())
      send(from, { kind: 'g-offer', room: s.room, sdp: pc.localDescription })
    } else if (s.kind === 'g-offer') {
      // If both sent an offer together, only one of them is used
      if (peers.current[from]?.signalingState === 'have-local-offer' && user.username < from) return
      const pc = connect(from)
      await pc.setRemoteDescription(s.sdp)
      await addWaiting(from)
      await pc.setLocalDescription(await pc.createAnswer())
      send(from, { kind: 'g-answer', room: s.room, sdp: pc.localDescription })
    } else if (s.kind === 'g-answer') {
      await peers.current[from]?.setRemoteDescription(s.sdp)
      if (peers.current[from]) await addWaiting(from)
    } else if (s.kind === 'g-ice') {
      const pc = peers.current[from]
      if (pc?.remoteDescription) await pc.addIceCandidate(s.candidate)
      else (waiting.current[from] ||= []).push(s.candidate)
    } else if (s.kind === 'g-leave') {
      drop(from)
    }
  }

  useEffect(() => {
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${scheme}://${window.location.host}/ws/call`)
    socket.current = ws
    let queue = Promise.resolve()
    ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', token: user.token }))
    ws.onmessage = (e) => {
      const { from, text } = JSON.parse(e.data)
      const signal = JSON.parse(text)
      if (signal.kind.startsWith('g-')) queue = queue.then(() => handle(from, signal)).catch(console.error)
    }
    const begin = (e) => start(e.detail.group, e.detail.video)
    window.addEventListener('group-call', begin)
    return () => {
      window.removeEventListener('group-call', begin)
      end()
      ws.close()
    }
  }, [user.token])

  function toggle(kind, off, setOff) {
    media.current?.getTracks().filter((t) => t.kind === kind).forEach((t) => { t.enabled = off })
    setOff(!off)
  }

  const attach = (stream) => (el) => {
    if (el && el.srcObject !== stream) el.srcObject = stream
  }

  if (!call) return null
  const round = 'h-14 w-14 rounded-full text-2xl'

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between gap-3 bg-gray-900 p-4 text-white">
      <p className="text-xl font-semibold">{call.ringing ? `${call.from} is calling ${call.name}` : call.name}</p>
      <div className="grid w-full flex-1 grid-cols-2 gap-2 overflow-hidden">
        {!call.ringing && [user.username, ...Object.keys(streams)].map((name) => (
          <div key={name} className="relative flex items-center justify-center overflow-hidden rounded-xl bg-gray-800">
            <video autoPlay playsInline muted={name === user.username}
              ref={attach(name === user.username ? media.current : streams[name])}
              className={call.video ? 'h-full w-full object-cover' : 'hidden'} />
            {!call.video && <span className="text-5xl uppercase">{name[0]}</span>}
            <span className="absolute bottom-1 left-2 text-sm">{name === user.username ? 'You' : name}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-5">
        {call.ringing ? (
          <>
            <button aria-label="Accept" className={`${round} bg-emerald-600`} onClick={accept}>📞</button>
            <button aria-label="Reject" className={`${round} bg-red-600`} onClick={() => end(false)}>✖</button>
          </>
        ) : (
          <>
            <button aria-label="Mute" className={`${round} ${muted ? 'bg-white' : 'bg-gray-700'}`}
              onClick={() => toggle('audio', muted, setMuted)}>{muted ? '🔇' : '🎤'}</button>
            {call.video && (
              <button aria-label="Camera" className={`${round} ${cameraOff ? 'bg-white' : 'bg-gray-700'}`}
                onClick={() => toggle('video', cameraOff, setCameraOff)}>{cameraOff ? '🚫' : '🎥'}</button>
            )}
            <button aria-label="Leave call" className={`${round} bg-red-600`} onClick={() => end()}>✖</button>
          </>
        )}
      </div>
    </div>
  )
}