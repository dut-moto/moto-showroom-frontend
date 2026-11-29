import { eventStatusNames, formatEventDate, RideEvent } from '../../data/events'
import { getEvents, getRegistrationStatus, selectTab } from '../../services/showroom'

type EventStatus = ReturnType<typeof getRegistrationStatus>

interface EventListItem extends RideEvent {
  dateText: string
  status: EventStatus
  statusLabel: string
}

Page({
  data: {
    events: [] as EventListItem[],
    brokenImages: {} as Record<string, boolean>,
  },

  onShow() {
    selectTab(this, 'pages/events/index')
    this.loadEvents()
  },

  onPullDownRefresh() {
    this.loadEvents()
    wx.stopPullDownRefresh()
  },

  loadEvents() {
    const events = getEvents().map((event) => {
      const date = formatEventDate(event.startsAt)
      const status = getRegistrationStatus(event)
      return {
        ...event,
        dateText: `${date.date} ${date.weekday}`,
        status,
        statusLabel: eventStatusNames[status],
      }
    })
    this.setData({ events })
  },

  handleImageError(event: WechatMiniprogram.BaseEvent) {
    const id = String(event.currentTarget.dataset.id)
    if (!this.data.brokenImages[id]) {
      this.setData({
        brokenImages: { ...this.data.brokenImages, [id]: true },
      })
    }
  },
})
