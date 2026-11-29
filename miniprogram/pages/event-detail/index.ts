import { eventStatusNames, formatEventDate, RideEvent } from '../../data/events'
import {
  getEvent,
  getRegisteredCount,
  getRegistrationStatus,
  getSession,
  registerForEvent,
  requireSession,
} from '../../services/showroom'

type EventStatus = ReturnType<typeof getRegistrationStatus>

const registrationMessages: Record<EventStatus, string> = {
  open: '',
  full: '本场活动名额已满',
  ended: '本场活动报名已结束',
  registered: '报名信息已确认',
  upcoming: '报名尚未开放',
}

Page({
  data: {
    id: '',
    event: null as RideEvent | null,
    dateText: '',
    timeText: '',
    signupDateText: '',
    seats: 0,
    status: 'ended' as EventStatus,
    statusLabel: '',
    statusMessage: '',
    imageFailed: false,
    showForm: false,
    awaitingSignIn: false,
    name: '',
    phone: '',
    formError: '',
    submitting: false,
  },

  onLoad(options) {
    this.setData({ id: options.id || '' })
  },

  onShow() {
    const status = this.loadEvent()
    if (this.data.awaitingSignIn) {
      this.setData({ awaitingSignIn: false })
      const session = getSession()
      if (status === 'open' && session) {
        this.openSignupForm(session.phone)
      }
    }
  },

  loadEvent(): EventStatus {
    const event = getEvent(this.data.id)
    if (!event) {
      this.setData({ event: null, showForm: false })
      return 'ended'
    }

    const start = formatEventDate(event.startsAt)
    const end = formatEventDate(event.endsAt)
    const status = getRegistrationStatus(event)
    const signupDate = formatEventDate(
      (status === 'upcoming' ? event.signupOpensAt : event.signupClosesAt) || event.startsAt,
    )
    this.setData({
      event,
      dateText: `${start.date} ${start.weekday}`,
      timeText: start.date === end.date
        ? `${start.time}–${end.time}`
        : `${start.time} 至 ${end.date} ${end.time}`,
      signupDateText: `${signupDate.date} ${signupDate.time}`,
      seats: Math.max(0, event.capacity - getRegisteredCount(event)),
      status,
      statusLabel: eventStatusNames[status],
      statusMessage: registrationMessages[status],
      showForm: status === 'open' && this.data.showForm,
    })
    return status
  },

  handleImageError() {
    if (!this.data.imageFailed) {
      this.setData({ imageFailed: true })
    }
  },

  startSignup() {
    if (this.loadEvent() !== 'open') {
      return
    }

    if (!getSession()) {
      this.setData({ awaitingSignIn: true })
    }
    if (requireSession()) {
      this.setData({ awaitingSignIn: false })
      this.openSignupForm(getSession()?.phone || '')
    }
  },

  openSignupForm(sessionPhone: string) {
    this.setData({
      showForm: true,
      formError: '',
      phone: this.data.phone || sessionPhone,
    }, () => {
      wx.pageScrollTo({ selector: '#event-signup', duration: 240 })
    })
  },

  closeSignupForm() {
    this.setData({ showForm: false, formError: '' })
  },

  handleNameInput(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    this.setData({ name: event.detail.value, formError: '' })
  },

  handlePhoneInput(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    this.setData({ phone: event.detail.value, formError: '' })
  },

  submitSignup() {
    if (this.data.submitting || this.loadEvent() !== 'open') {
      return
    }

    const name = this.data.name.trim()
    const phone = this.data.phone.trim()
    if (!name) {
      this.setData({ formError: '请填写报名姓名' })
      return
    }
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      this.setData({ formError: '请填写有效的手机号' })
      return
    }

    if (!getSession()) {
      this.setData({ awaitingSignIn: true })
    }
    if (!requireSession()) {
      return
    }

    this.setData({ submitting: true })
    try {
      const result = registerForEvent(this.data.id, name, phone)
      this.loadEvent()
      if (result === 'registered') {
        wx.showToast({ title: '报名成功', icon: 'success' })
      } else {
        wx.showToast({ title: registrationMessages[result] || '报名未完成，请重试', icon: 'none' })
      }
    } catch {
      this.setData({ formError: '报名未完成，请重试' })
    } finally {
      this.setData({ submitting: false })
    }
  },

  goToEvents() {
    wx.switchTab({ url: '/pages/events/index' })
  },
})
