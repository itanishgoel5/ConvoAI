import { useEffect, useState } from 'react'

export default function Media({ id, type, token, onLoad }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    let objectUrl
    let active = true
    fetch(`/api/attachments/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || !active) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, token])

  if (!url) return <span>Loading...</span>
    if (type.startsWith('application/'))
    return <a href={url} download={name} className="underline">📄 {name}</a>
  return type.startsWith('image/')
    ? <img src={url} alt="attachment" onLoad={onLoad} className="max-h-60 rounded" />
    : <video src={url} controls onLoadedData={onLoad} className="max-h-60 rounded" />
}