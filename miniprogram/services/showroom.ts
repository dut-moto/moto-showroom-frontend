import { bikes } from '../data/bikes'
import type { Bike } from '../data/bikes'
import { events } from '../data/events'
import type { RideEvent } from '../data/events'

export type { Bike, RideEvent }

interface Session {
  token: string
  phone: string
}

interface Registration {
  eventId: string
  name: string
  phone: string
  createdAt: number
}

interface MemberData {
  favorites: string[]
  registrations: Registration[]
}

type MemberRecords = Record<string, MemberData>
export type RegistrationStatus = 'open' | 'upcoming' | 'full' | 'ended' | 'registered'

const sessionKey = 'showroom.session'
const membersKey = 'showroom.members'

function getMembers(): MemberRecords {
  const stored = wx.getStorageSync<MemberRecords | ''>(membersKey)
  return stored || {}
}

function getMember(records: MemberRecords, phone: string): MemberData {
  return records[phone] || { favorites: [], registrations: [] }
}

export function getSession(): Session | undefined {
  const session = wx.getStorageSync<Session | ''>(sessionKey)
  return session && session.token && session.phone ? session : undefined
}

export function signIn(phone: string): void {
  const token = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  wx.setStorageSync(sessionKey, { token, phone })
}

export function signOut(): void {
  wx.removeStorageSync(sessionKey)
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

export function getBikes(): Bike[] {
  return bikes
}

export function getBike(id: string): Bike | undefined {
  return bikes.find(bike => bike.id === id)
}

interface BikeFilters {
  keyword: string
  type: string
  budget: number
}

export const budgets = [
  { label: '全部价位' },
  { label: '2 万元以下', max: 19999 },
  { label: '2–4 万元', min: 20000, max: 40000 },
  { label: '4 万元以上', min: 40001 },
]

function normalizeQuery(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

export function listBikes(filters: BikeFilters, page: number, pageSize: number) {
  const keyword = normalizeQuery(filters.keyword)
  const { min = 0, max = Infinity } = budgets[filters.budget] || budgets[0]
  const matches = bikes.filter(bike =>
    (!filters.type || bike.type === filters.type) &&
    bike.price >= min && bike.price <= max &&
    normalizeQuery(bike.name + bike.type + bike.displacement).includes(keyword)
  )
  const offset = (page - 1) * pageSize
  return { items: matches.slice(offset, offset + pageSize), total: matches.length }
}

export function isFavorite(id: string): boolean {
  const session = getSession()
  return !!session && getMember(getMembers(), session.phone).favorites.includes(id)
}

export function toggleFavorite(id: string): boolean {
  const session = getSession()
  if (!session || !getBike(id)) throw new Error('收藏暂时不可用')
  const records = getMembers()
  const member = getMember(records, session.phone)
  const alreadySaved = member.favorites.includes(id)
  member.favorites = alreadySaved
    ? member.favorites.filter(favorite => favorite !== id)
    : [id, ...member.favorites]
  records[session.phone] = member
  wx.setStorageSync(membersKey, records)
  return !alreadySaved
}

export function getFavoriteBikes(): Bike[] {
  const session = getSession()
  if (!session) return []
  return getMember(getMembers(), session.phone).favorites
    .map(getBike)
    .filter((bike): bike is Bike => !!bike)
}

export function getEvents(): RideEvent[] {
  return events
}

export function getEvent(id: string): RideEvent | undefined {
  return events.find(event => event.id === id)
}

function eventRegistrations(eventId: string, member: MemberData): Registration[] {
  return member.registrations.filter(registration => registration.eventId === eventId)
}

export function getRegisteredCount(event: RideEvent): number {
  const records = getMembers()
  return event.registered + Object.values(records).reduce((count, member) => {
    return count + eventRegistrations(event.id, member).length
  }, 0)
}

export function getRegistrationStatus(event: RideEvent): RegistrationStatus {
  const session = getSession()
  const records = getMembers()
  if (session && eventRegistrations(event.id, getMember(records, session.phone)).length) return 'registered'

  const now = Date.now()
  if (now >= event.endsAt || (event.signupClosesAt && now >= event.signupClosesAt)) return 'ended'
  if (event.signupOpensAt && now < event.signupOpensAt) return 'upcoming'
  return getRegisteredCount(event) >= event.capacity ? 'full' : 'open'
}

export function registerForEvent(id: string, name: string, phone: string): RegistrationStatus {
  const session = getSession()
  const event = getEvent(id)
  if (!session || !event) throw new Error('报名暂时不可用')
  const status = getRegistrationStatus(event)
  if (status !== 'open') return status
  const contact = name.trim()
  if (!contact || !/^1[3-9]\d{9}$/.test(phone)) throw new Error('请检查报名信息')

  const records = getMembers()
  const member = getMember(records, session.phone)
  member.registrations = [{ eventId: id, name: contact, phone, createdAt: Date.now() }, ...member.registrations]
  records[session.phone] = member
  wx.setStorageSync(membersKey, records)
  return 'registered'
}

export function getMyRegistrations() {
  const session = getSession()
  if (!session) return []
  return getMember(getMembers(), session.phone).registrations.flatMap(registration => {
    const event = getEvent(registration.eventId)
    return event ? [{ ...registration, event }] : []
  })
}

interface TabPage {
  getTabBar?: () => { setData: (data: { selected: string }) => void } | null
}

export function selectTab(page: unknown, selected: string): void {
  const tabPage = page as TabPage
  const tabBar = tabPage.getTabBar && tabPage.getTabBar()
  if (tabBar) tabBar.setData({ selected })
}
