import { useEffect, useState } from 'react'

const GITHUB = 'https://github.com/YOUR-USERNAME/ConvoAI'
const chat = [
  ['Asha', 'Can we show the project demo on Friday?', 'qP8x…Lm2vA9'],
  ['You', 'Yes, Friday is final.', 'Zk41…c0RtYe'],
  ['Asha', 'I will finish the database by Wednesday.', 'mN7d…Qs5hUx'],
  ['You', 'Great, I will prepare the slides.', 'B2fW…9pKaTn'],
]
const stack = ['React', 'Spring Boot', 'PostgreSQL', 'WebSocket', 'WebRTC', 'FastAPI', 'Local LLM']
const more = ['📞 Audio and video calls', '👥 Group chats', '🎤 Voice notes', '📎 Encrypted files',
  '🌐 Translation', '💡 Smart replies', '📋 Task board', '🛡️ AI privacy receipts']

export default function Demo({ onClose }) {
  const [count, setCount] = useState(1)
  const [server, setServer] = useState(false)
  const [summary, setSummary] = useState(false)

  useEffect(() => {
    if (count >= chat.length) return
    const id = setTimeout(() => setCount(count + 1), 900)
    return () => clearTimeout(id)
  }, [count])

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-4 text-gray-900">
      <div className="mx-auto max-w-lg space-y-4">
        <div className="flex justify-between">
          <b>ConvoAI · interactive demo</b>
          <button className="text-emerald-700" onClick={onClose}>✖ Close</button>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold">Private chat that turns talk into next steps</h2>
          <p className="text-sm text-gray-500">Sample data. No account needed.</p>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={server} onChange={() => setServer(!server)} />
          🔒 Show what the server sees
        </label>
        <div className="min-h-64 rounded-2xl bg-gray-50 p-3">
          {chat.slice(0, count).map(([who, text, locked]) => (
            <div key={text} className={`mb-2 flex ${who === 'You' ? 'justify-end' : 'justify-start'}`}>
              <span className={`max-w-[80%] rounded-2xl px-3 py-2 ${who === 'You' ? 'bg-emerald-200' : 'bg-white shadow'} ${server ? 'font-mono text-xs' : ''}`}>
                {server ? `e2ee: ${locked}` : text}
              </span>
            </div>
          ))}
        </div>

        <button className="w-full rounded-full bg-emerald-600 py-3 font-semibold text-white" onClick={() => setSummary(true)}>
          ✨ Summarise this chat
        </button>
        {summary && (
          <div className="space-y-1 rounded-xl border border-emerald-200 p-3 text-sm">
            <p><b>Decision:</b> Demo on Friday</p>
            <p><b>Task:</b> Asha finishes the database by Wednesday</p>
            <p><b>Task:</b> You prepare the slides</p>
            <p className="text-gray-500">Sample result. The real app uses a local AI model and asks permission first.</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-sm">
          {more.map((f) => <p key={f} className="rounded-xl bg-emerald-50 p-2">{f}</p>)}
        </div>
        <div className="flex flex-wrap gap-2">
          {stack.map((s) => <span key={s} className="rounded-full border border-gray-300 px-3 py-1 text-xs">{s}</span>)}
        </div>
        <a href={GITHUB} target="_blank" rel="noreferrer"
          className="block rounded-full border border-gray-900 py-2 text-center font-semibold">
          View code on GitHub
        </a>
        <p className="text-xs text-gray-500">AI features run in the local setup, not on the free online version.</p>
      </div>
    </div>
  )
}