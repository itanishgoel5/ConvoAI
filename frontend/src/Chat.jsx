
import { useEffect, useRef, useState } from 'react'
import Media from './Media'
import Camera from './Camera'
import Call from './Call'
import Body, { sendSecureFile } from './SecureMedia'
import Summary from './Summary'
import SmartReply from './SmartReply'
import AskChat from './AskChat'
import VoiceRecorder from './VoiceRecorder'
import { TranslateButton, Translated } from './Translate'
import { encryptFor, readMessage } from './keys'
import { GroupList, GroupChat } from './Groups'
import { Avatar, Name } from './Profile'
import Welcome from './Welcome'
export default function Chat({ user }) {
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState([])
  const [peer, setPeer] = useState('')
  const [text, setText] = useState('')
  const [messages, setMessages] = useState([])
  const [status, setStatus] = useState('')
  const [typing, setTyping] = useState('')
  const [presence, setPresence] = useState({})
  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState(false)
  const [camera, setCamera] = useState(false)
  const [translate, setTranslate] = useState(null)
  const [ai, setAi] = useState(false)
  const [unread, setUnread] = useState({})
  const [selected, setSelected] = useState(null)
  const [reply, setReply] = useState(null)
  const [emoji, setEmoji] = useState(false)
  const [group, setGroup] = useState(null)
  const previous = useRef(null)
  const socket = useRef(null)
  const timer = useRef(null)
  const lastTyping = useRef(0)
  const bottom = useRef(null)

  const headers = {
    Authorization: `Bearer ${user.token}`
  }

  useEffect(() => {
    const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`)
    socket.current = ws

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'auth',
        token: user.token
      }))
    }

    ws.onmessage = (e) => {
      const data = JSON.parse(e.data)

      if (data.type === 'error') {
        setNotice(data.text)
      } else if (data.type === 'presence') {
        setPresence(data)
      } else if (data.type === 'typing') {
        setTyping(data.from)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setTyping(''), 2000)
      } else {
        setTyping('')
        setMessages((old) => [...old, data])
      }
    }

    ws.onclose = () => {
      setStatus('Connection lost. Please log in again.')
    }

    return () => {
      ws.onclose = null
      ws.close()
    }
  }, [user.token])

  useEffect(() => {
      fetch(query ? `/api/users?q=${encodeURIComponent(query)}` : '/api/contacts', { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then(setPeople)
  }, [query, user.token])

  useEffect(() => {
    setAi(false)
    setMenu(false)
    setCamera(false)
    setNotice('')
    setSelected(null)
    setReply(null)

    if (!peer) return

    let active = true

    const load = () => {
      const seen = document.visibilityState === 'visible'

      fetch(`/api/messages/${encodeURIComponent(peer)}?seen=${seen}`, {
        headers
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((history) => {
          if (active && history) setMessages(history)
        })

      if (socket.current?.readyState === WebSocket.OPEN) {
        socket.current.send(JSON.stringify({
          type: 'presence',
          to: peer
        }))
      }
    }

    load()

    const id = setInterval(load, 3000)

    return () => {
      active = false
      clearInterval(id)
    }
  }, [peer, user.token])

  useEffect(() => {
    bottom.current?.scrollIntoView({
      block: 'nearest'
    })
  }, [messages.at(-1)?.at, peer])

  useEffect(() => {
    const check = async () => {
      if (peer && document.visibilityState === 'visible') {
        await fetch(`/api/unread/${encodeURIComponent(peer)}`, {
          method: 'POST',
          headers
        })
      }

      const res = await fetch('/api/unread', { headers })

      if (!res.ok) return

      const counts = await res.json()

      if (
        previous.current &&
        !document.hasFocus() &&
        window.Notification?.permission === 'granted'
      ) {
        for (const name in counts) {
          if (counts[name] > (previous.current[name] || 0)) {
            new Notification('ConvoAI', {
              body: `New message from ${name}`,
              tag: name
            })
          }
        }
      }

      previous.current = counts
      setUnread(counts)
    }

    check().catch(() => {})

    const id = setInterval(() => {
      check().catch(() => {})
    }, 3000)

    return () => clearInterval(id)
  }, [peer, user.token])

  const scrollDown = () =>
    bottom.current?.scrollIntoView({
      block: 'nearest'
    })

  function handleTyping(value) {
    setText(value)

    if (
      socket.current?.readyState === WebSocket.OPEN &&
      Date.now() - lastTyping.current > 1000
    ) {
      lastTyping.current = Date.now()

      socket.current.send(JSON.stringify({
        type: 'typing',
        to: peer
      }))
    }
  }

  async function sendSecret(plain) {
    const secret = await encryptFor(user, peer, plain)

    socket.current.send(JSON.stringify({
      type: 'message',
      to: peer,
      text: secret
    }))
  }

  async function send() {
    if (!text.trim() || socket.current?.readyState !== WebSocket.OPEN) {
      return
    }

    const plain = text
    setText('')

    try {
      await sendSecret(
        reply?.peer === peer
          ? `↪ ${reply.quote}\n${plain}`
          : plain
      )

      setReply(null)
    } catch {
      setText(plain)
      setNotice('Not sent. Your friend needs to log in once first.')
    }
  }

  async function upload(file) {
    setMenu(false)

    if (!file || !peer) return

    if (file.size > 19 * 1024 * 1024) {
      return setNotice('File is too big (maximum 19 MB).')
    }

    setNotice('Sending file...')

    try {
      await sendSecret(
        await sendSecureFile(file, peer, user.token)
      )

      setNotice('')
    } catch {
      setNotice('File not sent. Please try again.')
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this message for everyone?')) {
      return false
    }

    try {
      const res = await fetch(`/api/messages/${id}`, {
        method: 'DELETE',
        headers
      })

      if (res.ok) {
        setMessages((old) =>
          old.filter((m) => m.id !== id)
        )

        return true
      }

      setNotice('Could not delete. Please try again.')
      return false
    } catch {
      setNotice('Could not delete. Please try again.')
      return false
    }
  }

  async function deleteSelected() {
    if (!selected) return

    const deleted = await remove(selected)

    if (deleted) {
      setSelected(null)
    }
  }

  function sendFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    upload(file)
  }

  const shown = messages.filter(
    (m) => m.from === peer || m.to === peer
  )

  const aiItems = peer
    ? shown
        .filter((m) => !m.fileType)
        .map((m) => ({
          sender: m.from,
          text: readMessage(user.username, m)
        }))
    : []

  const subtitle =
    status ||
    (typing === peer
      ? 'typing...'
      : presence.from === peer
        ? presence.text
        : '')

  const option =
    'block w-full cursor-pointer rounded p-3 text-left hover:bg-gray-100'

  return (
    <div className="relative flex min-h-0 flex-1">

      <div className="absolute right-3 top-2 z-20">
        <Call user={user} peer={peer} />
      </div>

      {/* Friends list */}
      <aside
        className={`${peer || group ? 'hidden sm:flex' : 'flex'
        } w-full flex-col border-r border-gray-200 sm:w-72`}
      >
        <input
          className="m-2 rounded-full bg-gray-100 px-4 py-2"
          placeholder="🔍 Type exact username friends"
          value={query}
          onChange={(e) =>
            setQuery(e.target.value.toLowerCase().trim())
          }
        />
                <Welcome user={user} />
        <GroupList user={user} activeId={group?.id} onOpen={(g) => { setPeer(''); setGroup(g) }} />
        <div className="overflow-y-auto">
          {[...new Set([
            ...(query ? [] : Object.keys(unread)),
            ...people
          ])].map((p) => (
            <button
              key={p}
              onClick={() => { setGroup(null); setPeer(p) }}
              className={`flex w-full items-center gap-3 p-3 text-left ${
                p === peer
                  ? 'bg-emerald-50'
                  : 'hover:bg-gray-50'
              }`}
            >
                           <Avatar username={p} token={user.token} />

                            <b><Name username={p} token={user.token} /></b>

              {unread[p] > 0 && (
                <span className="ml-auto rounded-full bg-emerald-600 px-2 text-sm text-white">
                  {unread[p]}
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Chat section */}
      <section
        className={`${peer || group ? 'flex' : 'hidden sm:flex'
        } min-w-0 flex-1 flex-col`}
      >
                {group ? <GroupChat key={group.id} user={user} group={group} onBack={() => setGroup(null)} /> : !peer ? (
          <p className="m-auto text-gray-500">
            Choose a friend to start chatting
          </p>
        ) : (
          <>
            {/* Header and selection bar */}
            <div className="relative flex items-center gap-2 border-b border-gray-200 py-2 pl-2 pr-16">

              {shown.some((m) => m.id === selected) && (
                <div className="absolute inset-0 z-30 flex items-center justify-between bg-emerald-700 px-3 text-white">

                  <button
                    aria-label="Cancel"
                    className="text-2xl"
                    onClick={() => setSelected(null)}
                  >
                    ←
                  </button>

                  <b>1 selected</b>

                  <div className="flex gap-4 text-2xl">

                    <button
                      aria-label="Reply"
                      onClick={() => {
                        const m = shown.find(
                          (x) => x.id === selected
                        )

                        if (!m) return

                        const words = m.fileType
                          ? 'Attachment'
                          : readMessage(user.username, m)

                        const quote = words.startsWith('\u0001')
                          ? 'Attachment'
                          : words.split('\n').pop().slice(0, 60)

                        setReply({
                          peer,
                          quote: `${m.from}: ${quote}`
                        })

                        setSelected(null)
                      }}
                    >
                      ↩️
                    </button>

                    {shown.find(
                      (x) => x.id === selected
                    )?.from === user.username && (
                      <button
                        aria-label="Delete"
                        onClick={deleteSelected}
                      >
                        🗑️
                      </button>
                    )}

                  </div>
                </div>
              )}

              <button
                aria-label="Back"
                className="px-2 text-2xl sm:hidden"
                onClick={() => setPeer('')}
              >
                ←
              </button>

              <div className="min-w-0 flex-1">
                               <p className="truncate font-semibold"><Name key={peer} username={peer} token={user.token} /></p>

                <p className="truncate text-xs text-gray-500">
                  {subtitle}
                </p>
              </div>

              <TranslateButton
                language={
                  translate?.peer === peer
                    ? translate.language
                    : ''
                }
                onOff={() => setTranslate(null)}
                onSelect={(language) =>
                  setTranslate({
                    peer,
                    language,
                    since:
                      shown.filter((m) => m.from === peer).slice(-5)[0]?.at ||
                      new Date().toISOString()
                  })
                }
              />

              <button
                aria-label="AI help"
                onClick={() => setAi(!ai)}
                className={`h-10 w-10 shrink-0 rounded-full ${
                  ai ? 'bg-emerald-600' : 'bg-emerald-50'
                }`}
              >
                ✨
              </button>
            </div>

            {/* AI features */}
            {ai && (
              <div className="max-h-[45%] space-y-3 overflow-y-auto border-b border-emerald-200 bg-emerald-50 p-3">

                <Summary
                  key={`summary-${peer}`}
                  items={aiItems}
                  token={user.token}
                  me={user.username}
                />

                <SmartReply
                  key={`reply-${peer}`}
                  items={aiItems}
                  me={user.username}
                  token={user.token}
                  onPick={(replyText) => {
                    setText(replyText)
                    setAi(false)
                  }}
                />

                <AskChat
                  key={`ask-${peer}`}
                  items={aiItems}
                  token={user.token}
                />

              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto bg-gray-50 p-3">

              {shown.map((m, i) => {
                const mine = m.from === user.username

                const body = m.fileType
                  ? ''
                  : readMessage(user.username, m)

                const canTranslate =
                  translate?.peer === peer &&
                  !mine &&
                  body &&
                  !body.startsWith('\u0001') &&
                  !body.startsWith('🔒') &&
                  new Date(m.at) >= new Date(translate.since)

                return (
                  <div
                    key={m.id || i}
                    className={`mb-2 flex ${
                      mine ? 'justify-end' : 'justify-start'
                    }`}
                  >

                    <span
                      onClick={(e) => {
                        if (
                          m.id &&
                          !e.target.closest('button, a, audio, video')
                        ) {
                          setSelected(
                            selected === m.id ? null : m.id
                          )
                        }
                      }}
                      className={`max-w-[80%] break-words whitespace-pre-wrap rounded-2xl px-3 py-2 ${
                        mine
                          ? 'cursor-pointer bg-emerald-200'
                          : 'cursor-pointer bg-white shadow'
                      } ${
                        selected === m.id && m.id
                          ? 'ring-2 ring-emerald-700'
                          : ''
                      }`}
                    >

                      {m.fileType ? (
                        <Media
                          id={m.id}
                          type={m.fileType}
                          name={m.text}
                          token={user.token}
                          onLoad={scrollDown}
                        />
                      ) : (
                        <Body
                          text={body}
                          token={user.token}
                          onLoad={scrollDown}
                        />
                      )}

                      {canTranslate && (
                        <Translated
                          key={translate.language + m.text}
                          language={translate.language}
                          token={user.token}
                          text={body}
                          onDone={scrollDown}
                        />
                      )}

                      <small className="ml-2 text-xs text-gray-500">
                        {m.at &&
                          new Date(m.at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}

                        {mine && (m.read ? ' ✓✓' : ' ✓')}
                      </small>

                    </span>
                  </div>
                )
              })}

              <div ref={bottom} />
            </div>

            {/* Reply preview */}
            {reply?.peer === peer && (
              <div className="flex justify-between border-l-4 border-emerald-600 bg-gray-100 px-3 py-1 text-sm">
                <span className="truncate">
                  ↪ {reply.quote}
                </span>

                <button
                  aria-label="Cancel reply"
                  onClick={() => setReply(null)}
                >
                  ✖
                </button>
              </div>
            )}

            {/* Camera */}
            {camera && (
              <Camera
                onPhoto={upload}
                onClose={() => setCamera(false)}
              />
            )}

            {/* Notice */}
            {notice && (
              <p className="px-3 text-sm text-gray-600">
                {notice}
              </p>
            )}

            {/* Input area */}
            <div className="relative flex items-center gap-2 p-2">

              {menu && (
                <div className="absolute bottom-14 left-2 w-44 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">

                  <label className={option}>
                    🖼️ Photo or video

                    <input
                      type="file"
                      accept="image/*,video/mp4,video/webm"
                      hidden
                      onChange={sendFile}
                    />
                  </label>

                  <label className={option}>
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
                    className={option}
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
                aria-label="Attach"
                onClick={() => setMenu(!menu)}
                className="h-10 w-10 shrink-0 rounded-full bg-gray-100 text-2xl"
              >
                +
              </button>
              <button aria-label="Emoji" className="shrink-0 text-2xl" onClick={() => setEmoji(!emoji)}>😊</button>
              {emoji && (
                <div className="absolute bottom-14 left-2 z-20 grid w-64 grid-cols-6 gap-1 rounded-xl border border-gray-200 bg-white p-2 text-2xl shadow-lg">
                  {['😀', '😂', '🥰', '😎', '🤔', '😢', '😡', '😴', '👍', '👎', '🙏', '👏', '❤️', '🔥', '🎉', '✅', '💯', '👋'].map((e) => (
                    <button key={e} onClick={() => { setText((t) => (t + e).slice(0, 2000)); setEmoji(false) }}>{e}</button>
                  ))}
                </div>
              )}
              <input
                className="min-w-0 flex-1 rounded-full border border-gray-300 px-4 py-2"
                placeholder="Message"
                value={text}
                maxLength={2000}
                onChange={(e) => handleTyping(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
              />

              {text.trim() ? (
                <button
                  className="rounded-full bg-emerald-600 px-4 py-2 text-white"
                  onClick={send}
                >
                  Send
                </button>
              ) : (
                <VoiceRecorder
                  key={peer}
                  onRecord={upload}
                />
              )}

            </div>
          </>
        )}
      </section>
    </div>
  )
}
