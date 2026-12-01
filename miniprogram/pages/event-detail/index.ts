import { eventStatusNames, formatEventDate } from '../../data/events'
import type { RideEvent } from '../../data/events'
import {
  canCancelRegistration,
  cancelRegistration,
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
type RegistrationAction = 'signup' | 'cancel'

interface SignInIntent {
  action: RegistrationAction
  userId?: number
}

const registrationMessages: Record<EventStatus, string> = {
  open: '',
  full: '本场活动名额已满',
  closed: '本场活动已开始，报名已截止',
  ended: '本场活动已结束',
  registered: '报名信息已确认',
  upcoming: '报名尚未开放',
  unavailable: '当前无法报名',
}

function activityState(event: RideEvent) {
  let status = getRegistrationStatus(event)
  const now = Date.now()
  if (status !== 'registered' && status !== 'unavailable') {
    if (now >= event.endsAt) status = 'ended'
    else if (now >= event.startsAt) status = 'closed'
  }

  let action: RegistrationAction | '' = ''
  if (status === 'open' && now < event.startsAt) action = 'signup'
  const acceptingChanges = event.signupStatus === 'open' || event.signupStatus === 'full'
  if (status === 'registered' && acceptingChanges && canCancelRegistration(event.startsAt, 'confirmed')) action = 'cancel'

  return {
    action,
    status,
    statusLabel: eventStatusNames[status],
    statusMessage: status === 'registered' && action === ''
      ? '活动开始后无法取消报名'
      : registrationMessages[status],
  }
}

Page({
  data: {
    id: '',
    event: null as RideEvent | null,
    dateText: '',
    timeText: '',
    seats: 0,
    action: '' as RegistrationAction | '',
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
  visible: false,
  loadedUserId: undefined as number | undefined,
  signInIntent: undefined as SignInIntent | undefined,
  deadlineTimer: undefined as ReturnType<typeof setTimeout> | undefined,

  onLoad(options) {
    this.setData({ id: options.id || '' })
  },

  onShow() {
    this.visible = true
    if (!getSession()) this.signInIntent = undefined
    void this.loadEvent()
  },

  onHide() {
    this.visible = false
    this.clearDeadlineTimer()
  },

  onUnload() {
    this.active = false
    this.visible = false
    this.loadSequence += 1
    this.clearDeadlineTimer()
  },

  async onPullDownRefresh() {
    try {
      if (!this.data.submitting) await this.loadEvent()
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  clearDeadlineTimer() {
    if (this.deadlineTimer !== undefined) clearTimeout(this.deadlineTimer)
    this.deadlineTimer = undefined
  },

  scheduleDeadline(event: RideEvent) {
    this.clearDeadlineTimer()
    if (!this.visible) return
    const now = Date.now()
    const next = [event.startsAt, event.endsAt].find((deadline) => deadline > now)
    if (next === undefined) return
    this.deadlineTimer = setTimeout(() => {
      const current = this.data.event
      if (!this.visible || !current) return
      this.setData(activityState(current))
      this.scheduleDeadline(current)
    }, Math.min(next - now, 2_147_483_647))
  },

  async loadEvent() {
    const sequence = ++this.loadSequence
    const userId = getSession()?.user.id
    this.clearDeadlineTimer()
    this.setData({ loading: true, loadError: false })
    if (this.loadedUserId !== userId) this.setData({ event: null, action: '' })
    try {
      const event = this.data.id ? await getEvent(this.data.id) : undefined
      if (sequence !== this.loadSequence) return
      if (userId !== getSession()?.user.id) {
        if (this.visible) void this.loadEvent()
        return
      }
      this.loadedUserId = userId
      if (!event) {
        this.signInIntent = undefined
        this.setData({ event: null, action: '', loading: false })
        return
      }

      const start = formatEventDate(event.startsAt)
      const end = formatEventDate(event.endsAt)
      const state = activityState(event)
      this.setData({
        ...state,
        event,
        dateText: `${start.date} ${start.weekday}`,
        timeText: start.date === end.date
          ? `${start.time}–${end.time}`
          : `${start.time} 至 ${end.date} ${end.time}`,
        seats: Math.max(0, event.capacity - getRegisteredCount(event)),
        imageFailed: this.data.event?.image === event.image && this.data.imageFailed,
        loading: false,
      })
      this.scheduleDeadline(event)

      if (this.visible && this.signInIntent) {
        const intent = this.signInIntent
        this.signInIntent = undefined
        if (userId !== undefined && (intent.userId === undefined || intent.userId === userId) && intent.action === state.action) {
          this.startRegistrationAction()
        }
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

  askForSignIn(intent: SignInIntent) {
    this.signInIntent = intent
    if (requireSession()) this.signInIntent = undefined
  },

  startRegistrationAction() {
    const { action, event, loading, loadError, confirming, submitting } = this.data
    if (!action || !event || loading || loadError || confirming || submitting) return
    const state = activityState(event)
    if (state.action !== action) {
      this.setData(state)
      return
    }
    const session = getSession()
    if (!session) {
      this.askForSignIn({ action, userId: this.loadedUserId })
      return
    }
    if (session.user.id !== this.loadedUserId) {
      void this.loadEvent()
      return
    }
    if (action === 'signup' && !session.user.hasPhone) {
      this.showMissingContact()
      return
    }
    this.setData({ confirming: true })
    const cancelling = action === 'cancel'
    const phone = session.user.phoneMasked
    wx.showModal({
      title: cancelling ? '取消报名' : '确认报名',
      content: cancelling
        ? `${event.title}\n取消后将释放你的名额。`
        : phone
          ? `${event.title}\n报名联系方式 ${phone}`
          : `${event.title}\n报名将使用当前账号的手机号`,
      confirmText: cancelling ? '确认取消' : '确认报名',
      cancelText: cancelling ? '保留报名' : '返回',
      confirmColor: '#a94226',
      success: ({ confirm }) => {
        if (confirm && this.active) void this.submitRegistrationAction(action, event.id, session.user.id)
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

  async submitRegistrationAction(action: RegistrationAction, eventId: string, userId: number) {
    const { event, loading, loadError, submitting } = this.data
    if (submitting || !event || event.id !== eventId) return
    const session = getSession()
    if ((session && session.user.id !== userId) || this.loadedUserId !== userId || loading || loadError) {
      wx.showToast({ title: '请重新确认操作', icon: 'none' })
      if (!loading) void this.loadEvent()
      return
    }
    const state = activityState(event)
    if (state.action !== action) {
      this.setData(state)
      wx.showToast({ title: '当前无法更改报名', icon: 'none' })
      return
    }
    if (!session) {
      this.askForSignIn({ action, userId })
      return
    }

    this.setData({ submitting: true })
    try {
      if (action === 'signup') await registerForEvent(eventId)
      else await cancelRegistration(eventId)
      if (!this.active) return
      if (getSession()?.user.id === userId) {
        wx.showToast({ title: action === 'signup' ? '报名成功' : '已取消报名', icon: 'success' })
      }
      await this.loadEvent()
    } catch (error) {
      if (!this.active) return
      const currentUserId = getSession()?.user.id
      if (isUnauthorized(error) && currentUserId === undefined) {
        this.askForSignIn({ action, userId })
        return
      }
      if (currentUserId === userId) {
        if (isApiError(error, 1005)) {
          this.showMissingContact()
          return
        }
        let title = action === 'signup' ? '未能确认报名结果' : '未能确认取消结果'
        if (isApiError(error, 1002)) title = '你已报名'
        if (isApiError(error, 1003)) title = registrationMessages.full
        if (isApiError(error, 1004)) title = '当前无法更改报名'
        if (isApiError(error, 404)) title = '活动或报名记录不存在'
        wx.showToast({ title, icon: 'none' })
      }
      await this.loadEvent()
    } finally {
      if (this.active) this.setData({ submitting: false })
    }
  },

  goToEvents() {
    wx.switchTab({ url: '/pages/events/index' })
  },
})
