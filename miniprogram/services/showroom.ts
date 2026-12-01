import { assetUrl, clearSession, getSession, isApiError, isUnauthorized, request, saveSession } from './api'
import type { Session, SessionUser } from './api'
import type { Bike } from '../data/bikes'
import type { RideEvent } from '../data/events'

export type { Bike, RideEvent, Session, SessionUser }
export { getSession, isApiError, isUnauthorized }

interface ApiPage<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

interface BikeSummary {
  id: number
  name: string
  series: string
  price: number
  cover: string
}

interface BikeDetail extends BikeSummary {
  params: Record<string, string>
  images: { id: number; url: string; type: 'cover' | 'detail'; sort: number }[]
  contactPhone: string
  isFavorited: boolean
}

interface HomeBanner {
  id: number
  title: string
  image: string
  bikeId?: number
}

interface HomeNews extends HomeBanner {
  summary?: string
}

interface ApiActivity {
  id: number
  title: string
  cover: string
  description: string
  location: string
  startAt: string
  endAt: string
  quota: number
  status: string
  signupCount: number
  signupStatus: RideEvent['signupStatus']
  isSignedUp: boolean
}

type SignupStatus = 'confirmed' | 'cancelled'

interface ApiRegistrationResult {
  signupId: number
  activityId: number
  status: SignupStatus
  createdAt: string
  cancelledAt?: string
}

interface ApiRegistration extends ApiRegistrationResult {
  title: string
  activityStatus: string
  activityStartAt: string
}

export interface RegistrationResult {
  id: string
  eventId: string
  status: SignupStatus
  createdAt: number
  cancelledAt?: number
}

export interface Registration extends RegistrationResult {
  title: string
  activityStatus: string
  startsAt: number
}

export interface FavoriteBike extends Bike {
  available: boolean
}

export type RegistrationStatus = 'open' | 'upcoming' | 'full' | 'closed' | 'ended' | 'registered' | 'unavailable'

export async function signIn(username: string, password: string): Promise<Session> {
  const session = await request<Session>('/auth/login', { method: 'POST', data: { username, password } })
  saveSession(session)
  return session
}

export async function registerAccount(username: string, phone: string, password: string): Promise<Session> {
  const session = await request<Session>('/auth/register', { method: 'POST', data: { username, phone, password } })
  saveSession(session)
  return session
}

export async function getProfile(): Promise<SessionUser> {
  const session = getSession()
  const user = await request<SessionUser>('/me', { auth: 'required' })
  if (session && getSession()?.token === session.token) saveSession({ ...session, user })
  return user
}

export async function signOut(): Promise<void> {
  const token = getSession()?.token
  if (!token) return
  try {
    await request<null>('/auth/logout', { method: 'POST', auth: 'required' })
  } catch (error) {
    if (!isUnauthorized(error)) throw error
  }
  clearSession(token)
}

let openingLogin = false

export function requireSession(): boolean {
  if (getSession()) return true
  if (!openingLogin) {
    openingLogin = true
    wx.navigateTo({
      url: '/pages/login/index',
      fail: () => wx.showToast({ title: '暂时无法打开登录页', icon: 'none' }),
      complete: () => { openingLogin = false },
    })
  }
  return false
}

export async function getHome() {
  const { banners, news } = await request<{ banners: HomeBanner[]; news: HomeNews[] }>('/home')
  const normalize = <T extends HomeBanner>(item: T, fallback?: string) => ({
    ...item, id: String(item.id), image: assetUrl(item.image, fallback), bikeId: item.bikeId ? String(item.bikeId) : '',
  })
  return {
    banners: banners.map(item => normalize(item, '/assets/hero.jpg')),
    news: news.map(item => normalize(item)),
  }
}

const seriesNames: Record<string, string> = {
  adventure: '探险',
  street: '街车',
  sport: '跑车',
  touring: '旅行',
  cruiser: '巡航',
  classic: '复古',
  scooter: '踏板',
}

function seriesLabel(series: string): string {
  return Object.prototype.hasOwnProperty.call(seriesNames, series.toLowerCase())
    ? seriesNames[series.toLowerCase()]
    : series
}

function toBike(item: BikeSummary, detail?: BikeDetail): Bike {
  const params = detail?.params || {}
  const gallery = [item.cover, ...(detail?.images.map(image => image.url) || [])].map(path => assetUrl(path))
  return {
    id: String(item.id),
    name: item.name,
    series: item.series,
    type: seriesLabel(item.series),
    price: item.price / 100,
    image: gallery[0],
    gallery: [...new Set(gallery)],
    specs: Object.keys(params).map(label => ({ label, value: params[label] })),
    brand: params['品牌'] || '',
    description: params['简介'] || params['车型简介'] || '',
    displacement: params['排量'] || '',
    power: params['最大功率'] || params['功率'] || '',
    seatHeight: params['座高'] || '',
    weight: params['整备质量'] || params['车重'] || '',
    transmission: params['变速系统'] || params['变速箱'] || '',
    engine: params['发动机'] || '',
    fuelCapacity: params['油箱容量'] || '',
    contactPhone: detail?.contactPhone || '',
    isFavorited: detail?.isFavorited || false,
  }
}

export function formatPrice(price: number): string {
  return price.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

interface BikeFilters {
  keyword: string
  type: string
  minPrice?: number
  maxPrice?: number
}

export async function listBikes(filters: BikeFilters, page: number, pageSize: number) {
  const data: Record<string, string | number> = { page, pageSize }
  if (filters.keyword.trim()) data.keyword = filters.keyword.trim()
  if (filters.type) data.series = filters.type
  if (filters.minPrice !== undefined) data.minPrice = filters.minPrice
  if (filters.maxPrice !== undefined) data.maxPrice = filters.maxPrice
  const result = await request<ApiPage<BikeSummary>>('/bikes', { data })
  return { items: result.list.map(item => toBike(item)), total: result.total }
}

let catalogRequest: Promise<Bike[]> | undefined

export function getBikes(): Promise<Bike[]> {
  if (!catalogRequest) {
    catalogRequest = loadCatalog().finally(() => { catalogRequest = undefined })
  }
  return catalogRequest
}

async function loadCatalog(): Promise<Bike[]> {
  const filters = { keyword: '', type: '' }
  const pageSize = 100
  const result: Bike[] = []
  for (let page = 1; ; page += 1) {
    const { items, total } = await listBikes(filters, page, pageSize)
    result.push(...items)
    if (result.length >= total || items.length < pageSize) return result
  }
}

function validId(id: string): boolean {
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))
}

export async function getBike(id: string): Promise<Bike | undefined> {
  if (!validId(id)) return undefined
  try {
    const item = await request<BikeDetail>('/bikes/' + id, { auth: 'optional' })
    return toBike(item, item)
  } catch (error) {
    if (isApiError(error, 404)) return undefined
    throw error
  }
}

export async function setFavorite(id: string, saved: boolean): Promise<boolean> {
  const item = saved
    ? await request<{ isFavorited: boolean }>('/favorites', { method: 'POST', auth: 'required', data: { bikeId: Number(id) } })
    : await request<{ isFavorited: boolean }>('/favorites/' + id, { method: 'DELETE', auth: 'required' })
  return item.isFavorited
}

export async function getFavoriteBikes(page = 1, pageSize = 10): Promise<{ items: FavoriteBike[]; total: number }> {
  const result = await request<ApiPage<BikeSummary & { available: boolean }>>('/me/favorites', {
    auth: 'required', data: { page, pageSize },
  })
  return { items: result.list.map(item => ({ ...toBike(item), available: item.available })), total: result.total }
}

function toEvent(item: ApiActivity): RideEvent {
  return {
    id: String(item.id),
    title: item.title,
    image: assetUrl(item.cover, '/assets/event-meet.jpg'),
    description: item.description.trim() === '实训演示活动。' ? '' : item.description,
    location: item.location,
    startsAt: Date.parse(item.startAt),
    endsAt: Date.parse(item.endAt),
    capacity: item.quota,
    registered: item.signupCount,
    signupStatus: item.signupStatus,
    isSignedUp: item.isSignedUp,
  }
}

export async function getEvents(page = 1, pageSize = 10) {
  const result = await request<ApiPage<ApiActivity>>('/activities', { auth: 'optional', data: { page, pageSize } })
  return { items: result.list.map(toEvent), total: result.total }
}

export async function getEvent(id: string): Promise<RideEvent | undefined> {
  if (!validId(id)) return undefined
  try {
    return toEvent(await request<ApiActivity>('/activities/' + id, { auth: 'optional' }))
  } catch (error) {
    if (isApiError(error, 404)) return undefined
    throw error
  }
}

export function getRegisteredCount(event: RideEvent): number {
  return event.registered
}

export function getRegistrationStatus(event: RideEvent): RegistrationStatus {
  if (event.isSignedUp) return 'registered'
  if (event.signupStatus === 'unavailable') return 'closed'
  return event.signupStatus === 'not_started' ? 'upcoming' : event.signupStatus
}

export function canCancelRegistration(startsAt: number, status: SignupStatus = 'confirmed'): boolean {
  return status === 'confirmed' && startsAt > Date.now()
}

function toRegistrationResult(item: ApiRegistrationResult): RegistrationResult {
  return {
    id: String(item.signupId),
    eventId: String(item.activityId),
    status: item.status,
    createdAt: Date.parse(item.createdAt),
    cancelledAt: item.cancelledAt ? Date.parse(item.cancelledAt) : undefined,
  }
}

export async function registerForEvent(id: string): Promise<RegistrationResult> {
  return toRegistrationResult(await request<ApiRegistrationResult>('/activities/' + id + '/signups', { method: 'POST', auth: 'required' }))
}

export async function cancelRegistration(id: string): Promise<RegistrationResult> {
  return toRegistrationResult(await request<ApiRegistrationResult>('/activities/' + id + '/signups', { method: 'DELETE', auth: 'required' }))
}

export async function getMyRegistrations(page = 1, pageSize = 10): Promise<{ items: Registration[]; total: number }> {
  const result = await request<ApiPage<ApiRegistration>>('/me/signups', { auth: 'required', data: { page, pageSize } })
  return {
    total: result.total,
    items: result.list.map(item => ({
      ...toRegistrationResult(item),
      title: item.title,
      activityStatus: item.activityStatus,
      startsAt: Date.parse(item.activityStartAt),
    })),
  }
}

interface TabPage {
  getTabBar?: () => { setData: (data: { selected: string }) => void } | null
}

export function selectTab(page: unknown, selected: string): void {
  const tabPage = page as TabPage
  const tabBar = tabPage.getTabBar && tabPage.getTabBar()
  if (tabBar) tabBar.setData({ selected })
}
