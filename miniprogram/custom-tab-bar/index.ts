const tabs = [
  { route: 'pages/index/index', label: '首页' },
  { route: 'pages/bikes/index', label: '车型' },
  { route: 'pages/events/index', label: '活动' },
  { route: 'pages/profile/index', label: '我的' },
]

Component({
  data: { tabs, selected: '' },
  lifetimes: {
    attached() {
      this.selectCurrent()
    },
  },
  pageLifetimes: {
    show() {
      this.selectCurrent()
    },
  },
  methods: {
    selectCurrent() {
      const pages = getCurrentPages()
      const current = pages[pages.length - 1]
      if (current && current.route) this.setData({ selected: current.route.replace(/^\//, '') })
    },
    switchTab(event: WechatMiniprogram.BaseEvent) {
      const route = event.currentTarget.dataset.route as string
      if (route !== this.data.selected) wx.switchTab({ url: '/' + route })
    },
  },
})
