import { useState } from 'react'

const slides = [
  ['👋', 'Welcome to ConvoAI', 'Private chat that turns talk into next steps.', '#6d4aff', '#c026d3'],
  ['🔍', 'Find your friends', 'Type their exact username to start a chat. Tap New group for a group.', '#0ea5e9', '#6366f1'],
  ['💬', 'Share anything', 'Tap + for photos, videos and documents, or 🎤 for a voice note.', '#10b981', '#0891b2'],
  ['📞', 'Call face to face', 'Make audio and video calls with friends and small groups.', '#f59e0b', '#ef4444'],
  ['✨', 'Smart help', 'Summaries, reply ideas and translation. Available when the AI server is running.', '#8b5cf6', '#ec4899'],
  ['🔒', 'Private by design', 'Messages and files are encrypted. Old chats can be read only in this browser.', '#1e1b4b', '#5632e6'],
]

export default function Welcome({ user }) {
  const key = `welcomed:${user.username}`
  const [open, setOpen] = useState(() => !localStorage.getItem(key))
  const [page, setPage] = useState(0)
  const [icon, title, text, from, to] = slides[page]
  const last = page === slides.length - 1

  function close() {
    localStorage.setItem(key, 'yes')
    setOpen(false)
    setPage(0)
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-gray-50">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl"
          style={{ background: 'linear-gradient(135deg, #6d4aff, #ec4899)' }}>🤖</span>
        <span>
          <b className="block">ConvoAI Guide</b>
          <small className="text-gray-500">Take the tour</small>
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-white text-center text-gray-900 shadow-2xl"
            style={{ animation: 'pop 0.35s ease backwards' }}>
            <div key={page} className="relative flex h-56 items-center justify-center overflow-hidden"
              style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
              <span className="absolute -left-10 -top-10 h-36 w-36 rounded-full bg-white/15" />
              <span className="absolute -bottom-12 -right-8 h-44 w-44 rounded-full bg-white/15" />
              <span className="flex h-28 w-28 items-center justify-center rounded-full bg-white text-6xl shadow-xl"
                style={{ animation: 'pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) backwards' }}>{icon}</span>
              <button className="absolute right-3 top-3 text-sm text-white/90" onClick={close}>Skip</button>
            </div>

            <div key={`text-${page}`} className="min-h-32 px-6 pt-5" style={{ animation: 'rise 0.4s ease backwards' }}>
              <h2 className="text-2xl font-extrabold">{title}</h2>
              <p className="mt-2 text-gray-500">{text}</p>
            </div>

            <div className="flex justify-center gap-2">
              {slides.map((s, i) => (
                <button key={s[1]} aria-label={`Page ${i + 1}`} onClick={() => setPage(i)}
                  className={`h-2 rounded-full transition-all ${i === page ? 'w-7 bg-emerald-600' : 'w-2 bg-gray-300'}`} />
              ))}
            </div>

            <div className="flex gap-2 p-5">
              {page > 0 && (
                <button className="rounded-full border border-gray-300 px-5" onClick={() => setPage(page - 1)}>Back</button>
              )}
              <button className="flex-1 rounded-full py-3 font-semibold text-white"
                style={{ background: `linear-gradient(90deg, ${from}, ${to})` }}
                onClick={() => (last ? close() : setPage(page + 1))}>
                {last ? 'Start chatting 🚀' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}