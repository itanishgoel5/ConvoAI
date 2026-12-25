
import { useEffect, useRef, useState } from 'react'
import { encryptFor, readMessage } from './keys'
import Body, { sendSecureFile } from './SecureMedia'
import Camera from './Camera'
import VoiceRecorder from './VoiceRecorder'
import Summary from './Summary'
import AskChat from './AskChat'
import GroupSettings from './GroupSettings'

const headersFor = (user) => ({
  Authorization: `Bearer ${user.token}`,
  'Content-Type': 'application/json',
})

const seenKey = (user, id) =>
  `group-seen:${user.username}:${id}`

const icon =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-700 text-lg text-white'

export function GroupList({ user, activeId, onOpen }) {
  const [groups, setGroups] = useState([])
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [people, setPeople] = useState([])
  const [picked, setPicked] = useState([])
  const [error, setError] = useState('')

  const headers = headersFor(user)

  async function load() {
    const res = await fetch('/api/groups', { headers })
    if (!res.ok) return

    const list = await res.json()

    setGroups(
      await Promise.all(
        list.map(async (g) => {
          const r = await fetch(
            `/api/groups/${g.id}/messages`,
            { headers }
          )

          const items = r.ok ? await r.json() : []

          const seen = Number(
            localStorage.getItem(seenKey(user, g.id)) || 0
          )

          return {
            ...g,
            unread: items.filter(
              (m) =>
                Number(m.id) > seen &&
                m.from !== user.username
            ).length,
          }
        })
      )
    )
  }

  useEffect(() => {
    const run = () => load().catch(() => {})

    run()

    const id = setInterval(run, 4000)

    return () => clearInterval(id)
  }, [user.token])

  useEffect(() => {
    if (!creating) return

    fetch(`/api/users?q=${encodeURIComponent(search)}`, {
      headers,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then(setPeople)
      .catch(() => {})
  }, [creating, search])

  function close() {
    setCreating(false)
    setName('')
    setSearch('')
    setPicked([])
    setError('')
  }

  async function create() {
    const res = await fetch('/api/groups', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name,
        members: picked,
      }),
    })

    if (!res.ok) {
      return setError('Could not create the group.')
    }

    close()
    load()
  }

  const toggle = (p) =>
    setPicked(
      picked.includes(p)
        ? picked.filter((x) => x !== p)
        : [...picked, p]
    )

  return (
    <div className="shrink-0">
      <button
        className="w-full p-3 text-left font-semibold text-emerald-700"
        onClick={() => (creating ? close() : setCreating(true))}
      >
        {creating ? '✖ Cancel' : '👥 New group'}
      </button>

      {creating && (
        <div className="space-y-2 border-b border-gray-200 px-3 pb-3">
          <input
            className="w-full rounded border border-gray-300 p-2"
            placeholder="Group name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <input
            className="w-full rounded border border-gray-300 p-2"
            placeholder="Search friends to add"
            value={search}
            onChange={(e) =>
              setSearch(e.target.value.toLowerCase().trim())
            }
          />

          <div className="max-h-40 overflow-y-auto">
            {people.map((p) => (
              <label
                key={p}
                className="flex items-center gap-2 p-1"
              >
                <input
                  type="checkbox"
                  checked={picked.includes(p)}
                  onChange={() => toggle(p)}
                />
                {p}
              </label>
            ))}
          </div>

          <p className="text-xs text-gray-500">
            {picked.length
              ? `Selected: ${picked.join(', ')}`
              : 'Choose 1 to 9 friends'}
          </p>

          <button
            className="w-full rounded-full bg-emerald-600 py-2 text-white disabled:opacity-40"
            disabled={
              !name.trim() ||
              !picked.length ||
              picked.length > 9
            }
            onClick={create}
          >
            Create group
          </button>

          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      <div className="max-h-64 overflow-y-auto">
        {groups.map((g) => (
          <button
            key={g.id}
            onClick={() => onOpen(g)}
            className={`flex w-full items-center gap-3 p-3 text-left ${
              g.id === activeId
                ? 'bg-emerald-50'
                : 'hover:bg-gray-50'
            }`}
          >
            <span className={icon}>👥</span>

            <span className="min-w-0 flex-1">
              <b className="block truncate">{g.name}</b>
              <small className="block truncate text-gray-500">
                {g.members.join(', ')}
              </small>
            </span>

            {g.unread > 0 && g.id !== activeId && (
              <span className="rounded-full bg-emerald-600 px-2 text-sm text-white">
                {g.unread}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

export function GroupChat({ user, group, onBack }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState(false)
  const [emoji, setEmoji] = useState(false)
  const [camera, setCamera] = useState(false)
  const [ai, setAi] = useState(false)
  const [selected, setSelected] = useState(null)
  const [reply, setReply] = useState('')
  const [typing, setTyping] = useState([])
  const [readIds, setReadIds] = useState([])
  const [members, setMembers] = useState(group.members || [])
  const [settings, setSettings] = useState(false)

  const lastTyping = useRef(0)
  const bottom = useRef(null)
  const groupDeleted = useRef(false)

  const headers = headersFor(user)

  async function load() {
    if (groupDeleted.current) return

    const info = await fetch(
      `/api/groups/${group.id}/info`,
      { headers }
    )

    if (info.status === 404) {
      groupDeleted.current = true
      onBack()
      return
    }

    if (info.ok) {
      const data = await info.json()
      if (Array.isArray(data.members)) {
        setMembers(data.members)
      }
    }

    const res = await fetch(
      `/api/groups/${group.id}/messages`,
      { headers }
    )

    if (!res.ok) return

    const list = await res.json()
    setMessages(list)

    const s = await fetch(
      `/api/groups/${group.id}/state?seen=${document.visibilityState === 'visible'}`,
      { headers }
    )

    if (s.ok) {
      const state = await s.json()
      setTyping(state.typing || [])
      setReadIds(state.readByAll || [])
    }

    if (
      list.length &&
      document.visibilityState === 'visible'
    ) {
      localStorage.setItem(
        seenKey(user, group.id),
        list.at(-1).id
      )
    }
  }

  useEffect(() => {
    groupDeleted.current = false

    const run = () => load().catch(() => {})

    run()

    const id = setInterval(run, 3000)

    return () => clearInterval(id)
  }, [group.id])

  const scrollDown = () =>
    bottom.current?.scrollIntoView({ block: 'nearest' })

  useEffect(() => {
    scrollDown()
  }, [messages.at(-1)?.id])

  async function deliver(build) {
    const copies = {}

    for (const member of members) {
      copies[member] = await encryptFor(
        user,
        member,
        await build(member)
      )
    }

    const res = await fetch(
      `/api/groups/${group.id}/messages`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ copies }),
      }
    )

    if (!res.ok) throw new Error()

    await load()
  }

  async function send() {
    if (!text.trim()) return

    const plain = text
    setText('')

    try {
      await deliver(() =>
        reply ? `↪ ${reply}\n${plain}` : plain
      )

      setReply('')
      setNotice('')
    } catch {
      setText(plain)
      setNotice(
        'Not sent. Every member must have logged in once.'
      )
    }
  }

  async function upload(file) {
    setMenu(false)

    if (!file) return

    if (file.size > 19 * 1024 * 1024) {
      return setNotice(
        'File is too big (maximum 19 MB).'
      )
    }

    setNotice('Sending file...')

    try {
      await deliver((member) =>
        sendSecureFile(file, member, user.token)
      )

      setNotice('')
    } catch {
      setNotice('File not sent. Please try again.')
    }
  }

  const chosen = messages.find(
    (m) => m.id === selected
  )

  function startReply() {
    if (!chosen) return

    const words = readMessage(user.username, chosen)

    const quote = words.startsWith('\u0001')
      ? 'Attachment'
      : words.split('\n').pop().slice(0, 60)

    setReply(`${chosen.from}: ${quote}`)
    setSelected(null)
  }

  async function remove() {
    if (!selected) return

    if (
      !window.confirm(
        'Delete this message for everyone?'
      )
    ) {
      return
    }

    const res = await fetch(
      `/api/groups/${group.id}/messages/${selected}`,
      {
        method: 'DELETE',
        headers,
      }
    )

    if (!res.ok) {
      return setNotice('Could not delete.')
    }

    setSelected(null)
    load()
  }

  function handleTyping(value) {
    setText(value)

    if (Date.now() - lastTyping.current > 1500) {
      lastTyping.current = Date.now()

      fetch(
        `/api/groups/${group.id}/typing`,
        {
          method: 'POST',
          headers,
        }
      ).catch(() => {})
    }
  }

  function sendFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    upload(file)
  }

  const items = messages.map((m) => ({
    sender: m.from,
    text: readMessage(user.username, m),
  }))

  const option =
    'block w-full cursor-pointer rounded p-3 text-left hover:bg-gray-100'

  return (
    <>
      <div className="relative flex items-center gap-2 border-b border-gray-200 p-2 pr-3">
        {chosen && (
          <div className="absolute inset-0 z-30 flex items-center justify-between bg-emerald-700 px-3 text-white">
            <button
              aria-label="Cancel"
              className="text-2xl"
              onClick={() => setSelected(null)}
            >
              ←
            </button>

            <div className="flex gap-4 text-2xl">
              <button
                aria-label="Reply"
                onClick={startReply}
              >
                ↩️
              </button>

              {chosen.from === user.username && (
                <button
                  aria-label="Delete"
                  onClick={remove}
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
          onClick={onBack}
        >
          ←
        </button>

        <span className={icon}>👥</span>

        <div
          className="min-w-0 flex-1 cursor-pointer"
          onClick={() => setSettings(!settings)}
        >
          <p className="truncate font-semibold">
            {group.name}
          </p>

          <p className="truncate text-xs text-gray-500">
            {typing.length
              ? `${typing.join(', ')} typing...`
              : members.join(', ')}
          </p>
        </div>
        {members.length <= 4 && [['📞', false], ['🎥', true]].map(([label, video]) => (
          <button key={label} className="h-10 w-10 shrink-0 rounded-full bg-emerald-50"
            onClick={() => window.dispatchEvent(new CustomEvent('group-call', {
              detail: { group: { ...group, members }, video },
            }))}>{label}</button>
        ))}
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

      {settings && (
        <GroupSettings
          user={user}
          group={group}
          onClose={() => setSettings(false)}
          onLeft={onBack}
        />
      )}

      {ai && (
        <div className="max-h-[45%] space-y-3 overflow-y-auto border-b border-emerald-200 bg-emerald-50 p-3">
          <Summary
            items={items}
            token={user.token}
            me={user.username}
          />

          <AskChat
            items={items}
            token={user.token}
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto bg-gray-50 p-3">
        {messages.map((m, i) => (
          <div
            key={m.id}
            className={`mb-2 flex ${
              m.from === user.username
                ? 'justify-end'
                : 'justify-start'
            }`}
          >
            <span
              onClick={(e) =>
                !e.target.closest('button, a, audio, video') &&
                setSelected(
                  selected === m.id ? null : m.id
                )
              }
              className={`max-w-[80%] cursor-pointer whitespace-pre-wrap break-words rounded-2xl px-3 py-2 ${
                m.from === user.username
                  ? 'bg-emerald-200'
                  : 'bg-white shadow'
              } ${
                selected === m.id
                  ? 'ring-2 ring-emerald-700'
                  : ''
              }`}
            >
              {m.from !== user.username && (
                <b className="block text-xs text-emerald-700">
                  {m.from}
                </b>
              )}

              <Body
                text={items[i].text}
                token={user.token}
                onLoad={scrollDown}
              />

              <small className="ml-2 text-xs text-gray-500">
                {new Date(m.at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}

                {m.from === user.username &&
                  (readIds.includes(m.id) ? ' ✓✓' : ' ✓')}
              </small>
            </span>
          </div>
        ))}

        <div ref={bottom} />
      </div>

      {reply && (
        <div className="flex justify-between border-l-4 border-emerald-600 bg-gray-100 px-3 py-1 text-sm">
          <span className="truncate">
            ↪ {reply}
          </span>

          <button
            aria-label="Cancel reply"
            onClick={() => setReply('')}
          >
            ✖
          </button>
        </div>
      )}

      {camera && (
        <Camera
          onPhoto={upload}
          onClose={() => setCamera(false)}
        />
      )}

      {notice && (
        <p className="px-3 text-sm text-gray-600">
          {notice}
        </p>
      )}

      <div className="relative flex items-center gap-2 p-2">
        {menu && (
          <div className="absolute bottom-14 left-2 z-20 w-44 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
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

        {emoji && (
          <div className="absolute bottom-14 left-2 z-20 grid w-64 grid-cols-6 gap-1 rounded-xl border border-gray-200 bg-white p-2 text-2xl shadow-lg">
            {[
              '😀', '😂', '🥰', '😎',
              '🤔', '😢', '👍', '👎',
              '🙏', '❤️', '🔥', '🎉',
            ].map((e) => (
              <button
                key={e}
                onClick={() => {
                  setText((t) => (t + e).slice(0, 2000))
                  setEmoji(false)
                }}
              >
                {e}
              </button>
            ))}
          </div>
        )}

        <button
          aria-label="Attach"
          onClick={() => {
            setMenu(!menu)
            setEmoji(false)
          }}
          className="h-10 w-10 shrink-0 rounded-full bg-gray-100 text-2xl"
        >
          +
        </button>

        <button
          aria-label="Emoji"
          className="shrink-0 text-2xl"
          onClick={() => {
            setEmoji(!emoji)
            setMenu(false)
          }}
        >
          😊
        </button>

        <input
          className="min-w-0 flex-1 rounded-full border border-gray-300 px-4 py-2"
          placeholder="Message"
          value={text}
          maxLength={2000}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) =>
            e.key === 'Enter' && send()
          }
        />

        {text.trim() ? (
          <button
            className="rounded-full bg-emerald-600 px-4 py-2 text-white"
            onClick={send}
          >
            Send
          </button>
        ) : (
          <VoiceRecorder onRecord={upload} />
        )}
      </div>
    </>
  )
}
