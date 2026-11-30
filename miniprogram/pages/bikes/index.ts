import { formatPrice, getBikes, listBikes, selectTab } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

interface CatalogBike extends Bike {
  priceText: string
}

const pageSize = 6
const fallback = '/assets/fallback.jpg'
const defaultPriceLimit = 10_000_000
const defaultPriceStep = 50_000

function priceScale(requiredLimit: number) {
  const target = Math.max(defaultPriceLimit, requiredLimit)
  const priceStep = Math.max(defaultPriceStep, 10 ** Math.floor(Math.log10(target / 200)))
  const rounding = Math.max(1_000_000, priceStep * 10)
  return { priceLimit: Math.ceil(target / rounding) * rounding, priceStep }
}

Page({
  active: true,
  requestId: 0,
  searchTimer: undefined as ReturnType<typeof setTimeout> | undefined,

  data: {
    types: [{ label: '全部', value: '' }],
    keyword: '',
    filterType: '',
    minPrice: 0,
    maxPrice: null as number | null,
    priceLimit: defaultPriceLimit,
    priceStep: defaultPriceStep,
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
    void this.loadCatalogFilters()
  },

  async onPullDownRefresh() {
    try {
      await Promise.all([this.reloadBikes(), this.loadCatalogFilters()])
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  onReachBottom() {
    const { failed, loading, total, page } = this.data
    if (!failed && !loading && page * pageSize < total) void this.loadBikes(page + 1)
  },

  onUnload() {
    this.active = false
    this.cancelSearch()
  },

  async loadCatalogFilters() {
    try {
      const catalog = await getBikes()
      if (!this.active) return
      const types = new Map(catalog.map(bike => [bike.series, bike.type]))
      const selected = this.data.types.find(type => type.value === this.data.filterType)
      if (selected?.value && !types.has(selected.value)) types.set(selected.value, selected.label)
      const highest = catalog.reduce((price, bike) => Math.max(price, Math.round(bike.price * 100)), 0)
      const { minPrice, maxPrice } = this.data
      this.setData({
        types: [{ label: '全部', value: '' }, ...Array.from(types, ([value, label]) => ({ label, value }))],
        ...priceScale(Math.max(highest + 1, minPrice, (maxPrice ?? -1) + 1)),
      })
    } catch {
      // The list itself can still load and be searched.
    }
  },

  async loadBikes(page: number) {
    const id = ++this.requestId
    const { keyword, filterType, minPrice, maxPrice } = this.data
    this.setData({
      loading: true,
      failed: false,
      ...(page === 1 ? { items: [], page: 0, total: 0 } : {}),
    })
    try {
      const { items, total } = await listBikes({
        keyword,
        type: filterType,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice ?? undefined,
      }, page, pageSize)
      if (!this.active || id !== this.requestId) return
      const cards = items.map(bike => ({ ...bike, priceText: formatPrice(bike.price) }))
      const seen = new Set(this.data.items.map(bike => bike.id))
      this.setData({
        items: this.data.items.concat(cards.filter(bike => !seen.has(bike.id))),
        total,
        page,
        loading: false,
      })
    } catch {
      if (this.active && id === this.requestId) this.setData({ loading: false, failed: true })
    }
  },

  retry() {
    void this.loadBikes(this.data.page + 1)
    if (this.data.types.length === 1) void this.loadCatalogFilters()
  },

  changeKeyword(event: WechatMiniprogram.CustomEvent<{ value: string }>) {
    this.cancelSearch()
    this.requestId += 1
    this.setData({ keyword: event.detail.value, loading: true })
    this.searchTimer = setTimeout(() => { void this.reloadBikes() }, 250)
  },

  cancelSearch() {
    if (this.searchTimer !== undefined) {
      clearTimeout(this.searchTimer)
      this.searchTimer = undefined
    }
  },

  reloadBikes() {
    this.cancelSearch()
    return this.loadBikes(1)
  },

  changeType(event: WechatMiniprogram.BaseEvent) {
    this.setData({ filterType: event.currentTarget.dataset.type as string })
    void this.reloadBikes()
  },

  changePrice(event: WechatMiniprogram.CustomEvent<{ minimum: number; maximum: number }>) {
    const { minimum, maximum } = event.detail
    const { priceLimit } = this.data
    if (!Number.isSafeInteger(minimum) || !Number.isSafeInteger(maximum)) return
    if (minimum < 0 || maximum > priceLimit || minimum > maximum) return
    const maxPrice = maximum === priceLimit ? null : maximum
    if (minimum === this.data.minPrice && maxPrice === this.data.maxPrice) return
    this.setData({ minPrice: minimum, maxPrice })
    void this.reloadBikes()
  },

  clearFilters() {
    this.setData({ keyword: '', filterType: '', minPrice: 0, maxPrice: null })
    void this.reloadBikes()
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
