import { useEffect, useRef, useState } from 'react'

export default function Chat({ user }) {
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState([])
  const [peer, setPeer] = useState('')
  const [text, setText] = useState('')
  const [messages, setMessages] = useState([])
  const [status, setStatus] = useState('Connecting...')
  const [typing, setTyping] = useState('')
  const [presence, setPresence] = useState({})
  const socket = useRef(null)
  const timer = useRef(null)
  const lastTyping = useRef(0)
  const bottom = useRef(null)
  const headers = { Authorization: `Bearer ${user.token}` }

  useEffect(() => {
    const ws = new WebSocket(`ws://${window.location.host}/ws`)
    socket.current = ws
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token: user.token }))
      setStatus('Connected')
    }
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data)
      if (data.type === 'error') setStatus(data.text)
      else if (data.type === 'presence') setPresence(data)
      else if (data.type === 'typing') {
        setTyping(data.from)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setTyping(''), 2000)
      } else {
        setTyping('')
        setMessages((old) => [...old, data])
      }
    }
    ws.onclose = () => setStatus('Disconnected. Log out and log in again.')
    return () => {
      ws.onclose = null
      ws.close()
    }
  }, [user.token])

  useEffect(() => {
    fetch(`/api/users?q=${encodeURIComponent(query)}`, { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then(setPeople)
  }, [query, user.token])

  useEffect(() => {
    if (!peer) return
    let active = true
    const load = () => {
      const seen = document.visibilityState === 'visible'
      fetch(`/api/messages/${encodeURIComponent(peer)}?seen=${seen}`, { headers })
        .then((res) => (res.ok ? res.json() : null))
        .then((history) => active && history && setMessages(history))
    }
    load()
    const id = setInterval(load, 3000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [peer, user.token])

  useEffect(() => {
    if (!peer) return
    const check = () => {
      if (socket.current.readyState === WebSocket.OPEN) {
        socket.current.send(JSON.stringify({ type: 'presence', to: peer }))
      }
    }
    const id = setInterval(check, 3000)
    return () => clearInterval(id)
  }, [peer])

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [messages.at(-1)?.at, peer])

  function handleTyping(value) {
    setText(value)
    if (peer && socket.current.readyState === WebSocket.OPEN && Date.now() - lastTyping.current > 1000) {
      lastTyping.current = Date.now()
      socket.current.send(JSON.stringify({ type: 'typing', to: peer }))
    }
  }

  function send() {
    if (!peer || !text.trim() || socket.current.readyState !== WebSocket.OPEN) return
    socket.current.send(JSON.stringify({ type: 'message', to: peer, text }))
    setText('')
  }

  const box = 'w-full rounded border border-gray-300 p-2'
  const shown = messages.filter((m) => m.from === peer || m.to === peer)

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <aside className="space-y-1 sm:w-1/3">
        <input className={box} placeholder="Search users" value={query}
          onChange={(e) => setQuery(e.target.value.trim())} />
        {people.map((p) => (
          <button key={p} onClick={() => setPeer(p)}
            className={`w-full rounded p-2 text-left ${p === peer ? 'bg-emerald-100' : 'hover:bg-gray-100'}`}>
            {p}
          </button>
        ))}
      </aside>
      <section className="flex-1 space-y-2">
        <p className="font-semibold">{peer || 'Select a user to chat'}</p>
        <p className="text-sm text-gray-500">
          {peer && typing === peer ? `${peer} is typing...`
            : status === 'Connected' && presence.from === peer ? presence.text : status}
        </p>
        <div className="h-80 overflow-y-auto rounded bg-gray-50 p-2">
          {shown.map((m, i) => (
            <div key={i} className={`mb-2 flex ${m.from === user.username ? 'justify-end' : 'justify-start'}`}>
              <span className={`max-w-[75%] break-words rounded-lg px-3 py-1 ${m.from === user.username ? 'bg-emerald-200' : 'bg-white shadow'}`}>
                {m.text}
                {m.at && (
                  <small className="ml-2 text-xs text-gray-500">
                    {new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </small>
                )}
                {m.from === user.username && (
                  <small className="ml-1 text-xs text-emerald-700">{m.read ? '✓✓' : '✓'}</small>
                )}
              </span>
            </div>
          ))}
          <div ref={bottom} />
        </div>
        <input className={box} placeholder="Message" value={text} maxLength={2000} disabled={!peer}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()} />
        <button className="w-full rounded bg-emerald-600 p-2 text-white" onClick={send}>Send</button>
      </section>
    </div>
  )
}