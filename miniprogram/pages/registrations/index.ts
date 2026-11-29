import { formatEventDate } from '../../data/events'
import { getMyRegistrations, getSession, requireSession } from '../../services/showroom'

type Registration = ReturnType<typeof getMyRegistrations>[number]
type RegistrationCard = Registration & { id: string; dateLabel: string }

Page({
  data: {
    signedIn: false,
    registrations: [] as RegistrationCard[],
  },

  onLoad() {
    requireSession()
  },

  onShow() {
    const signedIn = Boolean(getSession())
    const registrations = signedIn ? getMyRegistrations().map((registration) => {
      const { date, weekday, time } = formatEventDate(registration.event.startsAt)
      return { ...registration, id: registration.event.id, dateLabel: `${date} ${weekday} ${time}` }
    }) : []
    this.setData({ signedIn, registrations })
  },

  openLogin() {
    requireSession()
  },

  onImageError(event: WechatMiniprogram.BaseEvent) {
    const index = Number(event.currentTarget.dataset.index)
    const registration = this.data.registrations[index]
    if (registration && registration.event.image !== '/assets/fallback.jpg') {
      this.setData({ [`registrations[${index}].event.image`]: '/assets/fallback.jpg' })
    }
  },
})
