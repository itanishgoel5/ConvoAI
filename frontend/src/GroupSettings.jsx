import { useEffect, useState } from 'react'

export default function GroupSettings({ user, group, onClose, onLeft }) {
  const [info, setInfo] = useState({ members: [], admin: '' })
  const [search, setSearch] = useState('')
  const [people, setPeople] = useState([])
  const [error, setError] = useState('')
  const headers = { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' }
  const base = `/api/groups/${group.id}`
  const isAdmin = info.admin === user.username

  async function load() {
    const res = await fetch(`${base}/info`, { headers })
    if (res.ok) setInfo(await res.json())
  }

  useEffect(() => { load() }, [group.id])

  useEffect(() => {
    if (!search) return setPeople([])
    fetch(`/api/users?q=${encodeURIComponent(search)}`, { headers })
      .then((res) => (res.ok ? res.json() : []))
      .then(setPeople)
  }, [search])

  async function add(username) {
    const res = await fetch(`${base}/members`, { method: 'POST', headers, body: JSON.stringify({ username }) })
    setError(res.ok ? '' : 'Could not add this friend.')
    setSearch('')
    load()
  }

  async function remove(username) {
    const leaving = username === user.username
    if (!window.confirm(leaving ? 'Leave this group?' : `Remove ${username}?`)) return
    const res = await fetch(`${base}/members/${encodeURIComponent(username)}`, { method: 'DELETE', headers })
    if (!res.ok) return setError('Could not do that.')
    if (leaving) onLeft()
    else load()
  }

  return (
    <div className="max-h-[60%] space-y-2 overflow-y-auto border-b border-gray-200 bg-white p-3 text-sm">
      <div className="flex justify-between">
        <b>{info.members.length} members</b>
        <button onClick={onClose}>✖</button>
      </div>
      {info.members.map((m) => (
        <div key={m} className="flex justify-between">
          <span>{m} {m === info.admin && <small className="text-emerald-700">admin</small>}</span>
          {isAdmin && m !== user.username && (
            <button className="text-red-600" onClick={() => remove(m)}>Remove</button>
          )}
        </div>
      ))}
      {isAdmin && (
        <>
          <input className="w-full rounded border border-gray-300 p-2" placeholder="Search a friend to add"
            value={search} onChange={(e) => setSearch(e.target.value.toLowerCase().trim())} />
          {people.filter((p) => !info.members.includes(p)).map((p) => (
            <button key={p} className="block text-emerald-700" onClick={() => add(p)}>+ {p}</button>
          ))}
        </>
      )}
      <p className="text-red-600">{error}</p>
      <button className="w-full rounded-full border border-red-300 py-2 text-red-600"
        onClick={() => remove(user.username)}>Leave group</button>
    </div>
  )
}