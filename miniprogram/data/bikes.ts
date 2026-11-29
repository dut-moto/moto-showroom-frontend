export interface Bike {
  id: string
  brand: string
  name: string
  type: string
  price: number
  image: string
  gallery: string[]
  description: string
  displacement: string
  power: string
  seatHeight: string
  weight: string
  transmission: string
  engine: string
  fuelCapacity: string
}

export const bikeTypes = ['街车', '跑车', '复古', '探险', '踏板', '巡航']

type BikeSpec = Omit<Bike, 'image' | 'gallery'>

function makeBike(spec: BikeSpec): Bike {
  const image = '/assets/bike-' + spec.id
  return { ...spec, image: image + '.jpg', gallery: [image + '.jpg', image + '-detail.jpg'] }
}

export const bikes = [
  makeBike({
    id: 's500', brand: '岬线', name: '岬线 S500', type: '跑车', price: 35680,
    displacement: '498 cc', power: '37 kW', seatHeight: '790 mm', weight: '181 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '15 L',
    description: '全包围整流罩搭配窄车身，紧凑的骑姿和线性的双缸输出适合从城市街道骑到周末山路。',
  }),
  makeBike({
    id: 'n400', brand: '弧光', name: '弧光 N400', type: '街车', price: 25980,
    displacement: '399 cc', power: '31 kW', seatHeight: '780 mm', weight: '169 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '14 L',
    description: '直立坐姿、宽把和轻量车身，方便在城市道路中低速掉头和走停。',
  }),
  makeBike({
    id: 'r350', brand: '北纬', name: '北纬 R350', type: '复古', price: 22800,
    displacement: '348 cc', power: '21 kW', seatHeight: '770 mm', weight: '174 kg',
    transmission: '5 挡手动', engine: '风冷单缸', fuelCapacity: '13 L',
    description: '圆灯、奶油白油箱和棕色坐垫延续经典线条，偏低的座高方便日常上下车。',
  }),
  makeBike({
    id: 'x650', brand: '岬线', name: '岬线 X650', type: '探险', price: 42980,
    displacement: '649 cc', power: '47 kW', seatHeight: '825 mm', weight: '211 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '19 L',
    description: '高位风挡和长行程悬挂适合长距离骑行，直立坐姿提供开阔视野。',
  }),
  makeBike({
    id: 'm300', brand: '海潮', name: '海潮 M300', type: '踏板', price: 24680,
    displacement: '278 cc', power: '19 kW', seatHeight: '755 mm', weight: '166 kg',
    transmission: 'CVT 无级变速', engine: '水冷单缸', fuelCapacity: '12 L',
    description: '宽大坐垫、前风挡和坐垫下储物空间，适合通勤和近郊短途。',
  }),
  makeBike({
    id: 'c500', brand: '北纬', name: '北纬 C500', type: '巡航', price: 32800,
    displacement: '471 cc', power: '34 kW', seatHeight: '700 mm', weight: '191 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '12 L',
    description: '低座高、前伸脚踏与舒展的轴距，让双脚更容易着地，也适合沿海公路的巡航节奏。',
  }),
  makeBike({
    id: 'n250', brand: '弧光', name: '弧光 N250', type: '街车', price: 17980,
    displacement: '249 cc', power: '20 kW', seatHeight: '775 mm', weight: '151 kg',
    transmission: '6 挡手动', engine: '水冷单缸', fuelCapacity: '13 L',
    description: '轻量化车架和短轴距降低操控负担，直立三角适合城市通勤。',
  }),
  makeBike({
    id: 's700', brand: '岬线', name: '岬线 S700', type: '跑车', price: 46800,
    displacement: '689 cc', power: '54 kW', seatHeight: '810 mm', weight: '193 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '15 L',
    description: '紧凑整流罩、分体座垫和扎实的中段动力，适合有经验的骑手。',
  }),
  makeBike({
    id: 't450', brand: '北纬', name: '北纬 T450', type: '复古', price: 29800,
    displacement: '449 cc', power: '31 kW', seatHeight: '795 mm', weight: '178 kg',
    transmission: '6 挡手动', engine: '水冷单缸', fuelCapacity: '13 L',
    description: '短尾、粗纹轮胎和高位排气体现 Scrambler 风格，宽把提供轻松的转向控制。',
  }),
  makeBike({
    id: 'x800', brand: '岬线', name: '岬线 X800', type: '探险', price: 56800,
    displacement: '799 cc', power: '61 kW', seatHeight: '850 mm', weight: '221 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '22 L',
    description: '辐条轮、高风挡和大油箱面向长途骑行，适合偏好高坐姿的骑手。',
  }),
  makeBike({
    id: 'm150', brand: '海潮', name: '海潮 M150', type: '踏板', price: 13980,
    displacement: '149 cc', power: '11 kW', seatHeight: '745 mm', weight: '123 kg',
    transmission: 'CVT 无级变速', engine: '水冷单缸', fuelCapacity: '7 L',
    description: '平踏板、低座高和轻量车身，方便短途出行与街边停车。',
  }),
  makeBike({
    id: 'c650', brand: '北纬', name: '北纬 C650', type: '巡航', price: 38980,
    displacement: '649 cc', power: '43 kW', seatHeight: '710 mm', weight: '215 kg',
    transmission: '6 挡手动', engine: '水冷并列双缸', fuelCapacity: '14 L',
    description: '深绿油箱配镀铬辐条轮，低坐姿和舒缓的动力输出适合日常巡航。',
  }),
]
