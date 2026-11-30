import { eventStatusNames, formatEventDate } from '../../data/events'
import type { RideEvent } from '../../data/events'
import { getEvents, getRegistrationStatus, selectTab } from '../../services/showroom'

type EventStatus = ReturnType<typeof getRegistrationStatus>
const pageSize = 10

interface EventListItem extends RideEvent {
  dateText: string
  status: EventStatus
  statusLabel: string
}

Page({
  data: {
    events: [] as EventListItem[],
    brokenImages: {} as Record<string, boolean>,
    page: 0,
    hasMore: false,
    loading: true,
    loadingMore: false,
    loadError: false,
    appendError: false,
  },

  loadSequence: 0,

  onShow() {
    selectTab(this, 'pages/events/index')
    void this.loadEvents(1, true)
  },

  onUnload() {
    this.loadSequence += 1
  },

  async onPullDownRefresh() {
    try {
      await this.loadEvents(1)
    } finally {
      wx.stopPullDownRefresh()
    }
  },

  onReachBottom() {
    if (!this.data.appendError) this.loadMore()
  },

  reload() {
    void this.loadEvents(1)
  },

  loadMore() {
    const { hasMore, loading, loadingMore, loadError, page } = this.data
    if (hasMore && !loading && !loadingMore && !loadError) void this.loadEvents(page + 1)
  },

  async loadEvents(page: number, keepLoadedPages = false) {
    const replacing = page === 1
    const sequence = ++this.loadSequence
    const loadedPages = keepLoadedPages ? Math.max(1, this.data.page) : 1
    const rowCount = loadedPages * pageSize
    const batchSize = Math.min(rowCount, 100)
    this.setData({
      loading: replacing,
      loadingMore: !replacing,
      loadError: false,
      appendError: false,
    })
    try {
      const results = await Promise.all(Array.from(
        { length: Math.ceil(rowCount / batchSize) },
        (_, index) => getEvents(page + index, batchSize),
      ))
      if (sequence !== this.loadSequence) return

      const entries = results.flatMap((result) => result.items).slice(0, rowCount)
      const incoming = entries.map((event) => {
        const date = formatEventDate(event.startsAt)
        const status = getRegistrationStatus(event)
        return {
          ...event,
          dateText: `${date.date} ${date.weekday} ${date.time}`,
          status,
          statusLabel: eventStatusNames[status],
        }
      })
      const events = replacing ? [] : [...this.data.events]
      const seen = new Set(events.map((event) => event.id))
      for (const event of incoming) {
        if (!seen.has(event.id)) {
          events.push(event)
          seen.add(event.id)
        }
      }
      const loadedPage = replacing ? loadedPages : page
      this.setData({
        events,
        page: loadedPage,
        hasMore: incoming.length > 0 && loadedPage * pageSize < results[0].total,
        brokenImages: replacing ? {} : this.data.brokenImages,
      })
    } catch {
      if (sequence === this.loadSequence) {
        this.setData({ loadError: replacing, appendError: !replacing })
      }
    } finally {
      if (sequence === this.loadSequence) this.setData({ loading: false, loadingMore: false })
    }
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
