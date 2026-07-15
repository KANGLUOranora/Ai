export type PayPalPlan = {
  code: string
  name: string
  price: string
  amount: string
  credits: number
  audience?: 'personal' | 'team' | 'topup'
  membership?: 'Free' | 'Pro'
  seats?: number
  billingPeriod?: 'monthly' | 'quarterly' | 'yearly' | 'single'
  subscriptionPlanId?: string
}

export const paypalCurrency = import.meta.env.VITE_PAYPAL_CURRENCY || 'USD'
export const paypalClientId = import.meta.env.VITE_PAYPAL_CLIENT_ID || ''

export function getPayPalSubscriptionPlanId(planCode: string, period: PayPalPlan['billingPeriod']) {
  if (!period || period === 'single') return ''
  const key = `VITE_PAYPAL_PLAN_${planCode.replace(/-/g, '_').toUpperCase()}_${period.toUpperCase()}`
  return String(import.meta.env[key] || '')
}

export const paypalPlans: PayPalPlan[] = [
  {
    code: 'personal-starter',
    name: '个人入门版',
    price: '$5.50',
    amount: '5.50',
    credits: 50,
    audience: 'personal',
    membership: 'Pro',
  },
  {
    code: 'personal-standard',
    name: '个人标准版',
    price: '$14',
    amount: '14.00',
    credits: 140,
    audience: 'personal',
    membership: 'Pro',
  },
  {
    code: 'personal-premium',
    name: '个人豪华版',
    price: '$42',
    amount: '42.00',
    credits: 480,
    audience: 'personal',
    membership: 'Pro',
  },
  {
    code: 'team-starter',
    name: '团队入门版',
    price: '$56',
    amount: '56.00',
    credits: 700,
    audience: 'team',
    membership: 'Pro',
    seats: 3,
  },
  {
    code: 'team-standard',
    name: '团队标准版',
    price: '$140',
    amount: '140.00',
    credits: 2000,
    audience: 'team',
    membership: 'Pro',
    seats: 10,
  },
  {
    code: 'team-premium',
    name: '团队豪华版',
    price: '$420',
    amount: '420.00',
    credits: 7000,
    audience: 'team',
    membership: 'Pro',
    seats: 30,
  },
  {
    code: 'topup-30',
    name: '30 积分包',
    price: '$4.10',
    amount: '4.10',
    credits: 30,
    audience: 'topup',
  },
  {
    code: 'topup-120',
    name: '120 积分包',
    price: '$14',
    amount: '14.00',
    credits: 120,
    audience: 'topup',
  },
  {
    code: 'topup-420',
    name: '420 积分包',
    price: '$42',
    amount: '42.00',
    credits: 420,
    audience: 'topup',
  },
  {
    code: 'topup-1600',
    name: '1600 积分包',
    price: '$140',
    amount: '140.00',
    credits: 1600,
    audience: 'topup',
  },
]
