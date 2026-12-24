import init, { Account, Session } from '@dtelecom/vodozemac-wasm'

let isReady = false
const ready = init().then(() => { isReady = true })

const load = (name, empty) => JSON.parse(localStorage.getItem(name)) ?? empty
const save = (name, value) => localStorage.setItem(name, JSON.stringify(value))
const remember = (me, secret, text) => save(`msgs:${me}`, { ...load(`msgs:${me}`, {}), [secret]: text })

export async function publishKeys(user) {
  await ready
  const name = `keys:${user.username}`
  let saved = load(name, null)
  if (!saved) {
    const account = new Account()
    account.generateFallbackKey()
    const identityKey = JSON.parse(account.identityKeys()).curve25519
    const fallbackKey = Object.values(JSON.parse(account.fallbackKey()).curve25519)[0]
    account.markKeysAsPublished()
    saved = { account: account.pickle(), identityKey, fallbackKey }
    save(name, saved)
  }
  const res = await fetch('/api/keys', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
    body: JSON.stringify({ identityKey: saved.identityKey, fallbackKey: saved.fallbackKey }),
  })
  if (!res.ok) throw new Error('Could not publish keys')
}

export async function encryptFor(user, peer, text) {
  await ready
  const name = `sessions:${user.username}:${peer}`
  if (!load(name, []).length) {
    const res = await fetch(`/api/keys/${encodeURIComponent(peer)}`, {
      headers: { Authorization: `Bearer ${user.token}` },
    })
    if (!res.ok) throw new Error('No keys for this user')
    const theirs = await res.json()
    if (!load(name, []).length) {
      const account = Account.fromPickle(load(`keys:${user.username}`).account)
      save(name, [account.createOutboundSession(theirs.identityKey, theirs.fallbackKey).pickle()])
    }
  }
  const list = load(name, [])
  const session = Session.fromPickle(list[0])
  const secret = 'e2ee:' + session.encrypt(text)
  list[0] = session.pickle()
  save(name, list)
  remember(user.username, secret, text)
  return secret
}

export function readMessage(me, message) {
  if (!message.text.startsWith('e2ee:')) return message.text
  const known = load(`msgs:${me}`, {})[message.text]
  if (known !== undefined) return known
  const locked = '🔒 Cannot read this message on this browser'
  if (!isReady || message.from === me) return locked

  const { type, body } = JSON.parse(message.text.slice(5))
  const name = `sessions:${me}:${message.from}`
  const list = load(name, [])
  for (let i = 0; i < list.length; i++) {
    try {
      const session = Session.fromPickle(list[i])
      const plain = session.decrypt(type, body)
      list.splice(i, 1)
      save(name, [session.pickle(), ...list])
      remember(me, message.text, plain)
      return plain
    } catch {
      // not this session, try the next one
    }
  }
  if (type !== 0) return locked
  try {
    const saved = load(`keys:${me}`, null)
    const account = Account.fromPickle(saved.account)
    const result = account.createInboundSession(body)
    const plain = result.plaintext
    save(name, [result.takeSession().pickle(), ...list])
    save(`keys:${me}`, { ...saved, account: account.pickle() })
    remember(me, message.text, plain)
    return plain
  } catch {
    return locked
  }
}