export interface RideEvent {
  id: string
  title: string
  image: string
  location: string
  startsAt: number
  endsAt: number
  capacity: number
  registered: number
  description: string
  signupStatus: 'unavailable' | 'not_started' | 'ended' | 'full' | 'open'
  isSignedUp: boolean
}

export const eventStatusNames = {
  open: '报名中',
  full: '名额已满',
  closed: '报名已截止',
  ended: '已结束',
  registered: '已报名',
  upcoming: '即将开放',
  unavailable: '暂不可报名',
} as const

const shanghaiOffset = 8 * 60 * 60 * 1000
const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function formatEventDate(timestamp: number) {
  const date = new Date(timestamp + shanghaiOffset)
  const hour = String(date.getUTCHours()).padStart(2, '0')
  const minute = String(date.getUTCMinutes()).padStart(2, '0')
  return {
    date: `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`,
    weekday: weekdays[date.getUTCDay()],
    time: `${hour}:${minute}`,
  }
}
