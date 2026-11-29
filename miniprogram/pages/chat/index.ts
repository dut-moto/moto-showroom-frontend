import { getBike, getBikes } from '../../services/showroom'
import type { Bike } from '../../services/showroom'

interface BikeCard {
  id: string
  name: string
  image: string
  details: string
}

interface Message {
  id: string
  role: 'advisor' | 'visitor'
  text: string
  bikes: BikeCard[]
}

interface Answer {
  text: string
  bikes: Bike[]
  activeBikeId: string
}

const initialSuggestions = ['有哪些车型？', '3 万元以内有哪些？', '新手怎么选？']
const bikeSuggestions = ['这款车多少钱？', '排量和动力怎么样？', '座高和车重是多少？']

const facts = [
  { match: /多少[钱元]|价格|报价|价位|指导价|售价|费用/, label: '参考价', value: (bike: Bike) => formatPrice(bike.price) },
  { match: /排量|\bcc\b/i, label: '排量', value: (bike: Bike) => bike.displacement },
  { match: /动力|马力|功率/, label: '最大功率', value: (bike: Bike) => bike.power },
  { match: /座高|脚着地|坐高|坐垫|身高|座椅/, label: '座高', value: (bike: Bike) => bike.seatHeight },
  { match: /车重|重量|多重|有多沉|\bkg\b/i, label: '车重', value: (bike: Bike) => bike.weight },
  { match: /变速|自动|挡|档|传动/, label: '变速方式', value: (bike: Bike) => bike.transmission },
  { match: /品牌|厂商/, label: '品牌', value: (bike: Bike) => bike.brand },
  { match: /类型|车系|类别/, label: '车系', value: (bike: Bike) => bike.type },
  { match: /发动机|气缸|单缸|双缸|引擎/, label: '发动机', value: (bike: Bike) => bike.engine },
  { match: /油箱|油量/, label: '油箱容量', value: (bike: Bike) => bike.fuelCapacity },
]

function formatPrice(price: number): string {
  return `¥${price.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/[\s-]/g, '')
}

function mentionedBikes(text: string, bikes: Bike[]): Bike[] {
  const query = normalizeName(text)
  return bikes.filter((bike) => {
    const name = normalizeName(bike.name)
    const model = name.match(/[a-z]+\d+[a-z0-9]*$/)?.[0]
    return query.includes(name) || (model !== undefined && query.includes(model))
  })
}

function toBikeCard(bike: Bike): BikeCard {
  return { id: bike.id, name: bike.name, image: bike.image, details: `${bike.type} · ${bike.displacement}` }
}

function answerQuestion(text: string, activeBikeId: string): Answer {
  const catalog = getBikes()
  const named = mentionedBikes(text, catalog)
  const bike = named[0] || getBike(activeBikeId)
  const requestedFacts = facts.filter((fact) => fact.match.test(text))
  const budget = text.match(/(\d+(?:\.\d+)?)\s*(万|千|元)\s*元?/)

  if (budget && /预算|以内|以下|之内|推荐|有哪些|选/.test(text)) {
    const unit = budget[2] === '万' ? 10000 : budget[2] === '千' ? 1000 : 1
    const ceiling = Number(budget[1]) * unit
    const matches = catalog.filter((item) => item.price <= ceiling).sort((first, second) => first.price - second.price)
    return {
      text: matches.length
        ? `参考价在 ${formatPrice(ceiling)} 以内的车型有 ${matches.length} 款。${matches.slice(0, 3).map((item) => `${item.name} ${formatPrice(item.price)}`).join('，')}。`
        : `车型库里没有参考价在 ${formatPrice(ceiling)} 以内的车型。你也可以按车系或排量查找。`,
      bikes: matches.slice(0, 3),
      activeBikeId: matches.length === 1 ? matches[0].id : '',
    }
  }

  if (named.length > 1) {
    const items = named.slice(0, 3)
    const columns = requestedFacts.length ? requestedFacts : facts.slice(0, 3)
    return {
      text: items.map((item) => `${item.name}\n${columns.map((field) => `${field.label} ${field.value(item)}`).join(' · ')}`).join('\n\n'),
      bikes: items,
      activeBikeId: '',
    }
  }

  if (bike && requestedFacts.length) {
    return {
      text: `${bike.name}\n${requestedFacts.map((fact) => `${fact.label} ${fact.value(bike)}`).join(' · ')}。`,
      bikes: [bike],
      activeBikeId: bike.id,
    }
  }

  if (/新手|入门/.test(text)) {
    return {
      text: bike
        ? `${bike.name}的座高为 ${bike.seatHeight}，车重 ${bike.weight}，排量 ${bike.displacement}。到店可以先体验双脚着地和低速挪车是否顺手。`
        : '第一次选车可以先比较座高、车重和排量。到店体验时，试试双脚着地、低速挪车和操控是否顺手。告诉我你在看哪款车，我可以列出这些参数。',
      bikes: bike ? [bike] : [],
      activeBikeId: bike?.id || '',
    }
  }

  if (requestedFacts.length) {
    return { text: '你想了解哪款车？可以直接发送车型名称。', bikes: [], activeBikeId: '' }
  }

  if (bike && (named.length || /这[款台辆]|介绍|参数|详情/.test(text))) {
    return {
      text: `${bike.name}是一款${bike.type}，排量 ${bike.displacement}，参考价 ${formatPrice(bike.price)}。\n${bike.description}`,
      bikes: [bike],
      activeBikeId: bike.id,
    }
  }

  const series = catalog.filter((item) => text.includes(item.type))
  if (series.length || /哪些|车型推荐|车型选择|所有车型|有哪些车|你好|推荐/.test(text)) {
    const items = series.length ? series : catalog
    return {
      text: `可查看${series.length ? items[0].type : ''}车型共 ${items.length} 款。${items.length ? '选一款查看详情，也可以发车型名称继续问。' : ''}`,
      bikes: items.slice(0, 3),
      activeBikeId: items.length === 1 ? items[0].id : '',
    }
  }

  return {
    text: '我可以查询车型的参考价、排量、座高和车重。告诉我车型名称，或者发一个预算，我帮你看看。',
    bikes: [],
    activeBikeId,
  }
}

Page({
  data: {
    messages: [] as Message[],
    suggestions: initialSuggestions,
    draft: '',
    canSend: false,
    scrollTarget: '',
    activeBikeId: '',
  },

  onLoad(options) {
    const bike = options.bikeId && getBike(options.bikeId)
    this.setData({
      activeBikeId: bike ? bike.id : '',
      suggestions: bike ? bikeSuggestions : initialSuggestions,
      messages: [{
        id: 'message-0',
        role: 'advisor',
        text: bike
          ? `你正在了解 ${bike.name}。想看参考价、动力，还是座高和车重？`
          : '你好，想了解哪款车？发给我车型名称、预算，或者你关心的参数。',
        bikes: bike ? [toBikeCard(bike)] : [],
      }],
    })
  },

  onInput(event: WechatMiniprogram.Input) {
    const draft = event.detail.value
    this.setData({ draft, canSend: Boolean(draft.trim()) })
  },

  onConfirm(event: WechatMiniprogram.InputConfirm) {
    this.sendMessage(event.detail.value)
  },

  onSend() {
    this.sendMessage(this.data.draft)
  },

  onSuggestion(event: WechatMiniprogram.BaseEvent<{}, { question: string }>) {
    this.sendMessage(event.currentTarget.dataset.question)
  },

  sendMessage(raw: string) {
    const question = raw.trim()
    if (!question) return

    const answer = answerQuestion(question, this.data.activeBikeId)
    const nextIndex = this.data.messages.length
    const replyId = `message-${nextIndex + 1}`
    this.setData({
      messages: this.data.messages.concat([
        { id: `message-${nextIndex}`, role: 'visitor', text: question, bikes: [] },
        { id: replyId, role: 'advisor', text: answer.text, bikes: answer.bikes.map(toBikeCard) },
      ]),
      draft: '',
      canSend: false,
      suggestions: answer.activeBikeId ? bikeSuggestions : initialSuggestions,
      activeBikeId: answer.activeBikeId,
    }, () => this.setData({ scrollTarget: replyId }))
  },

  useBikeFallback(event: WechatMiniprogram.BaseEvent) {
    const messageIndex = Number(event.currentTarget.dataset.messageIndex)
    const bikeIndex = Number(event.currentTarget.dataset.bikeIndex)
    const card = this.data.messages[messageIndex]?.bikes[bikeIndex]
    const fallback = '/assets/fallback.jpg'
    if (card && card.image !== fallback) {
      this.setData({ [`messages[${messageIndex}].bikes[${bikeIndex}].image`]: fallback })
    }
  },

  openBike(event: WechatMiniprogram.BaseEvent<{}, { id: string }>) {
    const id = event.currentTarget.dataset.id
    this.setData({ activeBikeId: id, suggestions: bikeSuggestions })
    wx.navigateTo({ url: `/pages/bike-detail/index?id=${encodeURIComponent(id)}` })
  },
})
