import { useEffect, useState } from 'react'

const me = () => JSON.parse(sessionStorage.getItem('user'))?.username
const key = () => `receipts:${me()}`
const permission = () => `ai-allowed:${me()}`
const load = () => JSON.parse(localStorage.getItem(key())) ?? []
const allowed = () => localStorage.getItem(permission()) === 'yes'
const changed = () => window.dispatchEvent(new Event('receipts'))

export function aiAllowed() {
  if (allowed()) return true
  if (!window.confirm('Allow AI help?\n\nWhen you use an AI feature, including auto translate, the messages it needs are sent through the ConvoAI server to its AI. You can turn this off in the menu.')) return false
  localStorage.setItem(permission(), 'yes')
  changed()
  return true
}

export function aiFetch(url, options) {
  if (!allowed()) return Promise.resolve(new Response(null, { status: 403 }))
  let hidden = 0
  const sent = []
  const body = JSON.stringify(JSON.parse(options.body), (name, value) => {
    if ((name !== 'text' && name !== 'question') || typeof value !== 'string') return value
    const safe = value
      .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, () => { hidden++; return '[email]' })
      .replace(/\+?\d[\d\s-]{8,}\d/g, (found) => {
        if (found.replace(/\D/g, '').length < 10) return found
        hidden++
        return '[phone]'
      })
    sent.push(safe)
    return safe
  })
  const receipt = { at: new Date().toISOString(), feature: url.split('/').pop(), hidden, sent }
  localStorage.setItem(key(), JSON.stringify([receipt, ...load()].slice(0, 20)))
  changed()
  return fetch(url, { ...options, body })
}

export default function PrivacyReceipts() {
  const [list, setList] = useState(load)
  const [on, setOn] = useState(allowed)

  useEffect(() => {
    const refresh = () => { setList(load()); setOn(allowed()) }
    window.addEventListener('receipts', refresh)
    return () => window.removeEventListener('receipts', refresh)
  }, [])

  return (
    <details className="rounded-xl border border-gray-200 p-2 text-sm">
      <summary className="font-semibold">🛡️ AI and privacy</summary>
      <p className="mt-2">AI help is {on ? 'on' : 'off'}.</p>
      {on && (
        <button className="text-red-600 underline"
          onClick={() => { localStorage.removeItem(permission()); changed() }}>Turn off AI help</button>
      )}
      {list.map((r, i) => (
        <details key={r.at + i} className="mt-1">
          <summary>
            {new Date(r.at).toLocaleString()} · {r.feature} · {r.sent.length} text(s) · {r.hidden} hidden
          </summary>
          {r.sent.map((t, n) => <p key={n} className="ml-4 text-gray-600">{t}</p>)}
        </details>
      ))}
      {list.length > 0 && (
        <button className="mt-2 block underline"
          onClick={() => { localStorage.removeItem(key()); changed() }}>Clear history</button>
      )}
    </details>
  )
}