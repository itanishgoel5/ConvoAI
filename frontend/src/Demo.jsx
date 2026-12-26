import { useState } from 'react'

const chat = [
  ['them', 'Can we show the project demo on Friday?'],
  ['me', 'Yes, Friday is final.'],
  ['them', 'I will finish the database by Wednesday.'],
  ['me', 'Great, I will prepare the slides.'],
]

const features = [
  ['🔒 Encryption', 'Messages and files are encrypted in the browser, so the server stores only scrambled data.'],
  ['✨ AI summary', 'Sample result: Demo on Friday. Database by Wednesday (Asha). Slides (You).'],
  ['💡 Smart replies', 'Sample result: “Sounds good!” · “I’ll share the slides soon.” · “Need any help?”'],
  ['🌐 Translation', 'Sample result: “हाँ, शुक्रवार तय है।”'],
  ['🛡️ Privacy receipts', 'Shows what was sent to the AI, with phone numbers and emails hidden.'],
  ['📞 Calls and groups', 'Audio and video calls, group chats, photos, documents and voice notes.'],
]

export default function Demo({ onClose }) {
  const [active, setActive] = useState(0)

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-4 text-gray-900">
      <div className="mx-auto max-w-lg space-y-3">
        <div className="flex items-center justify-between">
          <b>ConvoAI demo · sample data</b>
          <button className="text-emerald-700" onClick={onClose}>✖ Close</button>
        </div>
        <p className="text-sm text-gray-600">A private chat app that turns conversations into clear next steps.</p>
        <div className="rounded-2xl bg-gray-50 p-3">
          {chat.map(([who, text]) => (
            <div key={text} className={`mb-2 flex ${who === 'me' ? 'justify-end' : 'justify-start'}`}>
              <span className={`max-w-[80%] rounded-2xl px-3 py-2 ${who === 'me' ? 'bg-emerald-200' : 'bg-white shadow'}`}>{text}</span>
            </div>
          ))}
        </div>
        <p className="font-semibold">Tap a feature</p>
        <div className="flex flex-wrap gap-2">
          {features.map(([name], i) => (
            <button key={name} onClick={() => setActive(i)}
              className={`rounded-full px-3 py-1 text-sm ${i === active ? 'bg-emerald-600 text-white' : 'bg-emerald-50'}`}>
              {name}
            </button>
          ))}
        </div>
        <p className="rounded-xl border border-emerald-200 p-3 text-sm">{features[active][1]}</p>
        <p className="text-xs text-gray-500">
          Built with React, Spring Boot, PostgreSQL, WebSocket, WebRTC and a local AI model.
          AI features run in the local setup, not on the free online version.
        </p>
      </div>
    </div>
  )
}