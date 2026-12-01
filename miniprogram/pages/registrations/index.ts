import { formatEventDate } from '../../data/events'
import {
  cancelRegistration, canCancelRegistration, getMyRegistrations, getSession, isApiError, isUnauthorized, requireSession,
} from '../../services/showroom'
import type { Registration } from '../../services/showroom'

const pageSize = 12
type RegistrationCard = Registration & {
  dateLabel: string
  cancellationLabel: string
  canOpen: boolean
  canCancel: boolean
  statusLabel: string
}

function recordDate(timestamp?: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return ''
  const date = formatEventDate(timestamp)
  return `${date.date} ${date.weekday} ${date.time}`
}

function toCard(registration: Registration): RegistrationCard {
  const { activityStatus, status } = registration
  return {
    ...registration,
    dateLabel: recordDate(registration.createdAt),
    cancellationLabel: recordDate(registration.cancelledAt),
    canOpen: activityStatus === 'published',
    canCancel: canCancelRegistration(registration.startsAt, status),
    statusLabel: status === 'cancelled' ? '已取消' : '已报名',
  }
}

Page({
  active: true,
  requestVersion: 0,

  data: {
    signedIn: false,
    loading: false,
    failed: false,
    page: 0,
    total: 0,
    cancellingId: '',
    registrations: [] as RegistrationCard[],
  },

  onLoad() {
    requireSession()
  },

  onShow() {
    void this.reload()
  },

  onUnload() {
    this.active = false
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
      if (getSession()?.token !== token) {
        void this.reload()
      } else if (isUnauthorized(error)) {
        this.setData({ signedIn: false, loading: false, failed: false, page: 0, total: 0, registrations: [] })
      } else {
        this.setData({ loading: false, failed: true })
      }
    }
  },

  openLogin() {
    requireSession()
  },

  startCancellation(event: WechatMiniprogram.BaseEvent<{}, { id: string }>) {
    const record = this.data.registrations.find(item => item.id === event.currentTarget.dataset.id)
    if (!record?.canCancel || this.data.cancellingId) return
    if (!canCancelRegistration(record.startsAt, record.status)) {
      this.closeCancellation(record.id)
      return
    }

    const token = getSession()?.token
    if (!token) {
      void this.reload()
      this.openLogin()
      return
    }

    this.setData({ cancellingId: record.id })
    wx.showModal({
      title: '取消报名',
      content: `确定取消「${record.title}」的报名？取消后将释放名额。`,
      confirmText: '确认取消',
      confirmColor: '#a94226',
      success: ({ confirm }) => {
        if (!this.active) return
        if (confirm) void this.cancelRecord(record, token)
        else this.setData({ cancellingId: '' })
      },
      fail: () => { if (this.active) this.setData({ cancellingId: '' }) },
    })
  },

  closeCancellation(id: string) {
    const registrations = this.data.registrations.map(item => item.id === id ? { ...item, canCancel: false } : item)
    this.setData({ registrations })
    wx.showToast({ title: '活动已开始，无法取消', icon: 'none' })
  },

  async cancelRecord(record: RegistrationCard, token: string) {
    try {
      if (getSession()?.token !== token) {
        void this.reload()
        if (!getSession()) this.openLogin()
        return
      }
      if (!canCancelRegistration(record.startsAt, record.status)) {
        this.closeCancellation(record.id)
        return
      }

      const result = await cancelRegistration(record.eventId)
      if (!this.active) return
      if (getSession()?.token !== token) {
        void this.reload()
        return
      }
      if (this.data.loading) {
        void this.reload()
      } else {
        const registrations = this.data.registrations.map(item => item.id === result.id ? toCard({ ...item, ...result }) : item)
        this.setData({ registrations })
      }
      wx.showToast({ title: '已取消报名', icon: 'success' })
    } catch (error) {
      if (!this.active) return
      if (isUnauthorized(error) || getSession()?.token !== token) {
        void this.reload()
        if (!getSession()) this.openLogin()
      } else if (isApiError(error, 1004)) {
        this.closeCancellation(record.id)
      } else if (isApiError(error, 404)) {
        wx.showToast({ title: '报名记录已不可用', icon: 'none' })
        void this.reload()
      } else {
        wx.showToast({ title: '暂未确认取消结果', icon: 'none' })
        void this.reload()
      }
    } finally {
      if (this.active) this.setData({ cancellingId: '' })
    }
  },

  openEvent(event: WechatMiniprogram.BaseEvent<{}, { id: string; available: boolean }>) {
    const { id, available } = event.currentTarget.dataset
    if (available && !this.data.cancellingId) wx.navigateTo({ url: '/pages/event-detail/index?id=' + encodeURIComponent(id) })
  },
})
