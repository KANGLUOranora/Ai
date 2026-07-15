# AI provider integration

Provider keys must stay on the backend. The browser calls the local proxy:

```text
POST http://localhost:8787/api/generate
GET  http://localhost:8787/api/generate/:provider/:taskId
```

## Alibaba Cloud DashScope / Model Studio

Where to create the key:

1. Open Alibaba Cloud Model Studio.
2. Go to API Key management.
3. Create a DashScope API key.
4. Put it in `.env.local` as `ALIYUN_DASHSCOPE_API_KEY`.

Environment:

```env
AI_PROXY_MOCK="0"
ALIYUN_DASHSCOPE_API_KEY="your_dashscope_key"
ALIYUN_DASHSCOPE_BASE_URL="https://dashscope.aliyuncs.com"
ALIYUN_IMAGE_ENDPOINT="/api/v1/services/aigc/multimodal-generation/generation"
ALIYUN_IMAGE_MODEL="qwen-image-2.0-pro"
ALIYUN_VIDEO_ENDPOINT="/api/v1/services/aigc/video-generation/video-synthesis"
ALIYUN_VIDEO_TASK_ENDPOINT="/api/v1/tasks"
ALIYUN_VIDEO_MODEL="wan2.7-t2v-2026-06-12"
```

Image request shape used by the proxy:

```json
{
  "model": "qwen-image-2.0-pro",
  "input": {
    "messages": [
      {
        "role": "user",
        "content": [{ "text": "a product photo on wet stone" }]
      }
    ]
  },
  "parameters": {
    "size": "2048*2048",
    "n": 1
  }
}
```

Video request notes:

- `POST /api/v1/services/aigc/video-generation/video-synthesis`
- Header: `X-DashScope-Async: enable`
- Response usually returns a task id.
- Query result with `GET /api/v1/tasks/{task_id}`.
- For newer Alibaba workspace URLs, set `ALIYUN_DASHSCOPE_BASE_URL` to the workspace endpoint shown in Model Studio.

## BytePlus ModelArk / Volcengine Ark

Where to create the key:

1. Open BytePlus ModelArk or Volcengine Ark console.
2. Go to API key management.
3. Create an API key.
4. Put it in `.env.local` as `BYTEPLUS_ARK_API_KEY`.

Environment:

```env
AI_PROXY_MOCK="0"
BYTEPLUS_ARK_API_KEY="your_modelark_key"
BYTEPLUS_ARK_BASE_URL="https://ark.ap-southeast.bytepluses.com"
BYTEPLUS_IMAGE_ENDPOINT="/api/v3/images/generations"
BYTEPLUS_IMAGE_MODEL="seedream-3-0-t2i-250415"
BYTEPLUS_VIDEO_ENDPOINT="/api/v3/contents/generations/tasks"
BYTEPLUS_VIDEO_TASK_ENDPOINT="/api/v3/contents/generations/tasks"
BYTEPLUS_VIDEO_MODEL="seedance-1-0-lite-t2v-250428"
```

Image request shape used by the proxy:

```json
{
  "model": "seedream-3-0-t2i-250415",
  "prompt": "a product photo on wet stone",
  "size": "1024x1024",
  "response_format": "url"
}
```

Video request notes:

- `POST /api/v3/contents/generations/tasks`
- Response usually returns a task id.
- Query result through the task status endpoint configured by `BYTEPLUS_VIDEO_TASK_ENDPOINT`.

## Frontend model routing

The current frontend routes these display names:

- `Qwen Image` -> Alibaba Cloud image model
- `Wan Video` -> Alibaba Cloud video model
- `Seedream` -> BytePlus image model
- `Seedance` -> BytePlus video model
- `Image2` -> APIyi OpenAI-compatible image model

You can change the real upstream model ids through `.env.local` without changing frontend UI labels.

## APIyi Image2

APIyi is OpenAI API compatible. Use the OpenAI-style base URL and keep the key on the backend.

Environment:

```env
AI_PROXY_MOCK="0"
IMAGE2_API_KEY="your_apiyi_key"
IMAGE2_BASE_URL="https://api.apiyi.com/v1"
IMAGE2_IMAGE_ENDPOINT="/images/generations"
IMAGE2_IMAGE_MODEL="gpt-image-2"
```

Image request shape used by the proxy:

```json
{
  "model": "gpt-image-2",
  "prompt": "a product photo on wet stone",
  "response_format": "url"
}
```
