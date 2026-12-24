import init, { Account } from '@dtelecom/vodozemac-wasm'

export async function publishKeys(user) {
  await init()
  const name = `keys:${user.username}`
  let saved = JSON.parse(localStorage.getItem(name))

  if (!saved) {
    const account = new Account()
    account.generateFallbackKey()
    const identityKey = JSON.parse(account.identityKeys()).curve25519
    const fallbackKey = Object.values(JSON.parse(account.fallbackKey()).curve25519)[0]
    account.markKeysAsPublished()
    saved = { account: account.pickle(), identityKey, fallbackKey }
    localStorage.setItem(name, JSON.stringify(saved))
  }

  const res = await fetch('/api/keys', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
    body: JSON.stringify({ identityKey: saved.identityKey, fallbackKey: saved.fallbackKey }),
  })
  if (!res.ok) throw new Error('Could not publish keys')
}