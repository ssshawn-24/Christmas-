export type Blessing = {
  id: string
  text: string
  from?: string
}

export type Gift = {
  id: string
  name: string
  message: string
  /** 盒体颜色（hex） */
  box: string
  /** 丝带颜色（hex） */
  ribbon: string
}

export type Palette = {
  nightTop: string
  nightBottom: string
  horizonGlow: string
  tree: string
  treeDark: string
  trunk: string
  snow: string
  crimson: string
  crimsonDark: string
  gold: string
  goldDark: string
  warmWhite: string
  ornamentColors: string[]
  lightColors: string[]
}

export type ChristmasContent = {
  title: string
  subtitle: string
  hint: string
  recipient?: string
  sender?: string
  ui: {
    loading: string
    lightUp: string
    lightsOff: string
    randomBlessing: string
    gifts: string
    nextBlessing: string
    close: string
    opened: string
    to: string
    from: string
    fallbackNotice: string
  }
  blessings: Blessing[]
  gifts: Gift[]
  palette: Palette
}

export const christmasContent: ChristmasContent = {
  title: 'Merry Christmas',
  subtitle: '愿这个圣诞，温暖与星光都为你而来',
  hint: '拖动旋转 · 滚轮缩放 · 点击彩灯与礼物',
  ui: {
    loading: '正在点亮圣诞树…',
    lightUp: '点亮圣诞树',
    lightsOff: '熄灯',
    randomBlessing: '随机祝福',
    gifts: '礼物',
    nextBlessing: '下一条',
    close: '关闭',
    opened: '已拆',
    to: 'To',
    from: '——',
    fallbackNotice: '当前浏览器无法启用 3D 画面，已为你展示静态圣诞树与全部祝福。',
  },
  blessings: [
    { id: 'b1', text: '愿你的圣诞夜，被烛光和笑声填满。' },
    { id: 'b2', text: '愿新的一年里，所有的好事都如约而至。' },
    { id: 'b3', text: '愿你被温柔以待，也永远拥有去爱的勇气。' },
    { id: 'b4', text: '愿每一个雪落的日子，都有人与你并肩。' },
    { id: 'b5', text: '愿你心里的愿望，都能在明年春天开花。' },
    { id: 'b6', text: '愿家人闲坐，灯火可亲，岁岁年年都平安。' },
    { id: 'b7', text: '愿你走过千山，归来仍是满怀热忱。' },
    { id: 'b8', text: '愿这个冬天，为你留下的都是温暖的记忆。' },
    { id: 'b9', text: '愿你把烦恼留在旧岁，把欢喜带进新年。' },
    { id: 'b10', text: '愿星光与彩灯，照亮你前行的每一步。' },
  ],
  gifts: [
    {
      id: 'gift-1',
      name: '热可可与姜饼',
      message: '一杯冒着热气的可可，配两块烤得刚好的姜饼，把冬天的寒意都赶走。',
      box: '#c8102e',
      ribbon: '#f5c542',
    },
    {
      id: 'gift-2',
      name: '一条红围巾',
      message: '把温暖绕在颈间，愿你整个冬天都不觉得冷。',
      box: '#0f5132',
      ribbon: '#c8102e',
    },
    {
      id: 'gift-3',
      name: '手写贺卡',
      message: '字迹也许笨拙，但每一笔都是真心的祝福。',
      box: '#fff3d6',
      ribbon: '#c8102e',
    },
    {
      id: 'gift-4',
      name: '一串金色铃铛',
      message: '叮当响起的时候，记得有人正在想你。',
      box: '#f5c542',
      ribbon: '#c8102e',
    },
    {
      id: 'gift-5',
      name: '圣诞夜的拥抱',
      message: '最好的礼物从来不是盒子里的东西，而是陪你过节的人。',
      box: '#c8102e',
      ribbon: '#f5c542',
    },
  ],
  palette: {
    nightTop: '#04110c',
    nightBottom: '#0c2a20',
    horizonGlow: '#3a2612',
    tree: '#0f5132',
    treeDark: '#0a3a24',
    trunk: '#4a2c17',
    snow: '#f4f8fb',
    crimson: '#c8102e',
    crimsonDark: '#8f0b20',
    gold: '#f5c542',
    goldDark: '#b8860b',
    warmWhite: '#fff3d6',
    ornamentColors: ['#c8102e', '#f5c542', '#fff3d6'],
    lightColors: ['#ff3b30', '#ffd166', '#fff3d6', '#3ddc84'],
  },
}
