import { getHome, selectTab } from '../../services/showroom'

const brandBanner = {
  id: 'brand', image: '/assets/hero.jpg', label: 'Moto Showroom', title: '下一程，\n从海岸出发',
  action: '浏览车型', path: '/pages/bikes/index', tab: true,
}
const shortcuts = [
  { icon: 'catalog', title: '挑选车型', description: '按车系与价位找车', path: '/pages/bikes/index', tab: true },
  { icon: 'calendar', title: '骑行活动', description: '查看近期场次', path: '/pages/events/index', tab: true },
  { icon: 'chat', title: '车型顾问', description: '查询价格和参数', path: '/pages/chat/index', tab: false },
]

type HomeNews = Awaited<ReturnType<typeof getHome>>['news'][number]
let homeRequest = 0

Page({
  data: {
    banners: [brandBanner],
    shortcuts,
    bannerIndex: 0,
    featured: [] as HomeNews[],
    loading: true,
    failed: false,
  },

  onShow() {
    selectTab(this, 'pages/index/index')
    void this.loadHome()
  },

  async onPullDownRefresh() {
    try {
      await this.loadHome()
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  onUnload() {
    homeRequest += 1
  },

  async loadHome() {
    const id = ++homeRequest
    try {
      const { banners, news } = await getHome()
      if (id !== homeRequest) return
      const slides = banners.map(item => ({
        id: item.id,
        image: item.image,
        label: 'Moto Showroom',
        title: item.title,
        action: item.bikeId ? '查看车型' : '浏览车型',
        path: item.bikeId ? '/pages/bike-detail/index?id=' + item.bikeId : '/pages/bikes/index',
        tab: !item.bikeId,
      }))
      this.setData({
        banners: slides.length ? slides : [brandBanner],
        bannerIndex: 0,
        featured: news,
        loading: false,
        failed: false,
      })
    } catch {
      if (id === homeRequest) this.setData({ loading: false, failed: true })
    }
  },

  retry() {
    this.setData({ loading: true, failed: false })
    void this.loadHome()
  },

  onBannerChange(event: WechatMiniprogram.CustomEvent<{ current: number }>) {
    this.setData({ bannerIndex: event.detail.current })
  },

  goTo(event: WechatMiniprogram.BaseEvent) {
    const { path, tab } = event.currentTarget.dataset
    if (tab) wx.switchTab({ url: path })
    else wx.navigateTo({ url: path })
  },

  showBike(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id as string
    if (id) wx.navigateTo({ url: '/pages/bike-detail/index?id=' + encodeURIComponent(id) })
  },

  useBannerFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const banner = this.data.banners[index]
    if (banner && banner.id === event.currentTarget.dataset.id && banner.image !== brandBanner.image) {
      this.setData({ ['banners[' + index + '].image']: brandBanner.image })
    }
  },

  useBikeFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const item = this.data.featured[index]
    if (item && item.id === event.currentTarget.dataset.id && item.image !== '/assets/fallback.jpg') {
      this.setData({ ['featured[' + index + '].image']: '/assets/fallback.jpg' })
    }
  },
})
