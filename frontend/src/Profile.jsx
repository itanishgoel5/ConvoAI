import { useEffect, useState } from 'react'

const auth = (token) => ({ Authorization: `Bearer ${token}` })

function useProfile(username, token) {
  const [profile, setProfile] = useState({})

  useEffect(() => {
    let active = true
    const load = () => fetch(`/api/profile/${encodeURIComponent(username)}`, { headers: auth(token) })
      .then((res) => (res.ok ? res.json() : {}))
      .then((p) => active && setProfile(p))
      .catch(() => {})
    load()
    window.addEventListener('profile', load)
    return () => {
      active = false
      window.removeEventListener('profile', load)
    }
  }, [username, token])

  return profile
}

export function Avatar({ username, token }) {
  const { photo } = useProfile(username, token)
  return photo
    ? <img src={photo} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
    : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-lg uppercase text-white">{username[0]}</span>
}

export function Name({ username, token }) {
  return useProfile(username, token).displayName || username
}

export default function ProfileEditor({ user }) {
  const [form, setForm] = useState(null)
  const [message, setMessage] = useState('')
  const saved = useProfile(user.username, user.token)
  const value = form ?? saved

  async function pickPhoto(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const image = await createImageBitmap(file)
      const side = Math.min(image.width, image.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 128, 128)
      setForm({ ...value, photo: canvas.toDataURL('image/jpeg', 0.8) })
    } catch {
      setMessage('Please choose a JPG or PNG photo.')
    }
  }

  async function save() {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { ...auth(user.token), 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    })
    setMessage(res.ok ? 'Saved' : 'Could not save')
    if (res.ok) window.dispatchEvent(new Event('profile'))
  }

  const box = 'w-full rounded border border-gray-300 p-2'

  return (
    <details className="rounded-xl border border-gray-200 p-2 text-sm">
      <summary className="font-semibold">👤 My profile</summary>
      <div className="mt-2 space-y-2">
        {value.photo && <img src={value.photo} alt="" className="mx-auto h-20 w-20 rounded-full" />}
        <input type="file" accept="image/*" onChange={pickPhoto} />
        <input className={box} placeholder="Your name" maxLength={40} value={value.displayName || ''}
          onChange={(e) => setForm({ ...value, displayName: e.target.value })} />
        <input className={box} placeholder="About" maxLength={140} value={value.about || ''}
          onChange={(e) => setForm({ ...value, about: e.target.value })} />
        <button className="w-full rounded-full bg-emerald-600 py-2 text-white" onClick={save}>Save</button>
        <p>{message}</p>
      </div>
    </details>
  )
}