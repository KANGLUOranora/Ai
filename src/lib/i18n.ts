export type Locale = 'zh' | 'en' | 'fr' | 'ar'

export const localeOptions: Array<{
  code: Locale
  label: string
  shortLabel: string
  dir: 'ltr' | 'rtl'
}> = [
  { code: 'zh', label: '中文', shortLabel: 'ZH', dir: 'ltr' },
  { code: 'en', label: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'fr', label: 'Francais', shortLabel: 'FR', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', shortLabel: 'AR', dir: 'rtl' },
]

const zh = {
  brand: 'Global AI Creator',
  nav: {
    home: '首页',
    create: '创作',
    image: '图片生成',
    video: '视频生成',
    human: '数字人',
    tools: 'AI 应用工具箱',
    assets: '资产',
    profile: '个人中心',
    team: '团队空间',
    pricing: '会员中心',
    admin: '后台管理',
  },
  common: {
    generate: '开始生成',
    save: '保存',
    cancel: '取消',
    confirm: '确定',
    close: '关闭',
    share: '分享',
    publish: '发布',
    settings: '设置',
    logout: '退出登录',
    login: '登录 / 注册',
  },
}

const en = {
  brand: 'Global AI Creator',
  nav: {
    home: 'Home',
    create: 'Create',
    image: 'Image',
    video: 'Video',
    human: 'Digital human',
    tools: 'AI toolbox',
    assets: 'Assets',
    profile: 'Profile',
    team: 'Team space',
    pricing: 'Pricing',
    admin: 'Admin',
  },
  common: {
    generate: 'Generate',
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    share: 'Share',
    publish: 'Publish',
    settings: 'Settings',
    logout: 'Log out',
    login: 'Log in / Sign up',
  },
}

export const translations: Record<Locale, typeof zh> = {
  zh,
  en,
  fr: en,
  ar: en,
}
