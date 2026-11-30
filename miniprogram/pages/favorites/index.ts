import { formatPrice, getFavoriteBikes, getSession, isUnauthorized, requireSession } from '../../services/showroom'

const pageSize = 12
type FavoriteBike = Awaited<ReturnType<typeof getFavoriteBikes>>['items'][number]
type FavoriteCard = FavoriteBike & { priceText: string; summary: string }

Page({
  requestVersion: 0,

  data: {
    signedIn: false,
    loading: false,
    failed: false,
    page: 0,
    total: 0,
    bikes: [] as FavoriteCard[],
  },

  onLoad() {
    requireSession()
  },

  onShow() {
    void this.reload()
  },

  onUnload() {
    ++this.requestVersion
  },

  async onPullDownRefresh() {
    try {
      await this.reload()
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  onReachBottom() {
    if (!this.data.failed && this.data.page * pageSize < this.data.total) void this.loadMore()
  },

  reload() {
    ++this.requestVersion
    this.setData({ signedIn: Boolean(getSession()), loading: false, failed: false, page: 0, total: 0, bikes: [] })
    return this.loadMore()
  },

  async loadMore() {
    const token = getSession()?.token
    if (!token || this.data.loading) return
    const requestVersion = ++this.requestVersion
    const page = this.data.page + 1
    this.setData({ loading: true, failed: false })

    try {
      const { items, total } = await getFavoriteBikes(page, pageSize)
      if (requestVersion !== this.requestVersion) return
      if (getSession()?.token !== token) {
        void this.reload()
        return
      }
      const bikes = items.map(bike => ({
        ...bike,
        priceText: formatPrice(bike.price),
        summary: [bike.type, bike.displacement].filter(Boolean).join(' · '),
      }))
      const merged = new Map(this.data.bikes.concat(bikes).map(bike => [bike.id, bike]))
      this.setData({ bikes: Array.from(merged.values()), page, total, loading: false })
    } catch (error) {
      if (requestVersion !== this.requestVersion) return
      if (isUnauthorized(error) || getSession()?.token !== token) {
        this.setData({ signedIn: false, loading: false, failed: false, page: 0, total: 0, bikes: [] })
      } else {
        this.setData({ loading: false, failed: true })
      }
    }
  },

  openLogin() {
    requireSession()
  },

  openBike(event: WechatMiniprogram.BaseEvent<{}, { id: string; available: boolean }>) {
    const { id, available } = event.currentTarget.dataset
    if (available) wx.navigateTo({ url: '/pages/bike-detail/index?id=' + encodeURIComponent(id) })
  },

  onImageError(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id
    const index = this.data.bikes.findIndex(bike => bike.id === id)
    const bike = this.data.bikes[index]
    if (bike && bike.image !== '/assets/fallback.jpg') {
      this.setData({ [`bikes[${index}].image`]: '/assets/fallback.jpg' })
    }
  },
})
