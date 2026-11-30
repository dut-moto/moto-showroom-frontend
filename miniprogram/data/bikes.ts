export interface Bike {
  id: string
  series: string
  type: string
  name: string
  price: number
  image: string
  gallery: string[]
  specs: { label: string; value: string }[]
  brand: string
  description: string
  displacement: string
  power: string
  seatHeight: string
  weight: string
  transmission: string
  engine: string
  fuelCapacity: string
  contactPhone: string
  isFavorited: boolean
}
