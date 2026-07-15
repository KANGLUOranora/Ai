import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  FolderOpen,
  Globe,
  Heart,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Music4,
  Moon,
  Plus,
  Search,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCircle2,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react'
import {
  createGenerationJob,
  processImageTool,
  resolveProvider,
  type CreateGenerationRequest,
} from './lib/aiProxy'
import { localeOptions, translations, type Locale } from './lib/i18n'
import { paypalClientId, paypalPlans } from './lib/paypal'
import {
  createGenerationJobRecord,
  deleteGenerationJobRecord,
  isSupabaseConfigured,
  listMyGenerationJobs,
  listMyNotifications,
  listMySeedanceAssets,
  listPublicCreatorTemplates,
  listPublicPublishedAssets,
  markNotificationsRead,
  publishGenerationAsset,
  removeReferenceAsset,
  supabase,
  uploadReferenceAsset,
  type CreatorTemplateRow,
  type GenerationJobRow,
  type PublishedAssetRow,
  type SeedanceAssetRow,
  type UserNotificationRow,
} from './lib/supabase'

type ThemeMode = 'light' | 'dark'
type Page = 'home' | 'create' | 'tools' | 'assets' | 'profile' | 'team'
type CreateMode = 'image' | 'video' | 'human'
type HomeBoard = 'image' | 'video' | 'inspiration'
type ToolId = 'remove-watermark' | 'cutout' | 'upscale' | 'replace-bg' | 'face-swap' | 'restyle'
type PickerId = 'model' | 'ratio' | 'quality' | 'duration' | 'sound' | 'reference-mode' | 'settings'
type AssetFilter = 'image' | 'video' | 'human'
type Membership = 'Free' | 'Pro'
type SocialLink = { label: string; url: string }

type AppUser = {
  id: string
  source: 'supabase' | 'local'
  name: string
  email: string
  avatar: string
  membership: Membership
  credits: number
  bio: string
  socials: SocialLink[]
  followers: number
  following: number
  likes: number
  uses: number
}

type ConversationItem = {
  id: string
  role: 'user' | 'assistant'
  text: string
  assetUrl?: string
  mode?: CreateMode
  createdAt: string
}

type ReferenceItem = {
  id: string
  name: string
  kind: 'image' | 'video' | 'audio'
  url: string
  previewUrl: string
  dataUrl?: string
  storagePath?: string
}

type AssetItem = {
  id: string
  title: string
  prompt: string
  mode: CreateMode
  model: string
  ratio: string
  url: string
  createdAt: string
  source: 'generated' | 'published' | 'template' | 'reference'
  favorite?: boolean
  shared?: boolean
  category: string
}

type FeedItem = {
  id: string
  title: string
  subtitle: string
  mode: CreateMode
  model: string
  ratio: string
  board: HomeBoard
  category: string
  prompt: string
  coverUrl: string
  tags: string[]
  creatorId?: string
  creatorName?: string
  creatorAvatar?: string
  likesCount?: number
  usesCount?: number
}

type SocialStats = {
  followers: number
  following: number
  likes: number
  uses: number
}

type TeamItem = {
  id: string
  name: string
  owner: string
  creditsPool: number
  creditsLeft: number
  usedCredits: number
  videoSecondsPool: number
  videoSecondsLeft: number
  usedVideoSeconds: number
  members: number
  inviteLink: string
}

const createId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error || new Error('Failed to read file.'))
    reader.readAsDataURL(file)
  })

const demoUser: AppUser = {
  id: 'local-demo-user',
  source: 'local',
  name: 'Studio Demo',
  email: 'demo@creatorgrid.ai',
  avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80',
  membership: 'Pro',
  credits: 1280,
  bio: 'Global creative studio account',
  socials: [
    { label: 'Instagram', url: 'https://instagram.com' },
    { label: 'WhatsApp', url: 'https://www.whatsapp.com/' },
  ],
  followers: 321,
  following: 67,
  likes: 1280,
  uses: 460,
}

const featuredCreators = {
  luna: {
    id: 'creator-luna',
    name: 'Luna Studio',
    avatar: 'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=240&q=80',
    followers: 184,
    following: 21,
    likes: 620,
    uses: 148,
  },
  marco: {
    id: 'creator-marco',
    name: 'Marco Visual Lab',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=80',
    followers: 263,
    following: 38,
    likes: 890,
    uses: 206,
  },
  yuna: {
    id: 'creator-yuna',
    name: 'Yuna Motion',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    followers: 329,
    following: 44,
    likes: 1120,
    uses: 278,
  },
}

const heroSlides = [
  {
    id: 'slide-1',
    title: 'Turn product ideas into global launch visuals',
    note: 'High-converting ecommerce layouts, fast iteration, multilingual creative workflows.',
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1600&q=80',
  },
  {
    id: 'slide-2',
    title: 'Build image, video and digital human assets in one place',
    note: 'Templates, team collaboration, reusable creative systems, and asset publishing.',
    image:
      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1600&q=80',
  },
  {
    id: 'slide-3',
    title: 'Launch ideas faster with reusable prompt-based templates',
    note: 'Product posters, brand campaigns, AI models, and adaptable content for overseas growth.',
    image:
      'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1600&q=80',
  },
  {
    id: 'slide-4',
    title: 'Create premium fashion and beauty campaigns with reusable layouts',
    note: 'Swap products, update copy, and keep the same visual system for every market.',
    image:
      'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1600&q=80',
  },
  {
    id: 'slide-5',
    title: 'From prompt to storefront, keep every asset in one shared workspace',
    note: 'Images, posters, product detail pages, and short-form video all stay connected.',
    image:
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1600&q=80',
  },
]

const modelBadges = [
  { id: 'Seedream', vendor: 'ByteDance', color: '#2563eb', logoUrl: 'https://cdn.simpleicons.org/bytedance/2563eb' },
  { id: 'Image2', vendor: 'OpenAI', color: '#0f766e', logoUrl: 'https://cdn.simpleicons.org/openai/0f766e' },
  { id: 'Nano Banana', vendor: 'APIYi', color: '#f97316', logoUrl: 'https://docs.apiyi.com/favicon.ico' },
  { id: 'Qwen Image', vendor: 'Alibaba', color: '#db2777', logoUrl: 'https://cdn.simpleicons.org/alibabacloud/db2777' },
  { id: 'SeeDance 2.0', vendor: 'SeeDance', color: '#7c3aed', logoUrl: 'https://icover.ai/favicon.ico' },
  { id: 'Wan Video', vendor: 'Alibaba', color: '#ea580c', logoUrl: 'https://cdn.simpleicons.org/alibabacloud/ea580c' },
  { id: 'Sora', vendor: 'OpenAI', color: '#059669', logoUrl: 'https://cdn.simpleicons.org/openai/059669' },
  { id: 'Veo', vendor: 'Google', color: '#ca8a04', logoUrl: 'https://cdn.simpleicons.org/google/4285F4' },
]

const starterFeed: FeedItem[] = [
  {
    id: 'feed-1',
    title: '护肤产品电商主图',
    subtitle: '替换产品即可复用版式',
    mode: 'image',
    model: 'Seedream',
    ratio: '3:4',
    board: 'image',
    category: 'Ecommerce Product',
    prompt: 'Luxury skincare bottle on reflective stone with clean beauty lighting and premium layout.',
    coverUrl: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=900&q=80',
    tags: ['电商', '产品', '海报'],
    creatorId: featuredCreators.luna.id,
    creatorName: featuredCreators.luna.name,
    creatorAvatar: featuredCreators.luna.avatar,
    likesCount: 86,
    usesCount: 24,
  },
  {
    id: 'feed-2',
    title: '时尚女装 AI 模特',
    subtitle: 'Works well for replacing apparel and copy',
    mode: 'image',
    model: 'Image2',
    ratio: '3:4',
    board: 'image',
    category: 'AI 模特',
    prompt: 'Editorial fashion model in daylight studio, clean pose, premium apparel campaign.',
    coverUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=80',
    tags: ['模特', '服装', '品牌'],
    creatorId: featuredCreators.marco.id,
    creatorName: featuredCreators.marco.name,
    creatorAvatar: featuredCreators.marco.avatar,
    likesCount: 132,
    usesCount: 37,
  },
  {
    id: 'feed-3',
    title: '潮流游戏海报',
    subtitle: '角色和标题可继续二创',
    mode: 'image',
    model: 'Nano Banana',
    ratio: '3:4',
    board: 'image',
    category: '动漫游戏',
    prompt: 'Stylized cyberpunk hero poster with neon accents and layered typography.',
    coverUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=80',
    tags: ['游戏', '海报', '霓虹'],
    creatorId: featuredCreators.luna.id,
    creatorName: featuredCreators.luna.name,
    creatorAvatar: featuredCreators.luna.avatar,
    likesCount: 95,
    usesCount: 29,
  },
  {
    id: 'feed-4',
    title: '饮料广告短片封面',
    subtitle: '视频玩法模板',
    mode: 'video',
    model: 'SeeDance 2.0 Pro',
    ratio: '3:4',
    board: 'video',
    category: '商品广告',
    prompt: 'Sparkling drink can on ice, cinematic splash, fast premium reveal.',
    coverUrl: 'https://images.unsplash.com/photo-1543253687-c931c8e01820?auto=format&fit=crop&w=900&q=80',
    tags: ['视频', '饮料', '广告'],
    creatorId: featuredCreators.yuna.id,
    creatorName: featuredCreators.yuna.name,
    creatorAvatar: featuredCreators.yuna.avatar,
    likesCount: 74,
    usesCount: 18,
  },
  {
    id: 'feed-5',
    title: 'Digital human talking template',
    subtitle: '适合品牌直播带货',
    mode: 'human',
    model: 'SeeDance 2.0 Digital Human',
    ratio: '3:4',
    board: 'video',
    category: 'Digital Human',
    prompt: 'Friendly presenter speaking to camera with upbeat motion cues and clean studio background.',
    coverUrl: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=900&q=80',
    tags: ['Digital Human', 'Voiceover', 'Sales'],
    creatorId: featuredCreators.yuna.id,
    creatorName: featuredCreators.yuna.name,
    creatorAvatar: featuredCreators.yuna.avatar,
    likesCount: 58,
    usesCount: 16,
  },
  {
    id: 'feed-6',
    title: 'Brand visual inspiration board',
    subtitle: '适合海外社媒首屏',
    mode: 'image',
    model: 'Qwen Image',
    ratio: '3:4',
    board: 'inspiration',
    category: '品牌海报',
    prompt: 'Minimal global brand campaign board with editorial composition and layered product storytelling.',
    coverUrl: 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=80',
    tags: ['品牌', '灵感', '排版'],
    creatorId: featuredCreators.marco.id,
    creatorName: featuredCreators.marco.name,
    creatorAvatar: featuredCreators.marco.avatar,
    likesCount: 63,
    usesCount: 12,
  },
  {
    id: 'feed-7',
    title: '香氛短片镜头脚本',
    subtitle: '镜头语言可直接继续写',
    mode: 'video',
    model: 'Wan Video',
    ratio: '3:4',
    board: 'video',
    category: '故事短片',
    prompt: 'Perfume bottle reveal on black glass, slow push-in, moody lighting, luxury pacing.',
    coverUrl: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80',
    tags: ['镜头', '脚本', '香氛'],
    creatorId: featuredCreators.yuna.id,
    creatorName: featuredCreators.yuna.name,
    creatorAvatar: featuredCreators.yuna.avatar,
    likesCount: 91,
    usesCount: 27,
  },
]

const defaultTeams: TeamItem[] = [
  {
    id: 'team-1',
    name: 'Global Ads',
    owner: 'Studio Demo',
    creditsPool: 2000,
    creditsLeft: 1320,
    usedCredits: 680,
    videoSecondsPool: 600,
    videoSecondsLeft: 438,
    usedVideoSeconds: 162,
    members: 6,
    inviteLink: 'https://creatorgrid.ai/invite/global-ads',
  },
  {
    id: 'team-2',
    name: 'Brand Launch Lab',
    owner: 'Studio Demo',
    creditsPool: 800,
    creditsLeft: 524,
    usedCredits: 276,
    videoSecondsPool: 180,
    videoSecondsLeft: 110,
    usedVideoSeconds: 70,
    members: 3,
    inviteLink: 'https://creatorgrid.ai/invite/brand-launch-lab',
  },
]

function App() {
  const [page, setPage] = useState<Page>('home')
  const [theme, setTheme] = useState<ThemeMode>(() => (localStorage.getItem('creator-theme') as ThemeMode) || 'light')
  const [locale, setLocale] = useState<Locale>(() => (localStorage.getItem('creator-locale') === 'en' ? 'en' : 'zh'))
  const [homeBoard, setHomeBoard] = useState<HomeBoard>('image')
  const [homeCategory, setHomeCategory] = useState('All')
  const [imageModel, setImageModel] = useState('Seedream')
  const [videoModel, setVideoModel] = useState('SeeDance 2.0 Pro')
  const [humanModel, setHumanModel] = useState('SeeDance 2.0 Digital Human')
  const [createMode, setCreateMode] = useState<CreateMode>('image')
  const [ratio, setRatio] = useState('3:4')
  const [quality, setQuality] = useState('HD')
  const [videoDuration, setVideoDuration] = useState('8 sec')
  const [soundMode, setSoundMode] = useState('Mute')
  const [referenceMode, setReferenceMode] = useState<'omni' | 'frames'>('omni')
  const [humanResolution, setHumanResolution] = useState('1080p')
  const [prompt, setPrompt] = useState('')
  const [motionPrompt, setMotionPrompt] = useState('')
  const [conversation, setConversation] = useState<ConversationItem[]>([])
  const [sessionOpen, setSessionOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [slideIndex, setSlideIndex] = useState(0)
  const [floatingComposerOpen, setFloatingComposerOpen] = useState(false)
  const [templateItem, setTemplateItem] = useState<FeedItem | null>(null)
  const [templatePrompt, setTemplatePrompt] = useState('')
  const [references, setReferences] = useState<ReferenceItem[]>([])
  const [startFrame, setStartFrame] = useState<ReferenceItem | null>(null)
  const [endFrame, setEndFrame] = useState<ReferenceItem | null>(null)
  const [toolAsset, setToolAsset] = useState<ReferenceItem | null>(null)
  const [selectedTool, setSelectedTool] = useState<ToolId>('remove-watermark')
  const [toolPrompt, setToolPrompt] = useState('')
  const [toolOutputUrl, setToolOutputUrl] = useState('')
  const [toolBusy, setToolBusy] = useState(false)
  const [openPicker, setOpenPicker] = useState<PickerId | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [assetPickerOpen, setAssetPickerOpen] = useState(false)
  const [createTeamOpen, setCreateTeamOpen] = useState(false)
  const [canScrollModelLeft, setCanScrollModelLeft] = useState(false)
  const [canScrollModelRight, setCanScrollModelRight] = useState(false)
  const [activeTeamId, setActiveTeamId] = useState(defaultTeams[0].id)
  const [pricingAudience, setPricingAudience] = useState<'personal' | 'team'>('personal')
  const [billingPeriod, setBillingPeriod] = useState<'single' | 'monthly' | 'quarterly' | 'yearly'>('monthly')
  const [selectedPlanCode, setSelectedPlanCode] = useState('personal-standard')
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [draftTeamName, setDraftTeamName] = useState('')
  const [publishDraft, setPublishDraft] = useState({
    assetId: '',
    title: '',
    description: '',
    category: 'Ecommerce Product',
  })
  const [profileDraft, setProfileDraft] = useState({
    name: demoUser.name,
    bio: demoUser.bio,
    avatar: demoUser.avatar,
    socials: demoUser.socials.map((item) => ({ ...item })),
  })
  const [authForm, setAuthForm] = useState({ email: '', password: '', confirmPassword: '' })
  const [recentAssets, setRecentAssets] = useState<AssetItem[]>([])
  const [publicFeed, setPublicFeed] = useState<FeedItem[]>(starterFeed)
  const [teams, setTeams] = useState<TeamItem[]>(defaultTeams)
  const [teamInviteOpen, setTeamInviteOpen] = useState(false)
  const [profileFilter, setProfileFilter] = useState<'All' | 'Image' | 'Video' | 'Digital Human'>('All')
  const [favoriteAssetIds, setFavoriteAssetIds] = useState<string[]>([])
  const [assetFilter, setAssetFilter] = useState<AssetFilter>('image')
  const [membershipOpen, setMembershipOpen] = useState(false)
  const [creatorStats, setCreatorStats] = useState<Record<string, SocialStats>>({
    [demoUser.id]: {
      followers: demoUser.followers,
      following: demoUser.following,
      likes: demoUser.likes,
      uses: demoUser.uses,
    },
    [featuredCreators.luna.id]: {
      followers: featuredCreators.luna.followers,
      following: featuredCreators.luna.following,
      likes: featuredCreators.luna.likes,
      uses: featuredCreators.luna.uses,
    },
    [featuredCreators.marco.id]: {
      followers: featuredCreators.marco.followers,
      following: featuredCreators.marco.following,
      likes: featuredCreators.marco.likes,
      uses: featuredCreators.marco.uses,
    },
    [featuredCreators.yuna.id]: {
      followers: featuredCreators.yuna.followers,
      following: featuredCreators.yuna.following,
      likes: featuredCreators.yuna.likes,
      uses: featuredCreators.yuna.uses,
    },
  })
  const [notifications, setNotifications] = useState<UserNotificationRow[]>([])
  const [currentUser, setCurrentUser] = useState<AppUser | null>(isSupabaseConfigured ? null : demoUser)

  const pickerRef = useRef<HTMLDivElement | null>(null)
  const accountRef = useRef<HTMLDivElement | null>(null)
  const notificationsRef = useRef<HTMLDivElement | null>(null)
  const modelRailRef = useRef<HTMLDivElement | null>(null)

  const uiText = translations[locale] || translations.zh
  const isZh = locale === 'zh'
  const t = useCallback((zh: string, en: string) => (isZh ? zh : en), [isZh])

  const syncModelRail = useCallback(() => {
    const rail = modelRailRef.current
    if (!rail) return
    const maxScrollLeft = Math.max(0, rail.scrollWidth - rail.clientWidth)
    setCanScrollModelLeft(rail.scrollLeft > 2)
    setCanScrollModelRight(rail.scrollLeft < maxScrollLeft - 2)
  }, [])

  const scrollModelRail = useCallback(
    (direction: 'left' | 'right') => {
      const rail = modelRailRef.current
      if (!rail) return
      rail.scrollBy({ left: direction === 'right' ? 240 : -240, behavior: 'smooth' })
      window.setTimeout(syncModelRail, 80)
      window.setTimeout(syncModelRail, 220)
      window.setTimeout(syncModelRail, 420)
    },
    [syncModelRail],
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('creator-theme', theme)
  }, [theme])

  useEffect(() => {
    const option = localeOptions.find((item) => item.code === locale)
    document.documentElement.dir = option?.dir || 'ltr'
    document.documentElement.lang = locale
    localStorage.setItem('creator-locale', locale)
  }, [locale])

  useEffect(() => {
    const timer = window.setInterval(() => setSlideIndex((current) => (current + 1) % heroSlides.length), 4800)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    syncModelRail()
    const rail = modelRailRef.current
    if (!rail) return
    const onScroll = () => syncModelRail()
    const onResize = () => syncModelRail()
    rail.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      rail.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
    }
  }, [syncModelRail])

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node
      if (pickerRef.current && !pickerRef.current.contains(target)) setOpenPicker(null)
      if (accountRef.current && !accountRef.current.contains(target)) setAccountOpen(false)
      if (notificationsRef.current && !notificationsRef.current.contains(target)) setNotificationsOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  useEffect(() => {
    const user = currentUser || demoUser
    setCreatorStats((current) => {
      if (current[user.id]) return current
      return {
        ...current,
        [user.id]: {
          followers: user.followers,
          following: user.following,
          likes: user.likes,
          uses: user.uses,
        },
      }
    })
  }, [currentUser])

  useEffect(() => {
    let mounted = true

    const boot = async () => {
      if (supabase) {
        const { data } = await supabase.auth.getSession()
        if (mounted && data.session?.user) {
          const user = userFromSession(data.session.user)
          setCurrentUser(user)
          setProfileDraft((current) => ({ ...current, name: user.name, avatar: user.avatar }))
        }
      }

      const [publishedRows, templateRows, jobRows, notificationRows, seedanceRows] = await Promise.allSettled([
        listPublicPublishedAssets(),
        listPublicCreatorTemplates(),
        listMyGenerationJobs(),
        listMyNotifications(),
        listMySeedanceAssets(),
      ])

      if (!mounted) return

      if (publishedRows.status === 'fulfilled') {
        const items = publishedRows.value.map(mapPublishedAssetToFeed)
        if (items.length) setPublicFeed((current) => [...items, ...current].slice(0, 40))
      }
      if (templateRows.status === 'fulfilled') {
        const items = templateRows.value.map(mapTemplateToFeed)
        if (items.length) setPublicFeed((current) => [...items, ...current].slice(0, 40))
      }
      if (jobRows.status === 'fulfilled') setRecentAssets(jobRows.value.map(mapJobToAsset))
      if (notificationRows.status === 'fulfilled') setNotifications(notificationRows.value)
      if (seedanceRows.status === 'fulfilled') {
        setRecentAssets((current) => [...current, ...seedanceRows.value.map(mapSeedanceAsset)].slice(0, 30))
      }
    }

    void boot()

    if (!supabase) return () => void (mounted = false)

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return
      setCurrentUser(session?.user ? userFromSession(session.user) : null)
    })

    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [])

  const imageModels = ['Seedream', 'Image2', 'Nano Banana', 'Qwen Image']
  const videoModels = ['SeeDance 2.0 Pro', 'SeeDance 2.0 Fast', 'Wan Video', 'Sora', 'Veo']
  const humanModels = ['SeeDance 2.0 Digital Human', 'Wan Video', 'Veo']
  const ratioOptions = ['1:1', '3:4', '4:5', '9:16', '16:9']
  const durationOptions = ['4 sec', '6 sec', '8 sec', '10 sec', '12 sec', '15 sec']
  const imageQualityOptions = ['Standard', 'HD', 'Ultra HD']
  const videoQualityOptions = ['720p', '1080p']
  const humanResolutionOptions = ['720p', '1080p']
  const soundModeOptions = ['Mute', 'Generate audio']
  const videoReferenceModes = [
    { value: 'omni' as const, label: t('全能参考', 'Omni reference') },
    { value: 'frames' as const, label: t('首尾帧', 'First/last frames') },
  ]

  const homeBoardTabs = [
    { id: 'image' as const, label: t('图片模型', 'Image Models') },
    { id: 'video' as const, label: t('视频玩法', 'Video Ideas') },
    { id: 'inspiration' as const, label: t('发现灵感', 'Inspiration') },
  ]

  const imageCategoryOptions = [
    { id: 'All', label: t('全部', 'All') },
    { id: 'Weekly Picks', label: t('每周精选', 'Weekly Picks') },
    { id: 'Ecommerce Product', label: t('电商产品图', 'Ecommerce Product') },
    { id: 'AI Model', label: t('AI模特', 'AI Model') },
    { id: 'Design Graphic', label: t('设计图', 'Design Graphic') },
    { id: 'Graphic Design', label: t('平面设计', 'Graphic Design') },
    { id: 'Anime & Game', label: t('动漫游戏', 'Anime & Game') },
    { id: 'Illustration Style', label: t('风格插画', 'Illustration Style') },
  ]

  const videoCategoryOptions = [
    { id: 'All', label: t('全部', 'All') },
    { id: 'Product Ad', label: t('产品广告', 'Product Ad') },
    { id: 'First/Last Frame', label: t('首尾帧', 'First/Last Frame') },
    { id: 'Digital Human', label: t('数字人', 'Digital Human') },
    { id: 'Voice Clip', label: t('配音片段', 'Voice Clip') },
    { id: 'Story Short', label: t('故事短片', 'Story Short') },
    { id: 'Shot Script', label: t('镜头脚本', 'Shot Script') },
  ]

  const inspirationCategoryOptions = [
    { id: 'All', label: t('全部', 'All') },
    { id: 'Brand Poster', label: t('品牌海报', 'Brand Poster') },
    { id: 'Social Content', label: t('社媒内容', 'Social Content') },
    { id: 'Visual Packaging', label: t('视觉包装', 'Visual Packaging') },
    { id: 'Ecommerce Homepage', label: t('电商首页', 'Ecommerce Homepage') },
    { id: 'Overseas Campaign', label: t('海外营销', 'Overseas Campaign') },
    { id: 'Character Inspiration', label: t('角色灵感', 'Character Inspiration') },
  ]

  const toolOptionsLocalized: Array<{ id: ToolId; title: string; note: string }> = [
    { id: 'remove-watermark', title: t('AI 去水印', 'AI Remove Watermark'), note: t('去除画面中的水印、字幕和杂物', 'Remove watermarks, subtitles, and clutter from the image') },
    { id: 'cutout', title: t('智能抠图', 'Smart Cutout'), note: t('快速抠出主体或产品，保留透明背景', 'Cut out products or subjects with transparent background') },
    { id: 'upscale', title: t('高清放大', 'HD Upscale'), note: t('提升清晰度，适合电商图和海报', 'Enhance resolution for ecommerce creatives and posters') },
    { id: 'replace-bg', title: t('换背景', 'Replace Background'), note: t('替换场景、材质、光线和氛围', 'Swap scenes, materials, lighting, and mood') },
    { id: 'face-swap', title: t('换脸', 'Face Swap'), note: t('适合角色替换和广告版本化', 'Useful for character replacement and ad variations') },
    { id: 'restyle', title: t('换装/重绘', 'Restyle / Outfit'), note: t('调整服装、风格和画面质感', 'Change outfits, style direction, and visual finish') },
  ]

  const formatOptionLabel = useCallback(
    (value: string) => {
      const labels: Record<string, string> = {
        Standard: t('标准', 'Standard'),
        HD: t('高清', 'HD'),
        'Ultra HD': t('超清', 'Ultra HD'),
        Mute: t('静音', 'Mute'),
        'Generate audio': t('生成声音', 'Generate audio'),
        'Omni reference': t('全能参考', 'Omni reference'),
        'First/last frames': t('首尾帧', 'First/last frames'),
        '4 sec': t('4 秒', '4 sec'),
        '6 sec': t('6 秒', '6 sec'),
        '8 sec': t('8 秒', '8 sec'),
        '10 sec': t('10 秒', '10 sec'),
        '12 sec': t('12 秒', '12 sec'),
        '15 sec': t('15 秒', '15 sec'),
      }
      return labels[value] || value
    },
    [t],
  )

  const visibleHeroSlides = useMemo(
    () => Array.from({ length: 3 }, (_, index) => heroSlides[(slideIndex + index) % heroSlides.length]),
    [slideIndex],
  )

  const recentProjectItems = recentAssets.slice(0, 8)

  const filteredFeed = useMemo(() => {
    const categories =
      homeBoard === 'image'
        ? imageCategoryOptions.map((item) => item.id)
        : homeBoard === 'video'
          ? videoCategoryOptions.map((item) => item.id)
          : inspirationCategoryOptions.map((item) => item.id)
    const activeCategories = categories.includes(homeCategory) ? homeCategory : 'All'
    const query = searchTerm.trim().toLowerCase()
    return publicFeed.filter((item) => {
      const matchBoard = item.board === homeBoard
      const matchCategory = activeCategories === 'All' || item.category === activeCategories
      const matchSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.subtitle.toLowerCase().includes(query) ||
        item.model.toLowerCase().includes(query)
      return matchBoard && matchCategory && matchSearch
    })
  }, [homeBoard, homeCategory, publicFeed, searchTerm])

  const allAssets = useMemo(
    () => recentAssets.map((item) => ({ ...item, favorite: favoriteAssetIds.includes(item.id) })),
    [favoriteAssetIds, recentAssets],
  )

  const profileAssets = useMemo(() => {
    if (profileFilter === 'All') return allAssets
    if (profileFilter === 'Image') return allAssets.filter((item) => item.mode === 'image')
    if (profileFilter === 'Video') return allAssets.filter((item) => item.mode === 'video')
    return allAssets.filter((item) => item.mode === 'human')
  }, [allAssets, profileFilter])

  const filteredAssets = useMemo(() => allAssets.filter((item) => item.mode === assetFilter), [allAssets, assetFilter])
  const activeProfileStats = useMemo(() => {
    const user = currentUser || demoUser
    return creatorStats[user.id] || {
      followers: user.followers,
      following: user.following,
      likes: user.likes,
      uses: user.uses,
    }
  }, [creatorStats, currentUser])

  const activeModel = createMode === 'image' ? imageModel : createMode === 'video' ? videoModel : humanModel
  const homeSelectedModelId =
    createMode === 'image'
      ? imageModel
      : createMode === 'video'
        ? videoModel.startsWith('SeeDance 2.0')
          ? 'SeeDance 2.0'
          : videoModel
        : humanModel
  const categoryTabs =
    homeBoard === 'image' ? imageCategoryOptions : homeBoard === 'video' ? videoCategoryOptions : inspirationCategoryOptions
  const selectedTeam = teams.find((team) => team.id === activeTeamId) || teams[0]
  const unreadCount = notifications.filter((item) => !item.is_read).length
  const selectedPlan = paypalPlans.find((plan) => plan.code === selectedPlanCode) || paypalPlans[1]
  const billingPeriodLabel =
    billingPeriod === 'single'
      ? t('单月购买', 'Single month')
      : billingPeriod === 'monthly'
        ? t('按月', 'Monthly')
        : billingPeriod === 'quarterly'
          ? t('季度', 'Quarterly')
          : t('包年', 'Yearly')

  const pickPlaceholder = (mode: CreateMode) => {
    if (mode === 'video') {
      return 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1200&q=80'
    }
    if (mode === 'human') {
      return 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1200&q=80'
    }
    return 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1200&q=80'
  }

  const openFreshCreate = (mode: CreateMode) => {
    setPage('create')
    setCreateMode(mode)
    setSessionOpen(false)
    setConversation([])
    setPrompt('')
    setMotionPrompt('')
    setReferences([])
    setStartFrame(null)
    setEndFrame(null)
    setReferenceMode('omni')
    setQuality(mode === 'video' ? '1080p' : 'HD')
    setHumanResolution('1080p')
    setTemplateItem(null)
    setTemplatePrompt('')
    setFloatingComposerOpen(false)
    setStatusMessage('')
  }

  const requireAuth = () => {
    if (currentUser || !isSupabaseConfigured) return false
    setLoginOpen(true)
    return true
  }

  const addStatus = (message: string) => {
    setStatusMessage(message)
    window.setTimeout(() => {
      setStatusMessage((current) => (current === message ? '' : current))
    }, 2800)
  }

  const handleUseTemplate = (item: FeedItem) => {
    setTemplateItem(item)
    setFloatingComposerOpen(true)
    setTemplatePrompt('')
  }

  const toggleFavoriteAsset = (assetId: string) => {
    setFavoriteAssetIds((current) => (current.includes(assetId) ? current.filter((item) => item !== assetId) : [...current, assetId]))
  }

  const downloadAssetToLocal = (asset: AssetItem) => {
    const link = document.createElement('a')
    link.href = asset.url
    link.download = `${asset.title || asset.id}.${asset.mode === 'video' ? 'mp4' : 'png'}`
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    addStatus('宸插紑濮嬩笅杞藉埌鏈湴')
  }

  const downloadUrlToLocal = (url: string, filename: string) => {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    addStatus('宸插紑濮嬩笅杞藉埌鏈湴')
  }

  const deleteAsset = async (assetId: string) => {
    const target = recentAssets.find((item) => item.id === assetId) || allAssets.find((item) => item.id === assetId)

    setRecentAssets((current) => current.filter((item) => item.id !== assetId))
    setFavoriteAssetIds((current) => current.filter((item) => item !== assetId))

    if (target?.source === 'generated' && currentUser?.source === 'supabase') {
      try {
        await deleteGenerationJobRecord(assetId)
      } catch {
        addStatus('Record removed locally. Database deletion can retry later.')
        return
      }
    }

    addStatus('Asset deleted')
  }

  const openAssetConversation = (asset: AssetItem) => {
    setPage('create')
    setSessionOpen(true)
    setCreateMode(asset.mode)
    setPrompt(asset.prompt)
    setConversation([
      {
        id: `${asset.id}-user`,
        role: 'user',
        text: asset.prompt,
        mode: asset.mode,
        createdAt: asset.createdAt,
      },
      {
        id: `${asset.id}-assistant`,
        role: 'assistant',
        text: asset.mode === 'image' ? 'Image generated. Keep telling me what to adjust.' : asset.mode === 'video' ? 'Video generated. You can continue adding revision requests.' : 'Digital human content generated. You can continue refining it.',
        assetUrl: asset.url,
        mode: asset.mode,
        createdAt: asset.createdAt,
      },
    ])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const reopenAssetInCreate = (asset: AssetItem) => {
    openAssetConversation(asset)
  }

  const addReferenceFile = async (file: File, target: 'general' | 'start' | 'end' = 'general') => {
    const previewUrl = URL.createObjectURL(file)
    let dataUrl = ''
    if (file.type.startsWith('image/')) {
      try {
        dataUrl = await readFileAsDataUrl(file)
      } catch {
        dataUrl = ''
      }
    }
    let publicUrl = previewUrl
    let storagePath: string | undefined

    if (isSupabaseConfigured) {
      try {
        const uploaded = await uploadReferenceAsset(file)
        publicUrl = uploaded.publicUrl
        storagePath = uploaded.path
      } catch {
        publicUrl = previewUrl
      }
    }

    const kind: ReferenceItem['kind'] = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'image'
    const nextItem: ReferenceItem = {
      id: createId(),
      name: file.name,
      kind,
      url: publicUrl,
      previewUrl,
      dataUrl,
      storagePath,
    }

    if (target === 'start') {
      setStartFrame(nextItem)
      return
    }

    if (target === 'end') {
      setEndFrame(nextItem)
      return
    }

    setReferences((current) => [...current, nextItem])
  }

  const handleReferenceUpload = async (event: React.ChangeEvent<HTMLInputElement>, target: 'general' | 'start' | 'end' = 'general') => {
    const files = Array.from(event.target.files || [])
    for (const file of files) await addReferenceFile(file, target)
    event.target.value = ''
  }

  const removeReference = async (referenceId: string) => {
    const item = references.find((reference) => reference.id === referenceId)
    if (!item) return
    if (item.storagePath) {
      try {
        await removeReferenceAsset(item.storagePath)
      } catch {
        addStatus('参考图已从当前页面移除')
      }
    }
    URL.revokeObjectURL(item.previewUrl)
    setReferences((current) => current.filter((reference) => reference.id !== referenceId))
  }

  const removeFrameReference = async (target: 'start' | 'end') => {
    const item = target === 'start' ? startFrame : endFrame
    if (!item) return
    if (item.storagePath) {
      try {
        await removeReferenceAsset(item.storagePath)
      } catch {
        addStatus('Reference frame removed')
      }
    }
    URL.revokeObjectURL(item.previewUrl)
    if (target === 'start') setStartFrame(null)
    else setEndFrame(null)
  }

  const handleToolAssetUpload = async (file: File) => {
    const previewUrl = URL.createObjectURL(file)
    const kind: ReferenceItem['kind'] = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'image'
    setToolAsset({
      id: createId(),
      name: file.name,
      kind,
      url: previewUrl,
      previewUrl,
    })
    setToolOutputUrl('')
  }

  const submitGeneration = async (options?: { prompt?: string; mode?: CreateMode; model?: string; ratio?: string }) => {
    if (requireAuth()) return

    const nextMode = options?.mode || createMode
    const nextModel = options?.model || activeModel
    const nextPrompt = (options?.prompt || prompt).trim()
    if (!nextPrompt) {
      addStatus('Enter a prompt first')
      return
    }

    setPage('create')
    setCreateMode(nextMode)
    setSessionOpen(true)
    setIsGenerating(true)
    setFloatingComposerOpen(false)
    setTemplatePrompt('')

    const userMessage: ConversationItem = {
      id: createId(),
      role: 'user',
      text: nextPrompt,
      createdAt: new Date().toISOString(),
    }
    setConversation((current) => [...current, userMessage])

    const primaryImageReference =
      nextMode === 'video' && referenceMode === 'frames'
        ? startFrame
        : references.find((item) => item.kind === 'image') || null

    const resolvedReferenceUrls =
      nextMode === 'video' && referenceMode === 'frames'
        ? [startFrame?.url, endFrame?.url].filter((value): value is string => Boolean(value))
        : references.map((item) => item.url)

    const resolvedReferenceImageUrl = primaryImageReference?.url
    const resolvedReferenceImageBase64 = primaryImageReference?.dataUrl

    const request: CreateGenerationRequest = {
      provider: resolveProvider(nextModel),
      mode: nextMode,
      model: nextModel,
      prompt: nextPrompt,
      ratio: options?.ratio || ratio,
      duration: nextMode === 'image' ? '' : videoDuration,
      motion: motionPrompt,
      camera: referenceMode === 'frames' ? 'First/last frames' : 'Omni reference',
      referenceImageBase64: resolvedReferenceImageBase64,
      referenceImageUrl: resolvedReferenceImageUrl,
      seedanceReferenceUrls: resolvedReferenceUrls,
      humanMotion: motionPrompt,
      settings: {
        imageQuality: quality,
        imageResolution: ratio,
        imageCount: 1,
        videoQuality: quality,
        videoMode: soundMode,
        generateAudio: soundMode === 'Generate audio',
        humanResolution,
      },
    }

    try {
      const response = await createGenerationJob(request)
      const outputUrl = response.outputUrl || pickPlaceholder(nextMode)

      setConversation((current) => [
        ...current,
        {
          id: createId(),
          role: 'assistant',
          text: nextMode === 'image' ? 'Image generated. You can continue telling me how to refine it.' : 'Task generated. You can continue adding follow-up adjustments.',
          assetUrl: outputUrl,
          mode: nextMode,
          createdAt: new Date().toISOString(),
        },
      ])

      const localAsset: AssetItem = {
        id: response.id || createId(),
        title: `${nextMode === 'image' ? 'Image' : nextMode === 'video' ? 'Video' : 'Digital Human'} ${formatTime(new Date().toISOString())}`,
        prompt: nextPrompt,
        mode: nextMode,
        model: nextModel,
        ratio: options?.ratio || ratio,
        url: outputUrl,
        createdAt: new Date().toISOString(),
        source: 'generated',
        category: inferCategory(nextPrompt, nextMode),
      }

      setRecentAssets((current) => [localAsset, ...current.filter((item) => item.id !== localAsset.id)].slice(0, 36))
      setPrompt('')

      if (currentUser?.source === 'supabase') {
        try {
          const row = await createGenerationJobRecord({
            mode: nextMode,
            prompt: nextPrompt,
            model_name: nextModel,
            ratio: options?.ratio || ratio,
            duration_seconds: nextMode === 'image' ? null : Number.parseInt(videoDuration, 10) || null,
            motion: motionPrompt || null,
            camera: referenceMode === 'frames' ? 'First/last frames' : 'Omni reference',
            provider: response.provider,
            provider_job_id: response.id,
            output_url: outputUrl,
          })
          if (row) {
            const persistedAsset = mapJobToAsset(row)
            setRecentAssets((current) =>
              [
                persistedAsset,
                ...current.filter(
                  (item) =>
                    item.id !== row.id &&
                    item.id !== localAsset.id &&
                    !(item.source === 'generated' && item.prompt === localAsset.prompt && item.model === localAsset.model && item.url === localAsset.url),
                ),
              ].slice(0, 36),
            )
          }
        } catch {
          addStatus('本地已生成，数据库记录稍后可继续补写')
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : '生成失败'
      setConversation((current) => [
        ...current,
        {
          id: createId(),
          role: 'assistant',
          text: `生成失败：${message}`,
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setIsGenerating(false)
    }
  }

  const publishAsset = async () => {
    const asset = allAssets.find((item) => item.id === publishDraft.assetId)
    if (!asset) return
    if (requireAuth()) return

    let feedItem: FeedItem = {
      id: createId(),
      title: publishDraft.title || asset.title,
      subtitle: asset.prompt,
      mode: asset.mode,
      model: asset.model,
      ratio: asset.ratio,
      board: asset.mode === 'image' ? 'image' : 'video',
      category: publishDraft.category,
      prompt: asset.prompt,
      coverUrl: asset.url,
      tags: [publishDraft.category, asset.model],
      creatorId: currentUser?.id || demoUser.id,
      creatorName: currentUser?.name || demoUser.name,
      creatorAvatar: currentUser?.avatar || demoUser.avatar,
      likesCount: 0,
      usesCount: 0,
    }

    if (currentUser?.source === 'supabase') {
      try {
        const row = await publishGenerationAsset({
          title: publishDraft.title || asset.title,
          description: asset.prompt,
          mode: asset.mode,
          prompt: asset.prompt,
          model_name: asset.model,
          ratio: asset.ratio,
          cover_url: asset.url,
          output_url: asset.url,
        })
        if (row) feedItem = mapPublishedAssetToFeed(row)
      } catch {
        addStatus('Published on the homepage first. Database publish can retry later.')
      }
    }

    setPublicFeed((current) => [feedItem, ...current])
    setRecentAssets((current) => current.map((item) => (item.id === asset.id ? { ...item, shared: true } : item)))
    setPublishOpen(false)
    addStatus('作品已分享到首页')
  }

  const handleToolRun = async () => {
    if (!toolAsset) {
      addStatus('Choose one image first')
      return
    }
    setToolBusy(true)
    try {
      const response = await processImageTool({
        toolId: selectedTool,
        instruction: toolPrompt || selectedTool,
        assetName: toolAsset.name,
        outputSize: '2048',
        quality: 'high',
      })
      setToolOutputUrl(response.outputUrl || toolAsset.previewUrl)
      addStatus('Tool result updated')
    } catch {
      setToolOutputUrl(toolAsset.previewUrl)
      addStatus('Mock result generated for now. We can switch to the real API next.')
    } finally {
      setToolBusy(false)
    }
  }

  const handleLogin = async () => {
    if (!supabase) {
      setCurrentUser(demoUser)
      setLoginOpen(false)
      return
    }
    setAuthError('')
    setAuthLoading(true)
    try {
      if (authTab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: authForm.email,
          password: authForm.password,
        })
        if (error) throw error
        setLoginOpen(false)
      } else {
        if (authForm.password !== authForm.confirmPassword) {
          throw new Error('Passwords do not match')
        }
        const { data, error } = await supabase.auth.signUp({
          email: authForm.email,
          password: authForm.password,
        })
        if (error) throw error
        if (data.session) {
          setLoginOpen(false)
          addStatus('注册成功，已自动登录')
        } else {
          setAuthError('当前后台仍开启了邮箱验证，请先在 Supabase 关闭 Confirm email')
        }
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : '登录失败')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    if (!supabase) {
      setCurrentUser(demoUser)
      setLoginOpen(false)
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setAuthError(error.message)
  }

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut()
    setCurrentUser(isSupabaseConfigured ? null : demoUser)
    setAccountOpen(false)
    addStatus('Signed out')
  }

  const handleNotificationOpen = async () => {
    setNotificationsOpen((current) => !current)
    if (notifications.some((item) => !item.is_read)) {
      try {
        await markNotificationsRead()
      } catch {
        // Ignore read failures.
      }
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })))
    }
  }

  const openPublishModal = (assetId: string) => {
    const asset = allAssets.find((item) => item.id === assetId)
    if (!asset) return
    setPublishDraft({
      assetId,
      title: asset.title,
      description: asset.prompt,
      category: asset.category,
    })
    setPublishOpen(true)
  }

  const createTeam = () => {
    const name = draftTeamName.trim()
    if (!name) {
      addStatus('Enter a team name first')
      return
    }
    const team: TeamItem = {
      id: createId(),
      name,
      owner: currentUser?.name || 'Studio Owner',
      creditsPool: 600,
      creditsLeft: 600,
      usedCredits: 0,
      videoSecondsPool: 120,
      videoSecondsLeft: 120,
      usedVideoSeconds: 0,
      members: 1,
      inviteLink: `https://creatorgrid.ai/invite/${name.toLowerCase().replace(/\s+/g, '-')}`,
    }
    setTeams((current) => [team, ...current])
    setActiveTeamId(team.id)
    setDraftTeamName('')
    setCreateTeamOpen(false)
    addStatus('Team created')
  }

  const updateProfileSocial = (index: number, field: keyof SocialLink, value: string) => {
    setProfileDraft((current) => ({
      ...current,
      socials: current.socials.map((social, socialIndex) => (socialIndex === index ? { ...social, [field]: value } : social)),
    }))
  }

  const addProfileSocial = (label = 'Website') => {
    setProfileDraft((current) => ({
      ...current,
      socials: [...current.socials, { label, url: '' }],
    }))
  }

  const removeProfileSocial = (index: number) => {
    setProfileDraft((current) => ({
      ...current,
      socials: current.socials.filter((_, socialIndex) => socialIndex !== index),
    }))
  }

  const saveProfileSettings = () => {
    const nextSocials = profileDraft.socials
      .map((item) => ({ label: item.label.trim(), url: item.url.trim() }))
      .filter((item) => item.label || item.url)

    setProfileDraft((current) => ({
      ...current,
      name: current.name.trim(),
      bio: current.bio.trim(),
      socials: nextSocials,
    }))

    setCurrentUser((current) =>
      current
        ? {
            ...current,
            name: profileDraft.name.trim() || current.name,
            avatar: profileDraft.avatar || current.avatar,
            bio: profileDraft.bio.trim(),
            socials: nextSocials,
          }
        : current,
    )
    setSettingsOpen(false)
    addStatus('Account settings updated')
  }

  const dissolveTeam = (teamId: string) => {
    const target = teams.find((team) => team.id === teamId)
    if (!target) return

    const nextTeams = teams.filter((team) => team.id !== teamId)
    setTeams(nextTeams)
    setTeamInviteOpen(false)

    if (nextTeams.length) {
      setActiveTeamId(nextTeams[0].id)
    }

    addStatus(`已解散团队：${target.name}`)
  }

  const boardTitle =
    homeBoard === 'image' ? t('图片模型', 'Image Models') : homeBoard === 'video' ? t('视频玩法', 'Video Ideas') : t('发现灵感', 'Inspiration')

  const findReferenceByKind = (kind: ReferenceItem['kind']) => references.find((item) => item.kind === kind) || null

  const renderInlineReferenceSlot = (kind: ReferenceItem['kind'], label: string, accept: string) => {
    const item = findReferenceByKind(kind)

    return (
      <label className="reference-slot compact-slot">
        {item ? (
          <div className="reference-slot-preview">
            {kind === 'video' ? <video src={item.previewUrl} muted /> : kind === 'audio' ? <div className="reference-audio"><Music4 size={18} /></div> : <img src={item.previewUrl} alt={item.name} />}
            <button type="button" onClick={(event) => { event.preventDefault(); void removeReference(item.id) }}>
              <X size={14} />
            </button>
          </div>
        ) : (
          <div className="reference-slot-empty">
            <Plus size={16} />
            <span>{label}</span>
          </div>
        )}
        <input type="file" accept={accept} hidden onChange={(event) => void handleReferenceUpload(event)} />
      </label>
    )
  }

  const renderReferenceUploader = (compact = false) => {
    if (createMode === 'video') {
      if (referenceMode === 'frames') {
        return (
          <div className={`reference-upload-grid frame-upload-grid ${compact ? 'compact' : ''}`}>
            <label className="reference-slot compact-slot">
              {startFrame ? (
                <div className="reference-slot-preview">
                  <img src={startFrame.previewUrl} alt={startFrame.name} />
                  <button type="button" onClick={(event) => { event.preventDefault(); void removeFrameReference('start') }}>
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="reference-slot-empty">
                  <Plus size={16} />
                  <span>涓婁紶棣栧抚</span>
                </div>
              )}
              <input type="file" accept="image/*" hidden onChange={(event) => void handleReferenceUpload(event, 'start')} />
            </label>

            <label className="reference-slot compact-slot">
              {endFrame ? (
                <div className="reference-slot-preview">
                  <img src={endFrame.previewUrl} alt={endFrame.name} />
                  <button type="button" onClick={(event) => { event.preventDefault(); void removeFrameReference('end') }}>
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="reference-slot-empty">
                  <Plus size={16} />
                  <span>涓婁紶灏惧抚</span>
                </div>
              )}
              <input type="file" accept="image/*" hidden onChange={(event) => void handleReferenceUpload(event, 'end')} />
            </label>
          </div>
        )
      }

      return (
        <div className={`reference-upload-grid ${compact ? 'compact' : ''}`}>
          <div className="reference-square-grid">
            {renderInlineReferenceSlot('image', t('图片', 'Image'), 'image/*')}
            {renderInlineReferenceSlot('video', t('视频', 'Video'), 'video/*')}
            {renderInlineReferenceSlot('audio', t('音频', 'Audio'), 'audio/*')}
          </div>
        </div>
      )
    }

    return (
      <div className={`composer-extra ${compact ? 'compact' : ''}`}>
        {createMode === 'human' ? (
          <textarea
            value={motionPrompt}
            onChange={(event) => setMotionPrompt(event.target.value)}
            placeholder="Action direction, for example: smile at camera, wave, or energetically introduce a new product."
          />
        ) : null}
        <div className="reference-square-grid">
          {renderInlineReferenceSlot('image', t('图片', 'Image'), 'image/*')}
          <button className="reference-slot compact-slot asset-square-button" onClick={() => setAssetPickerOpen(true)}>
            <div className="reference-slot-empty">
              <FolderOpen size={16} />
              <span>{t('资产', 'Assets')}</span>
            </div>
          </button>
        </div>
      </div>
    )
  }

  const renderModeComposerTabs = () => (
    <div className="composer-mode-tabs">
      {[
        { id: 'image' as const, label: t('图片生成', 'Image Generation'), icon: <ImageIcon size={16} /> },
        { id: 'video' as const, label: t('视频生成', 'Video Generation'), icon: <Video size={16} /> },
        { id: 'human' as const, label: t('数字人', 'Digital Human'), icon: <Bot size={16} /> },
      ].map((mode) => (
        <button key={mode.id} className={createMode === mode.id ? 'selected' : ''} onClick={() => openFreshCreate(mode.id)}>
          {mode.icon}
          <span>{mode.label}</span>
        </button>
      ))}
    </div>
  )

  const renderSettingsPicker = () => {
    const qualityDisplay = createMode === 'human' ? humanResolution : formatOptionLabel(quality)
    const settingsLabel = createMode === 'video' ? `${ratio} ${quality}` : `${ratio} ${qualityDisplay}`
    const qualityLabel = createMode === 'video' ? t('选择分辨率', 'Select resolution') : createMode === 'human' ? t('选择分辨率', 'Select resolution') : t('选择清晰度', 'Select clarity')
    const qualityValues = createMode === 'image' ? imageQualityOptions : createMode === 'video' ? videoQualityOptions : humanResolutionOptions
    const currentQuality = createMode === 'human' ? humanResolution : quality

    return (
      <div className="picker settings-picker">
        <button className="picker-trigger settings-trigger" onClick={() => setOpenPicker((current) => (current === 'settings' ? null : 'settings'))}>
          <strong>{settingsLabel}</strong>
          <ChevronDown size={15} />
        </button>
        {openPicker === 'settings' ? (
          <div className="picker-menu settings-menu">
            <div className="settings-group">
              <span>{t('选择比例', 'Select ratio')}</span>
              <div className="settings-options">
                {ratioOptions.map((option) => (
                  <button key={option} className={ratio === option ? 'selected' : ''} onClick={() => setRatio(option)}>
                    {option}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-group">
              <span>{qualityLabel}</span>
              <div className="settings-options compact">
                {qualityValues.map((option) => (
                  <button
                    key={option}
                    className={currentQuality === option ? 'selected' : ''}
                    onClick={() => {
                      if (createMode === 'human') setHumanResolution(option)
                      else setQuality(option)
                    }}
                  >
                    {createMode === 'image' ? formatOptionLabel(option) : option}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  const renderCreatePickers = () => (
    <div className="create-control-stack">
      <div className="picker-row create-picker-row">
        <Picker
          label={t('模型', 'Model')}
          value={activeModel}
          open={openPicker === 'model'}
          onToggle={() => setOpenPicker((current) => (current === 'model' ? null : 'model'))}
          options={createMode === 'image' ? imageModels : createMode === 'video' ? videoModels : humanModels}
          onSelect={(value) => {
            if (createMode === 'image') setImageModel(value)
            if (createMode === 'video') setVideoModel(value)
            if (createMode === 'human') setHumanModel(value)
            setOpenPicker(null)
          }}
        />
        {createMode === 'video' ? (
          <Picker
            label={t('参考方式', 'Reference')}
            value={referenceMode === 'frames' ? t('首尾帧', 'First/last frames') : t('全能参考', 'Omni reference')}
            open={openPicker === 'reference-mode'}
            onToggle={() => setOpenPicker((current) => (current === 'reference-mode' ? null : 'reference-mode'))}
            options={videoReferenceModes.map((mode) => mode.label)}
            onSelect={(value) => {
              setReferenceMode(value === t('首尾帧', 'First/last frames') ? 'frames' : 'omni')
              setOpenPicker(null)
            }}
          />
        ) : null}
        {renderSettingsPicker()}
        {createMode !== 'image' ? (
          <Picker
            label={t('时长', 'Duration')}
            value={videoDuration}
            open={openPicker === 'duration'}
            onToggle={() => setOpenPicker((current) => (current === 'duration' ? null : 'duration'))}
            options={durationOptions}
            formatOption={formatOptionLabel}
            onSelect={(value) => {
              setVideoDuration(value)
              setOpenPicker(null)
            }}
          />
        ) : null}
        {createMode === 'video' ? (
          <Picker
            label={t('声音', 'Audio')}
            value={soundMode}
            open={openPicker === 'sound'}
            onToggle={() => setOpenPicker((current) => (current === 'sound' ? null : 'sound'))}
            options={soundModeOptions}
            formatOption={formatOptionLabel}
            onSelect={(value) => {
              setSoundMode(value)
              setOpenPicker(null)
            }}
          />
        ) : null}
        <button className={`generate-button inline-generate ${prompt.trim() ? 'active' : ''}`} onClick={() => void submitGeneration()}>
          {isGenerating ? t('生成中...', 'Generating...') : sessionOpen ? t('发送', 'Send') : t('开始生成', 'Start')}
        </button>
      </div>
    </div>
  )

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand-row" onClick={() => setPage('home')}>
          <span className="brand-mark">
            <Sparkles size={18} />
          </span>
          <span>
            <strong>{uiText.brand}</strong>
            <small>{t('创意工作系统', 'Creative operating system')}</small>
          </span>
        </button>

        <nav className="side-nav">
          <button className={page === 'home' ? 'active' : ''} onClick={() => setPage('home')}>
            <LayoutDashboard size={18} />
            {t('首页', 'Home')}
          </button>

          <div className="nav-group">
            <button className={page === 'create' ? 'active' : ''} onClick={() => setPage('create')}>
              <Sparkles size={18} />
              {t('创作', 'Create')}
            </button>
            <div className="side-subnav">
              <button className={page === 'create' && createMode === 'image' ? 'active' : ''} onClick={() => openFreshCreate('image')}>
                {t('图片生成', 'Image Generation')}
              </button>
              <button className={page === 'create' && createMode === 'video' ? 'active' : ''} onClick={() => openFreshCreate('video')}>
                {t('视频生成', 'Video Generation')}
              </button>
              <button className={page === 'create' && createMode === 'human' ? 'active' : ''} onClick={() => openFreshCreate('human')}>
                {t('数字人', 'Digital Human')}
              </button>
            </div>
          </div>

          <button className={page === 'tools' ? 'active' : ''} onClick={() => setPage('tools')}>
            <Wand2 size={18} />
            {t('AI 图像应用工具箱', 'AI Image Toolbox')}
          </button>
          <button className={page === 'assets' ? 'active' : ''} onClick={() => setPage('assets')}>
            <FolderOpen size={18} />
            {t('资产', 'Assets')}
          </button>
          <button className={page === 'profile' ? 'active' : ''} onClick={() => setPage('profile')}>
            <UserCircle2 size={18} />
            {t('个人中心', 'Profile')}
          </button>
          <button className={page === 'team' ? 'active' : ''} onClick={() => setPage('team')}>
            <Users size={18} />
            {t('团队空间', 'Team Space')}
          </button>
        </nav>

        <div className="sidebar-footer">
          <div>
            <strong>{currentUser?.credits ?? 0}</strong>
            <span>{t('可用积分', 'Available credits')}</span>
          </div>
          <button onClick={() => setMembershipOpen(true)}>{t('升级会员', 'Upgrade membership')}</button>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <label className="search-box">
            <Search size={16} />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder={t('搜索模型、模板和灵感', 'Search models, templates, and inspiration')}
            />
          </label>

          <div className="topbar-actions">
            <label className="language-select">
              <Globe size={16} />
              <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
                {localeOptions.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <button className="icon-button" onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <div className="menu-wrap" ref={notificationsRef}>
              <button className="icon-button" onClick={() => void handleNotificationOpen()}>
                <Bell size={16} />
                {unreadCount > 0 ? <span className="badge-dot">{unreadCount}</span> : null}
              </button>
              {notificationsOpen ? (
                <div className="menu-panel notifications-panel">
                  <div className="menu-header">
                    <strong>{t('系统消息', 'System Messages')}</strong>
                  </div>
                  {notifications.length ? (
                    notifications.map((item) => {
                      const detail = item.system_notifications?.[0]
                      return (
                        <article key={item.id} className="notice-row">
                          <strong>{detail?.title || t('系统通知', 'System Notice')}</strong>
                          <p>{detail?.message || t('你有一条新的系统消息。', 'You have a new system message.')}</p>
                          <span>{formatTime(item.created_at)}</span>
                        </article>
                      )
                    })
                  ) : (
                    <div className="empty-note">{t('暂时还没有新消息。', 'No new messages yet.')}</div>
                  )}
                </div>
              ) : null}
            </div>

            <div className="menu-wrap account-wrap" ref={accountRef} onMouseEnter={() => setAccountOpen(true)} onMouseLeave={() => setAccountOpen(false)}>
              <button type="button" className="account-trigger" onClick={() => setAccountOpen((current) => !current)}>
                <img src={currentUser?.avatar || demoUser.avatar} alt="avatar" />
                <span>{currentUser?.name || t('未登录', 'Not signed in')}</span>
                <ChevronDown size={15} />
              </button>
              {accountOpen ? (
                <div className="menu-panel account-panel">
                  <div className="account-summary">
                    <img src={currentUser?.avatar || demoUser.avatar} alt="avatar" />
                    <div>
                      <strong>{currentUser?.membership === 'Pro' ? t('会员账号', 'Member account') : t('标准账号', 'Standard account')}</strong>
                      <span>{currentUser?.credits ?? 0} {t('积分余额', 'credits')}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setMembershipOpen(true)
                      setAccountOpen(false)
                    }}
                  >
                    <CreditCard size={15} />
                    {t('充值 / 开通会员', 'Top up / Membership')}
                  </button>
                  <button
                    onClick={() => {
                      setSettingsOpen(true)
                      setAccountOpen(false)
                    }}
                  >
                    <Settings size={15} />
                    {t('账号设置', 'Account Settings')}
                  </button>
                  <button
                    onClick={() => {
                      setPage('profile')
                      setAccountOpen(false)
                    }}
                  >
                    <UserCircle2 size={15} />
                    {t('个人中心', 'Profile')}
                  </button>
                  {currentUser ? (
                    <button onClick={() => void handleLogout()}>
                      <LogOut size={15} />
                      {t('退出登录', 'Log out')}
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setLoginOpen(true)
                        setAccountOpen(false)
                      }}
                    >
                      <UserCircle2 size={15} />
                      {t('登录 / 注册', 'Log in / Sign up')}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {statusMessage ? <div className="status-banner">{statusMessage}</div> : null}

        {page === 'home' ? (
          <section className="page-content home-page">
            <div className="hero-carousel">
              <div className="hero-track">
                {visibleHeroSlides.map((slide) => (
                  <article key={`${slide.id}-${slideIndex}`} className="hero-slide">
                    <img src={slide.image} alt={slide.title} />
                    <div className="hero-copy">
                      <span>{t('全球创意营销', 'Global creative marketing')}</span>
                      <h1>{slide.title}</h1>
                      <p>{slide.note}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <section className="quick-model-section">
              <div className="section-row">
                <h2>{t('一键选择模型', 'Pick a Model')}</h2>
              </div>
              <div className="quick-model-carousel">
                {canScrollModelLeft ? (
                  <button className="icon-button rail-arrow" onClick={() => scrollModelRail('left')}>
                    <ChevronLeft size={16} />
                  </button>
                ) : null}
                <div className="model-rail" ref={modelRailRef}>
                  {modelBadges.map((badge) => (
                    <button
                      key={badge.id}
                      className={`model-chip ${homeSelectedModelId === badge.id ? 'selected' : ''}`}
                      style={{ ['--chip-color' as string]: badge.color }}
                      onClick={() => {
                        if (imageModels.includes(badge.id)) {
                          setImageModel(badge.id)
                          setCreateMode('image')
                        } else {
                          setVideoModel(badge.id === 'SeeDance 2.0' ? 'SeeDance 2.0 Pro' : badge.id)
                          setCreateMode('video')
                        }
                        setPage('create')
                      }}
                    >
                      <span className="model-initials">
                        <img src={badge.logoUrl} alt={badge.id} />
                      </span>
                      <span className="model-chip-copy">
                        <strong>{badge.id}</strong>
                        <small>{badge.vendor}</small>
                      </span>
                      <span className="model-chip-use">{t('使用', 'Use')}</span>
                    </button>
                  ))}
                </div>
                <button
                  className="icon-button rail-arrow"
                  style={{ visibility: canScrollModelRight ? 'visible' : 'hidden' }}
                  aria-hidden={!canScrollModelRight}
                  tabIndex={canScrollModelRight ? 0 : -1}
                  onClick={() => scrollModelRail('right')}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </section>

            <section className="home-board-tabs">
              {homeBoardTabs.map((tab) => (
                <button
                  key={tab.id}
                  className={homeBoard === tab.id ? 'selected' : ''}
                  onClick={() => {
                    setHomeBoard(tab.id as HomeBoard)
                    setHomeCategory('All')
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </section>

            <section className="category-switcher">
              {categoryTabs.map((tab) => (
                <button key={tab.id} className={homeCategory === tab.id ? 'selected' : ''} onClick={() => setHomeCategory(tab.id)}>
                  {tab.label}
                </button>
              ))}
            </section>

            <section className="section-row">
              <h2>{boardTitle}</h2>
            </section>

            <section className="feed-grid">
              {filteredFeed.map((item) => (
                <article key={item.id} className="feed-card">
                  <div className="feed-cover">
                    <img src={item.coverUrl} alt={item.title} />
                    <span className="feed-badge">{item.model}</span>
                    <button
                      className="feed-overlay-action"
                      onClick={() => handleUseTemplate(item)}
                    >
                      {t('使用模板', 'Use Template')}
                    </button>
                  </div>
                  <div className="feed-meta">
                    <p>{item.subtitle}</p>
                  </div>
                </article>
              ))}
            </section>
          </section>
        ) : null}

        {page === 'create' ? (
          <section className="page-content">
            <div className="create-workspace">
              <div className="create-main-column" ref={pickerRef}>
                {!sessionOpen ? (
                  <div className="create-landing">
                    <div className="create-header stacked-header">
                      <div>
                        <span className="eyebrow">{t('创意工作台', 'Creative workspace')}</span>
                        <h1>{createMode === 'image' ? t('图片生成', 'Image generation') : createMode === 'video' ? t('视频生成', 'Video generation') : t('数字人', 'Digital human')}</h1>
                      </div>
                    </div>

                    <div className="composer-shell create-composer-shell">
                      {renderModeComposerTabs()}
                      <textarea
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        placeholder={
                          createMode === 'image'
                            ? t('描述你想生成的图片内容、风格、镜头、材质或广告感觉。', 'Describe the image, style, shot, material, or ad feeling you want to create.')
                            : createMode === 'video'
                              ? t('描述视频场景、主体、镜头运动、节奏和参考风格。', 'Describe the video scene, subject, camera movement, rhythm, and reference style.')
                              : t('输入数字人要说的话。', 'Enter what the digital human should say.')
                        }
                      />
                      {renderReferenceUploader()}
                      {renderCreatePickers()}
                    </div>
                  </div>
                ) : (
                  <div className="workspace-session">
                    <div className="session-header stacked-header">
                      <div>
                        <span className="eyebrow">{t('对话创作', 'Conversation')}</span>
                        <h1>{createMode === 'image' ? t('图片创作', 'Image creation') : createMode === 'video' ? t('视频创作', 'Video creation') : t('数字人创作', 'Digital human creation')}</h1>
                      </div>
                    </div>

                    <div className="conversation-stream">
                      {conversation.map((item) => (
                        <article key={item.id} className={`message ${item.role}`}>
                          <div className="message-head">
                            <strong>{item.role === 'user' ? t('你', 'You') : 'Creator AI'}</strong>
                            <span>{formatTime(item.createdAt)}</span>
                          </div>
                          <p>{item.text}</p>
                          {item.assetUrl ? (
                            <div className="message-media">
                              <img src={item.assetUrl} alt="generated result" />
                              <div className="message-actions">
                                <button onClick={() => void submitGeneration({ prompt: item.text, mode: item.mode || createMode })}>{t('重新生成', 'Regenerate')}</button>
                                <button
                                  onClick={() => {
                                    setPrompt(item.text)
                                    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
                                  }}
                                >
                                  {t('重新编辑', 'Edit Again')}
                                </button>
                                <button onClick={() => openPublishModal(item.id)}>{t('分享', 'Share')}</button>
                              </div>
                            </div>
                          ) : null}
                        </article>
                      ))}
                    </div>

                    <div className="sticky-composer create-inline-composer">
                      {renderModeComposerTabs()}
                      <textarea
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        placeholder={t('继续告诉我哪里要改，或者直接补充新的需求。', 'Keep telling me what to change, or add a new request.')}
                      />
                      {renderReferenceUploader(true)}
                      {renderCreatePickers()}
                    </div>
                  </div>
                )}
              </div>

              <aside className="create-sidebar">
                <div className="create-sidebar-panel">
                  <div className="section-row">
                    <h2>{t('最近生成', 'Recent generations')}</h2>
                    <div className="row-actions">
                      <button className="secondary-button" onClick={() => openFreshCreate(createMode)}>
                        {t('新建', 'New')}
                      </button>
                    </div>
                  </div>
                  <div className="recent-project-list">
                    {recentProjectItems.length ? (
                      recentProjectItems.map((asset) => (
                        <div key={asset.id} className="recent-project-card">
                          <button className="recent-project-open" onClick={() => openAssetConversation(asset)}>
                            <img src={asset.url} alt={asset.title} />
                            <div className="recent-project-copy">
                              <strong>{asset.title}</strong>
                              <span>{asset.model}</span>
                              <small>{asset.ratio}</small>
                            </div>
                          </button>
                          <button
                            className="recent-project-delete"
                            onClick={() => void deleteAsset(asset.id)}
                            title={t('删除这条记录', 'Delete this record')}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="empty-note">{t('你最近生成的图片、视频和数字人会显示在这里。', 'Your recent images, videos, and digital humans will appear here.')}</div>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </section>
        ) : null}

        {page === 'tools' ? (
          <section className="page-content tool-page">
            <div className="tool-layout">
              <aside className="tool-nav">
                {toolOptionsLocalized.map((tool) => (
                  <button key={tool.id} className={selectedTool === tool.id ? 'selected' : ''} onClick={() => setSelectedTool(tool.id)}>
                    <strong>{tool.title}</strong>
                    <span>{tool.note}</span>
                  </button>
                ))}
              </aside>

              <div className="tool-workspace">
                <div className="tool-editor-grid">
                  <div className="tool-source-panel">
                    <button className="tool-stage tool-stage-button" onClick={() => setAssetPickerOpen(true)}>
                      {toolAsset ? (
                        <div className="tool-stage-filled">
                          <img src={toolAsset.previewUrl} alt={toolAsset.name} />
                          <div className="tool-stage-copy">
                            <strong>{toolAsset.name}</strong>
                            <span>{t('点击替换这张素材，或从资产中重新导入。', 'Click to replace this source, or import another asset')}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="tool-stage-empty">
                          <Upload size={20} />
                          <strong>{t('上传图片', 'Upload image')}</strong>
                          <span>{t('支持本地上传，也可以从资产中选择素材', 'Upload locally or import an asset')}</span>
                        </div>
                      )}
                    </button>

                    <div className="tool-source-actions">
                      <button className="secondary-button" onClick={() => setAssetPickerOpen(true)}>
                        {t('从资产导入', 'Import from assets')}
                      </button>
                      <label className="secondary-button">
                        {t('本地上传', 'Upload local')}
                        <input
                          type="file"
                          hidden
                          accept="image/*"
                          onChange={async (event) => {
                            const file = event.target.files?.[0]
                            if (!file) return
                            await handleToolAssetUpload(file)
                            event.target.value = ''
                          }}
                        />
                      </label>
                      {toolAsset ? (
                        <button
                          className="secondary-button"
                          onClick={() => {
                            setToolAsset(null)
                            setToolOutputUrl('')
                          }}
                        >
                          {t('清空素材', 'Clear source')}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="tool-controls tool-control-card">
                    <div className="tool-input-header">
                      <strong>{t('操作说明', 'Instructions')}</strong>
                      <span>{t('描述你希望 AI 如何处理这张图片', 'Describe how you want AI to process this image')}</span>
                    </div>
                    <textarea
                      value={toolPrompt}
                      onChange={(event) => setToolPrompt(event.target.value)}
                      placeholder={t('例如：去掉右上角水印，保留产品边缘，或把背景换成纯白并提升清晰度。', 'For example: remove the watermark in the top right, keep the product edge clean, or switch the background to pure white and increase clarity.')}
                    />
                    <div className="tool-actions">
                      {toolOutputUrl ? (
                        <button
                          className="secondary-button"
                          onClick={() => downloadUrlToLocal(toolOutputUrl, `tool-result-${Date.now()}.png`)}
                        >
                          {t('下载到本地', 'Download')}
                        </button>
                      ) : null}
                      <button className="generate-button active" onClick={() => void handleToolRun()}>
                        {toolBusy ? t('处理中...', 'Processing...') : t('开始处理', 'Start')}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="tool-result-shell">
                  <div className="section-row">
                    <h2>{t('处理结果', 'Result')}</h2>
                    {toolOutputUrl ? (
                      <button className="secondary-button" onClick={() => downloadUrlToLocal(toolOutputUrl, `tool-result-${Date.now()}.png`)}>
                        {t('下载到本地', 'Download')}
                      </button>
                    ) : null}
                  </div>
                  <div className="tool-result">
                    {toolOutputUrl ? <img src={toolOutputUrl} alt="tool output" /> : <span>{t('处理完成后的图片会显示在这里', 'The processed image will appear here')}</span>}
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {page === 'assets' ? (
          <section className="page-content">
            <div className="section-row">
              <h1>{t('资产', 'Assets')}</h1>
            </div>

            <div className="asset-type-switcher">
              {[
                { id: 'image' as const, label: t('图片', 'Image') },
                { id: 'video' as const, label: t('视频', 'Video') },
                { id: 'human' as const, label: t('数字人', 'Digital Human') },
              ].map((tab) => (
                <button key={tab.id} className={assetFilter === tab.id ? 'selected' : ''} onClick={() => setAssetFilter(tab.id)}>
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="asset-masonry">
              {filteredAssets.map((asset) => (
                <article key={asset.id} className="asset-card">
                  <div className="asset-card-media">
                    <img src={asset.url} alt={asset.title} />
                    <div className="asset-card-overlay">
                      <div className="asset-overlay-top">
                        <span className="asset-type-badge">{asset.mode === 'image' ? t('图片', 'Image') : asset.mode === 'video' ? t('视频', 'Video') : t('数字人', 'Digital Human')}</span>
                        <div className="asset-overlay-actions">
                          <button className={asset.favorite ? 'active' : ''} onClick={() => toggleFavoriteAsset(asset.id)} title={t('收藏', 'Favorite')}>
                            <Heart size={14} />
                          </button>
                          <button onClick={() => downloadAssetToLocal(asset)} title={t('下载到本地', 'Download to local')}>
                            <Download size={14} />
                          </button>
                          <button onClick={() => openPublishModal(asset.id)} title={t('分享到首页', 'Share to homepage')}>
                            <Share2 size={14} />
                          </button>
                          <button onClick={() => void deleteAsset(asset.id)} title={t('删除', 'Delete')}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="asset-overlay-bottom">
                        <button onClick={() => reopenAssetInCreate(asset)}>
                          <Wand2 size={14} />
                          {t('继续编辑', 'Continue editing')}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="asset-card-meta">
                    <strong>{asset.title}</strong>
                    <span>{asset.model}</span>
                  </div>
                </article>
              ))}
            </div>
            {!filteredAssets.length ? <div className="empty-note">{t('这个分类下还没有内容，先去创作一些吧。', 'There is no content in this category yet. Create something first.')}</div> : null}
          </section>
        ) : null}

        {page === 'profile' ? (
          <section className="page-content">
            <div className="profile-header">
              <img src={profileDraft.avatar} alt={profileDraft.name} />
              <div>
                <h1>{profileDraft.name}</h1>
                <p>{profileDraft.bio}</p>
                <div className="profile-socials">
                  {profileDraft.socials.map((item) => (
                    <a key={item.label} href={item.url} target="_blank" rel="noreferrer">
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="profile-stats">
              <div>
                <strong>{activeProfileStats.followers}</strong>
                <span>{t('粉丝', 'Followers')}</span>
              </div>
              <div>
                <strong>{activeProfileStats.following}</strong>
                <span>{t('关注', 'Following')}</span>
              </div>
              <div>
                <strong>{activeProfileStats.uses}</strong>
                <span>{t('作品被使用', 'Works used')}</span>
              </div>
              <div>
                <strong>{activeProfileStats.likes}</strong>
                <span>{t('获赞次数', 'Likes')}</span>
              </div>
            </div>

            <div className="category-switcher compact">
              {[
                { id: 'All', label: t('全部', 'All') },
                { id: 'Image', label: t('图片', 'Image') },
                { id: 'Video', label: t('视频', 'Video') },
                { id: 'Digital Human', label: t('数字人', 'Digital Human') },
              ].map((item) => (
                <button key={item.id} className={profileFilter === item.id ? 'selected' : ''} onClick={() => setProfileFilter(item.id as typeof profileFilter)}>
                  {item.label}
                </button>
              ))}
            </div>

            <div className="asset-masonry profile">
              {profileAssets.map((asset) => (
                <article key={asset.id} className="asset-card">
                  <img src={asset.url} alt={asset.title} />
                  <div className="asset-card-meta">
                    <strong>{asset.title}</strong>
                    <span>{asset.model}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {page === 'team' ? (
          <section className="page-content">
            <div className="section-row">
              <h1>{t('团队空间', 'Team Space')}</h1>
              <button className="generate-button active small" onClick={() => setCreateTeamOpen(true)}>
                <Plus size={15} />
                {t('创建团队', 'Create Team')}
              </button>
            </div>

            <div className="team-layout">
              <aside className="team-list">
                {teams.map((team) => (
                  <button key={team.id} className={activeTeamId === team.id ? 'selected' : ''} onClick={() => setActiveTeamId(team.id)}>
                    <strong>{team.name}</strong>
                    <span>{team.members} {t('名成员', 'members')}</span>
                  </button>
                ))}
              </aside>

              <div className="team-main">
                <div className="team-hero">
                  <div>
                    <h2>{selectedTeam.name}</h2>
                    <p>{t('团队成员生成的图片、视频和可复用资产都会统一管理在这里。', 'Images, videos, and reusable assets created by team members will be managed here together.')}</p>
                  </div>
                  <div className="row-actions">
                    <button className="secondary-button" onClick={() => setTeamInviteOpen((current) => !current)}>
                      {t('邀请成员', 'Invite members')}
                    </button>
                    <button className="secondary-button" onClick={() => addStatus(t('团队邀请链接已复制', 'Team invite link copied'))}>
                      {t('复制链接', 'Copy link')}
                    </button>
                    <button className="secondary-button danger-action" onClick={() => dissolveTeam(selectedTeam.id)}>
                      {t('解散团队', 'Dissolve team')}
                    </button>
                  </div>
                </div>

                {teamInviteOpen ? (
                  <div className="invite-dropdown">
                    <strong>{t('邀请成员', 'Invite members')}</strong>
                    <code>{selectedTeam.inviteLink}</code>
                    <span>{t('成员通过邀请链接申请加入，审核通过后进入团队。', 'Members join through your invite link after approval.')}</span>
                  </div>
                ) : null}

                <div className="team-stats">
                  <div>
                    <strong>{selectedTeam.creditsPool}</strong>
                    <span>{t('积分池', 'Credit pool')}</span>
                  </div>
                  <div>
                    <strong>{selectedTeam.creditsLeft}</strong>
                    <span>{t('剩余积分', 'Credits left')}</span>
                  </div>
                  <div>
                    <strong>{selectedTeam.usedCredits}</strong>
                    <span>{t('已用积分', 'Used credits')}</span>
                  </div>
                  <div>
                    <strong>{selectedTeam.videoSecondsPool}</strong>
                    <span>{t('视频秒数池', 'Video seconds pool')}</span>
                  </div>
                  <div>
                    <strong>{selectedTeam.videoSecondsLeft}</strong>
                    <span>{t('剩余视频秒数', 'Video seconds left')}</span>
                  </div>
                  <div>
                    <strong>{selectedTeam.members}</strong>
                    <span>{t('成员数量', 'Members')}</span>
                  </div>
                </div>

                <div className="asset-masonry compact-assets">
                  {allAssets.slice(0, 8).map((asset) => (
                    <article key={asset.id} className="asset-card">
                      <img src={asset.url} alt={asset.title} />
                      <div className="asset-card-meta">
                        <strong>{asset.title}</strong>
                        <div className="asset-card-actions">
                          <button
                            onClick={() => {
                              setPage('create')
                              setSessionOpen(true)
                              setCreateMode(asset.mode)
                              setPrompt(asset.prompt)
                            }}
                          >
                            {t('继续编辑', 'Continue editing')}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

      </main>

      {membershipOpen ? (
        <div className="modal-backdrop" onClick={() => setMembershipOpen(false)}>
          <div className="modal-card membership-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{t('会员中心', 'Membership')}</h3>
                <p>{currentUser?.credits ?? 0} {t('积分余额', 'credits')}</p>
              </div>
              <button className="icon-button" onClick={() => setMembershipOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="pricing-switch">
              <button className={pricingAudience === 'personal' ? 'selected' : ''} onClick={() => setPricingAudience('personal')}>
                {t('个人会员', 'Personal')}
              </button>
              <button className={pricingAudience === 'team' ? 'selected' : ''} onClick={() => setPricingAudience('team')}>
                {t('团队会员', 'Team')}
              </button>
            </div>

            <div className="pricing-periods">
              {[
                { id: 'single', label: t('单月购买', 'Single month') },
                { id: 'monthly', label: t('按月', 'Monthly') },
                { id: 'quarterly', label: t('季度', 'Quarterly') },
                { id: 'yearly', label: t('包年', 'Yearly') },
              ].map((period) => (
                <button key={period.id} className={billingPeriod === period.id ? 'selected' : ''} onClick={() => setBillingPeriod(period.id as typeof billingPeriod)}>
                  {period.label}
                </button>
              ))}
            </div>

            <div className="pricing-grid">
              {paypalPlans
                .filter((plan) => plan.audience === pricingAudience)
                .map((plan) => (
                  <article key={plan.code} className={`pricing-card ${selectedPlanCode === plan.code ? 'selected' : ''}`}>
                    <div>
                      <h3>{plan.name}</h3>
                      <strong>{plan.price}</strong>
                    </div>
                    <p>{plan.credits} {t('积分', 'credits')}</p>
                    {plan.seats ? <span>{plan.seats} {t('席位', 'seats')}</span> : <span>{t('适合个人创作者', 'Best for solo creators')}</span>}
                    <button className="generate-button active small" onClick={() => setSelectedPlanCode(plan.code)}>
                      {t('选择套餐', 'Choose plan')}
                    </button>
                  </article>
                ))}
            </div>

            <div className="checkout-panel">
              <div>
                <h2>{selectedPlan.name}</h2>
                <p>
                  {selectedPlan.price} 路 {selectedPlan.credits} {t('积分', 'credits')} 路 {billingPeriodLabel}
                </p>
              </div>
              <button className="generate-button active">{paypalClientId ? t('进入 PayPal 支付', 'Continue to PayPal') : t('等待接入 PayPal', 'Waiting for PayPal')}</button>
            </div>
          </div>
        </div>
      ) : null}

      <div className={`floating-dock ${floatingComposerOpen ? 'open' : ''}`}>
        <div className="dock-header">
          <div className="dock-mode-tabs">
            <button className={createMode === 'image' ? 'selected' : ''} onClick={() => setCreateMode('image')}>
              {t('图片', 'Image')}
            </button>
            <button className={createMode === 'video' ? 'selected' : ''} onClick={() => setCreateMode('video')}>
              {t('视频', 'Video')}
            </button>
            <button className={createMode === 'human' ? 'selected' : ''} onClick={() => setCreateMode('human')}>
              {t('数字人', 'Digital Human')}
            </button>
          </div>
          <button className="icon-button close-only" onClick={() => setFloatingComposerOpen(false)}>
            <X size={16} />
          </button>
        </div>

        {templateItem ? (
          <div className="dock-template-preview">
            <img src={templateItem.coverUrl} alt={templateItem.title} />
            <div>
              <strong>{templateItem.title}</strong>
              <span>{templateItem.model}</span>
            </div>
          </div>
        ) : null}

        <div className="dock-body">
          <textarea value={templatePrompt} onChange={(event) => setTemplatePrompt(event.target.value)} placeholder={t('描述你想象的内容', 'Describe what you want to create')} />
          <div className="dock-actions">
            <label className="upload-chip">
              <Upload size={15} />
              {t('参考素材', 'Reference')}
              <input type="file" accept="image/*,video/*,audio/*" multiple hidden onChange={handleReferenceUpload} />
            </label>
            <button className="upload-chip" onClick={() => setAssetPickerOpen(true)}>
              <FolderOpen size={15} />
              {t('资产', 'Assets')}
            </button>
            <button
              className="generate-button active small"
              onClick={() => {
                const mode = templateItem?.mode || createMode
                const model = templateItem?.model || activeModel
                void submitGeneration({
                  prompt: templateItem ? `${templateItem.prompt}\n${templatePrompt}`.trim() : templatePrompt,
                  mode,
                  model,
                  ratio: templateItem?.ratio || ratio,
                })
              }}
            >
              {t('发送', 'Send')}
            </button>
          </div>
        </div>
      </div>

      {!floatingComposerOpen ? (
        <button className="floating-launcher" onClick={() => setFloatingComposerOpen(true)}>
          {t('描述你想象的内容', 'Describe what you want to create')}
        </button>
      ) : null}

      {settingsOpen ? (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('账号设置', 'Account Settings')}</h3>
              <button className="icon-button" onClick={() => setSettingsOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="form-grid">
              <div className="full profile-avatar-field">
                <span>{t('头像', 'Avatar')}</span>
                <label className="profile-avatar-upload">
                  <img src={profileDraft.avatar} alt={profileDraft.name || 'avatar'} />
                  <div className="profile-avatar-copy">
                    <strong>{t('上传头像', 'Upload avatar')}</strong>
                    <small>{t('支持 JPG、PNG、WebP', 'Supports JPG, PNG, WebP')}</small>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (event) => {
                      const file = event.target.files?.[0]
                      if (!file) return
                      const dataUrl = await readFileAsDataUrl(file)
                      setProfileDraft((current) => ({ ...current, avatar: dataUrl }))
                      event.target.value = ''
                    }}
                  />
                </label>
              </div>
              <label>
                {t('名称', 'Name')}
                <input value={profileDraft.name} onChange={(event) => setProfileDraft((current) => ({ ...current, name: event.target.value }))} />
              </label>
              <label className="full">
                {t('简介', 'Bio')}
                <textarea value={profileDraft.bio} onChange={(event) => setProfileDraft((current) => ({ ...current, bio: event.target.value }))} />
              </label>
              <div className="full social-link-editor">
                <div className="section-row social-link-header">
                  <strong>{t('社交和网站链接', 'Social and website links')}</strong>
                  <div className="row-actions social-link-actions">
                    <button type="button" className="secondary-button" onClick={() => addProfileSocial('Instagram')}>
                      {t('添加 Instagram', 'Add Instagram')}
                    </button>
                    <button type="button" className="secondary-button" onClick={() => addProfileSocial('WhatsApp')}>
                      {t('添加 WhatsApp', 'Add WhatsApp')}
                    </button>
                    <button type="button" className="secondary-button" onClick={() => addProfileSocial('Website')}>
                      {t('添加网站', 'Add Website')}
                    </button>
                  </div>
                </div>
                <div className="social-link-list">
                  {profileDraft.socials.map((item, index) => (
                    <div key={item.label + '-' + index} className="social-link-row">
                      <input
                        value={item.label}
                        placeholder={t('平台名称', 'Platform name')}
                        onChange={(event) => updateProfileSocial(index, 'label', event.target.value)}
                      />
                      <input
                        value={item.url}
                        placeholder="https://"
                        onChange={(event) => updateProfileSocial(index, 'url', event.target.value)}
                      />
                      <button type="button" className="icon-button" onClick={() => removeProfileSocial(index)} aria-label={t('删除链接', 'Delete link')}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" className="secondary-button social-link-add" onClick={() => addProfileSocial()}>
                  <Plus size={15} />
                  {t('手动添加一条链接', 'Add custom link')}
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button className="generate-button active small" onClick={saveProfileSettings}>
                {t('保存', 'Save')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {loginOpen ? (
        <div className="modal-backdrop" onClick={() => setLoginOpen(false)}>
          <div className="modal-card auth-card" onClick={(event) => event.stopPropagation()}>
            <div className="auth-brand">
              <Bot size={20} />
              <strong>{t('账号访问', 'CreatorGrid Access')}</strong>
            </div>
            <div className="pricing-switch auth-tabs">
              <button
                className={authTab === 'login' ? 'selected' : ''}
                onClick={() => {
                  setAuthTab('login')
                  setAuthError('')
                }}
              >
                {t('登录', 'Log in')}
              </button>
              <button
                className={authTab === 'signup' ? 'selected' : ''}
                onClick={() => {
                  setAuthTab('signup')
                  setAuthError('')
                }}
              >
                {t('注册', 'Sign up')}
              </button>
            </div>
            <div className="form-grid">
              <label className="full">
                {t('邮箱', 'Email')}
                <input value={authForm.email} onChange={(event) => setAuthForm((current) => ({ ...current, email: event.target.value }))} />
              </label>
              <label className="full">
                {t('密码', 'Password')}
                <input
                  type="password"
                  value={authForm.password}
                  onChange={(event) => setAuthForm((current) => ({ ...current, password: event.target.value }))}
                />
              </label>
              {authTab === 'signup' ? (
                <label className="full">
                  {t('确认密码', 'Confirm password')}
                  <input
                    type="password"
                    value={authForm.confirmPassword}
                    onChange={(event) => setAuthForm((current) => ({ ...current, confirmPassword: event.target.value }))}
                  />
                </label>
              ) : null}
            </div>
            {authError ? <div className="error-note">{authError}</div> : null}
            <div className="modal-footer stacked">
              <button className="generate-button active" onClick={() => void handleLogin()}>
                {authLoading ? t('处理中...', 'Processing...') : authTab === 'login' ? t('登录', 'Log in') : t('直接注册', 'Create account')}
              </button>
              <button className="secondary-button" onClick={() => void handleGoogleLogin()}>
                {t('Google 登录', 'Continue with Google')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {publishOpen ? (
        <div className="modal-backdrop" onClick={() => setPublishOpen(false)}>
          <div className="modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('分享作品', 'Share Asset')}</h3>
              <button className="icon-button" onClick={() => setPublishOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="form-grid">
              <label className="full">
                {t('标题', 'Title')}
                <input value={publishDraft.title} onChange={(event) => setPublishDraft((current) => ({ ...current, title: event.target.value }))} />
              </label>
              <label className="full">
                Prompt
                <textarea
                  value={publishDraft.description}
                  readOnly
                />
              </label>
              <label className="full">
                {t('分类', 'Category')}
                <select value={publishDraft.category} onChange={(event) => setPublishDraft((current) => ({ ...current, category: event.target.value }))}>
                  {imageCategoryOptions.slice(1).map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="modal-footer">
              <button className="generate-button active small" onClick={() => void publishAsset()}>
                {t('分享到首页', 'Share to homepage')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {assetPickerOpen ? (
        <div className="modal-backdrop" onClick={() => setAssetPickerOpen(false)}>
          <div className="modal-card asset-picker" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('选择素材', 'Choose Asset')}</h3>
              <button className="icon-button" onClick={() => setAssetPickerOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div className="asset-picker-grid">
              {allAssets.slice(0, 12).map((asset) => (
                <button
                  key={asset.id}
                  className="picker-asset"
                  onClick={() => {
                    const next: ReferenceItem = {
                      id: createId(),
                      name: asset.title,
                      kind: asset.mode === 'video' ? 'video' : 'image',
                      url: asset.url,
                      previewUrl: asset.url,
                    }
                    setToolAsset(next)
                    setToolOutputUrl('')
                    setAssetPickerOpen(false)
                  }}
                >
                  <img src={asset.url} alt={asset.title} />
                  <span>{asset.title}</span>
                </button>
              ))}
            </div>

            <div className="modal-footer">
              <label className="generate-button active small">
                {t('本地上传', 'Upload local')}
                <input
                  type="file"
                  hidden
                  accept="image/*"
                  onChange={async (event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    await handleToolAssetUpload(file)
                    setAssetPickerOpen(false)
                    event.target.value = ''
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      ) : null}

      {createTeamOpen ? (
        <div className="modal-backdrop" onClick={() => setCreateTeamOpen(false)}>
          <div className="modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('创建团队', 'Create Team')}</h3>
              <button className="icon-button" onClick={() => setCreateTeamOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="form-grid">
              <label className="full">
                {t('团队名字', 'Team name')}
                <input value={draftTeamName} onChange={(event) => setDraftTeamName(event.target.value)} placeholder={t('输入团队名称', 'Enter team name')} />
              </label>
            </div>
            <div className="modal-footer">
              <button className="generate-button active small" onClick={createTeam}>
                {t('创建', 'Create')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Picker(props: {
  label: string
  value: string
  options: string[]
  open: boolean
  onToggle: () => void
  onSelect: (value: string) => void
  formatOption?: (value: string) => string
}) {
  return (
    <div className="picker">
      <button className="picker-trigger" onClick={props.onToggle}>
        <span>{props.label}</span>
        <strong>{props.formatOption ? props.formatOption(props.value) : props.value}</strong>
        <ChevronDown size={15} />
      </button>
      {props.open ? (
        <div className="picker-menu">
          {props.options.map((option) => (
            <button key={option} onClick={() => props.onSelect(option)}>
              {props.formatOption ? props.formatOption(option) : option}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function userFromSession(user: {
  id: string
  email?: string
  user_metadata?: { avatar_url?: string; full_name?: string; name?: string }
}): AppUser {
  return {
    id: user.id,
    source: 'supabase',
    name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Creator user',
    email: user.email || '',
    avatar:
      user.user_metadata?.avatar_url ||
      'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=240&q=80',
    membership: 'Pro',
    credits: 1280,
    bio: 'Creative studio member',
    socials: [
      { label: 'Instagram', url: 'https://instagram.com' },
      { label: 'WhatsApp', url: 'https://www.whatsapp.com/' },
    ],
    followers: 142,
    following: 32,
    likes: 540,
    uses: 118,
  }
}

function mapPublishedAssetToFeed(item: PublishedAssetRow): FeedItem {
  return {
    id: item.id,
    title: item.title,
    subtitle: item.prompt || item.description || 'Shared creation',
    mode: item.mode,
    model: item.model_name,
    ratio: item.ratio,
    board: item.mode === 'image' ? 'image' : 'video',
    category: inferCategory(item.prompt, item.mode),
    prompt: item.prompt,
    coverUrl: item.cover_url || item.output_url || 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=80',
    tags: [item.model_name, item.ratio],
    creatorId: demoUser.id,
    creatorName: demoUser.name,
    creatorAvatar: demoUser.avatar,
    likesCount: 0,
    usesCount: 0,
  }
}

function mapTemplateToFeed(item: CreatorTemplateRow): FeedItem {
  return {
    id: item.id,
    title: item.title,
    subtitle: item.description || 'Reusable template',
    mode: 'image',
    model: item.model_name,
    ratio: item.ratio,
    board: 'image',
    category: 'Ecommerce Product',
    prompt: item.prompt,
    coverUrl: item.cover_url || 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=80',
    tags: item.slots || [],
    creatorId: demoUser.id,
    creatorName: demoUser.name,
    creatorAvatar: demoUser.avatar,
    likesCount: 0,
    usesCount: 0,
  }
}

function mapJobToAsset(item: GenerationJobRow): AssetItem {
  return {
    id: item.id,
    title: `${item.mode === 'image' ? 'Image' : item.mode === 'video' ? 'Video' : 'Digital Human'} ${formatTime(item.created_at)}`,
    prompt: item.prompt,
    mode: item.mode,
    model: item.model_name,
    ratio: item.ratio,
    url: item.output_url || item.thumbnail_url || 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=80',
    createdAt: item.created_at,
    source: 'generated',
    category: inferCategory(item.prompt, item.mode),
  }
}

function mapSeedanceAsset(item: SeedanceAssetRow): AssetItem {
  return {
    id: item.id,
    title: item.label,
    prompt: item.label,
    mode: item.asset_type === 'Video' ? 'video' : 'image',
    model: 'SeeDance 2.0',
    ratio: '3:4',
    url: item.preview_url || item.source_url || 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=80',
    createdAt: item.created_at,
    source: 'reference',
    category: 'Reference Asset',
  }
}

function inferCategory(text: string, mode: CreateMode) {
  const source = text.toLowerCase()
  if (mode === 'video') return source.includes('digital') || source.includes('presenter') ? 'Digital Human' : 'Product Ad'
  if (source.includes('anime') || source.includes('game')) return '动漫游戏'
  if (source.includes('fashion') || source.includes('model')) return 'AI 模特'
  if (source.includes('product') || source.includes('ecommerce') || source.includes('???')) return 'Ecommerce Product'
  return 'Design Graphic'
}

function formatTime(value: string) {
  const date = new Date(value)
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export default App
