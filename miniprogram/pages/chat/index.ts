import { advisorFailure, askAdvisor } from '../../services/advisor'
import type { AdvisorFailure, AdvisorTurn } from '../../services/advisor'
import { getBike, getSession, requireSession } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

interface BikeCard {
  id: string
  name: string
  image: string
  details: string
}

interface Message {
  id: string
  role: 'advisor' | 'visitor'
  text: string
  bikes: BikeCard[]
}

interface SubmittedQuestion {
  messageId: string
  text: string
  bikeId: string
}

const initialSuggestions = ['有哪些车型？', '3 万元以内有哪些？', '新手怎么选？']
const bikeSuggestions = ['这款车多少钱？', '排量和动力怎么样？', '座高和车重是多少？']
const maxQuestionLength = 1000

const failureCopy: Record<AdvisorFailure['kind'], string> = {
  unauthorized: '登录后可继续咨询',
  invalid: '请调整问题内容后再发送',
  rateLimited: '咨询较多，请稍后重试',
  unavailable: '车型顾问暂不可用，请稍后重试',
  upstream: '车型顾问暂时无法回复，请重试',
  network: '连接未完成，请重试',
  service: '查询未完成，请重试',
}

function toBikeCard(bike: Bike): BikeCard {
  return { id: bike.id, name: bike.name, image: bike.image, details: [bike.type, bike.displacement].filter(Boolean).join(' · ') }
}

Page({
  alive: true,
  visible: false,
  awaitingLogin: false,
  nextMessageId: 1,
  startBikeId: '',
  historyUserId: undefined as number | undefined,
  history: [] as AdvisorTurn[],
  submitted: null as SubmittedQuestion | null,
  retryUntil: 0,
  retryTimer: undefined as number | undefined,

  data: {
    messages: [] as Message[],
    suggestions: initialSuggestions,
    draft: '',
    canSend: false,
    pending: false,
    feedback: '',
    retryLabel: '',
    cooldown: 0,
    inputError: '',
    scrollTarget: '',
    activeBikeId: '',
  },

  onLoad(options) {
    const bikeId = options.bikeId && /^[1-9]\d*$/.test(options.bikeId) ? options.bikeId : ''
    this.startBikeId = bikeId
    this.historyUserId = getSession()?.user.id
    this.setData({
      activeBikeId: bikeId,
      suggestions: bikeId ? bikeSuggestions : initialSuggestions,
      messages: [{
        id: 'message-0',
        role: 'advisor',
        text: '你好，想了解哪款车？发给我车型名称、预算，或者你关心的参数。',
        bikes: [],
      }],
    })
    if (bikeId) void this.loadIntroBike(bikeId)
  },

  onShow() {
    this.visible = true
    if (this.resetForAccount(getSession()?.user.id)) return
    if (this.retryUntil) this.updateCooldown()
    if (!this.awaitingLogin) return
    this.awaitingLogin = false
    if (getSession()) void this.runQuestion()
  },

  onHide() {
    this.visible = false
  },

  onUnload() {
    this.alive = false
    if (this.retryTimer !== undefined) clearTimeout(this.retryTimer)
  },

  async loadIntroBike(id: string) {
    try {
      const bike = await getBike(id)
      if (bike && this.alive) {
        this.setData({
          'messages[0].text': `你正在了解 ${bike.name}。想看参考价、动力，还是座高和车重？`,
          'messages[0].bikes': [toBikeCard(bike)],
        })
      }
    } catch {
      // The conversation remains available if the preview cannot be loaded.
    }
  },

  onInput(event: WechatMiniprogram.Input) {
    const draft = event.detail.value
    this.setData({ draft, canSend: Boolean(draft.trim()), inputError: '' })
  },

  onConfirm(event: WechatMiniprogram.InputConfirm) {
    this.sendMessage(event.detail.value)
  },

  onSend() {
    this.sendMessage(this.data.draft)
  },

  onSuggestion(event: WechatMiniprogram.BaseEvent<{}, { question: string }>) {
    this.sendMessage(event.currentTarget.dataset.question)
  },

  scrollToBottom() {
    if (!this.alive) return
    this.setData({ scrollTarget: '' }, () => {
      if (this.alive) this.setData({ scrollTarget: 'conversation-end' })
    })
  },

  sendMessage(raw: string) {
    const question = raw.trim()
    if (!question || this.data.pending || Date.now() < this.retryUntil) return
    if (this.resetForAccount(getSession()?.user.id)) return
    if (Array.from(question).length > maxQuestionLength) {
      this.setData({ inputError: '问题请控制在 1000 字以内' })
      return
    }
    const message: Message = { id: `message-${this.nextMessageId++}`, role: 'visitor', text: question, bikes: [] }
    this.submitted = { messageId: message.id, text: question, bikeId: this.data.activeBikeId }
    this.setData({ messages: this.data.messages.concat(message), draft: '', canSend: false, inputError: '' })
    void this.runQuestion()
  },

  retryQuestion() {
    void this.runQuestion()
  },

  openLogin() {
    if (this.visible) this.awaitingLogin = !requireSession()
  },

  resetForAccount(userId: number | undefined): boolean {
    if (userId === undefined || this.historyUserId === undefined || userId === this.historyUserId) return false
    this.historyUserId = userId
    this.history = []
    this.submitted = null
    this.awaitingLogin = false
    this.retryUntil = 0
    this.updateCooldown()
    this.setData({
      messages: this.data.messages.slice(0, 1),
      activeBikeId: this.startBikeId,
      suggestions: this.startBikeId ? bikeSuggestions : initialSuggestions,
      draft: '',
      canSend: false,
      pending: false,
      feedback: '',
      retryLabel: '',
      inputError: '',
      scrollTarget: '',
    })
    return true
  },

  updateCooldown() {
    if (this.retryTimer !== undefined) {
      clearTimeout(this.retryTimer)
      this.retryTimer = undefined
    }
    const remaining = Math.max(0, Math.ceil((this.retryUntil - Date.now()) / 1000))
    this.setData({ cooldown: remaining })
    if (remaining) this.retryTimer = setTimeout(() => this.updateCooldown(), 1000)
  },

  async runQuestion() {
    const submitted = this.submitted
    if (!submitted || this.data.pending || Date.now() < this.retryUntil) return
    const session = getSession()
    if (!session) {
      this.setData({ feedback: failureCopy.unauthorized, retryLabel: '去登录' }, () => this.scrollToBottom())
      this.openLogin()
      return
    }

    if (this.resetForAccount(session.user.id)) return
    this.historyUserId = session.user.id
    const question = submitted.text
    this.setData({ pending: true, feedback: '', retryLabel: '' }, () => this.scrollToBottom())

    try {
      const reply = await askAdvisor(question, submitted.bikeId, this.history)
      if (!this.alive || submitted !== this.submitted || this.resetForAccount(getSession()?.user.id)) return
      this.history = this.history.concat([
        { role: 'user', content: question },
        { role: 'assistant', content: reply.text },
      ]).slice(-10)
      this.submitted = null
      const message: Message = { id: `message-${this.nextMessageId++}`, role: 'advisor', text: reply.text, bikes: [] }
      this.setData({
        messages: this.data.messages.concat(message),
        activeBikeId: reply.activeBikeId,
        suggestions: reply.activeBikeId ? bikeSuggestions : initialSuggestions,
        pending: false,
      }, () => this.scrollToBottom())
      if (reply.bikeIds.length) void this.loadReplyBikes(message.id, reply.bikeIds, session.user.id)
    } catch (error) {
      if (!this.alive || submitted !== this.submitted || this.resetForAccount(getSession()?.user.id)) return
      const failure = advisorFailure(error)
      const needsLogin = failure.kind === 'unauthorized' && !getSession()
      const feedback = failure.kind === 'unauthorized' && !needsLogin ? '登录状态已更新，请重试' : failureCopy[failure.kind]
      const retryLabel = needsLogin ? '去登录' : failure.kind === 'invalid' ? '' : '重试'
      this.setData({ pending: false, feedback, retryLabel }, () => this.scrollToBottom())
      if (needsLogin) this.openLogin()
      if (failure.kind === 'invalid') {
        this.submitted = null
        this.setData({
          messages: this.data.messages.filter(message => message.id !== submitted.messageId),
          draft: question,
          canSend: true,
        })
      }
      if (failure.kind === 'rateLimited' && failure.retryAfterSeconds > 0) {
        this.retryUntil = Date.now() + failure.retryAfterSeconds * 1000
        this.updateCooldown()
      }
    }
  },

  async loadReplyBikes(messageId: string, ids: string[], userId: number) {
    const results = await Promise.allSettled([...new Set(ids)].map(id => getBike(id)))
    if (!this.alive || userId !== this.historyUserId || this.resetForAccount(getSession()?.user.id)) return
    const index = this.data.messages.findIndex(message => message.id === messageId)
    if (index < 0) return
    const cards = results.flatMap(result => result.status === 'fulfilled' && result.value ? [toBikeCard(result.value)] : [])
    if (cards.length) this.setData({ [`messages[${index}].bikes`]: cards })
  },

  useBikeFallback(event: WechatMiniprogram.BaseEvent) {
    const messageIndex = this.data.messages.findIndex(message => message.id === event.currentTarget.dataset.messageId)
    const bikeIndex = Number(event.currentTarget.dataset.bikeIndex)
    const card = this.data.messages[messageIndex]?.bikes[bikeIndex]
    const fallback = '/assets/fallback.jpg'
    if (card && card.image !== fallback) {
      this.setData({ [`messages[${messageIndex}].bikes[${bikeIndex}].image`]: fallback })
    }
  },

  openBike(event: WechatMiniprogram.BaseEvent<{}, { id: string }>) {
    const id = event.currentTarget.dataset.id
    if (!this.submitted) this.setData({ activeBikeId: id, suggestions: bikeSuggestions })
    wx.navigateTo({ url: `/pages/bike-detail/index?id=${encodeURIComponent(id)}` })
  },
})
