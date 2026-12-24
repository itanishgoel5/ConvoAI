
import { useEffect, useRef, useState } from 'react'
import Media from './Media'
import Camera from './Camera'
import Call from './Call'
import { encryptFor, readMessage } from './keys'
import Body, { sendSecureFile } from './SecureMedia'
import Summary from './Summary'
import SmartReply from './SmartReply'
import { TranslateButton, Translated } from './Translate'
import VoiceRecorder from './VoiceRecorder'
import AskChat from './AskChat'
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

  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState(false)
  const [camera, setCamera] = useState(false)
  const [translate, setTranslate] = useState(null)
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

    if (
      peer &&
      socket.current.readyState === WebSocket.OPEN &&
      Date.now() - lastTyping.current > 1000
    ) {
      lastTyping.current = Date.now()
      socket.current.send(JSON.stringify({ type: 'typing', to: peer }))
    }
  }

    async function send() {
    if (!peer || !text.trim() || socket.current.readyState !== WebSocket.OPEN) return
    const plain = text
    setText('')
    try {
      const secret = await encryptFor(user, peer, plain)
      socket.current.send(JSON.stringify({ type: 'message', to: peer, text: secret }))
    } catch {
      setText(plain)
      setNotice('Could not encrypt. The other user must log in once first.')
    }
  }
  const box = 'w-full rounded border border-gray-300 p-2'

  const shown = messages.filter(
    (m) => m.from === peer || m.to === peer
  )

  function sendFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    upload(file)
  }

    async function upload(file) {
    setMenu(false)
    if (!file || !peer) return
    if (file.size > 19 * 1024 * 1024) return setNotice('File must be under 19 MB')
    setNotice('Uploading...')
    try {
      const info = await sendSecureFile(file, peer, user.token)
      const secret = await encryptFor(user, peer, info)
      socket.current.send(JSON.stringify({ type: 'message', to: peer, text: secret }))
      setNotice('')
    } catch {
      setNotice('Could not send the file.')
    }
  }

  const scrollDown = () =>
    bottom.current?.scrollIntoView({ block: 'nearest' })

  return (
    <div className="flex flex-col gap-3 sm:flex-row">

      <aside className="space-y-1 sm:w-1/3">

        <input
          className={box}
          placeholder="Search users"
          value={query}
          onChange={(e) => setQuery(e.target.value.trim())}
        />

        {people.map((p) => (
          <button
            key={p}
            onClick={() => setPeer(p)}
            className={`w-full rounded p-2 text-left ${
              p === peer ? 'bg-emerald-100' : 'hover:bg-gray-100'
            }`}
          >
            {p}
          </button>
        ))}

      </aside>

      <section className="flex-1 space-y-2">

        {/* Chat Header - Updated */}

        <div className="flex items-center justify-between">
          <p className="font-semibold">
            {peer || 'Select a user to chat'}
          </p>

                    <div className="flex gap-2">
            {peer && (
              <TranslateButton language={translate?.peer === peer ? translate.language : ''}
                onOff={() => setTranslate(null)}
                onSelect={(language) => setTranslate({
                  peer, language,
                  since: shown.filter((m) => m.from === peer).slice(-5)[0]?.at || new Date().toISOString(),
                })} />
            )}
            <Call user={user} peer={peer} />
          </div>
        </div>

        {camera && (
          <Camera
            onPhoto={upload}
            onClose={() => setCamera(false)}
          />
        )}

        <p className="text-sm text-gray-500">
          {peer && typing === peer
            ? `${peer} is typing...`
            : status === 'Connected' && presence.from === peer
              ? presence.text
              : status}
        </p>
        {peer && (
          <Summary key={`summary-${peer}`} token={user.token} me={user.username}
            items={shown.filter((m) => !m.fileType).map((m) => ({ sender: m.from, text: readMessage(user.username, m) }))} />
        )}
                {peer && (
          <AskChat key={`ask-${peer}`} token={user.token}
            items={shown.filter((m) => !m.fileType).map((m) => ({ sender: m.from, text: readMessage(user.username, m) }))} />
        )}
        <div className="h-80 overflow-y-auto rounded bg-gray-50 p-2">

          {shown.map((m, i) => (
            <div
              key={i}
              className={`mb-2 flex ${
                m.from === user.username
                  ? 'justify-end'
                  : 'justify-start'
              }`}
            >

              <span
                className={`max-w-[75%] break-words rounded-lg px-3 py-1 ${
                  m.from === user.username
                    ? 'bg-emerald-200'
                    : 'bg-white shadow'
                }`}
              >

                {!m.fileType && <Body text={readMessage(user.username, m)} token={user.token} onLoad={scrollDown} />}
                                {translate?.peer === peer && m.from === peer && !m.fileType && new Date(m.at) >= new Date(translate.since)
                  && !readMessage(user.username, m).startsWith('\u0001') && !readMessage(user.username, m).startsWith('🔒') && (
                  <Translated key={translate.language + m.text} language={translate.language} token={user.token}
                    text={readMessage(user.username, m)} onDone={scrollDown} />
                )}
                {m.fileType && (
                  <Media
                    id={m.id}
                    type={m.fileType}
                    name={m.text}
                    token={user.token}
                    onLoad={scrollDown}
                  />
                )}

                {m.at && (
                  <small className="ml-2 text-xs text-gray-500">
                    {new Date(m.at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </small>
                )}

                {m.from === user.username && (
                  <small className="ml-1 text-xs text-emerald-700">
                    {m.read ? '✓✓' : '✓'}
                  </small>
                )}

              </span>
            </div>
          ))}

          <div ref={bottom} />

        </div>
        {peer && (
          <SmartReply key={`reply-${peer}`} me={user.username} token={user.token} onPick={setText}
            items={shown.filter((m) => !m.fileType).map((m) => ({ sender: m.from, text: readMessage(user.username, m) }))} />
        )}
        <p className="text-sm text-gray-600">{notice}</p>

        <div className="relative flex items-center gap-2">

          {menu && (
            <div className="absolute bottom-12 left-0 w-40 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">

              <label className="block cursor-pointer rounded p-2 hover:bg-gray-100">
                🖼️ Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  hidden
                  onChange={sendFile}
                />
              </label>

              <label className="block cursor-pointer rounded p-2 hover:bg-gray-100">
                🎬 Video
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  hidden
                  onChange={sendFile}
                />
              </label>

              <label className="block cursor-pointer rounded p-2 hover:bg-gray-100">
                📄 Document
                <input
                  type="file"
                  accept=".pdf,.docx"
                  hidden
                  onChange={sendFile}
                />
              </label>

              <button
                type="button"
                className="w-full rounded p-2 text-left hover:bg-gray-100"
                onClick={() => {
                  setCamera(true)
                  setMenu(false)
                }}
              >
                📷 Camera
              </button>

            </div>
          )}

          <button
            type="button"
            aria-label="Attach"
            disabled={!peer}
            onClick={() => setMenu(!menu)}
            className="h-10 w-10 shrink-0 rounded-full bg-gray-100 text-2xl disabled:opacity-40"
          >
            +
          </button>

          <input
            className={box}
            placeholder="Message"
            value={text}
            maxLength={2000}
            disabled={!peer}
            onChange={(e) => handleTyping(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
          />
          {peer && <VoiceRecorder key={peer} onRecord={upload} />}
          <button
            className="rounded bg-emerald-600 px-4 py-2 text-white"
            onClick={send}
          >
            Send
          </button>

        </div>

      </section>
    </div>
  )
}
