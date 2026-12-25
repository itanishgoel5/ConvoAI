
import { useState } from 'react'
import { aiFetch, aiAllowed } from './Privacy'

export default function SmartReply({ items, me, token, onPick }) {
  const [tone, setTone] = useState('friendly')
  const [replies, setReplies] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const selected = items
    .filter((m) => m.text && !m.text.startsWith('\u0001') && !m.text.startsWith('🔒'))
    .slice(-6)
    .map((m) => ({ sender: m.sender, text: m.text.slice(0, 2000) }))

  async function suggest() {
    if (!aiAllowed()) return

    setBusy(true)
    setError('')
    setReplies([])

    try {
      const res = await aiFetch('/api/ai/smart-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          consent: true,
          me,
          tone,
          messages: selected
        }),
      })

      if (!res.ok) throw new Error()

      setReplies((await res.json()).replies)
    } catch {
      setError('Could not get replies. Check the AI service.')
    }

    setBusy(false)
  }

  return (
    <div className="space-y-2 text-sm">
      <div className="flex gap-2">
        <button
          className="text-emerald-700 disabled:opacity-40"
          disabled={busy || !selected.length}
          onClick={suggest}
        >
          {busy ? 'Thinking...' : '💡 Suggest replies'}
        </button>

        <select
          value={tone}
          onChange={(e) => setTone(e.target.value)}
          className="rounded border border-gray-300"
        >
          <option value="friendly">Friendly</option>
          <option value="concise">Concise</option>
          <option value="formal">Formal</option>
          <option value="empathetic">Empathetic</option>
        </select>
      </div>

      {replies.map((r, i) => (
        <button
          key={i}
          className="block rounded-full border border-emerald-300 px-3 py-1 text-left"
          onClick={() => {
            onPick(r)
            setReplies([])
          }}
        >
          {r}
        </button>
      ))}

      <p className="text-red-600">{error}</p>
    </div>
  )
}
