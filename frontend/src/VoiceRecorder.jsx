import { useEffect, useRef, useState } from 'react'

export default function VoiceRecorder({ onRecord }) {
  const [recording, setRecording] = useState(false)
  const recorder = useRef(null)
  const keep = useRef(false)

  useEffect(() => () => stop(false), [])

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks = []
      const r = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      r.ondataavailable = (e) => chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (keep.current) onRecord(new File(chunks, 'voice.webm', { type: 'audio/webm' }))
      }
      recorder.current = r
      r.start()
      setRecording(true)
    } catch {
      alert('Microphone not available or permission denied')
    }
  }

  function stop(send) {
    keep.current = send
    if (recorder.current?.state === 'recording') recorder.current.stop()
    setRecording(false)
  }

  if (!recording) {
    return <button type="button" aria-label="Record voice note" onClick={start}
      className="h-10 w-10 shrink-0 rounded-full bg-gray-100">🎤</button>
  }

  return (
    <div className="flex shrink-0 gap-1">
      <button type="button" aria-label="Cancel recording" onClick={() => stop(false)}
        className="h-10 w-10 rounded-full bg-gray-100">✖</button>
      <button type="button" aria-label="Send voice note" onClick={() => stop(true)}
        className="h-10 animate-pulse rounded-full bg-red-600 px-3 text-white">● Send</button>
    </div>
  )
}