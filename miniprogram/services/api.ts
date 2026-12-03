export const serviceOrigin = 'https://api.mizukiharbor.top'

export interface SessionUser {
  id: number
  username: string
  nickname: string
  hasPhone: boolean
  phoneMasked: string
}

export interface Session {
  token: string
  expiresAt: string
  user: SessionUser
}

interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE'
  auth?: 'required' | 'optional'
  data?: Record<string, unknown>
  timeout?: number
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: number,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message)
  }
}

const sessionKey = 'showroom.api.session'
export const fallbackImage = '/assets/fallback.jpg'

export function getSession(): Session | undefined {
  const session = wx.getStorageSync<Session | ''>(sessionKey)
  if (!session || !session.token || !session.user) return undefined
  if (Date.parse(session.expiresAt) > Date.now()) return session
  wx.removeStorageSync(sessionKey)
  return undefined
}

export function saveSession(session: Session): void {
  wx.setStorageSync(sessionKey, session)
}

export function clearSession(token: string): void {
  const session = getSession()
  if (session && session.token === token) wx.removeStorageSync(sessionKey)
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

export function isApiError(error: unknown, code: number): boolean {
  return error instanceof ApiError && error.code === code
}

export function assetUrl(path: string | null | undefined, fallback = fallbackImage): string {
  if (!path || /^https:\/\/placehold\.co(?:[/?#]|$)/i.test(path)) return fallback
  if (path.startsWith('/media/')) return serviceOrigin + path
  return /^https:\/\/[^/]+/i.test(path) ? path : fallback
}

function retryAfterSeconds(headers: Record<string, unknown> = {}): number | undefined {
  const value = Object.entries(headers).find(([name]) => name.toLowerCase() === 'retry-after')?.[1]
  const seconds = String(value).trim()
  if (/^\d+$/.test(seconds) && Number.isSafeInteger(Number(seconds))) return Number(seconds)
  return undefined
}

export function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.auth ? getSession()?.token : undefined
  if (options.auth === 'required' && !token) {
    return Promise.reject(new ApiError(401, 401, '请先登录'))
  }

  return new Promise((resolve, reject) => {
    wx.request<ApiEnvelope<T>>({
      url: serviceOrigin + '/api/v1/app' + path,
      method: options.method || 'GET',
      data: options.data,
      header: token ? { Authorization: 'Bearer ' + token } : {},
      timeout: options.timeout ?? 10000,
      success({ data, header, statusCode }) {
        if (statusCode >= 200 && statusCode < 300 && data?.code === 0) {
          resolve(data.data)
          return
        }
        if (statusCode === 401 && token) clearSession(token)
        const detail = statusCode < 500 && typeof data?.message === 'string' ? data.message : ''
        reject(new ApiError(
          statusCode,
          data?.code || statusCode,
          detail || '服务暂不可用，请重试',
          statusCode === 429 ? retryAfterSeconds(header) : undefined,
        ))
      },
      fail() {
        reject(new ApiError(0, 0, '连接失败，请稍后重试'))
      },
    })
  })
}
