

import { useEffect, useState } from 'react'
import Chat from './Chat'
import TaskBoard from './Tasks'
import PrivacyReceipts from './Privacy'
import { publishKeys } from './keys'
import GroupCall from './GroupCall'
import ProfileEditor from './Profile'

export default function App() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('user')) || null
    } catch {
      return null
    }
  })
  const [message, setMessage] = useState('')
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    sessionStorage.setItem('user', JSON.stringify(user))

    if (user) {
      publishKeys(user).catch(console.error)
    }
  }, [user])

    async function submit(action) {
    setMessage('')
    try {
      const res = await fetch(`/api/auth/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ username, password })
  })

      if (res.status === 409) {
        return setMessage('This name is already taken.')
      }

      if (res.status === 401) {
        return setMessage('Wrong name or password.')
      }

      if (res.status === 400) {
        return setMessage(
          'Name: 3 or more small letters or numbers. Password: 8 or more characters.'
        )
      }

      if (res.status === 429) {
        return setMessage(
          'Too many wrong tries. Wait 15 minutes.'
        )
      }

      if (!res.ok) throw new Error()

      if (action === 'login') {
        setUser(await res.json())
      } else {
        setMessage('Account created. Now tap Log in.')
      }
    } catch {
      setMessage('Cannot connect. Please try again.')
    }
  }

  const box =
    'w-full rounded-full border border-gray-300 px-4 py-3'

  if (!user) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-emerald-50 p-4 text-gray-900">
        <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow">

          <h1 className="text-center text-3xl font-bold text-emerald-700">
            ConvoAI
          </h1>

          <p className="text-center text-gray-500">
            Private chat with smart help
          </p>

          <input
            className={box}
            placeholder="Your name"
            autoCapitalize="none"
            value={username}
            onChange={(e) =>
              setUsername(e.target.value.toLowerCase().trim())
            }
          />

          <input
            className={box}
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) =>
              e.key === 'Enter' && submit('login')
            }
          />

          <button
            className="w-full rounded-full bg-emerald-600 py-3 text-white"
            onClick={() => submit('login')}
          >
            Log in
          </button>

          <button
            className="w-full py-2 text-emerald-700"
            onClick={() => submit('register')}
          >
            Create new account
          </button>

          <p className="text-center text-sm text-red-600">
            {message}
          </p>

        </div>
      </main>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-white text-gray-900">

      {/* Header */}
      <header className="flex items-center justify-between bg-emerald-700 px-4 py-3 text-white">

        <b className="text-xl">
          ConvoAI
        </b>

        <button
          aria-label="Menu"
          className="text-2xl"
          onClick={() => setMenu(!menu)}
        >
          ☰
        </button>

      </header>

      {/* Menu */}
      {menu && (
        <div className="absolute right-2 top-14 z-30 max-h-[75dvh] w-80 max-w-[95vw] space-y-2 overflow-y-auto rounded-xl border border-gray-200 bg-white p-3 shadow-xl">

          <p className="font-semibold">
            {user.username}
          </p>
          <ProfileEditor user={user} />
          <TaskBoard me={user.username} />

          <PrivacyReceipts />

          <button
            className="w-full rounded-full border border-gray-300 py-2"
            onClick={async () => {
              const answer =
                await window.Notification?.requestPermission()

              alert(
                answer === 'granted'
                  ? 'Notifications are on'
                  : 'Notifications are blocked in this browser'
              )
            }}
          >
            🔔 Turn on notifications
          </button>

          <button
            className="w-full rounded-full border border-gray-300 py-2 text-red-600"
            onClick={() => {
              setMenu(false)
              setUser(null)
            }}
          >
            Log out
          </button>

        </div>
      )}

      {/* Chat only, no separate Groups screen */}
      <Chat user={user} />
      <GroupCall user={user} />
    </div>
  )
}

