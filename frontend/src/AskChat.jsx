import { useState } from 'react'
import { aiFetch } from './Privacy'
export default function AskChat({ items, token }) {
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function ask() {
    const sent = items
      .filter((m) => m.text && !m.text.startsWith('\u0001') && !m.text.startsWith('🔒'))
      .slice(-30)
      .map((m) => ({ sender: m.sender, text: m.text.slice(0, 2000) }))
    if (!question.trim() || !sent.length) return
    if (!window.confirm(`Send your question and the last ${sent.length} messages through the ConvoAI server to its local AI?`)) return
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const res = await aifetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ consent: true, question, messages: sent }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setResult({ ...data, used: data.sources.map((n) => sent[n - 1]).filter(Boolean) })
    } catch {
      setError('Could not answer. Check the AI service.')
    }
    setBusy(false)
  }

  return (
    <div className="space-y-1 text-sm">
      <div className="flex gap-2">
        <input value={question} maxLength={300} placeholder="Ask this chat..."
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !busy && ask()}
          className="w-full rounded border border-gray-300 p-1" />
        <button className="text-emerald-700 disabled:opacity-40" disabled={busy} onClick={ask}>
          {busy ? 'Thinking...' : 'Ask'}
        </button>
      </div>
      <p className="text-red-600">{error}</p>
      {result && (
        <div className="rounded border border-emerald-200 p-2">
          <p>{result.found && result.used.length ? result.answer : "I couldn't find that in these messages."}</p>
          {result.found && result.used.map((m, i) => (
            <p key={i} className="text-gray-500">{m.sender}: {m.text}</p>
          ))}
          <button className="underline" onClick={() => setResult(null)}>Close</button>
        </div>
      )}
    </div>
  )
}