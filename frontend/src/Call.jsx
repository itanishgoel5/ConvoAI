import { useEffect, useRef, useState } from 'react'

export default function Call({ user, peer }) {
  const [call, setCall] = useState(null)
  const [local, setLocal] = useState(null)
  const [remote, setRemote] = useState(null)
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const ws = useRef(null)
  const pc = useRef(null)
  const media = useRef(null)
  const current = useRef(null)
  const queue = useRef([])

  function update(value) {
    current.current = value
    setCall(value)
  }

  function send(to, signal) {
    if (ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type: 'call', to, text: JSON.stringify(signal) }))
    }
  }

  function cleanup() {
    pc.current?.close()
    media.current?.getTracks().forEach((t) => t.stop())
    pc.current = null
    media.current = null
    queue.current = []
    update(null)
    setLocal(null)
    setRemote(null)
    setMuted(false)
    setCameraOff(false)
  }

  function hangUp() {
    if (current.current) send(current.current.name, { kind: 'end' })
    cleanup()
  }

  async function connect(name, video) {
    const mine = current.current
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video })
    if (current.current !== mine) {
      stream.getTracks().forEach((t) => t.stop())
      return null
    }
    const conn = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
    media.current = stream
    pc.current = conn
    setLocal(stream)
    stream.getTracks().forEach((t) => conn.addTrack(t, stream))
    conn.onicecandidate = (e) => e.candidate && send(name, { kind: 'ice', candidate: e.candidate })
    conn.ontrack = (e) => setRemote(e.streams[0])
    return conn
  }

  async function addQueued() {
    for (const c of queue.current) await pc.current.addIceCandidate(c)
    queue.current = []
  }

  function fail() {
    setNotice('Could not start the call. Check camera and microphone permission.')
    hangUp()
  }

  async function start(video) {
    setMenu(false)
    if (!peer || current.current) return
    setNotice('')
    update({ name: peer, video, stage: 'Calling...' })
    try {
      const conn = await connect(peer, video)
      if (!conn) return
      await conn.setLocalDescription(await conn.createOffer())
      send(peer, { kind: 'offer', sdp: conn.localDescription, video })
    } catch {
      fail()
    }
  }

  async function accept() {
    const incoming = current.current
    update({ ...incoming, stage: 'Connecting...' })
    try {
      const conn = await connect(incoming.name, incoming.video)
      if (!conn) return
      await conn.setRemoteDescription(incoming.sdp)
      await addQueued()
      await conn.setLocalDescription(await conn.createAnswer())
      send(incoming.name, { kind: 'answer', sdp: conn.localDescription })
      update({ ...current.current, stage: 'In call' })
    } catch {
      fail()
    }
  }

  useEffect(() => {
    const socket = new WebSocket(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/call`)
    ws.current = socket
    socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token: user.token }))
    socket.onmessage = async (e) => {
      const { from, text } = JSON.parse(e.data)
      const signal = JSON.parse(text)
            if (signal.kind.startsWith('g-')) return
      if (signal.kind === 'offer') {
        if (current.current) return send(from, { kind: 'end' })
        setNotice('')
        return update({ name: from, video: signal.video, sdp: signal.sdp, stage: 'incoming' })
      }
      if (current.current?.name !== from) return
      if (signal.kind === 'answer') {
        await pc.current.setRemoteDescription(signal.sdp)
        await addQueued()
        update({ ...current.current, stage: 'In call' })
      } else if (signal.kind === 'ice') {
        if (pc.current?.remoteDescription) await pc.current.addIceCandidate(signal.candidate)
        else queue.current.push(signal.candidate)
      } else {
        setNotice(signal.kind === 'offline' ? `${from} is offline` : 'Call ended')
        cleanup()
      }
    }
    return () => {
      hangUp()
      socket.close()
    }
  }, [user.token])

  useEffect(() => setMenu(false), [peer])

  useEffect(() => {
    setSeconds(0)
    if (call?.stage !== 'In call') return
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [call?.stage])

  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(id)
  }, [notice])

  function toggle(kind, off, setOff) {
    media.current?.getTracks().filter((t) => t.kind === kind).forEach((t) => { t.enabled = off })
    setOff(!off)
  }

  const attach = (stream) => (el) => {
    if (el && el.srcObject !== stream) el.srcObject = stream
  }
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const round = 'h-14 w-14 rounded-full text-2xl'
  const item = 'w-full rounded p-2 text-left text-gray-900 hover:bg-gray-100'

  return (
    <div className="relative">
      {peer && (
        <button aria-label="Call" onClick={() => setMenu(!menu)}
          className="h-10 w-10 rounded-full bg-emerald-50 text-xl hover:bg-emerald-100">📞</button>
      )}
      {menu && (
        <div className="absolute right-0 z-10 mt-1 w-44 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
          <button className={item} onClick={() => start(false)}>📞 Audio call</button>
          <button className={item} onClick={() => start(true)}>🎥 Video call</button>
        </div>
      )}
      {notice && (
        <p className="absolute right-0 z-10 w-52 rounded bg-gray-800 p-2 text-sm text-white">{notice}</p>
      )}
      {call && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-gray-900 p-6 text-white">
          <div className="z-10 text-center">
            <p className="text-2xl font-semibold">{call.name}</p>
            <p className="text-gray-300">
              {call.stage === 'incoming'
                ? `Incoming ${call.video ? 'video' : 'audio'} call`
                : call.stage === 'In call' ? time : call.stage}
            </p>
          </div>
          <video ref={attach(remote)} autoPlay playsInline
            className={call.video ? 'absolute inset-0 h-full w-full object-cover' : 'hidden'} />
          {call.video && (
            <video ref={attach(local)} autoPlay playsInline muted
              className="absolute right-4 top-4 w-40 rounded-xl border border-white" />
          )}
          {(!call.video || !remote) && (
            <div className="z-10 flex h-32 w-32 items-center justify-center rounded-full bg-emerald-600 text-6xl uppercase">
              {call.name[0]}
            </div>
          )}
          <div className="z-10 flex gap-5">
            {call.stage === 'incoming' ? (
              <>
                <button aria-label="Accept" className={`${round} bg-emerald-600`} onClick={accept}>📞</button>
                <button aria-label="Reject" className={`${round} bg-red-600`} onClick={hangUp}>✖</button>
              </>
            ) : (
              <>
                <button aria-label="Mute" className={`${round} ${muted ? 'bg-white' : 'bg-gray-700'}`}
                  onClick={() => toggle('audio', muted, setMuted)}>{muted ? '🔇' : '🎤'}</button>
                {call.video && (
                  <button aria-label="Camera" className={`${round} ${cameraOff ? 'bg-white' : 'bg-gray-700'}`}
                    onClick={() => toggle('video', cameraOff, setCameraOff)}>{cameraOff ? '🚫' : '🎥'}</button>
                )}
                <button aria-label="End call" className={`${round} bg-red-600`} onClick={hangUp}>✖</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}