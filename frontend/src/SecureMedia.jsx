import { useEffect, useState } from 'react'

const MARK = '\u0001file:'
const SHOWN = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm','audio/webm']
const toText = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export async function sendSecureFile(file, peer, token) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await file.arrayBuffer())
  const form = new FormData()
  form.append('file', new Blob([locked]), 'file.bin')
  const res = await fetch(`/api/secure-files/${encodeURIComponent(peer)}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
  })
  if (!res.ok) throw new Error('Upload failed')
  const { id } = await res.json()
  return MARK + JSON.stringify({
    id, iv: toText(iv), key: toText(await crypto.subtle.exportKey('raw', key)),
    type: file.type, name: file.name.slice(-100),
  })
}

function SecureFile({ file, token, onLoad }) {
  const [url, setUrl] = useState('')
  const type = SHOWN.includes(file.type) ? file.type : 'application/octet-stream'

  useEffect(() => {
    let objectUrl
    let active = true
    async function open() {
      const res = await fetch(`/api/secure-files/${file.id}`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) return
      const key = await crypto.subtle.importKey('raw', toBytes(file.key), 'AES-GCM', false, ['decrypt'])
      const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(file.iv) }, key, await res.arrayBuffer())
      if (!active) return
      objectUrl = URL.createObjectURL(new Blob([data], { type }))
      setUrl(objectUrl)
    }
    open().catch(console.error)
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [file.id, token])

  if (!url) return <span>Loading file...</span>
  if (type.startsWith('image/')) return <img src={url} alt={file.name} onLoad={onLoad} className="max-h-60 rounded" />
  if (type.startsWith('video/')) return <video src={url} controls onLoadedData={onLoad} className="max-h-60 rounded" />
    if (type.startsWith('audio/')) return <audio src={url} controls onLoadedData={onLoad} className="w-56" />
  return <a href={url} download={file.name} className="underline">📄 {file.name}</a>
}

export default function Body({ text, token, onLoad }) {
  if (!text.startsWith(MARK)) return text
  return <SecureFile file={JSON.parse(text.slice(MARK.length))} token={token} onLoad={onLoad} />
}