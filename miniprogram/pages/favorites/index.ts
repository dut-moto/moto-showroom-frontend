import { getFavoriteBikes, getSession, requireSession } from '../../services/showroom'

Page({
  data: {
    signedIn: false,
    bikes: [] as ReturnType<typeof getFavoriteBikes>,
  },

  onLoad() {
    requireSession()
  },

  onShow() {
    const signedIn = Boolean(getSession())
    this.setData({ signedIn, bikes: signedIn ? getFavoriteBikes() : [] })
  },

  openLogin() {
    requireSession()
  },

  onImageError(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const bike = this.data.bikes[index]
    if (bike && bike.image !== '/assets/fallback.jpg') {
      this.setData({ [`bikes[${index}].image`]: '/assets/fallback.jpg' })
    }
  },
})
