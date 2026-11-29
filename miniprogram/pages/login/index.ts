import { signIn } from '../../services/showroom'

const mobileNumber = /^1[3-9]\d{9}$/

Page({
  data: {
    manual: false,
    phone: '',
    error: '',
    submitting: false,
  },

  onLoad() {
    if (!wx.canIUse('button.open-type.getPhoneNumber')) this.showManualEntry()
  },

  showManualEntry() {
    this.setData({ manual: true, error: '' })
  },

  onPhoneInput(event: WechatMiniprogram.Input) {
    this.setData({ phone: event.detail.value, error: '' })
  },

  onWechatPhone(event: WechatMiniprogram.CustomEvent<{ phoneNumber?: string }>) {
    const phone = event.detail.phoneNumber
    if (phone && mobileNumber.test(phone)) {
      this.completeSignIn(phone)
      return
    }
    this.showManualEntry()
  },

  submitPhone() {
    const phone = this.data.phone.trim()
    if (!mobileNumber.test(phone)) {
      this.setData({ error: '请输入有效的 11 位手机号' })
      return
    }
    this.completeSignIn(phone)
  },

  completeSignIn(phone: string) {
    if (this.data.submitting) return
    this.setData({ submitting: true })
    try {
      signIn(phone)
    } catch {
      this.setData({ submitting: false, error: '登录未完成，请重试' })
      return
    }

    if (getCurrentPages().length > 1) {
      wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/profile/index' }) })
    } else {
      wx.switchTab({ url: '/pages/profile/index' })
    }
  },
})
