import { formatPrice, getBike, getSession, isUnauthorized, requireSession, setFavorite } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

const fallback = '/assets/fallback.jpg'

Page({
  data: {
    id: '',
    bike: null as Bike | null,
    priceText: '',
    photos: [] as string[],
    photoIndex: 0,
    specs: [] as { label: string; value: string }[],
    saved: false,
    saving: false,
    loading: true,
    error: '',
    awaitingSignIn: false,
  },

  onLoad(options: { id?: string }) {
    this.setData({ id: options.id || '' })
  },

  async onShow() {
    const resumeFavorite = this.data.awaitingSignIn && !!getSession()
    this.setData({ awaitingSignIn: false })
    await this.loadBike()
    if (resumeFavorite && this.data.bike && !this.data.saved && !this.data.error) await this.changeFavorite()
  },

  async loadBike() {
    if (!this.data.bike) this.setData({ loading: true })
    try {
      const bike = await getBike(this.data.id)
      if (!bike) {
        this.setData({ bike: null, loading: false, error: '' })
        return
      }
      const photoIndex = Math.min(this.data.photoIndex, bike.gallery.length - 1)
      this.setData({
        bike,
        priceText: formatPrice(bike.price),
        photos: bike.gallery,
        photoIndex,
        specs: bike.specs.filter(spec => spec.label !== '简介' && spec.label !== '车型简介'),
        saved: bike.isFavorited,
        loading: false,
        error: '',
      })
    } catch {
      this.setData({ loading: false, error: '车型详情加载失败' })
    }
  },

  onPhotoChange(event: WechatMiniprogram.CustomEvent<{ current: number }>) {
    this.setData({ photoIndex: event.detail.current })
  },

  previewPhoto(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    wx.previewImage({ current: this.data.photos[index], urls: this.data.photos })
  },

  useFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    if (this.data.photos[index] === event.currentTarget.dataset.source && this.data.photos[index] !== fallback) {
      this.setData({ ['photos[' + index + ']']: fallback })
    }
  },

  async changeFavorite() {
    const { bike, saved, saving } = this.data
    if (!bike || saving) return
    if (!requireSession()) {
      this.setData({ awaitingSignIn: true })
      return
    }
    this.setData({ saving: true })
    try {
      const confirmed = await setFavorite(bike.id, !saved)
      this.setData({ saved: confirmed })
      wx.showToast({ title: confirmed ? '已加入收藏' : '已取消收藏', icon: 'none' })
    } catch (error) {
      if (isUnauthorized(error)) {
        this.setData({ awaitingSignIn: !saved })
        requireSession()
      } else {
        wx.showToast({ title: error instanceof Error ? error.message : '收藏更新失败，请重试', icon: 'none' })
      }
    } finally {
      this.setData({ saving: false })
    }
  },

  callShowroom() {
    const phone = this.data.bike?.contactPhone.replace(/[\s-]/g, '')
    if (phone) wx.makePhoneCall({ phoneNumber: phone })
  },

  openChat() {
    const { bike } = this.data
    if (bike) wx.navigateTo({ url: '/pages/chat/index?bikeId=' + encodeURIComponent(bike.id) })
  },

  backToCatalog() {
    wx.switchTab({ url: '/pages/bikes/index' })
  },
})
