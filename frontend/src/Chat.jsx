import { useEffect, useRef, useState } from 'react'

export default function Chat({ user }) {
  const [peer, setPeer] = useState('')
  const [text, setText] = useState('')
  const [messages, setMessages] = useState([])
  const [status, setStatus] = useState('Connecting...')
  const socket = useRef(null)

  useEffect(() => {
    const ws = new WebSocket(`ws://${window.location.host}/ws`)
    socket.current = ws
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token: user.token }))
      setStatus('Connected')
    }
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.type === 'error') setStatus(data.text)
      else setMessages((old) => [...old, data])
    }
    ws.onclose = () => setStatus('Disconnected. Log out and log in again.')
    return () => {
      ws.onclose = null
      ws.close()
    }
  }, [user.token])

  useEffect(() => {
    if (!peer) return
    let active = true
    fetch(`/api/messages/${encodeURIComponent(peer)}`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((history) => active && history && setMessages(history))
    return () => { active = false }
  }, [peer, user.token])

  function send() {
    if (!peer || !text.trim() || socket.current.readyState !== WebSocket.OPEN) return
    setStatus('Connected')
    socket.current.send(JSON.stringify({ type: 'message', to: peer, text }))
    setText('')
  }

  const box = 'w-full rounded border border-gray-300 p-2'
  const shown = messages.filter((m) => m.from === peer || m.to === peer)

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">{status}</p>
      <input className={box} placeholder="Chat with (username)" value={peer}
        onChange={(e) => setPeer(e.target.value.trim())} />
      <div className="h-64 overflow-y-auto rounded bg-gray-50 p-2">
        {shown.map((m, i) => (
          <p key={i}><b>{m.from}:</b> {m.text}</p>
        ))}
      </div>
      <input className={box} placeholder="Message" value={text} maxLength={2000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && send()} />
      <button className="w-full rounded bg-emerald-600 p-2 text-white" onClick={send}>Send</button>
    </div>
  )
}

