import { formatEventDate } from '../../data/events'
import { getMyRegistrations, getSession, isUnauthorized, requireSession } from '../../services/showroom'

const pageSize = 12
type Registration = Awaited<ReturnType<typeof getMyRegistrations>>['items'][number]
type RegistrationCard = Registration & { dateLabel: string; canOpen: boolean; statusLabel: string }

function toCard(registration: Registration): RegistrationCard {
  const { createdAt, activityStatus, status } = registration
  const date = createdAt > 0 && Number.isFinite(createdAt) ? formatEventDate(createdAt) : null
  const dateLabel = date ? `${date.date} ${date.weekday} ${date.time}` : ''
  return { ...registration, dateLabel, canOpen: activityStatus === 'published', statusLabel: status === 'confirmed' ? '已报名' : '' }
}

Page({
  requestVersion: 0,

  data: {
    signedIn: false,
    loading: false,
    failed: false,
    page: 0,
    total: 0,
    registrations: [] as RegistrationCard[],
  },

  onLoad() {
    requireSession()
  },

  onShow() {
    void this.reload()
  },

  onUnload() {
    ++this.requestVersion
  },

  async onPullDownRefresh() {
    try {
      await this.reload()
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  onReachBottom() {
    if (!this.data.failed && this.data.page * pageSize < this.data.total) void this.loadMore()
  },

  reload() {
    ++this.requestVersion
    this.setData({ signedIn: Boolean(getSession()), loading: false, failed: false, page: 0, total: 0, registrations: [] })
    return this.loadMore()
  },

  async loadMore() {
    const token = getSession()?.token
    if (!token || this.data.loading) return
    const requestVersion = ++this.requestVersion
    const page = this.data.page + 1
    this.setData({ loading: true, failed: false })

    try {
      const { items, total } = await getMyRegistrations(page, pageSize)
      if (requestVersion !== this.requestVersion) return
      if (getSession()?.token !== token) {
        void this.reload()
        return
      }
      const merged = new Map(this.data.registrations.concat(items.map(toCard)).map(registration => [registration.id, registration]))
      this.setData({ registrations: Array.from(merged.values()), page, total, loading: false })
    } catch (error) {
      if (requestVersion !== this.requestVersion) return
      if (isUnauthorized(error) || getSession()?.token !== token) {
        this.setData({ signedIn: false, loading: false, failed: false, page: 0, total: 0, registrations: [] })
      } else {
        this.setData({ loading: false, failed: true })
      }
    }
  },

  openLogin() {
    requireSession()
  },

  openEvent(event: WechatMiniprogram.BaseEvent<{}, { id: string; available: boolean }>) {
    const { id, available } = event.currentTarget.dataset
    if (available) wx.navigateTo({ url: '/pages/event-detail/index?id=' + encodeURIComponent(id) })
  },
})
