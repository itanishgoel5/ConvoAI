
import { useEffect, useState } from 'react'
import { aiFetch, aiAllowed } from './Privacy'

const cache = new Map()
let queue = Promise.resolve()

export function TranslateButton({ language, onSelect, onOff }) {
  const [open, setOpen] = useState(false)

  function choose(name) {
    setOpen(false)
    if (aiAllowed()) onSelect(name)
  }

  return (
    <div className="relative">
      <button
        aria-label="Translate"
        onClick={() => (language ? onOff() : setOpen(!open))}
        className={`h-10 rounded-full px-3 ${language ? 'bg-emerald-600 text-white' : 'bg-emerald-50'}`}
      >
        🌐 {language && `${language} ✕`}
      </button>

      {open && !language && (
        <div className="absolute right-0 z-10 mt-1 w-36 rounded-xl border border-gray-200 bg-white p-2 shadow-lg">
          {['English', 'Hindi', 'Punjabi', 'Urdu'].map((name) => (
            <button
              key={name}
              className="block w-full rounded p-2 text-left hover:bg-gray-100"
              onClick={() => choose(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Translated({ text, language, token, onDone }) {
  const [result, setResult] = useState('')

  useEffect(() => {
    let active = true
    const key = `${language}|${text}`

    if (cache.has(key)) {
      setResult(cache.get(key))
      return
    }

    setResult('Translating...')

    queue = queue.then(async () => {
      if (!active) return

      try {
        const res = await aiFetch('/api/ai/translate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            consent: true,
            text: text.slice(0, 2000),
            language
          }),
        })

        if (!res.ok) throw new Error()

        const { translation } = await res.json()
        cache.set(key, translation)

        if (active) setResult(translation)
      } catch {
        if (active) setResult('Translation failed')
      }
    })

    return () => {
      active = false
    }
  }, [text, language, token])

  useEffect(() => {
    if (result) onDone?.()
  }, [result])

  return (
    <span className="block border-t border-gray-300 pt-1 text-sm text-emerald-800">
      {result}
    </span>
  )
}
