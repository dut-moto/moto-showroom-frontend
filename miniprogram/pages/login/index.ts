import { isApiError, registerAccount, signIn } from '../../services/showroom'

const mainlandMobile = /^1[3-9][0-9]{9}$/

interface Credentials {
  username: string
  password: string
  phone?: string
}

Page({
  active: true,

  data: {
    registering: false,
    error: '',
    submitting: false,
  },

  onUnload() {
    this.active = false
  },

  clearError() {
    if (this.data.error) this.setData({ error: '' })
  },

  switchMode() {
    if (this.data.submitting) return
    const registering = !this.data.registering
    this.setData({ registering, error: '' })
    wx.setNavigationBarTitle({ title: registering ? '账号注册' : '账号登录' })
  },

  async submitCredentials(event: WechatMiniprogram.CustomEvent<{ value: Credentials }>) {
    if (this.data.submitting) return
    const { username: rawUsername = '', password = '', phone: rawPhone = '' } = event.detail.value
    const username = rawUsername.trim()
    const phone = rawPhone.trim()
    const registering = this.data.registering
    if (!username || !password) {
      this.setData({ error: '请输入账号和密码' })
      return
    }
    if (Array.from(username).length > 80) {
      this.setData({ error: '账号最多可输入 80 个字符' })
      return
    }
    if (registering && !mainlandMobile.test(phone)) {
      this.setData({ error: '请输入有效的 11 位手机号' })
      return
    }

    this.setData({ submitting: true, error: '' })
    try {
      if (registering) await registerAccount(username, phone, password)
      else await signIn(username, password)
    } catch (error) {
      if (!this.active) return
      const fallback = registering ? '注册未完成，请重试' : '登录未完成，请重试'
      let message = error instanceof Error && error.message ? error.message : fallback
      if (registering && isApiError(error, 1010)) message = '账号已被使用，请换一个账号'
      if (registering && isApiError(error, 1001)) message = '请检查账号、手机号和密码后重试'
      this.setData({ submitting: false, error: message })
      return
    }

    if (!this.active) return
    if (getCurrentPages().length > 1) {
      wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/profile/index' }) })
    } else {
      wx.switchTab({ url: '/pages/profile/index' })
    }
  },
})
