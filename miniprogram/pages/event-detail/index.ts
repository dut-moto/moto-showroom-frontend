import { eventStatusNames, formatEventDate } from '../../data/events'
import type { RideEvent } from '../../data/events'
import {
  getEvent,
  getRegisteredCount,
  getRegistrationStatus,
  getSession,
  isApiError,
  isUnauthorized,
  registerForEvent,
  requireSession,
} from '../../services/showroom'

type EventStatus = ReturnType<typeof getRegistrationStatus>

const registrationMessages: Record<EventStatus, string> = {
  open: '',
  full: '本场活动名额已满',
  ended: '本场活动已结束',
  registered: '报名信息已确认',
  upcoming: '报名尚未开放',
  unavailable: '当前无法报名',
}

Page({
  data: {
    id: '',
    event: null as RideEvent | null,
    dateText: '',
    timeText: '',
    seats: 0,
    status: 'ended' as EventStatus,
    statusLabel: '',
    statusMessage: '',
    imageFailed: false,
    loading: true,
    loadError: false,
    confirming: false,
    submitting: false,
  },

  loadSequence: 0,
  active: true,
  awaitingSignIn: false,

  onLoad(options) {
    this.setData({ id: options.id || '' })
  },

  onShow() {
    if (!getSession()) this.awaitingSignIn = false
    void this.loadEvent()
  },

  onUnload() {
    this.active = false
    this.loadSequence += 1
  },

  async loadEvent() {
    const sequence = ++this.loadSequence
    this.setData({ loading: true, loadError: false })
    try {
      const event = this.data.id ? await getEvent(this.data.id) : undefined
      if (sequence !== this.loadSequence) return
      if (!event) {
        this.awaitingSignIn = false
        this.setData({ event: null, loading: false })
        return
      }

      const start = formatEventDate(event.startsAt)
      const end = formatEventDate(event.endsAt)
      const status = getRegistrationStatus(event)
      this.setData({
        event,
        dateText: `${start.date} ${start.weekday}`,
        timeText: start.date === end.date
          ? `${start.time}–${end.time}`
          : `${start.time} 至 ${end.date} ${end.time}`,
        seats: Math.max(0, event.capacity - getRegisteredCount(event)),
        status,
        statusLabel: eventStatusNames[status],
        statusMessage: registrationMessages[status],
        imageFailed: this.data.event?.image === event.image && this.data.imageFailed,
        loading: false,
      })

      if (this.awaitingSignIn) {
        this.awaitingSignIn = false
        if (status === 'open' && getSession()) this.startSignup()
      }
    } catch {
      if (sequence === this.loadSequence) this.setData({ loading: false, loadError: true })
    }
  },

  reload() {
    void this.loadEvent()
  },

  handleImageError() {
    if (!this.data.imageFailed) {
      this.setData({ imageFailed: true })
    }
  },

  startSignup() {
    const { event, status, loading, loadError, confirming, submitting } = this.data
    if (!event || status !== 'open' || loading || loadError || confirming || submitting) return

    const session = getSession()
    if (!session) {
      this.awaitingSignIn = true
      requireSession()
      return
    }
    if (!session.user.hasPhone) {
      this.showMissingContact()
      return
    }
    this.setData({ confirming: true })
    const phone = session.user.phoneMasked
    wx.showModal({
      title: '确认报名',
      content: phone
        ? `${event.title}\n报名联系方式 ${phone}`
        : `${event.title}\n报名将使用当前账号的手机号`,
      confirmText: '确认报名',
      confirmColor: '#a94226',
      success: ({ confirm }) => {
        if (confirm && this.active) void this.submitSignup()
      },
      complete: () => {
        if (this.active) this.setData({ confirming: false })
      },
    })
  },

  showMissingContact() {
    wx.showModal({
      title: '缺少报名联系方式',
      content: '请联系管理员绑定手机号后再报名。',
      showCancel: false,
      confirmText: '知道了',
      confirmColor: '#a94226',
    })
  },

  setSignupStatus(status: EventStatus) {
    this.loadSequence += 1
    this.setData({
      status,
      statusLabel: eventStatusNames[status],
      statusMessage: registrationMessages[status],
      loading: false,
      loadError: false,
    })
  },

  async submitSignup() {
    if (this.data.submitting || this.data.status !== 'open') return
    this.setData({ submitting: true })
    try {
      await registerForEvent(this.data.id)
      if (!this.active) return
      this.setSignupStatus('registered')
      wx.showToast({ title: '报名成功', icon: 'success' })
    } catch (error) {
      if (!this.active) return
      if (isUnauthorized(error)) {
        this.awaitingSignIn = !requireSession()
        if (!this.awaitingSignIn) wx.showToast({ title: '请重新登录后报名', icon: 'none' })
      } else if (isApiError(error, 1002)) {
        this.setSignupStatus('registered')
        wx.showToast({ title: '你已报名', icon: 'none' })
      } else if (isApiError(error, 1003)) {
        this.setSignupStatus('full')
        wx.showToast({ title: registrationMessages.full, icon: 'none' })
      } else if (isApiError(error, 1004) || isApiError(error, 404)) {
        this.setSignupStatus('unavailable')
        wx.showToast({ title: registrationMessages.unavailable, icon: 'none' })
        void this.loadEvent()
      } else if (isApiError(error, 1005)) {
        this.showMissingContact()
      } else {
        wx.showToast({ title: '报名未完成，请重试', icon: 'none' })
      }
    } finally {
      if (this.active) this.setData({ submitting: false })
    }
  },

  goToEvents() {
    wx.switchTab({ url: '/pages/events/index' })
  },
})
