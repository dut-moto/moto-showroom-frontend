import { showroomPhone } from '../../data/contact'
import { getBike, getSession, isFavorite, requireSession, toggleFavorite } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

const fallback = '/assets/fallback.jpg'

Page({
  data: {
    bike: null as Bike | null,
    priceText: '',
    photos: [] as string[],
    photoIndex: 0,
    specs: [] as { label: string; value: string }[],
    saved: false,
    contactPhone: showroomPhone,
    awaitingSignIn: false,
  },

  onLoad(options: { id?: string }) {
    const bike = getBike(options.id || '')
    if (!bike) return
    this.setData({
      bike,
      priceText: bike.price.toLocaleString('en-US'),
      photos: bike.gallery,
      specs: [
        { label: '发动机', value: bike.engine },
        { label: '排量', value: bike.displacement },
        { label: '最大功率', value: bike.power },
        { label: '座高', value: bike.seatHeight },
        { label: '整备质量', value: bike.weight },
        { label: '变速系统', value: bike.transmission },
        { label: '油箱容量', value: bike.fuelCapacity },
      ],
    })
  },

  onShow() {
    const { bike, awaitingSignIn } = this.data
    if (!bike) return
    this.setData({ saved: isFavorite(bike.id), awaitingSignIn: false })
    if (awaitingSignIn && getSession()) this.changeFavorite()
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
    if (this.data.photos[index] !== fallback) {
      this.setData({ ['photos[' + index + ']']: fallback })
    }
  },

  changeFavorite() {
    const { bike } = this.data
    if (!bike) return
    if (!requireSession()) {
      this.setData({ awaitingSignIn: true })
      return
    }
    try {
      const saved = toggleFavorite(bike.id)
      this.setData({ saved })
      wx.showToast({ title: saved ? '已加入收藏' : '已取消收藏', icon: 'none' })
    } catch {
      wx.showToast({ title: '收藏更新失败，请重试', icon: 'none' })
    }
  },

  callShowroom() {
    const { contactPhone } = this.data
    if (!contactPhone) return
    wx.makePhoneCall({ phoneNumber: contactPhone })
  },

  openChat() {
    const { bike } = this.data
    if (bike) wx.navigateTo({ url: '/pages/chat/index?bikeId=' + encodeURIComponent(bike.id) })
  },

  backToCatalog() {
    wx.switchTab({ url: '/pages/bikes/index' })
  },
})
