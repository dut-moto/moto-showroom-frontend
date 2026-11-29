export interface RideEvent {
  id: string
  title: string
  category: string
  district: string
  image: string
  location: string
  startsAt: number
  endsAt: number
  signupOpensAt?: number
  signupClosesAt?: number
  capacity: number
  registered: number
  description: string
  agenda: string[]
}

export const eventStatusNames = {
  open: '报名中',
  full: '名额已满',
  ended: '已结束',
  registered: '已报名',
  upcoming: '即将开放',
} as const

const shanghaiOffset = 8 * 60 * 60 * 1000
const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function eventTime(month: number, day: number, hour: number, minute = 0): number {
  return Date.UTC(2026, month - 1, day, hour, minute) - shanghaiOffset
}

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

export const events: RideEvent[] = [
  {
    id: 'coast-ride',
    title: '滨海冬日骑行',
    category: '城市骑行',
    district: '沙河口区',
    image: '/assets/event-coast.jpg',
    location: '星海广场东侧集合区',
    startsAt: eventTime(12, 5, 9),
    endsAt: eventTime(12, 5, 12, 30),
    signupOpensAt: eventTime(11, 23, 9),
    signupClosesAt: eventTime(12, 4, 20),
    capacity: 20,
    registered: 12,
    description: '从星海广场出发，沿滨海路分组骑到傅家庄。路线以城市铺装路为主，中途安排休息和交流。请自备头盔、手套等骑行装备，签到时出示有效驾驶证。',
    agenda: [
      '09:00　星海广场集合签到',
      '09:30　介绍路线与编队规则',
      '10:00　沿滨海路分组出发',
      '12:30　傅家庄合影与返程',
    ],
  },
  {
    id: 'riding-workshop',
    title: '低速控车练习课',
    category: '骑行训练',
    district: '甘井子区',
    image: '/assets/event-training.jpg',
    location: '体育新城北侧封闭训练场',
    startsAt: eventTime(12, 6, 13, 30),
    endsAt: eventTime(12, 6, 16, 30),
    signupOpensAt: eventTime(11, 25, 9),
    signupClosesAt: eventTime(12, 5, 18),
    capacity: 16,
    registered: 9,
    description: '在封闭场地练习低速起步、转向及制动，由教练按经验分组指导。参加练习请自备符合上路要求的摩托车、有效驾驶证和完整骑行护具。',
    agenda: [
      '13:30　入场签到与装备检查',
      '14:00　教练示范低速操控',
      '14:30　分组练习和指导',
      '16:00　动作回顾与答疑',
    ],
  },
  {
    id: 'garage-meet',
    title: '冬季养护车库开放日',
    category: '车主交流',
    district: '高新区',
    image: '/assets/event-meet.jpg',
    location: '七贤岭 Moto Showroom 车库',
    startsAt: eventTime(12, 12, 14),
    endsAt: eventTime(12, 12, 17),
    signupOpensAt: eventTime(11, 22, 9),
    signupClosesAt: eventTime(12, 11, 18),
    capacity: 24,
    registered: 24,
    description: '和技师一起检查胎压、链条和电瓶，了解冬季停放前的养护步骤。现场提供讲解与问答，欢迎带上日常养车过程中遇到的问题。',
    agenda: [
      '14:00　签到与车辆参观',
      '14:30　常见养护项目示范',
      '15:30　车主养护经验交流',
      '16:30　技师答疑',
    ],
  },
  {
    id: 'city-ride',
    title: '港湾机车走读',
    category: '城市骑行',
    district: '中山区',
    image: '/assets/event-coast.jpg',
    location: '东港商务区会议中心北侧',
    startsAt: eventTime(12, 19, 10),
    endsAt: eventTime(12, 19, 12, 30),
    signupOpensAt: eventTime(12, 8, 10),
    signupClosesAt: eventTime(12, 18, 18),
    capacity: 18,
    registered: 0,
    description: '从东港出发，沿海岸道路走访港湾与渔人码头。此次活动安排两处休息点，适合熟悉城市道路的骑友。请自备车辆和骑行护具。',
    agenda: [
      '10:00　东港集合确认路线',
      '10:30　小组编队出发',
      '11:30　渔人码头休息交流',
      '12:30　活动结束',
    ],
  },
  {
    id: 'autumn-meet',
    title: '金石滩秋日车友会',
    category: '车主交流',
    district: '金普新区',
    image: '/assets/event-meet.jpg',
    location: '金石滩黄金海岸集合点',
    startsAt: eventTime(11, 22, 13),
    endsAt: eventTime(11, 22, 16),
    signupOpensAt: eventTime(11, 10, 9),
    signupClosesAt: eventTime(11, 21, 18),
    capacity: 24,
    registered: 19,
    description: '来自大连各区的骑友在金石滩交流用车心得，并分享适合不同车型的周末短途路线。',
    agenda: [
      '13:00　集合签到与合影',
      '13:30　车型与装备交流',
      '15:00　短途路线分享',
      '16:00　活动结束',
    ],
  },
]
