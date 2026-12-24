import { useEffect, useState } from 'react'
import Chat from './Chat'
import { publishKeys } from './keys'
import TaskBoard from './Tasks'
import PrivacyReceipts from './Privacy'
async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    if (res.status === 409) throw new Error('Username already taken')
    if (res.status === 401) throw new Error('Wrong username or password')
    if (res.status === 400) throw new Error('Username: 3-30 small letters, numbers or _. Password: 8+ characters.')
    throw new Error('Server error. Is the backend running?')
  }
  return res.json()
}

export default function App() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user')))
  const [message, setMessage] = useState('')

  useEffect(() => {
    sessionStorage.setItem('user', JSON.stringify(user))
    if (user) publishKeys(user).catch(console.error)
  }, [user])

  async function submit(action) {
    setMessage('')
    try {
      const data = await post(`/api/auth/${action}`, { username, password })
      if (action === 'login') setUser(data)
      else setMessage('Account created. Now click Log in.')
    } catch (e) {
      setMessage(e.message)
    }
  }

  const box = 'w-full rounded border border-gray-300 p-2'

  return (
    <main className="min-h-screen flex items-center justify-center bg-emerald-50 p-4">
      <div className={`w-full ${user ? 'max-w-3xl' : 'max-w-sm'} space-y-3 rounded-xl bg-white p-6 text-gray-900 shadow`}>
        <h1 className="text-2xl font-bold text-emerald-700">ConvoAI</h1>
        {user ? (
          <>
            <p>Welcome, {user.username}!</p>
            <Chat user={user} />
                        <TaskBoard me={user.username} />
                                    <PrivacyReceipts />
            <button className={box} onClick={() => setUser(null)}>Log out</button>
          </>
        ) : (
          <>
            <input className={box} placeholder="Username" value={username}
              onChange={(e) => setUsername(e.target.value)} />
            <input className={box} placeholder="Password" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} />
            <button className="w-full rounded bg-emerald-600 p-2 text-white"
              onClick={() => submit('login')}>Log in</button>
            <button className={box} onClick={() => submit('register')}>Create account</button>
            <p className="text-sm text-gray-600">{message}</p>
          </>
        )}
      </div>
    </main>
  )
}