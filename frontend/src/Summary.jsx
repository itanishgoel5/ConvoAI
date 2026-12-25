
import { useState } from 'react'
import { aiFetch, aiAllowed } from './Privacy'
import { addTask } from './Tasks'

export default function Summary({ items, token, me }) {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [sent, setSent] = useState([])

  const usable = items.filter(
    (m) => m.text && !m.text.startsWith('\u0001') && !m.text.startsWith('🔒')
  )

  const selected = usable
    .slice(-count)
    .map((m) => ({ sender: m.sender, text: m.text.slice(0, 2000) }))

  async function run() {
    if (!aiAllowed()) return

    setBusy(true)
    setError('')
    setResult(null)
    setSent(selected)

    try {
      const res = await aiFetch('/api/ai/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ consent: true, messages: selected }),
      })

      if (!res.ok) throw new Error(`Server returned ${res.status}`)

      setResult(await res.json())
    } catch (e) {
      console.error(e)
      setError(`Summary failed: ${e.message}`)
    }

    setBusy(false)
  }

  const section = (title, list, line) => (
    <div>
      <b>{title}</b>

      {list.length === 0 && (
        <p className="text-gray-500">None found</p>
      )}

      {list.map((x, i) => (
        <details key={i}>
          <summary>{line(x)}</summary>

          <p className="ml-4 text-gray-600">
            {sent[x.source - 1]
              ? `${sent[x.source - 1].sender}: ${sent[x.source - 1].text}`
              : 'Source not identified'}
          </p>
        </details>
      ))}
    </div>
  )

  if (!open) {
    return (
      <button
        className="text-sm text-emerald-700"
        onClick={() => setOpen(true)}
      >
        ✨ Summarise chat
      </button>
    )
  }

  return (
    <div className="space-y-2 rounded-xl border border-emerald-200 bg-white p-3 text-sm">
      <p>
        The selected messages will be sent through the ConvoAI server to its local AI.
        This is optional.
      </p>

      <select
        value={count}
        onChange={(e) => setCount(Number(e.target.value))}
        className="rounded border border-gray-300 p-1"
      >
        <option value={10}>Last 10 messages</option>
        <option value={25}>Last 25 messages</option>
        <option value={50}>Last 50 messages</option>
      </select>

      <div className="flex gap-2">
        <button
          disabled={busy || selected.length === 0}
          onClick={run}
          className="rounded bg-emerald-600 px-3 py-1 text-white disabled:opacity-40"
        >
          {busy ? 'Summarising...' : `Summarise ${selected.length}`}
        </button>

        <button
          className="rounded border border-gray-300 px-3 py-1"
          onClick={() => setOpen(false)}
        >
          Close
        </button>
      </div>

      <p className="text-red-600">{error}</p>

      {result && (
        <div className="space-y-2">
          <p>{result.overview}</p>

          {section('Tasks', result.action_items, (x) => (
            <>
              {x.task} ({x.owner || 'owner unknown'}, {x.deadline || 'no deadline'})

              <button
                className="ml-2 text-emerald-700 underline"
                onClick={(e) => {
                  e.preventDefault()
                  addTask(me, x)
                }}
              >
                + Add
              </button>
            </>
          ))}

          {section('Decisions', result.decisions, (x) => x.text)}

          {section('Open questions', result.open_questions, (x) => x.text)}

          <p className="text-gray-500">
            AI can make mistakes. Click an item to check its source.
          </p>
        </div>
      )}
    </div>
  )
}
