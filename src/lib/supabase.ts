import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
) as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey)

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabasePublishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null

export const referenceAssetsBucket = 'reference-assets'

export async function uploadReferenceAsset(file: File) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const extension = file.name.split('.').pop() || 'png'
  const safeName = file.name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
  const path = `anonymous/${Date.now()}-${safeName || 'reference'}.${extension}`

  const { error } = await supabase.storage.from(referenceAssetsBucket).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type || 'image/png',
    upsert: false,
  })

  if (error) throw error

  const { data } = supabase.storage.from(referenceAssetsBucket).getPublicUrl(path)
  return {
    path,
    publicUrl: data.publicUrl,
  }
}

export async function removeReferenceAsset(path: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.storage.from(referenceAssetsBucket).remove([path])
  if (error) throw error
}

export type CreatorModelRow = {
  id: string
  title: string
  description: string | null
  asset_type: string
  engine: string
  cover_url: string | null
  tags: string[]
  price_type: string
  status: string
  usage_count: number
  save_count: number
}

export type GenerationJobInsert = {
  user_id: string
  mode: 'image' | 'video' | 'human'
  prompt: string
  model_name: string
  ratio: string
  duration_seconds?: number | null
  motion?: string | null
  camera?: string | null
  provider?: string | null
  provider_job_id?: string | null
  output_url?: string | null
  thumbnail_url?: string | null
  cost_credits: number
}

export type GenerationJobRow = {
  id: string
  user_id: string
  mode: 'image' | 'video' | 'human'
  prompt: string
  model_name: string
  ratio: string
  duration_seconds: number | null
  motion: string | null
  camera: string | null
  status: 'queued' | 'running' | 'complete' | 'failed' | 'cancelled'
  provider: string | null
  provider_job_id: string | null
  output_url: string | null
  thumbnail_url: string | null
  created_at: string
  completed_at: string | null
}

export type PublishedAssetRow = {
  id: string
  owner_id: string | null
  source_job_id: string | null
  title: string
  description: string | null
  mode: 'image' | 'video' | 'human'
  prompt: string
  model_name: string
  ratio: string
  cover_url: string | null
  output_url: string | null
  visibility: 'public' | 'unlisted'
  status: 'published' | 'hidden' | 'removed'
  usage_count: number
  save_count: number
  created_at: string
}

export type PublishedAssetInsert = {
  source_job_id?: string | null
  title: string
  description?: string | null
  mode: 'image' | 'video' | 'human'
  prompt: string
  model_name: string
  ratio: string
  cover_url?: string | null
  output_url?: string | null
}

export type CreatorTemplateRow = {
  id: string
  title: string
  description: string | null
  prompt: string
  model_name: string
  ratio: string
  cover_url: string | null
  slots: string[]
  visibility: 'private' | 'public'
  status: 'draft' | 'pending' | 'approved' | 'rejected'
  usage_count: number
  save_count: number
  created_at: string
}

export type CreatorTemplateInsert = {
  title: string
  description?: string | null
  prompt: string
  model_name: string
  ratio: string
  cover_url?: string | null
  slots: string[]
  visibility?: 'private' | 'public'
  status?: 'draft' | 'pending' | 'approved' | 'rejected'
  source_job_id?: string | null
  remix_instructions?: string | null
}

export type SeedanceVideoTaskInsert = {
  provider_task_id: string
  mode: 'video' | 'human'
  model_name: string
  prompt: string
  ratio: string
  resolution: string
  duration_seconds?: number | null
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'expired'
  output_url?: string | null
  reference_asset_uri?: string | null
  usage_tokens?: number | null
  raw_payload?: unknown
}

export type SeedanceAssetRow = {
  id: string
  owner_id: string
  provider_asset_id: string | null
  asset_uri: string | null
  asset_type: 'Image' | 'Video' | 'Audio'
  label: string
  preview_url: string | null
  source_url: string | null
  status: 'processing' | 'active' | 'failed' | 'deleted'
  is_real_person: boolean
  group_id: string | null
  raw_payload: unknown
  created_at: string
  updated_at: string
}

export type SeedanceAssetInsert = {
  provider_asset_id?: string | null
  asset_uri?: string | null
  asset_type: 'Image' | 'Video' | 'Audio'
  label: string
  preview_url?: string | null
  source_url?: string | null
  status?: 'processing' | 'active' | 'failed' | 'deleted'
  is_real_person?: boolean
  group_id?: string | null
  raw_payload?: unknown
}

export type BillingPurchaseInput = {
  provider_order_id: string
  plan_code: string
  plan_name: string
  audience: 'personal' | 'team' | 'topup'
  amount_cents: number
  currency: string
  credits: number
  team_id?: string | null
  membership?: 'Free' | 'Pro'
  raw_payload?: unknown
}

export type UserNotificationRow = {
  id: string
  is_read: boolean
  read_at: string | null
  created_at: string
  notification_id: string
  system_notifications: Array<{
    id: string
    title: string
    message: string
    category: 'system' | 'billing' | 'marketing' | 'feature' | 'security'
    target_type: 'all' | 'user'
    target_user_id: string | null
    action_label: string | null
    action_url: string | null
    status: 'draft' | 'published' | 'archived'
    sent_by: string | null
    published_at: string
    created_at: string
  }>
}

export type AdminNotificationRow = {
  id: string
  title: string
  message: string
  category: 'system' | 'billing' | 'marketing' | 'feature' | 'security'
  target_type: 'all' | 'user'
  target_user_id: string | null
  action_label: string | null
  action_url: string | null
  status: 'draft' | 'published' | 'archived'
  sent_by: string | null
  published_at: string
  created_at: string
}

export type PublishSystemNotificationInput = {
  title: string
  message: string
  category?: 'system' | 'billing' | 'marketing' | 'feature' | 'security'
  targetType?: 'all' | 'user'
  targetUserId?: string | null
  actionLabel?: string | null
  actionUrl?: string | null
}

export async function recordBillingPurchase(purchase: BillingPurchaseInput) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase.rpc('record_paypal_purchase', {
    p_provider_order_id: purchase.provider_order_id,
    p_plan_code: purchase.plan_code,
    p_plan_name: purchase.plan_name,
    p_audience: purchase.audience,
    p_amount_cents: purchase.amount_cents,
    p_currency: purchase.currency,
    p_credits: purchase.credits,
    p_team_id: purchase.team_id || null,
    p_membership: purchase.membership || null,
    p_raw_payload: purchase.raw_payload || {},
  })

  if (error) throw error
  return data
}

export async function listPublicCreatorTemplates() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('creator_templates')
    .select('id,title,description,prompt,model_name,ratio,cover_url,slots,visibility,status,usage_count,save_count,created_at')
    .eq('visibility', 'public')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []) as CreatorTemplateRow[]
}

export async function createCreatorTemplate(template: CreatorTemplateInsert) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  const { data, error } = await supabase
    .from('creator_templates')
    .insert({
      owner_id: userId,
      title: template.title,
      description: template.description || null,
      prompt: template.prompt,
      model_name: template.model_name,
      ratio: template.ratio,
      cover_url: template.cover_url || null,
      slots: template.slots,
      visibility: template.visibility || 'public',
      status: template.status || 'approved',
      source_job_id: template.source_job_id || null,
      remix_instructions: template.remix_instructions || null,
    })
    .select('id,title,description,prompt,model_name,ratio,cover_url,slots,visibility,status,usage_count,save_count,created_at')
    .single()

  if (error) throw error
  return data as CreatorTemplateRow
}

export async function getCurrentUserId() {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getUser()
  if (error) return null
  return data.user?.id ?? null
}

export async function listMyGenerationJobs() {
  if (!supabase) return []

  const userId = await getCurrentUserId()
  if (!userId) return []

  const { data, error } = await supabase
    .from('generation_jobs')
    .select('id,user_id,mode,prompt,model_name,ratio,duration_seconds,motion,camera,status,provider,provider_job_id,output_url,thumbnail_url,created_at,completed_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []) as GenerationJobRow[]
}

export async function createGenerationJobRecord(job: Omit<GenerationJobInsert, 'user_id' | 'cost_credits'> & { cost_credits?: number }) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  if (!userId) return null

  const { data, error } = await supabase
    .from('generation_jobs')
    .insert({
      user_id: userId,
      mode: job.mode,
      prompt: job.prompt,
      model_name: job.model_name,
      ratio: job.ratio,
      duration_seconds: job.duration_seconds || null,
      motion: job.motion || null,
      camera: job.camera || null,
      status: 'complete',
      provider: job.provider || null,
      provider_job_id: job.provider_job_id || null,
      output_url: job.output_url || null,
      thumbnail_url: job.thumbnail_url || job.output_url || null,
      cost_credits: job.cost_credits ?? 1,
      completed_at: new Date().toISOString(),
    })
    .select('id,user_id,mode,prompt,model_name,ratio,duration_seconds,motion,camera,status,provider,provider_job_id,output_url,thumbnail_url,created_at,completed_at')
    .single()

  if (error) throw error
  return data as GenerationJobRow
}

export async function deleteGenerationJobRecord(id: string) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  if (!userId) return

  const { error } = await supabase.from('generation_jobs').delete().eq('id', id).eq('user_id', userId)
  if (error) throw error
}

export async function listPublicPublishedAssets() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('published_assets')
    .select('id,owner_id,source_job_id,title,description,mode,prompt,model_name,ratio,cover_url,output_url,visibility,status,usage_count,save_count,created_at')
    .eq('visibility', 'public')
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []) as PublishedAssetRow[]
}

export async function listMyNotifications() {
  if (!supabase) return []

  const userId = await getCurrentUserId()
  if (!userId) return []

  const { data, error } = await supabase
    .from('user_notifications')
    .select(`
      id,
      is_read,
      read_at,
      created_at,
      notification_id,
      system_notifications (
        id,
        title,
        message,
        category,
        target_type,
        target_user_id,
        action_label,
        action_url,
        status,
        sent_by,
        published_at,
        created_at
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []) as UserNotificationRow[]
}

export async function markNotificationsRead(notificationIds?: string[]) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  if (!userId) return

  let query = supabase
    .from('user_notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (notificationIds?.length) query = query.in('id', notificationIds)

  const { error } = await query
  if (error) throw error
}

export async function listAdminSentNotifications() {
  if (!supabase) return []

  const { data, error } = await supabase
    .from('system_notifications')
    .select('id,title,message,category,target_type,target_user_id,action_label,action_url,status,sent_by,published_at,created_at')
    .order('published_at', { ascending: false })
    .limit(30)

  if (error) throw error
  return (data || []) as AdminNotificationRow[]
}

export async function publishSystemNotification(input: PublishSystemNotificationInput) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase.rpc('publish_system_notification', {
    p_title: input.title,
    p_message: input.message,
    p_category: input.category || 'system',
    p_target_type: input.targetType || 'all',
    p_target_user_id: input.targetType === 'user' ? input.targetUserId || null : null,
    p_action_label: input.actionLabel || null,
    p_action_url: input.actionUrl || null,
  })

  if (error) throw error
  return data as string
}

export async function publishGenerationAsset(asset: PublishedAssetInsert) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  if (!userId) return null

  const { data, error } = await supabase
    .from('published_assets')
    .insert({
      owner_id: userId,
      source_job_id: asset.source_job_id || null,
      title: asset.title,
      description: asset.description || null,
      mode: asset.mode,
      prompt: asset.prompt,
      model_name: asset.model_name,
      ratio: asset.ratio,
      cover_url: asset.cover_url || asset.output_url || null,
      output_url: asset.output_url || asset.cover_url || null,
      visibility: 'public',
      status: 'published',
    })
    .select('id,owner_id,source_job_id,title,description,mode,prompt,model_name,ratio,cover_url,output_url,visibility,status,usage_count,save_count,created_at')
    .single()

  if (error) throw error
  return data as PublishedAssetRow
}

export async function createSeedanceVideoTaskRecord(task: SeedanceVideoTaskInsert) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  const { error } = await supabase.from('seedance_video_tasks').insert({
    owner_id: userId,
    provider: 'seedance2',
    provider_task_id: task.provider_task_id,
    mode: task.mode,
    model_name: task.model_name,
    prompt: task.prompt,
    ratio: task.ratio,
    resolution: task.resolution,
    duration_seconds: task.duration_seconds || null,
    status: task.status,
    output_url: task.output_url || null,
    reference_asset_uri: task.reference_asset_uri || null,
    usage_tokens: task.usage_tokens || null,
    raw_payload: task.raw_payload || {},
  })

  if (error) throw error
}

export async function createSeedanceAssetRecord(asset: SeedanceAssetInsert) {
  if (!supabase) throw new Error('Supabase is not configured.')

  const userId = await getCurrentUserId()
  if (!userId) return null

  const { data, error } = await supabase
    .from('seedance_assets')
    .insert({
      owner_id: userId,
      provider_asset_id: asset.provider_asset_id || null,
      asset_uri: asset.asset_uri || null,
      asset_type: asset.asset_type,
      label: asset.label,
      preview_url: asset.preview_url || null,
      source_url: asset.source_url || null,
      status: asset.status || 'processing',
      is_real_person: asset.is_real_person || false,
      group_id: asset.group_id || null,
      raw_payload: asset.raw_payload || null,
    })
    .select(
      'id,owner_id,provider_asset_id,asset_uri,asset_type,label,preview_url,source_url,status,is_real_person,group_id,raw_payload,created_at,updated_at',
    )
    .single()

  if (error) throw error
  return data as SeedanceAssetRow
}

export async function listMySeedanceAssets() {
  if (!supabase) return []

  const userId = await getCurrentUserId()
  if (!userId) return []

  const { data, error } = await supabase
    .from('seedance_assets')
    .select(
      'id,owner_id,provider_asset_id,asset_uri,asset_type,label,preview_url,source_url,status,is_real_person,group_id,raw_payload,created_at,updated_at',
    )
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []) as SeedanceAssetRow[]
}
