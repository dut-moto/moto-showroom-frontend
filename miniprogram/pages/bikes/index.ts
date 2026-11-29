import { bikeTypes } from '../../data/bikes'
import { budgets, listBikes, selectTab } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

interface CatalogBike extends Bike {
  priceText: string
}

const pageSize = 6
const fallback = '/assets/fallback.jpg'

Page({
  data: {
    types: [{ label: '全部', value: '' }, ...bikeTypes.map(type => ({ label: type, value: type }))],
    budgetOptions: budgets.map(budget => budget.label),
    keyword: '',
    filterType: '',
    budget: 0,
    items: [] as CatalogBike[],
    total: 0,
    page: 0,
    failed: false,
  },

  onShow() {
    selectTab(this, 'pages/bikes/index')
  },

  onLoad() {
    this.loadBikes(true)
  },

  onPullDownRefresh() {
    this.loadBikes(true)
    wx.stopPullDownRefresh()
  },

  onReachBottom() {
    if (!this.data.failed && this.data.items.length < this.data.total) this.loadBikes(false)
  },

  loadBikes(reset: boolean) {
    const { keyword, filterType, budget } = this.data
    const page = reset ? 1 : this.data.page + 1
    try {
      const { items, total } = listBikes({ keyword, type: filterType, budget }, page, pageSize)
      const cards = items.map(bike => ({ ...bike, priceText: bike.price.toLocaleString('en-US') }))
      this.setData({
        items: reset ? cards : this.data.items.concat(cards),
        total,
        page,
        failed: false,
      })
    } catch {
      this.setData({ failed: true })
    }
  },

  retry() {
    this.loadBikes(this.data.items.length === 0)
  },

  changeKeyword(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    this.setData({ keyword: event.detail.value }, () => this.loadBikes(true))
  },

  changeType(event: WechatMiniprogram.BaseEvent) {
    this.setData({ filterType: event.currentTarget.dataset.type as string }, () => this.loadBikes(true))
  },

  changeBudget(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    this.setData({ budget: Number(event.detail.value) }, () => this.loadBikes(true))
  },

  clearFilters() {
    this.setData({ keyword: '', filterType: '', budget: 0 }, () => this.loadBikes(true))
  },

  openBike(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id as string
    wx.navigateTo({ url: '/pages/bike-detail/index?id=' + encodeURIComponent(id) })
  },

  useFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const bike = this.data.items[index]
    if (bike && bike.image !== fallback) this.setData({ ['items[' + index + '].image']: fallback })
  },
})
