type Handle = 'minimum' | 'maximum'

interface Drag {
  identifier: number
  startX: number
  clientX: number
  minimum: number
  maximum: number
  grabbedThumb: boolean
  handle: Handle | null
  left: number
  width: number
  grabOffset: number
  ended: boolean
}

const activeDrags = new WeakMap<object, Drag>()
const moveThreshold = 2

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(value, maximum))
}

function integer(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.round(value) : fallback
}

function formatYuan(cents: number): string {
  const yuan = Math.floor(cents / 100).toString()
  const fraction = cents % 100
  return fraction ? yuan + '.' + String(fraction).padStart(2, '0').replace(/0$/, '') : yuan
}

function parseYuan(text: string, blank: number): number | null {
  const value = text.trim()
  if (!value) return blank
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

Component({
  properties: {
    limit: Number,
    step: { type: Number, value: 100 },
    minimum: Number,
    maximum: Number,
  },

  data: {
    rangeLimit: 0,
    shownMinimum: 0,
    shownMaximum: 0,
    minimumPercent: 0,
    maximumPercent: 0,
    minimumText: '0',
    maximumText: '',
    activeHandle: '',
    inputError: '',
  },

  observers: {
    'limit, minimum, maximum, step'() {
      this.syncRange()
    },
  },

  lifetimes: {
    attached() {
      this.syncRange()
    },
    detached() {
      activeDrags.delete(this)
    },
  },

  methods: {
    syncRange() {
      activeDrags.delete(this)
      const limit = Math.max(0, integer(this.data.limit, 0))
      const maximum = clamp(integer(this.data.maximum, limit), 0, limit)
      const minimum = clamp(integer(this.data.minimum, 0), 0, maximum)
      this.setData({ rangeLimit: limit, activeHandle: '', inputError: '' })
      this.showRange(minimum, maximum)
    },

    showRange(minimum: number, maximum: number) {
      const limit = this.data.rangeLimit
      this.setData({
        shownMinimum: minimum,
        shownMaximum: maximum,
        minimumPercent: limit > 0 ? minimum / limit * 100 : 0,
        maximumPercent: limit > 0 ? maximum / limit * 100 : 100,
        minimumText: formatYuan(minimum),
        maximumText: maximum === limit ? '' : formatYuan(maximum),
      })
    },

    onTouchStart(event: WechatMiniprogram.TouchEvent) {
      if (activeDrags.has(this) || this.data.rangeLimit === 0) return
      const touch = event.changedTouches[0] || event.touches[0]
      if (!touch) return

      const pressed = event.target.dataset.handle
      const drag: Drag = {
        identifier: touch.identifier,
        startX: touch.clientX,
        clientX: touch.clientX,
        minimum: this.data.shownMinimum,
        maximum: this.data.shownMaximum,
        grabbedThumb: pressed === 'minimum' || pressed === 'maximum',
        handle: null,
        left: 0,
        width: 0,
        grabOffset: 0,
        ended: false,
      }
      activeDrags.set(this, drag)
      if (this.data.inputError) this.setData({ inputError: '' })

      this.createSelectorQuery().select('.price-rail').boundingClientRect(rect => {
        if (activeDrags.get(this) !== drag) return
        if (!rect || Array.isArray(rect) || rect.width <= 0) {
          activeDrags.delete(this)
          return
        }
        drag.left = rect.left
        drag.width = rect.width
        this.prepareDrag(drag)
        this.moveDrag(drag)
        if (drag.ended) this.finishDrag(drag)
      }).exec()
    },

    prepareDrag(drag: Drag) {
      const limit = this.data.rangeLimit
      const minimumX = drag.left + drag.minimum / limit * drag.width
      const maximumX = drag.left + drag.maximum / limit * drag.width
      if (drag.minimum === drag.maximum) {
        if (drag.grabbedThumb || Math.abs(drag.startX - minimumX) < moveThreshold) {
          drag.grabbedThumb = true
          drag.grabOffset = drag.startX - minimumX
          return
        }
        drag.handle = drag.startX < minimumX ? 'minimum' : 'maximum'
        return
      }
      drag.handle = Math.abs(drag.startX - minimumX) < Math.abs(drag.startX - maximumX) ? 'minimum' : 'maximum'
      if (drag.grabbedThumb) drag.grabOffset = drag.startX - (drag.handle === 'minimum' ? minimumX : maximumX)
    },

    moveDrag(drag: Drag) {
      if (!drag.width) return
      const movement = drag.clientX - drag.startX
      if (!drag.handle) {
        if (Math.abs(movement) < moveThreshold) return
        drag.handle = movement < 0 ? 'minimum' : 'maximum'
      }

      const limit = this.data.rangeLimit
      const step = Math.max(1, integer(this.data.step, 1))
      const fraction = (drag.clientX - drag.grabOffset - drag.left) / drag.width
      const snapped = fraction >= 1 ? limit : clamp(Math.round(fraction * limit / step) * step, 0, limit)
      const value = drag.grabbedThumb && Math.abs(movement) < moveThreshold ? drag[drag.handle] : snapped
      const minimum = drag.handle === 'minimum' ? Math.min(value, drag.maximum) : drag.minimum
      const maximum = drag.handle === 'maximum' ? Math.max(value, drag.minimum) : drag.maximum
      if (this.data.activeHandle !== drag.handle) this.setData({ activeHandle: drag.handle })
      if (minimum !== this.data.shownMinimum || maximum !== this.data.shownMaximum) this.showRange(minimum, maximum)
    },

    onTouchMove(event: WechatMiniprogram.TouchEvent) {
      const drag = activeDrags.get(this)
      if (!drag || drag.ended) return
      const points = event.changedTouches.length ? event.changedTouches : event.touches
      const touch = points.find(point => point.identifier === drag.identifier)
      if (!touch) return
      drag.clientX = touch.clientX
      this.moveDrag(drag)
    },

    onTouchEnd(event: WechatMiniprogram.TouchEvent) {
      const drag = activeDrags.get(this)
      if (!drag || drag.ended) return
      const touch = event.changedTouches.find(point => point.identifier === drag.identifier)
      if (!touch) return
      drag.clientX = touch.clientX
      drag.ended = true
      if (drag.width) {
        this.moveDrag(drag)
        this.finishDrag(drag)
      }
    },

    finishDrag(drag: Drag) {
      activeDrags.delete(this)
      this.setData({ activeHandle: '' })
      this.emitChange(drag.minimum, drag.maximum)
    },

    onTouchCancel(event: WechatMiniprogram.TouchEvent) {
      const drag = activeDrags.get(this)
      if (!drag || (event.changedTouches.length && !event.changedTouches.some(point => point.identifier === drag.identifier))) return
      activeDrags.delete(this)
      this.setData({ activeHandle: '' })
      this.showRange(drag.minimum, drag.maximum)
    },

    onFieldInput(event: WechatMiniprogram.Input<{}, { handle: Handle }>) {
      const key = event.currentTarget.dataset.handle === 'minimum' ? 'minimumText' : 'maximumText'
      this.setData({ [key]: event.detail.value, inputError: '' })
    },

    onFieldCommit(event: WechatMiniprogram.InputBlur<{}, { handle: Handle }>) {
      const isMinimum = event.currentTarget.dataset.handle === 'minimum'
      const drag = activeDrags.get(this)
      const { rangeLimit } = this.data
      const shownMinimum = drag?.minimum ?? this.data.shownMinimum
      const shownMaximum = drag?.maximum ?? this.data.shownMaximum
      const amount = parseYuan(event.detail.value, isMinimum ? 0 : rangeLimit)
      if (amount === null) {
        this.setData({ inputError: '请输入金额，最多两位小数' })
        this.showRange(this.data.shownMinimum, this.data.shownMaximum)
        return
      }

      const minimum = isMinimum ? clamp(amount, 0, shownMaximum) : shownMinimum
      const maximum = isMinimum ? shownMaximum : clamp(amount, shownMinimum, rangeLimit)
      if (drag) {
        if (minimum === shownMinimum && maximum === shownMaximum) return
        activeDrags.delete(this)
        this.setData({ activeHandle: '' })
      }
      if (this.data.inputError) this.setData({ inputError: '' })
      this.showRange(minimum, maximum)
      this.emitChange(shownMinimum, shownMaximum)
    },

    emitChange(previousMinimum: number, previousMaximum: number) {
      const { shownMinimum: minimum, shownMaximum: maximum } = this.data
      if (minimum !== previousMinimum || maximum !== previousMaximum) this.triggerEvent('change', { minimum, maximum })
    },
  },
})
