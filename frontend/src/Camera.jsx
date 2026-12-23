import { useEffect, useRef } from 'react'

export default function Camera({ onPhoto, onClose }) {
  const video = useRef(null)

  useEffect(() => {
    let stream
    let closed = false
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((s) => {
        if (closed) return s.getTracks().forEach((t) => t.stop())
        stream = s
        video.current.srcObject = s
      })
      .catch(() => {
        alert('Camera not available or permission denied')
        onClose()
      })
    return () => {
      closed = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  function capture() {
    const v = video.current
    if (!v.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = v.videoWidth
    canvas.height = v.videoHeight
    canvas.getContext('2d').drawImage(v, 0, 0)
    canvas.toBlob((blob) => {
      onPhoto(new File([blob], 'photo.jpg', { type: 'image/jpeg' }))
      onClose()
    }, 'image/jpeg', 0.9)
  }

  return (
    <div className="space-y-2 rounded border border-gray-300 p-2">
      <video ref={video} autoPlay playsInline muted className="w-full rounded bg-black" />
      <button className="mr-2 rounded bg-emerald-600 px-4 py-2 text-white" onClick={capture}>Capture and send</button>
      <button className="rounded border border-gray-300 px-4 py-2" onClick={onClose}>Cancel</button>
    </div>
  )
}