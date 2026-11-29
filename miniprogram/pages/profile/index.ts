import { getFavoriteBikes, getMyRegistrations, getSession, requireSession, signOut, selectTab } from '../../services/showroom'

Page({
  data: {
    signedIn: false,
    maskedPhone: '',
    favoriteCount: 0,
    registrationCount: 0,
    image: '/assets/hero.jpg',
  },

  onShow() {
    selectTab(this, 'pages/profile/index')
    this.refresh()
  },

  refresh() {
    const session = getSession()
    const maskedPhone = session ? `${session.phone.slice(0, 3)} **** ${session.phone.slice(-4)}` : ''
    this.setData({
      signedIn: Boolean(session),
      maskedPhone,
      favoriteCount: session ? getFavoriteBikes().length : 0,
      registrationCount: session ? getMyRegistrations().length : 0,
    })
  },

  openLogin() {
    requireSession()
  },

  openFavorites() {
    if (requireSession()) wx.navigateTo({ url: '/pages/favorites/index' })
  },

  openRegistrations() {
    if (requireSession()) wx.navigateTo({ url: '/pages/registrations/index' })
  },

  signOut() {
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前账号？',
      confirmText: '退出',
      confirmColor: '#a94226',
      success: ({ confirm }) => {
        if (confirm) {
          signOut()
          this.refresh()
        }
      },
    })
  },

  onImageError() {
    if (this.data.image !== '/assets/fallback.jpg') this.setData({ image: '/assets/fallback.jpg' })
  },
})
