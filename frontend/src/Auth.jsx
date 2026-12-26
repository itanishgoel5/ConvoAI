import { useState } from 'react'
import Demo from './Demo'
const empty = { fullName: '', email: '', username: '', password: '', confirm: '' }

export default function Auth({ onLogin }) {
  const [signup, setSignup] = useState(false)
  const [form, setForm] = useState(empty)
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState('')
  const [demo, setDemo] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (signup && form.password !== form.confirm) return setMessage('Passwords do not match.')
    const { confirm, ...details } = form
    try {
      const res = await fetch(`/api/auth/${signup ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signup ? details : { username: form.username, password: form.password }),
      })
      if (res.status === 409) return setMessage('Username or email is already used.')
      if (res.status === 401) return setMessage('Wrong username or password.')
      if (res.status === 429) return setMessage('Too many wrong tries. Wait 15 minutes.')
      if (res.status === 400) return setMessage('Check your details. Username: 3+ small letters or numbers. Password: 8+.')
      if (!res.ok) throw new Error()
      if (!signup) return onLogin(await res.json())
      setSignup(false)
      setForm({ ...empty, username: form.username })
      setMessage('Account created. Please log in.')
    } catch {
      setMessage('Cannot connect. Please try again.')
    }
  }

  const field = (name, label, type = 'text') => (
    <label className="block text-sm font-semibold text-gray-700">
      {label}
      <input required type={type} value={form[name]} autoCapitalize="none"
        className="mt-1 w-full rounded-xl border border-gray-300 px-4 py-2.5 font-normal"
        onChange={(e) => setForm({ ...form, [name]: name === 'username' ? e.target.value.toLowerCase().trim() : e.target.value })} />
    </label>
  )

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 text-gray-900">
      <div className="w-full max-w-sm">
        <h1 className="text-center text-3xl">ConvoAI</h1>
                <p className="text-center text-sm">🔒 Encrypted chat · ✨ AI help · 📞 Calls</p>
        <button type="button" onClick={() => setDemo(true)}
          className="my-2 w-full rounded-full border border-emerald-600 py-2 font-semibold text-emerald-700">
          ▶ Try the demo (no account needed)
        </button>
        {demo && <Demo onClose={() => setDemo(false)} />}
        <p className="mb-4 text-center text-gray-500">{signup ? 'Create your account' : 'Welcome back'}</p>
        <form onSubmit={submit} className="space-y-3">
          {signup && field('fullName', 'Full name')}
          {signup && field('email', 'Email', 'email')}
          {field('username', 'Username')}
          {field('password', 'Password', show ? 'text' : 'password')}
          {signup && field('confirm', 'Confirm password', show ? 'text' : 'password')}
          <label className="flex gap-2 text-sm">
            <input type="checkbox" checked={show} onChange={() => setShow(!show)} /> Show password
          </label>
          <button className="w-full rounded-full bg-emerald-600 py-3 font-semibold text-white">
            {signup ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p className="mt-2 text-center text-sm text-red-600">{message}</p>
        <button className="w-full py-2 text-sm text-emerald-700" onClick={() => { setSignup(!signup); setMessage('') }}>
          {signup ? 'I already have an account' : 'Create new account'}
        </button>
      </div>
    </main>
  )
}