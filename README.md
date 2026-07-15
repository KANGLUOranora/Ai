# CreatorGrid AI

An overseas AI creator marketplace and generation studio MVP.

## Current build

- React + Vite frontend
- Marketplace, image/video generation studio, publishing flow, pricing, and admin surfaces
- Multilingual UI for English, Chinese, French, and Arabic, including RTL layout support for Arabic
- Mock image and video generation job flow that can later be replaced with a backend AI queue
- Environment placeholders for Supabase, PayPal, and AI provider proxy

## Run locally

```powershell
cd F:\global-ai-creator
npm install
npm run dev -- --host 127.0.0.1 --port 5174
```

Open http://127.0.0.1:5174/

## AI provider proxy

Provider keys must stay on the backend. The frontend calls `VITE_AI_API_BASE_URL`, and the local proxy routes jobs to Alibaba Cloud DashScope or BytePlus ModelArk / Volcengine Ark.

Run the proxy in a second terminal:

```powershell
cd F:\global-ai-creator
npm run ai:proxy
```

Then keep the frontend running on `http://127.0.0.1:5174/`.

Add real provider keys in `.env.local`:

```env
AI_PROXY_MOCK="0"
ALIYUN_DASHSCOPE_API_KEY="your_dashscope_key"
BYTEPLUS_ARK_API_KEY="your_byteplus_or_volcengine_ark_key"
IMAGE2_API_KEY="your_apiyi_key"
```

Current routing:

- `Qwen Image` and `Wan Video` route to Alibaba Cloud DashScope.
- `Seedream` and `Seedance` route to BytePlus ModelArk / Volcengine Ark.
- `Image2` routes to APIyi's OpenAI-compatible image API.
- Other models remain local mock jobs until their provider adapters are added.
- The AI image utility apps call `POST /api/image-tools`; they currently return mock results and are ready to route by `toolId`.

Detailed API setup notes are in `docs/ai-provider-integration.md`.

## Recommended next backend steps

1. Add Supabase Auth for email and Google login.
2. Add database tables for profiles, models, generation_jobs, credits, subscriptions, and review_queue.
3. Add PayPal Checkout for subscription plans and credit packs.
4. Add a backend AI API proxy so provider keys never appear in the browser.
   Recommended providers to start: OpenAI Images or fal.ai for image, Runway/Kling/Luma/Pika for video.
5. Add file storage with Cloudflare R2 or S3 for model previews and generated outputs.
