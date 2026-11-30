import { budgets, formatPrice, getBikes, listBikes, selectTab } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

interface CatalogBike extends Bike {
  priceText: string
}

const pageSize = 6
const fallback = '/assets/fallback.jpg'
let requestId = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined

Page({
  data: {
    types: [{ label: '全部', value: '' }],
    budgetOptions: budgets.map(budget => budget.label),
    keyword: '',
    filterType: '',
    budget: 0,
    items: [] as CatalogBike[],
    total: 0,
    page: 0,
    loading: true,
    failed: false,
  },

  onShow() {
    selectTab(this, 'pages/bikes/index')
  },

  onLoad() {
    void this.loadBikes(1)
    void this.loadTypes()
  },

  async onPullDownRefresh() {
    try {
      await Promise.all([this.loadBikes(1), this.loadTypes()])
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  onReachBottom() {
    const { failed, loading, total, page } = this.data
    if (!failed && !loading && page * pageSize < total) void this.loadBikes(page + 1)
  },

  onUnload() {
    if (searchTimer !== undefined) clearTimeout(searchTimer)
    requestId += 1
  },

  async loadTypes() {
    try {
      const catalog = await getBikes()
      const types = new Map(catalog.map(bike => [bike.series, bike.type]))
      const selected = this.data.types.find(type => type.value === this.data.filterType)
      if (selected?.value && !types.has(selected.value)) types.set(selected.value, selected.label)
      this.setData({
        types: [{ label: '全部', value: '' }, ...Array.from(types, ([value, label]) => ({ label, value }))],
      })
    } catch {
      // The list itself can still load and be searched.
    }
  },

  async loadBikes(page: number) {
    const id = ++requestId
    const { keyword, filterType, budget } = this.data
    this.setData({
      loading: true,
      failed: false,
      ...(page === 1 ? { items: [], page: 0, total: 0 } : {}),
    })
    try {
      const { items, total } = await listBikes({ keyword, type: filterType, budget }, page, pageSize)
      if (id !== requestId) return
      const cards = items.map(bike => ({ ...bike, priceText: formatPrice(bike.price) }))
      const seen = new Set(this.data.items.map(bike => bike.id))
      this.setData({
        items: this.data.items.concat(cards.filter(bike => !seen.has(bike.id))),
        total,
        page,
        loading: false,
      })
    } catch {
      if (id === requestId) this.setData({ loading: false, failed: true })
    }
  },

  retry() {
    void this.loadBikes(this.data.page + 1)
    if (this.data.types.length === 1) void this.loadTypes()
  },

  changeKeyword(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    if (searchTimer !== undefined) clearTimeout(searchTimer)
    requestId += 1
    this.setData({ keyword: event.detail.value, loading: true })
    searchTimer = setTimeout(() => { void this.loadBikes(1) }, 250)
  },

  changeType(event: WechatMiniprogram.BaseEvent) {
    if (searchTimer !== undefined) clearTimeout(searchTimer)
    this.setData({ filterType: event.currentTarget.dataset.type as string }, () => { void this.loadBikes(1) })
  },

  changeBudget(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    if (searchTimer !== undefined) clearTimeout(searchTimer)
    this.setData({ budget: Number(event.detail.value) }, () => { void this.loadBikes(1) })
  },

  clearFilters() {
    if (searchTimer !== undefined) clearTimeout(searchTimer)
    this.setData({ keyword: '', filterType: '', budget: 0 }, () => { void this.loadBikes(1) })
  },

  openBike(event: WechatMiniprogram.BaseEvent) {
    const id = event.currentTarget.dataset.id as string
    wx.navigateTo({ url: '/pages/bike-detail/index?id=' + encodeURIComponent(id) })
  },

  useFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const bike = this.data.items[index]
    if (bike && bike.id === event.currentTarget.dataset.id && bike.image !== fallback) {
      this.setData({ ['items[' + index + '].image']: fallback })
    }
  },
})
