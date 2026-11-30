import { signIn } from '../../services/showroom'

Page({
  active: true,

  data: {
    error: '',
    submitting: false,
  },

  onUnload() {
    this.active = false
  },

  clearError() {
    if (this.data.error) this.setData({ error: '' })
  },

  async submitCredentials(event: WechatMiniprogram.CustomEvent<{ value: { username: string; password: string } }>) {
    if (this.data.submitting) return
    const username = (event.detail.value.username || '').trim()
    const password = event.detail.value.password || ''
    if (!username || !password) {
      this.setData({ error: '请输入账号和密码' })
      return
    }

    this.setData({ submitting: true, error: '' })
    try {
      await signIn(username, password)
    } catch (error) {
      if (this.active) {
        this.setData({ submitting: false, error: error instanceof Error ? error.message : '登录未完成，请重试' })
      }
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
