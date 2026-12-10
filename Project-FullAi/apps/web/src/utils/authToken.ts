// The session token survives a reload. If storage is blocked it lives in memory for this tab.
const KEY = 'smartmoto.token'
let memory: string | null = null

export function getToken(): string | null {
  try {
    return localStorage.getItem(KEY) ?? memory
  } catch {
    return memory
  }
}

export function setToken(token: string): void {
  memory = token
  try {
    localStorage.setItem(KEY, token)
  } catch {
    // storage blocked: the in-memory copy is used
  }
}

export function clearToken(): void {
  memory = null
  try {
    localStorage.removeItem(KEY)
  } catch {
    // storage blocked: nothing was persisted
  }
}
