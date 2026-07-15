export type AiProvider = 'mock' | 'aliyun' | 'byteplus' | 'image2' | 'nanobanana' | 'seedance2' | 'apiyi-video'

export type CreateGenerationRequest = {
  provider: AiProvider
  mode: 'image' | 'video' | 'human'
  model: string
  prompt: string
  ratio: string
  duration: string
  motion: string
  camera: string
  referenceImageBase64?: string
  referenceImageName?: string
  referenceImageUrl?: string
  seedanceReferenceMode?: 'text' | 'first_frame' | 'first_last_frame' | 'reference'
  seedanceReferenceUrls?: string[]
  seedanceAudioUrl?: string
  humanMotion?: string
  settings?: {
    imageQuality: string
    imageResolution: string
    imageCount: number
    videoQuality: string
    videoMode: string
    generateAudio?: boolean
    humanResolution: string
  }
}

export type CreateGenerationResponse = {
  id: string
  provider: AiProvider
  status: 'queued' | 'processing' | 'complete' | 'failed'
  outputUrl?: string
  raw?: unknown
}

export type ImageToolRequest = {
  toolId: string
  instruction: string
  assetName: string
  outputSize: string
  quality: string
}

export type SeedanceAssetUploadResult = {
  id: string
  assetUri: string
  publicUrl: string
  status: string
  raw: unknown
}

export type LoraTrainingRequest = {
  name: string
  type: string
  triggerWord: string
  baseModel: string
  description: string
  visibility: string
  images: Array<{ name: string; dataUrl?: string; url?: string }>
}

export type LoraTrainingResponse = {
  id: string
  provider: string
  status: 'queued' | 'training' | 'ready' | 'failed'
  progress: number
  loraFileUrl?: string
  raw?: unknown
}

const aiApiBaseUrl = (import.meta.env.VITE_AI_API_BASE_URL || '').replace(/\/$/, '')

export function resolveProvider(model: string): AiProvider {
  if (['Qwen Image', 'Wan Video', '阿里 Wan'].includes(model)) return 'aliyun'
  if (['Sora 2', 'Sora 2 Pro', 'Veo 3.1', 'Veo 3.1 Fast'].includes(model)) return 'apiyi-video'
  if (['Seedream', 'Seedance'].includes(model)) return 'byteplus'
  if (model === 'Image2') return 'image2'
  if (model === 'Nano Banana') return 'nanobanana'
  if (['SeeDance 2.0 Fast', 'SeeDance 2.0 Pro', 'SeeDance 2.0 Digital Human'].includes(model)) return 'seedance2'
  return 'mock'
}

export async function createGenerationJob(payload: CreateGenerationRequest): Promise<CreateGenerationResponse> {
  if (!aiApiBaseUrl) {
    return {
      id: `mock-${Date.now()}`,
      provider: 'mock',
      status: 'complete',
    }
  }

  const controller = new AbortController()
  const timeoutMs = payload.mode === 'video' || payload.mode === 'human' ? 360000 : 120000
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)

  let response: Response
  try {
    response = await fetch(`${aiApiBaseUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(`AI request timed out after ${Math.round(timeoutMs / 1000)}s. Video generation may still be processing upstream.`)
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || `AI proxy failed with ${response.status}`)
  }

  return response.json()
}

export async function getGenerationJob(provider: AiProvider, id: string): Promise<CreateGenerationResponse> {
  if (!aiApiBaseUrl) {
    return {
      id,
      provider: 'mock',
      status: 'complete',
    }
  }

  const response = await fetch(`${aiApiBaseUrl}/api/generate/${provider}/${encodeURIComponent(id)}`)

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || `AI job polling failed with ${response.status}`)
  }

  return response.json()
}

export async function processImageTool(payload: ImageToolRequest): Promise<CreateGenerationResponse> {
  if (!aiApiBaseUrl) {
    return {
      id: `tool-mock-${Date.now()}`,
      provider: 'mock',
      status: 'complete',
    }
  }

  const response = await fetch(`${aiApiBaseUrl}/api/image-tools`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(`AI tool proxy failed with ${response.status}`)
  }

  return response.json()
}

export async function createLoraTrainingTask(payload: LoraTrainingRequest): Promise<LoraTrainingResponse> {
  if (!aiApiBaseUrl) throw new Error('AI proxy is not configured.')

  const response = await fetch(`${aiApiBaseUrl}/api/lora/train`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || `LoRA training proxy failed with ${response.status}`)
  }

  return response.json()
}

export async function getLoraTrainingTask(id: string): Promise<LoraTrainingResponse> {
  if (!aiApiBaseUrl) throw new Error('AI proxy is not configured.')

  const response = await fetch(`${aiApiBaseUrl}/api/lora/train/${encodeURIComponent(id)}`)

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || `LoRA training status failed with ${response.status}`)
  }

  return response.json()
}

export async function uploadSeedanceLibraryAsset(
  file: File,
  options: { label?: string; groupId?: string; assetType?: 'Image' | 'Video' | 'Audio' } = {},
): Promise<SeedanceAssetUploadResult> {
  if (!aiApiBaseUrl) throw new Error('AI proxy is not configured.')

  const extension = file.name.split('.').pop() || file.type.split('/').pop() || 'jpg'
  const presignResponse = await fetch(`${aiApiBaseUrl}/api/seedance-assets/presign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ext: extension,
      contentType: file.type || 'application/octet-stream',
    }),
  })

  if (!presignResponse.ok) {
    const errorText = await presignResponse.text().catch(() => '')
    throw new Error(errorText || `SeeDance asset presign failed with ${presignResponse.status}`)
  }

  const presign = await presignResponse.json()
  const uploadUrl = presign.uploadUrl || presign.upload_url || presign.data?.uploadUrl || presign.data?.upload_url
  const publicUrl = presign.publicUrl || presign.public_url || presign.data?.publicUrl || presign.data?.public_url
  if (!uploadUrl || !publicUrl) throw new Error('SeeDance asset presign response did not include uploadUrl/publicUrl.')

  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  })
  if (!uploadResponse.ok) throw new Error(`SeeDance asset upload failed with ${uploadResponse.status}`)

  const ingestResponse = await fetch(`${aiApiBaseUrl}/api/seedance-assets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl: publicUrl,
      label: options.label || file.name,
      groupId: options.groupId,
      assetType: options.assetType || assetTypeFromFile(file),
    }),
  })

  if (!ingestResponse.ok) {
    const errorText = await ingestResponse.text().catch(() => '')
    throw new Error(errorText || `SeeDance asset ingest failed with ${ingestResponse.status}`)
  }

  const raw = await ingestResponse.json()
  const id = raw.id || raw.assetId || raw.asset_id || raw.data?.id || raw.data?.assetId || raw.data?.asset_id || ''
  const assetUri = raw.assetUri || raw.asset_uri || raw.uri || raw.data?.assetUri || raw.data?.asset_uri || (id ? `asset://${id}` : '')
  const status = raw.status || raw.data?.status || 'processing'

  return {
    id,
    assetUri,
    publicUrl,
    status,
    raw,
  }
}

export async function getSeedanceLibraryAsset(id: string) {
  if (!aiApiBaseUrl) throw new Error('AI proxy is not configured.')
  const response = await fetch(`${aiApiBaseUrl}/api/seedance-assets/${encodeURIComponent(id)}`)
  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(errorText || `SeeDance asset status failed with ${response.status}`)
  }
  return response.json()
}

function assetTypeFromFile(file: File): 'Image' | 'Video' | 'Audio' {
  if (file.type.startsWith('video/')) return 'Video'
  if (file.type.startsWith('audio/')) return 'Audio'
  return 'Image'
}
