import { getBike, selectTab } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

const banners = [
  {
    id: 'coast', image: '/assets/hero.jpg', label: 'Moto Showroom', title: '下一程，\n从海岸出发',
    action: '浏览车型', path: '/pages/bikes/index', tab: true,
  },
  {
    id: 'events', image: '/assets/event-training.jpg', label: '官方活动', title: '跟车友，\n一起出发',
    action: '查看活动', path: '/pages/events/index', tab: true,
  },
  {
    id: 's500', image: '/assets/bike-s500.jpg', label: '新车到店', title: '岬线 S500',
    action: '查看详情', path: '/pages/bike-detail/index?id=s500', tab: false,
  },
]

const shortcuts = [
  { icon: 'catalog', title: '挑选车型', description: '按车系与价位找车', path: '/pages/bikes/index', tab: true },
  { icon: 'calendar', title: '骑行活动', description: '查看近期场次', path: '/pages/events/index', tab: true },
  { icon: 'chat', title: '车型顾问', description: '查询价格和参数', path: '/pages/chat/index', tab: false },
]

Page({
  data: {
    banners,
    shortcuts,
    bannerIndex: 0,
    featured: ['s500', 'r350', 'x650']
      .map(getBike)
      .filter((bike): bike is Bike => !!bike)
      .map(bike => ({ ...bike, priceText: bike.price.toLocaleString('en-US') })),
  },

  onShow() {
    selectTab(this, 'pages/index/index')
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
    wx.navigateTo({ url: '/pages/bike-detail/index?id=' + encodeURIComponent(id) })
  },

  useBannerFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    if (this.data.banners[index].image !== '/assets/fallback.jpg') {
      this.setData({ ['banners[' + index + '].image']: '/assets/fallback.jpg' })
    }
  },

  useBikeFallback(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    if (this.data.featured[index].image !== '/assets/fallback.jpg') {
      this.setData({ ['featured[' + index + '].image']: '/assets/fallback.jpg' })
    }
  },
})
