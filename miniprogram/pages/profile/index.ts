import { getFavoriteBikes, getMyRegistrations, getProfile, getSession, requireSession, signOut, selectTab } from '../../services/showroom'

Page({
  refreshVersion: 0,

  data: {
    signedIn: false,
    displayName: '',
    maskedPhone: '',
    favoriteCount: null as number | null,
    registrationCount: null as number | null,
    refreshFailed: false,
    signingOut: false,
    image: '/assets/hero.jpg',
  },

  onShow() {
    selectTab(this, 'pages/profile/index')
    this.refresh()
  },

  async refresh() {
    const refreshVersion = ++this.refreshVersion
    const session = getSession()
    const user = session?.user
    this.setData({
      signedIn: Boolean(session),
      displayName: user ? user.nickname || user.username : '',
      maskedPhone: user?.phoneMasked || '',
      favoriteCount: null,
      registrationCount: null,
      refreshFailed: false,
    })
    if (!session) return

    const [profile, favorites, registrations] = await Promise.allSettled([
      getProfile(),
      getFavoriteBikes(1, 1),
      getMyRegistrations(1, 1),
    ])
    if (refreshVersion !== this.refreshVersion) return
    if (getSession()?.token !== session.token) {
      void this.refresh()
      return
    }
    const currentUser = profile.status === 'fulfilled' ? profile.value : session.user
    this.setData({
      displayName: currentUser.nickname || currentUser.username,
      maskedPhone: currentUser.phoneMasked || '',
      favoriteCount: favorites.status === 'fulfilled' ? favorites.value.total : null,
      registrationCount: registrations.status === 'fulfilled' ? registrations.value.total : null,
      refreshFailed: [profile, favorites, registrations].some(result => result.status === 'rejected'),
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
    if (this.data.signingOut) return
    wx.showModal({
      title: '退出登录',
      content: '确定退出当前账号？',
      confirmText: '退出',
      confirmColor: '#a94226',
      success: async ({ confirm }) => {
        if (!confirm || this.data.signingOut) return
        this.setData({ signingOut: true })
        ++this.refreshVersion
        try {
          await signOut()
        } catch (error) {
          wx.showToast({ title: error instanceof Error ? error.message : '退出未完成，请重试', icon: 'none' })
        } finally {
          this.setData({ signingOut: false })
          void this.refresh()
        }
      },
    })
  },

  onImageError() {
    if (this.data.image !== '/assets/fallback.jpg') this.setData({ image: '/assets/fallback.jpg' })
  },
})
