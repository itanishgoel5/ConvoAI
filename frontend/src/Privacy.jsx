import { useEffect, useState } from 'react'

const key = () => `receipts:${JSON.parse(sessionStorage.getItem('user'))?.username}`
const load = () => JSON.parse(localStorage.getItem(key())) ?? []

export function aiFetch(url, options) {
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
  window.dispatchEvent(new Event('receipts'))
  return fetch(url, { ...options, body })
}

export default function PrivacyReceipts() {
  const [list, setList] = useState(load)

  useEffect(() => {
    const refresh = () => setList(load())
    window.addEventListener('receipts', refresh)
    return () => window.removeEventListener('receipts', refresh)
  }, [])

  return (
    <details className="rounded-xl border border-gray-200 p-2 text-sm">
      <summary className="font-semibold">🛡️ AI Privacy Receipts ({list.length})</summary>
      {list.map((r, i) => (
        <details key={r.at + i} className="mt-1">
          <summary>
            {new Date(r.at).toLocaleString()} · {r.feature} · {r.sent.length} text(s) · {r.hidden} hidden
          </summary>
          {r.sent.map((t, n) => <p key={n} className="ml-4 text-gray-600">{t}</p>)}
        </details>
      ))}
      {list.length > 0 && (
        <button className="mt-2 text-red-600 underline"
          onClick={() => { localStorage.removeItem(key()); setList([]) }}>Clear receipts</button>
      )}
    </details>
  )
}