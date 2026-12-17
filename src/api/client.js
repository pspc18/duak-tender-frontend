import { compressFormDataFiles } from '../utils/fileCompression'

const API_URL = import.meta.env.VITE_API_URL || '/api'
let accessToken = localStorage.getItem('duak_token') || null
let refreshPromise = null
const inFlightGets = new Map()

export const setAccessToken = (token) => {
  accessToken = token
  if (token) {
    localStorage.setItem('duak_token', token)
  } else {
    localStorage.removeItem('duak_token')
  }
}

export const getAccessToken = () => accessToken || localStorage.getItem('duak_token')

async function refresh() {
  if (!refreshPromise) {
    const storedRefreshToken = typeof localStorage !== 'undefined' ? localStorage.getItem('duak_refresh_token') : null
    refreshPromise = fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: storedRefreshToken || undefined })
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Session expired')
        const data = await response.json()
        setAccessToken(data.accessToken)
        if (data.refreshToken && typeof localStorage !== 'undefined') {
          localStorage.setItem('duak_refresh_token', data.refreshToken)
        }
        return data
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

async function request(path, options = {}, retry = true) {
  const isFormData = options.body instanceof FormData
  const method = String(options.method || 'GET').toUpperCase()
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method)
  if (isMutation) {
    inFlightGets.clear()
  }
  const token = getAccessToken()
  const body = isFormData
    ? await compressFormDataFiles(options.body)
    : (options.body && typeof options.body === 'object' ? JSON.stringify(options.body) : options.body)
  const response = await fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    ...options,
    body,
    credentials: 'include',
    headers: {
      ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  })

  if (response.status === 401 && retry && !path.startsWith('/auth/')) {
    await refresh()
    return request(path, options, false)
  }

  if (response.status === 204) {
    if (isMutation && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('duak:api-mutation', {
        detail: { ok: true, method, path, message: 'Action completed successfully' }
      }))
    }
    return null
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed')
    error.details = data.errors
    error.errorCode = data.errorCode
    error.requestId = data.requestId
    if (isMutation && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('duak:api-mutation', {
        detail: { ok: false, method, path, message: error.message, errors: data.errors, errorCode: data.errorCode, requestId: data.requestId }
      }))
    }
    throw error
  }
  if (isMutation && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('duak:api-mutation', {
      detail: { ok: true, method, path, message: data?.message || 'Action completed successfully' }
    }))
  }
  return data
}

export function api(path, options = {}, retry = true) {
  const method = String(options.method || 'GET').toUpperCase()
  if (method !== 'GET') return request(path, options, retry)
  const key = `${getAccessToken() || 'anonymous'}:${path}`
  if (inFlightGets.has(key)) return inFlightGets.get(key)
  const pending = request(path, options, retry).finally(() => inFlightGets.delete(key))
  inFlightGets.set(key, pending)
  return pending
}

export async function apiBlob(path, retry = true) {
  const token = getAccessToken()
  const response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (response.status === 401 && retry) {
    await refresh()
    return apiBlob(path, false)
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || 'File could not be opened')
  }
  return response.blob()
}

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const clean = url.startsWith('/') ? url : `/${url}`;
  const backendBase = (API_URL || '').replace(/\/api\/?$/, '');
  return backendBase ? `${backendBase}${clean}` : clean;
}

export { API_URL }
