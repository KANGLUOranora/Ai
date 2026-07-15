import http from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { createHmac, randomUUID } from 'node:crypto'

loadLocalEnv()

const port = Number(process.env.AI_PROXY_PORT || 8787)
const defaultUpstreamTimeoutMs = Number(process.env.AI_PROXY_TIMEOUT_MS || 300000)
const videoUpstreamTimeoutMs = Number(process.env.AI_PROXY_VIDEO_TIMEOUT_MS || 420000)

const config = {
  aliyun: {
    apiKey: process.env.ALIYUN_DASHSCOPE_API_KEY || '',
    baseUrl: (process.env.ALIYUN_DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com').replace(/\/$/, ''),
    imageEndpoint: process.env.ALIYUN_IMAGE_ENDPOINT || '/api/v1/services/aigc/multimodal-generation/generation',
    imageModel: process.env.ALIYUN_IMAGE_MODEL || 'qwen-image-2.0-pro',
    videoEndpoint: process.env.ALIYUN_VIDEO_ENDPOINT || '/api/v1/services/aigc/video-generation/video-synthesis',
    videoTaskEndpoint: process.env.ALIYUN_VIDEO_TASK_ENDPOINT || '/api/v1/tasks',
    videoModel: process.env.ALIYUN_VIDEO_MODEL || 'wan2.7-t2v-2026-06-12',
  },
  byteplus: {
    apiKey: process.env.BYTEPLUS_ARK_API_KEY || process.env.VOLCENGINE_ARK_API_KEY || '',
    baseUrl: (process.env.BYTEPLUS_ARK_BASE_URL || 'https://ark.ap-southeast.bytepluses.com').replace(/\/$/, ''),
    imageEndpoint: process.env.BYTEPLUS_IMAGE_ENDPOINT || '/api/v3/images/generations',
    imageModel: process.env.BYTEPLUS_IMAGE_MODEL || 'seedream-3-0-t2i-250415',
    videoEndpoint: process.env.BYTEPLUS_VIDEO_ENDPOINT || '/api/v3/contents/generations/tasks',
    videoTaskEndpoint: process.env.BYTEPLUS_VIDEO_TASK_ENDPOINT || '/api/v3/contents/generations/tasks',
    videoModel: process.env.BYTEPLUS_VIDEO_MODEL || 'seedance-1-0-lite-t2v-250428',
  },
  image2: {
    apiKey: process.env.IMAGE2_API_KEY || process.env.APIYI_API_KEY || '',
    baseUrl: (process.env.IMAGE2_BASE_URL || 'https://api.apiyi.com/v1').replace(/\/$/, ''),
    imageEndpoint: process.env.IMAGE2_IMAGE_ENDPOINT || '/images/generations',
    editEndpoint: process.env.IMAGE2_EDIT_ENDPOINT || '/images/edits',
    imageModel: process.env.IMAGE2_IMAGE_MODEL || 'gpt-image-2',
  },
  nanobanana: {
    apiKey: process.env.NANO_BANANA_API_KEY || process.env.IMAGE2_API_KEY || process.env.APIYI_API_KEY || '',
    baseUrl: (process.env.NANO_BANANA_BASE_URL || 'https://api.apiyi.com').replace(/\/$/, ''),
    imageEndpoint:
      process.env.NANO_BANANA_IMAGE_ENDPOINT || '/v1beta/models/gemini-3-pro-image-preview:generateContent',
    imageModel: process.env.NANO_BANANA_IMAGE_MODEL || 'gemini-3-pro-image-preview',
  },
  seedance2: {
    apiKey: process.env.SEEDANCE2_API_KEY || process.env.APIYI_API_KEY || process.env.IMAGE2_API_KEY || '',
    baseUrl: (process.env.SEEDANCE2_BASE_URL || 'https://api.apiyi.com').replace(/\/$/, ''),
    taskEndpoint: process.env.SEEDANCE2_TASK_ENDPOINT || '/seedance/api/v3/contents/generations/tasks',
    model: process.env.SEEDANCE2_VIDEO_MODEL || 'doubao-seedance-2-0-260128',
    fastModel: process.env.SEEDANCE2_FAST_VIDEO_MODEL || 'doubao-seedance-2-0-fast-260128',
  },
  apiyiVideo: {
    apiKey:
      process.env.APIYI_VIDEO_API_KEY ||
      process.env.SORA_API_KEY ||
      process.env.VEO_API_KEY ||
      process.env.APIYI_API_KEY ||
      process.env.IMAGE2_API_KEY ||
      '',
    baseUrl: (process.env.APIYI_VIDEO_BASE_URL || 'https://api.apiyi.com/v1').replace(/\/$/, ''),
    videoEndpoint: process.env.APIYI_VIDEO_ENDPOINT || '/videos',
    soraModel: process.env.SORA_VIDEO_MODEL || 'sora-2',
    soraProModel: process.env.SORA_PRO_VIDEO_MODEL || 'sora-2-pro',
    veoModel: process.env.VEO_VIDEO_MODEL || 'veo-3.1',
    veoFastModel: process.env.VEO_FAST_VIDEO_MODEL || 'veo-3.1-fast',
  },
  icover: {
    apiKey: process.env.ICOVER_ASSET_API_KEY || '',
    baseUrl: (process.env.ICOVER_ASSET_BASE_URL || 'https://icover.ai').replace(/\/$/, ''),
    presignEndpoint: process.env.ICOVER_ASSET_PRESIGN_ENDPOINT || '/api/storage/presign',
    assetsEndpoint: process.env.ICOVER_ASSET_LIBRARY_ENDPOINT || '/api/asset-library/assets',
    realPersonSessionsEndpoint:
      process.env.ICOVER_REAL_PERSON_SESSIONS_ENDPOINT || '/api/asset-library/real-person/sessions',
  },
  loraTraining: {
    provider: process.env.LIBLIB_LORA_PROVIDER || process.env.LORA_TRAINING_PROVIDER || 'Liblib',
    apiKey: process.env.LIBLIB_API_KEY || process.env.LIBLIB_LORA_API_KEY || process.env.LORA_TRAINING_API_KEY || '',
    accessKey: process.env.LIBLIB_ACCESS_KEY || process.env.LIBLIB_LORA_ACCESS_KEY || process.env.LORA_TRAINING_ACCESS_KEY || '',
    secretKey: process.env.LIBLIB_SECRET_KEY || process.env.LIBLIB_LORA_SECRET_KEY || process.env.LORA_TRAINING_SECRET_KEY || '',
    baseUrl: (process.env.LIBLIB_BASE_URL || process.env.LIBLIB_LORA_BASE_URL || process.env.LORA_TRAINING_BASE_URL || '').replace(/\/$/, ''),
    createEndpoint: process.env.LIBLIB_LORA_CREATE_ENDPOINT || process.env.LORA_TRAINING_CREATE_ENDPOINT || '',
    statusEndpoint: process.env.LIBLIB_LORA_STATUS_ENDPOINT || process.env.LORA_TRAINING_STATUS_ENDPOINT || '',
  },
}

function loadLocalEnv() {
  const envPath = new URL('../.env.local', import.meta.url)
  if (!existsSync(envPath)) return

  const content = readFileSync(envPath, 'utf8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue

    const index = trimmed.indexOf('=')
    const key = trimmed.slice(0, index).trim()
    const rawValue = trimmed.slice(index + 1).trim()
    const value = rawValue.replace(/^["']|["']$/g, '')
    process.env[key] = value
  }
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    'Access-Control-Allow-Origin': process.env.AI_PROXY_ALLOWED_ORIGIN || 'http://127.0.0.1:5174',
    'Access-Control-Allow-Headers': 'content-type, authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(data))
}

async function readJson(request) {
  let body = ''
  for await (const chunk of request) body += chunk
  return body ? JSON.parse(body) : {}
}

function mockJob(payload) {
  return {
    id: `mock-${Date.now()}`,
    provider: payload.provider || 'mock',
    status: 'complete',
    outputUrl: '',
    raw: {
      note: 'Mock response. Add provider API keys on the backend to enable real generation.',
      request: payload,
    },
  }
}

function mockImageTool(payload) {
  return {
    id: `tool-mock-${Date.now()}`,
    provider: 'mock',
    status: 'complete',
    outputUrl: '',
    raw: {
      note: 'Mock image tool response. Route this toolId to a real vision model when provider keys are ready.',
      request: payload,
    },
  }
}

function buildAliyunPayload(payload) {
  if (payload.mode === 'image') {
    const content = []
    const referenceImage = getReferenceImage(payload)
    if (referenceImage) content.push({ image: referenceImage })
    content.push({ text: payload.prompt })

    return {
      model: toAliyunImageModel(payload.model),
      input: {
        messages: [
          {
            role: 'user',
            content,
          },
        ],
      },
      parameters: {
        size: ratioToAliyunSize(payload.ratio, payload.settings?.imageResolution),
        n: payload.settings?.imageCount || 1,
        quality: payload.settings?.imageQuality || 'standard',
      },
    }
  }

  return {
    model: toAliyunVideoModel(payload.model),
    input: {
      prompt: payload.prompt,
    },
    parameters: {
      size: ratioToAliyunSize(payload.ratio, payload.settings?.videoQuality),
      duration: durationToNumber(payload.duration),
      mode: payload.settings?.videoMode || 'normal',
    },
  }
}

function buildBytePlusPayload(payload) {
  if (payload.mode === 'image') {
    return {
      model: toBytePlusImageModel(payload.model),
      prompt: payload.prompt,
      size: ratioToSize(payload.ratio, payload.settings?.imageResolution),
      n: payload.settings?.imageCount || 1,
      quality: payload.settings?.imageQuality || 'standard',
      image: getReferenceImage(payload),
      reference_image: getReferenceImage(payload),
      response_format: 'url',
    }
  }

  return {
    model: toBytePlusVideoModel(payload.model),
    content: [
      {
        type: 'text',
        text: payload.prompt,
      },
    ],
    ratio: payload.ratio,
    size: ratioToSize(payload.ratio, payload.settings?.videoQuality),
    duration: durationToNumber(payload.duration),
    motion: payload.motion,
    camera: payload.camera,
    generation_mode: payload.settings?.videoMode || 'normal',
  }
}

function buildImage2Payload(payload) {
  return {
    model: config.image2.imageModel,
    prompt: payload.prompt,
    size: ratioToSize(payload.ratio, payload.settings?.imageResolution),
    n: payload.settings?.imageCount || 1,
  }
}

async function buildImage2EditFormData(payload) {
  const form = new FormData()
  const referenceImage = payload.referenceImageBase64 || payload.referenceImageUrl || ''
  const file = await imageValueToFile(referenceImage, payload.referenceImageName || 'reference.png')
  if (!file) throw new Error('Reference image is required for Image2 edits.')

  form.append('model', config.image2.imageModel)
  form.append('prompt', payload.prompt)
  form.append('size', ratioToSize(payload.ratio, payload.settings?.imageResolution))
  form.append('n', String(payload.settings?.imageCount || 1))
  form.append('image[]', file, file.name)

  return form
}

function buildNanoBananaPayload(payload) {
  const parts = [{ text: payload.prompt }]
  const referenceImage = payload.referenceImageBase64 || payload.referenceImageUrl || ''
  if (referenceImage) {
    const inlineData = toInlineImageData(referenceImage, payload.referenceImageName)
    if (inlineData) parts.push({ inlineData })
  }

  return {
    contents: [{ parts }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: ratioToNanoBananaRatio(payload.ratio),
        imageSize: resolutionToNanoBananaSize(payload.settings?.imageResolution),
      },
    },
  }
}

function buildSeedance2Payload(payload) {
  const referenceImage = getReferenceImage(payload)
  const content = [{ type: 'text', text: buildSeedance2Prompt(payload) }]
  const referenceMode = payload.seedanceReferenceMode || (payload.mode === 'human' ? 'reference' : 'first_frame')
  let referenceImageIndex = 0

  if (referenceImage) {
    content.push({
      type: 'image_url',
      image_url: { url: referenceImage },
      role: seedanceImageRole(referenceMode, referenceImageIndex),
    })
    referenceImageIndex += 1
  }

  for (const mediaUrl of normalizeSeedanceReferenceUrls(payload.seedanceReferenceUrls)) {
    const mediaPart = seedanceMediaContentPart(mediaUrl, referenceMode, referenceImageIndex)
    content.push(mediaPart)
    if (mediaPart.type === 'image_url') referenceImageIndex += 1
  }

  if (payload.seedanceAudioUrl) {
    content.push({
      type: 'audio_url',
      audio_url: { url: payload.seedanceAudioUrl },
      role: 'reference_audio',
    })
  }

  return {
    model: toSeedance2Model(payload.model, payload.settings?.videoMode),
    content,
    resolution: toSeedance2Resolution(
      payload.mode === 'human' ? payload.settings?.humanResolution : payload.settings?.videoQuality,
      payload.model,
    ),
    ratio: content.length > 1 && payload.mode !== 'human' ? 'adaptive' : toSeedance2Ratio(payload.ratio),
    duration: durationToNumber(payload.duration),
    generate_audio: payload.settings?.generateAudio ?? true,
    watermark: false,
  }
}

function normalizeSeedanceReferenceUrls(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean).slice(0, 12)
  if (typeof value === 'string') {
    return value
      .split(/[\n,，]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12)
  }
  return []
}

function seedanceMediaContentPart(url, referenceMode = 'reference', imageIndex = 0) {
  if (/\.(mp4|mov|webm)(\?|#|$)/i.test(url)) {
    return {
      type: 'video_url',
      video_url: { url },
      role: 'reference_video',
    }
  }

  if (/\.(mp3|wav|m4a|aac)(\?|#|$)/i.test(url)) {
    return {
      type: 'audio_url',
      audio_url: { url },
      role: 'reference_audio',
    }
  }

  return {
    type: 'image_url',
    image_url: { url },
    role: seedanceImageRole(referenceMode, imageIndex),
  }
}

function seedanceImageRole(referenceMode, imageIndex) {
  if (referenceMode === 'first_last_frame') return imageIndex === 0 ? 'first_frame' : imageIndex === 1 ? 'last_frame' : 'reference_image'
  if (referenceMode === 'first_frame') return imageIndex === 0 ? 'first_frame' : 'reference_image'
  return 'reference_image'
}

function buildSeedance2Prompt(payload) {
  const basePrompt = payload.prompt || ''
  const details = []
  if (payload.motion) details.push(`Motion intensity: ${payload.motion}.`)
  if (payload.camera) details.push(`Camera movement: ${payload.camera}.`)
  if (payload.mode === 'human') {
    details.push(`Digital human action: ${payload.humanMotion || 'natural speaking gestures'}.`)
    details.push('Keep the same character identity and use the reference as image 1 when present.')
  }
  return [basePrompt, ...details].filter(Boolean).join('\n')
}

function getReferenceImage(payload) {
  return payload.referenceImageUrl || payload.referenceImageBase64 || ''
}

async function imageValueToFile(imageValue, imageName = 'reference.png') {
  if (!imageValue) return null

  if (/^data:image\//.test(imageValue)) {
    const match = imageValue.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/)
    if (!match) return null
    const mimeType = normalizeMimeType(match[1])
    const bytes = Buffer.from(match[2], 'base64')
    const fileName = ensureImageExtension(imageName, mimeType)
    return new File([bytes], fileName, { type: mimeType })
  }

  if (/^https?:\/\//.test(imageValue)) {
    const upstream = await fetchWithTimeout(imageValue, {
      headers: {
        'Accept-Encoding': 'identity',
      },
    })
    if (!upstream.ok) throw new Error(`Failed to fetch reference image: ${upstream.status}`)
    const bytes = Buffer.from(await upstream.arrayBuffer())
    const mimeType = normalizeMimeType(upstream.headers.get('content-type') || mimeTypeFromName(imageName))
    const fileName = ensureImageExtension(imageName, mimeType)
    return new File([bytes], fileName, { type: mimeType })
  }

  const mimeType = mimeTypeFromName(imageName)
  const fileName = ensureImageExtension(imageName, mimeType)
  return new File([Buffer.from(imageValue, 'base64')], fileName, { type: mimeType })
}

function toInlineImageData(imageValue, imageName = '') {
  if (!imageValue) return null
  if (/^data:image\//.test(imageValue)) {
    const match = imageValue.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/)
    if (!match) return null
    return {
      mimeType: normalizeMimeType(match[1]),
      data: match[2],
    }
  }

  if (/^https?:\/\//.test(imageValue)) return null

  return {
    mimeType: mimeTypeFromName(imageName),
    data: imageValue,
  }
}

function normalizeMimeType(mimeType) {
  return mimeType === 'image/jpg' ? 'image/jpeg' : mimeType
}

function mimeTypeFromName(name = '') {
  const lowerName = name.toLowerCase()
  if (lowerName.endsWith('.png')) return 'image/png'
  if (lowerName.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

function ensureImageExtension(name = 'reference', mimeType = 'image/png') {
  if (/\.[a-z0-9]+$/i.test(name)) return name
  if (mimeType === 'image/png') return `${name}.png`
  if (mimeType === 'image/webp') return `${name}.webp`
  return `${name}.jpg`
}

function ratioToNanoBananaRatio(ratio = '1:1') {
  return ratio === 'auto' ? '1:1' : ratio
}

function resolutionToNanoBananaSize(resolution = '2K') {
  const text = String(resolution || '2K').toUpperCase()
  if (text.includes('4K')) return '4K'
  if (text.includes('1K') || text.includes('720') || text.includes('768') || text.includes('1024')) return '1K'
  return '2K'
}

function toAliyunImageModel(model) {
  if (model === 'Qwen Image') return config.aliyun.imageModel
  return model || config.aliyun.imageModel
}

function toAliyunVideoModel(model) {
  if (model === 'Wan Video' || model === '阿里 Wan') return config.aliyun.videoModel
  return model || config.aliyun.videoModel
}

function toBytePlusImageModel(model) {
  if (model === 'Seedream') return config.byteplus.imageModel
  return model || config.byteplus.imageModel
}

function toBytePlusVideoModel(model) {
  if (model === 'Seedance') return config.byteplus.videoModel
  return model || config.byteplus.videoModel
}

function toSeedance2Model(model, videoMode = 'normal') {
  if (model === 'SeeDance 2.0 Fast' || videoMode === 'fast') return config.seedance2.fastModel
  return config.seedance2.model
}

function toSeedance2Resolution(resolution = '720P', model = '') {
  const text = String(resolution || '720P').toUpperCase()
  if (model === 'SeeDance 2.0 Fast') return '720p'
  if (text.includes('1080')) return '1080p'
  if (text.includes('480')) return '480p'
  return '720p'
}

function toSeedance2Ratio(ratio = '16:9') {
  if (['16:9', '4:3', '1:1', '3:4', '9:16', '21:9', 'adaptive'].includes(ratio)) return ratio
  if (ratio === 'auto') return 'adaptive'
  return '16:9'
}

function ratioToSize(ratio, resolution) {
  const [width, height] = ratioToDimensions(ratio, resolution)
  return `${width}x${height}`
}

function ratioToAliyunSize(ratio, resolution) {
  const [width, height] = ratioToDimensions(ratio, resolution)
  return `${width}*${height}`
}

function ratioToDimensions(ratio = '16:9', resolution = '2K') {
  const normalizedRatio = ratio === 'auto' ? '1:1' : ratio
  const [rawWidth, rawHeight] = String(normalizedRatio)
    .split(':')
    .map((part) => Number(part))

  const widthRatio = Number.isFinite(rawWidth) && rawWidth > 0 ? rawWidth : 1
  const heightRatio = Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : 1
  const resolutionText = String(resolution || '2K').toUpperCase()

  if (resolutionText.endsWith('P')) {
    const shortSide = Number(resolutionText.replace('P', '')) || 768
    if (widthRatio >= heightRatio) {
      return [roundToEight(shortSide * (widthRatio / heightRatio)), roundToEight(shortSide)]
    }
    return [roundToEight(shortSide), roundToEight(shortSide * (heightRatio / widthRatio))]
  }

  const longSide = resolutionText === '4K' ? 2048 : resolutionText === '1K' ? 1024 : 1536
  if (widthRatio >= heightRatio) {
    return [roundToEight(longSide), roundToEight(longSide * (heightRatio / widthRatio))]
  }
  return [roundToEight(longSide * (widthRatio / heightRatio)), roundToEight(longSide)]
}

function roundToEight(value) {
  return Math.max(64, Math.round(value / 8) * 8)
}

function durationToNumber(duration) {
  const value = Number(String(duration || '').replace('s', ''))
  return Number.isFinite(value) ? value : 5
}

function buildApiyiVideoPayload(payload) {
  const model = toApiyiVideoModel(payload.model)
  const body = {
    model,
    prompt: payload.prompt,
  }

  if (/sora/i.test(model)) {
    body.size = ratioToSoraSize(payload.ratio, payload.settings?.videoQuality)
    body.seconds = closestAllowedDuration(durationToNumber(payload.duration), [4, 8, 12])
    return body
  }

  body.seconds = closestAllowedDuration(durationToNumber(payload.duration), [4, 6, 8])
  body.metadata = {
    aspectRatio: ratioToVeoAspectRatio(payload.ratio),
    resolution: payload.settings?.videoQuality === '1080P' ? '1080p' : '720p',
  }
  return body
}

function toApiyiVideoModel(model = '') {
  if (model === 'Sora 2 Pro') return config.apiyiVideo.soraProModel
  if (model === 'Sora 2') return config.apiyiVideo.soraModel
  if (model === 'Veo 3.1 Fast') return config.apiyiVideo.veoFastModel
  if (model === 'Veo 3.1') return config.apiyiVideo.veoModel
  return model || config.apiyiVideo.soraModel
}

function closestAllowedDuration(value, allowed) {
  const numeric = Number.isFinite(value) ? value : allowed[0]
  return allowed.reduce((best, item) => (Math.abs(item - numeric) < Math.abs(best - numeric) ? item : best), allowed[0])
}

function ratioToSoraSize(ratio = '16:9', quality = '720P') {
  const isPortrait = ratio === '9:16' || ratio === '3:4' || ratio === '4:5' || ratio === '9:21'
  if (quality === '1080P') return isPortrait ? '1080x1920' : '1920x1080'
  return isPortrait ? '720x1280' : '1280x720'
}

function ratioToVeoAspectRatio(ratio = '16:9') {
  if (ratio === '9:16' || ratio === '3:4' || ratio === '4:5' || ratio === '9:21') return '9:16'
  if (ratio === '1:1') return '1:1'
  return '16:9'
}

async function callProvider(provider, payload) {
  if (provider === 'aliyun') return callAliyun(payload)
  if (provider === 'byteplus') return callBytePlus(payload)
  if (provider === 'image2') return callImage2(payload)
  if (provider === 'nanobanana') return callNanoBanana(payload)
  if (provider === 'seedance2') return callSeedance2(payload)
  if (provider === 'apiyi-video') return callApiyiVideo(payload)
  return mockJob(payload)
}

async function getProviderJob(provider, id) {
  if (provider === 'aliyun') return getAliyunJob(id)
  if (provider === 'byteplus') return getBytePlusJob(id)
  if (provider === 'seedance2') return getSeedance2Job(id)
  if (provider === 'apiyi-video') return getApiyiVideoJob(id)
  return { id, provider: 'mock', status: 'complete', outputUrl: '', raw: {} }
}

async function callAliyun(payload) {
  if (!config.aliyun.apiKey || process.env.AI_PROXY_MOCK === '1') return mockJob(payload)

  const endpoint = payload.mode === 'image' ? config.aliyun.imageEndpoint : config.aliyun.videoEndpoint
  const headers = {
    Authorization: `Bearer ${config.aliyun.apiKey}`,
    'Content-Type': 'application/json',
  }

  if (payload.mode === 'video') headers['X-DashScope-Async'] = 'enable'

  const upstream = await fetchWithTimeout(`${config.aliyun.baseUrl}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(buildAliyunPayload(payload)),
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))

  return normalizeProviderResponse('aliyun', raw)
}

async function getAliyunJob(id) {
  if (!config.aliyun.apiKey || process.env.AI_PROXY_MOCK === '1') {
    return { id, provider: 'aliyun', status: 'complete', outputUrl: '', raw: { mock: true } }
  }

  const upstream = await fetchWithTimeout(`${config.aliyun.baseUrl}${config.aliyun.videoTaskEndpoint}/${id}`, {
    headers: {
      Authorization: `Bearer ${config.aliyun.apiKey}`,
    },
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))
  return normalizeProviderResponse('aliyun', raw)
}

async function callBytePlus(payload) {
  if (!config.byteplus.apiKey || process.env.AI_PROXY_MOCK === '1') return mockJob(payload)

  const endpoint = payload.mode === 'image' ? config.byteplus.imageEndpoint : config.byteplus.videoEndpoint
  const upstream = await fetchWithTimeout(`${config.byteplus.baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.byteplus.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildBytePlusPayload(payload)),
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))

  return normalizeProviderResponse('byteplus', raw)
}

async function callImage2(payload) {
  if (!config.image2.apiKey || process.env.AI_PROXY_MOCK === '1') return mockJob(payload)
  if (payload.mode !== 'image') {
    throw new Error('Image2 provider currently supports image generation only.')
  }

  const hasReferenceImage = Boolean(payload.referenceImageBase64 || payload.referenceImageUrl)
  const endpoint = hasReferenceImage ? config.image2.editEndpoint : config.image2.imageEndpoint
  const upstream = hasReferenceImage
    ? await fetchWithTimeout(`${config.image2.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.image2.apiKey}`,
        },
        body: await buildImage2EditFormData(payload),
      })
    : await fetchWithTimeout(`${config.image2.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.image2.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(buildImage2Payload(payload)),
      })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))

  return normalizeProviderResponse('image2', raw)
}

async function callNanoBanana(payload) {
  if (!config.nanobanana.apiKey || process.env.AI_PROXY_MOCK === '1') return mockJob(payload)
  if (payload.mode !== 'image') {
    throw new Error('Nano Banana provider currently supports image generation and image editing only.')
  }

  const upstream = await fetchWithTimeout(`${config.nanobanana.baseUrl}${config.nanobanana.imageEndpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.nanobanana.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildNanoBananaPayload(payload)),
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))

  return normalizeProviderResponse('nanobanana', raw)
}

async function callSeedance2(payload) {
  if (!config.seedance2.apiKey || process.env.AI_PROXY_MOCK === '1') return mockJob(payload)
  if (payload.mode !== 'video' && payload.mode !== 'human') {
    throw new Error('SeeDance 2.0 provider currently supports video and digital human generation only.')
  }

  const upstream = await fetchWithTimeout(
    `${config.seedance2.baseUrl}${config.seedance2.taskEndpoint}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.seedance2.apiKey}`,
        'Content-Type': 'application/json',
        'Accept-Encoding': 'identity',
      },
      body: JSON.stringify(buildSeedance2Payload(payload)),
    },
    videoUpstreamTimeoutMs,
  )

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))

  return normalizeProviderResponse('seedance2', raw)
}

async function getSeedance2Job(id) {
  if (!config.seedance2.apiKey || process.env.AI_PROXY_MOCK === '1') {
    return { id, provider: 'seedance2', status: 'complete', outputUrl: '', raw: { mock: true } }
  }

  const upstream = await fetchWithTimeout(`${config.seedance2.baseUrl}${config.seedance2.taskEndpoint}/${id}`, {
    headers: {
      Authorization: `Bearer ${config.seedance2.apiKey}`,
      'Accept-Encoding': 'identity',
    },
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))
  return normalizeProviderResponse('seedance2', raw)
}

async function callApiyiVideo(payload) {
  if (!config.apiyiVideo.apiKey || process.env.AI_PROXY_MOCK === '1') return mockJob(payload)
  if (payload.mode !== 'video') {
    throw new Error('APIyi Sora/Veo provider currently supports video generation only.')
  }

  const upstream = await fetchWithTimeout(
    `${config.apiyiVideo.baseUrl}${config.apiyiVideo.videoEndpoint}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiyiVideo.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildApiyiVideoPayload(payload)),
    },
    videoUpstreamTimeoutMs,
  )

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))
  return normalizeApiyiVideoResponse(raw)
}

async function getApiyiVideoJob(id) {
  if (!config.apiyiVideo.apiKey || process.env.AI_PROXY_MOCK === '1') {
    return { id, provider: 'apiyi-video', status: 'complete', outputUrl: '', raw: { mock: true } }
  }

  const upstream = await fetchWithTimeout(`${config.apiyiVideo.baseUrl}${config.apiyiVideo.videoEndpoint}/${id}`, {
    headers: {
      Authorization: `Bearer ${config.apiyiVideo.apiKey}`,
    },
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))
  return normalizeApiyiVideoResponse(raw)
}

async function proxyApiyiVideoContent(id, response) {
  if (!config.apiyiVideo.apiKey) {
    sendJson(response, 500, { error: 'APIYI_VIDEO_API_KEY or APIYI_API_KEY is missing.' })
    return
  }

  const upstream = await fetchWithTimeout(
    `${config.apiyiVideo.baseUrl}${config.apiyiVideo.videoEndpoint}/${id}/content`,
    {
      headers: {
        Authorization: `Bearer ${config.apiyiVideo.apiKey}`,
      },
    },
    videoUpstreamTimeoutMs,
  )

  if (!upstream.ok) {
    const errorText = await upstream.text().catch(() => '')
    sendJson(response, upstream.status, { error: errorText || `APIyi video content failed with ${upstream.status}` })
    return
  }

  const body = Buffer.from(await upstream.arrayBuffer())
  response.writeHead(200, {
    'Access-Control-Allow-Origin': process.env.AI_PROXY_ALLOWED_ORIGIN || 'http://127.0.0.1:5174',
    'Content-Type': upstream.headers.get('content-type') || 'video/mp4',
    'Content-Length': String(body.length),
    'Cache-Control': 'no-store',
  })
  response.end(body)
}

async function getBytePlusJob(id) {
  if (!config.byteplus.apiKey || process.env.AI_PROXY_MOCK === '1') {
    return { id, provider: 'byteplus', status: 'complete', outputUrl: '', raw: { mock: true } }
  }

  const upstream = await fetchWithTimeout(`${config.byteplus.baseUrl}${config.byteplus.videoTaskEndpoint}/${id}`, {
    headers: {
      Authorization: `Bearer ${config.byteplus.apiKey}`,
    },
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))
  return normalizeProviderResponse('byteplus', raw)
}

async function callIcoverAssetApi(endpoint, options = {}) {
  if (!config.icover.apiKey) {
    throw new Error('ICOVER_ASSET_API_KEY is missing. Add the icover.ai asset library key to .env.local first.')
  }

  const upstream = await fetchWithTimeout(`${config.icover.baseUrl}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${config.icover.apiKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  const raw = await upstream.json().catch(() => ({}))
  if (!upstream.ok) throw new Error(JSON.stringify(raw))
  return raw
}

async function createIcoverPresign(payload) {
  return callIcoverAssetApi(config.icover.presignEndpoint, {
    method: 'POST',
    body: JSON.stringify({
      ext: payload.ext || extensionFromContentType(payload.contentType),
      contentType: payload.contentType || 'image/jpeg',
    }),
  })
}

async function createIcoverAsset(payload) {
  const request = {
    imageUrl: payload.imageUrl || payload.publicUrl,
    label: payload.label || 'CreatorGrid asset',
    assetType: payload.assetType || 'Image',
  }
  if (payload.groupId) request.groupId = payload.groupId

  return callIcoverAssetApi(config.icover.assetsEndpoint, {
    method: 'POST',
    body: JSON.stringify(request),
  })
}

async function getIcoverAsset(id) {
  return callIcoverAssetApi(`${config.icover.assetsEndpoint}/${encodeURIComponent(id)}`)
}

async function createIcoverRealPersonSession(payload) {
  return callIcoverAssetApi(config.icover.realPersonSessionsEndpoint, {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  })
}

async function getIcoverRealPersonSession(id) {
  return callIcoverAssetApi(`${config.icover.realPersonSessionsEndpoint}/${encodeURIComponent(id)}`)
}

function extensionFromContentType(contentType = '') {
  if (contentType.includes('png')) return 'png'
  if (contentType.includes('webp')) return 'webp'
  if (contentType.includes('mp4')) return 'mp4'
  if (contentType.includes('mpeg') || contentType.includes('mp3')) return 'mp3'
  if (contentType.includes('wav')) return 'wav'
  return 'jpg'
}

async function fetchWithTimeout(url, options = {}, timeoutMs = defaultUpstreamTimeoutMs) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`Upstream AI request timed out after ${Math.round(timeoutMs / 1000)}s.`)
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

function buildProviderUrl(baseUrl, endpoint) {
  if (!baseUrl || !endpoint) throw new Error('LoRA training API is not configured. Fill LIBLIB_BASE_URL and LIBLIB_LORA_CREATE_ENDPOINT in .env.local.')
  if (/^https?:\/\//i.test(endpoint)) return endpoint
  return `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`
}

function signLiblibUrl(url, configItem) {
  if (!configItem.accessKey || !configItem.secretKey) return url

  const parsedUrl = new URL(url)
  const timestamp = `${Date.now()}`
  const nonce = randomUUID().replace(/-/g, '')
  const uri = parsedUrl.pathname
  const signatureSource = `${uri}&${timestamp}&${nonce}`
  const signature = createHmac('sha1', configItem.secretKey)
    .update(signatureSource)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')

  parsedUrl.searchParams.set('AccessKey', configItem.accessKey)
  parsedUrl.searchParams.set('Signature', signature)
  parsedUrl.searchParams.set('Timestamp', timestamp)
  parsedUrl.searchParams.set('SignatureNonce', nonce)
  return parsedUrl.toString()
}

function buildLoraHeaders() {
  const headers = { 'Content-Type': 'application/json' }
  if (config.loraTraining.apiKey) headers.Authorization = `Bearer ${config.loraTraining.apiKey}`
  return headers
}

function normalizeLoraTrainingStatus(value) {
  const status = String(value || '').toLowerCase()
  if (['success', 'succeeded', 'completed', 'complete', 'done', 'ready'].includes(status)) return 'ready'
  if (['failed', 'failure', 'error', 'canceled', 'cancelled', 'expired'].includes(status)) return 'failed'
  if (['running', 'processing', 'training', 'in_progress'].includes(status)) return 'training'
  return 'queued'
}

function extractLoraTrainingResult(raw) {
  const data = raw?.data || raw?.result || raw?.output || raw || {}
  const id =
    data.id ||
    data.taskId ||
    data.task_id ||
    data.jobId ||
    data.job_id ||
    data.uuid ||
    raw?.id ||
    raw?.taskId ||
    raw?.task_id ||
    `lora-${Date.now()}`
  const rawStatus = data.status || data.taskStatus || data.task_status || raw?.status || raw?.task_status
  const loraFileUrl =
    data.loraFileUrl ||
    data.lora_file_url ||
    data.modelUrl ||
    data.model_url ||
    data.outputUrl ||
    data.output_url ||
    data.url ||
    raw?.loraFileUrl ||
    raw?.model_url ||
    ''
  const progressValue = Number(data.progress ?? data.percent ?? data.percentage ?? raw?.progress ?? 0)
  const status = normalizeLoraTrainingStatus(rawStatus || (loraFileUrl ? 'ready' : 'queued'))

  return {
    id,
    provider: config.loraTraining.provider || 'Liblib',
    status,
    progress: status === 'ready' ? 100 : Math.max(0, Math.min(99, Number.isFinite(progressValue) ? progressValue : 0)),
    loraFileUrl,
    raw: stripProviderNoise(raw),
  }
}

function parseUpstreamJson(text) {
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}

async function createLoraTrainingTask(payload) {
  const hasSignedAuth = config.loraTraining.accessKey && config.loraTraining.secretKey
  if (!config.loraTraining.baseUrl || !config.loraTraining.createEndpoint || (!hasSignedAuth && !config.loraTraining.apiKey)) {
    throw new Error(
      'Liblib LoRA API is not configured. Fill LIBLIB_BASE_URL, LIBLIB_LORA_CREATE_ENDPOINT, and LIBLIB_ACCESS_KEY/LIBLIB_SECRET_KEY in .env.local.',
    )
  }

  const url = signLiblibUrl(buildProviderUrl(config.loraTraining.baseUrl, config.loraTraining.createEndpoint), config.loraTraining)
  const providerPayload = {
    name: payload.name,
    type: payload.type,
    triggerWord: payload.triggerWord,
    baseModel: payload.baseModel,
    description: payload.description,
    visibility: payload.visibility,
    images: payload.images,
    trainParams: {
      provider: config.loraTraining.provider || 'Liblib',
      triggerWord: payload.triggerWord,
      baseModel: payload.baseModel,
      imageCount: Array.isArray(payload.images) ? payload.images.length : 0,
    },
  }
  const upstream = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: buildLoraHeaders(),
      body: JSON.stringify(providerPayload),
    },
    180000,
  )
  const text = await upstream.text()
  const raw = parseUpstreamJson(text)
  if (!upstream.ok) throw new Error(JSON.stringify(raw) || `Liblib LoRA training failed with ${upstream.status}`)
  return extractLoraTrainingResult(raw)
}

async function getLoraTrainingTask(id) {
  if (!config.loraTraining.baseUrl || !config.loraTraining.statusEndpoint) {
    throw new Error('Liblib LoRA status API is not configured. Fill LIBLIB_LORA_STATUS_ENDPOINT in .env.local.')
  }
  const endpoint = config.loraTraining.statusEndpoint.includes('{id}')
    ? config.loraTraining.statusEndpoint.replace('{id}', encodeURIComponent(id))
    : `${config.loraTraining.statusEndpoint.replace(/\/$/, '')}/${encodeURIComponent(id)}`
  const url = signLiblibUrl(buildProviderUrl(config.loraTraining.baseUrl, endpoint), config.loraTraining)
  const upstream = await fetchWithTimeout(url, { method: 'GET', headers: buildLoraHeaders() }, 60000)
  const text = await upstream.text()
  const raw = parseUpstreamJson(text)
  if (!upstream.ok) throw new Error(JSON.stringify(raw) || `Liblib LoRA status failed with ${upstream.status}`)
  return extractLoraTrainingResult(raw)
}

function normalizeProviderResponse(provider, raw) {
  const id = raw.id || raw.task_id || raw.output?.task_id || raw.request_id || `${provider}-${Date.now()}`
  const inlineImage = findInlineImage(raw)
  const outputUrl =
    inlineImage ||
    raw.data?.[0]?.url ||
    (raw.data?.[0]?.b64_json ? `data:image/png;base64,${raw.data[0].b64_json}` : '') ||
    raw.output?.url ||
    raw.output?.image_url ||
    raw.output?.video_url ||
    raw.output?.results?.[0]?.url ||
    raw.content?.video_url ||
    raw.content?.url ||
    ''
  const statusValue = String(raw.status || raw.task_status || raw.output?.task_status || '').toUpperCase()
  const isFailed = ['FAILED', 'FAILURE', 'CANCELED', 'CANCELLED', 'EXPIRED'].includes(statusValue)
  const isRunning = ['PENDING', 'QUEUED', 'RUNNING', 'PROCESSING'].includes(statusValue)

  return {
    id,
    provider,
    status: isFailed ? 'failed' : outputUrl ? 'complete' : isRunning ? 'processing' : 'queued',
    outputUrl,
    raw: stripProviderNoise(raw),
  }
}

function normalizeApiyiVideoResponse(raw) {
  const id = raw.id || raw.video?.id || raw.data?.id || raw.request_id || `apiyi-video-${Date.now()}`
  const statusValue = String(raw.status || raw.video?.status || raw.data?.status || '').toLowerCase()
  const isFailed = ['failed', 'failure', 'canceled', 'cancelled', 'expired'].includes(statusValue)
  const isComplete = ['completed', 'complete', 'succeeded', 'success', 'done'].includes(statusValue)
  const isRunning = ['pending', 'queued', 'running', 'processing', 'in_progress'].includes(statusValue)
  const directUrl =
    raw.output_url ||
    raw.video_url ||
    raw.url ||
    raw.data?.url ||
    raw.content?.url ||
    raw.output?.video_url ||
    raw.output?.url ||
    ''
  const outputUrl = directUrl || (isComplete ? `http://127.0.0.1:${port}/api/generate/apiyi-video/${encodeURIComponent(id)}/content` : '')

  return {
    id,
    provider: 'apiyi-video',
    status: isFailed ? 'failed' : outputUrl ? 'complete' : isRunning ? 'processing' : 'queued',
    outputUrl,
    raw: stripProviderNoise(raw),
  }
}

function findInlineImage(raw) {
  const parts = raw?.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts)) return ''

  const imagePart = parts.find((part) => part?.inlineData?.data || part?.inline_data?.data)
  const inlineData = imagePart?.inlineData || imagePart?.inline_data
  if (inlineData?.data) {
    return `data:${inlineData.mimeType || inlineData.mime_type || 'image/png'};base64,${inlineData.data}`
  }

  const textUrlPart = parts.find((part) => typeof part?.text === 'string' && /^https?:\/\//.test(part.text.trim()))
  if (textUrlPart?.text) {
    return textUrlPart.text.trim()
  }

  const filePart = parts.find((part) => part?.fileData?.fileUri || part?.file_data?.file_uri)
  return filePart?.fileData?.fileUri || filePart?.file_data?.file_uri || ''
}

function stripProviderNoise(value) {
  return JSON.parse(
    JSON.stringify(value, (key, nestedValue) => {
      if (key === 'thoughtSignature') return undefined
      return nestedValue
    }),
  )
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    sendJson(response, 204, {})
    return
  }

  if (request.method === 'GET' && request.url === '/health') {
    sendJson(response, 200, { ok: true })
    return
  }

  if (request.method === 'GET' && request.url === '/api/providers') {
    sendJson(response, 200, {
      providers: [
        { id: 'aliyun', name: 'Alibaba Cloud DashScope', configured: Boolean(config.aliyun.apiKey) },
        { id: 'byteplus', name: 'BytePlus ModelArk / Volcengine Ark', configured: Boolean(config.byteplus.apiKey) },
        { id: 'image2', name: 'APIyi Image2 / OpenAI-compatible Images', configured: Boolean(config.image2.apiKey) },
        { id: 'nanobanana', name: 'APIyi Nano Banana', configured: Boolean(config.nanobanana.apiKey) },
        { id: 'seedance2', name: 'APIyi SeeDance 2.0 Video', configured: Boolean(config.seedance2.apiKey) },
        { id: 'apiyi-video', name: 'APIyi Sora / Veo Video', configured: Boolean(config.apiyiVideo.apiKey) },
        { id: 'icover-assets', name: 'icover.ai SeeDance Asset Library', configured: Boolean(config.icover.apiKey) },
        {
          id: 'lora-training',
          name: config.loraTraining.provider || 'LoRA training provider',
          configured: Boolean(config.loraTraining.baseUrl && (config.loraTraining.apiKey || (config.loraTraining.accessKey && config.loraTraining.secretKey))),
        },
      ],
    })
    return
  }

  if (request.method === 'POST' && request.url === '/api/lora/train') {
    try {
      const payload = await readJson(request)
      const result = await createLoraTrainingTask(payload)
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown LoRA training error',
      })
    }
    return
  }

  if (request.method === 'GET' && request.url?.startsWith('/api/lora/train/')) {
    try {
      const id = request.url.slice('/api/lora/train/'.length)
      const result = await getLoraTrainingTask(decodeURIComponent(id))
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown LoRA training status error',
      })
    }
    return
  }

  if (request.method === 'POST' && request.url === '/api/seedance-assets/presign') {
    try {
      const payload = await readJson(request)
      const result = await createIcoverPresign(payload)
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown SeeDance asset presign error',
      })
    }
    return
  }

  if (request.method === 'POST' && request.url === '/api/seedance-assets') {
    try {
      const payload = await readJson(request)
      const result = await createIcoverAsset(payload)
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown SeeDance asset ingest error',
      })
    }
    return
  }

  if (request.method === 'GET' && request.url?.startsWith('/api/seedance-assets/')) {
    try {
      const id = request.url.slice('/api/seedance-assets/'.length)
      const result = await getIcoverAsset(decodeURIComponent(id))
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown SeeDance asset status error',
      })
    }
    return
  }

  if (request.method === 'POST' && request.url === '/api/seedance-real-person/sessions') {
    try {
      const payload = await readJson(request)
      const result = await createIcoverRealPersonSession(payload)
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown real-person session error',
      })
    }
    return
  }

  if (request.method === 'GET' && request.url?.startsWith('/api/seedance-real-person/sessions/')) {
    try {
      const id = request.url.slice('/api/seedance-real-person/sessions/'.length)
      const result = await getIcoverRealPersonSession(decodeURIComponent(id))
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown real-person session status error',
      })
    }
    return
  }

  if (request.method === 'GET' && request.url?.startsWith('/api/generate/')) {
    try {
      const contentMatch = request.url.match(/^\/api\/generate\/apiyi-video\/([^/]+)\/content$/)
      if (contentMatch) {
        await proxyApiyiVideoContent(decodeURIComponent(contentMatch[1]), response)
        return
      }

      const [, , , provider, id] = request.url.split('/')
      const result = await getProviderJob(provider, id)
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown AI job status error',
      })
    }
    return
  }

  if (request.method === 'POST' && request.url === '/api/generate') {
    try {
      const payload = await readJson(request)
      const result = await callProvider(payload.provider, payload)
      sendJson(response, 200, result)
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown AI proxy error',
      })
    }
    return
  }

  if (request.method === 'POST' && request.url === '/api/image-tools') {
    try {
      const payload = await readJson(request)
      sendJson(response, 200, mockImageTool(payload))
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown image tool error',
      })
    }
    return
  }

  sendJson(response, 404, { error: 'Not found' })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`AI proxy listening on http://127.0.0.1:${port}`)
})
