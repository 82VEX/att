// 메인 화면에 올릴 항목을 가려낸다. 수집기와 화면이 같은 판정을 쓰도록 공유한다.
//
// 기준은 "인기"가 아니라 "누가 냈는가"다. 2026-12-04 에 실제 데이터 5,749개를
// 분석해보니 다운로드 상위권은 전부 개인이 만든 체크포인트 병합물과 캐릭터
// LoRA 였다. LTX·Flux·Wan 같은 큰 발표는 공식 계정·GitHub·블로그에서 나오고,
// Civitai 는 구조적으로 개인 제작물 창고다.

/** 큰 모델·도구를 실제로 발표하는 곳. Hugging Face 계정명과 GitHub 소유자명. */
export const OFFICIAL_ORGS = new Set(
  [
    // 영상
    'Lightricks', 'Wan-AI', 'Wan-Video', 'tencent', 'Tencent-Hunyuan', 'genmo',
    'rhymes-ai', 'THUDM', 'zai-org', 'Skywork', 'ByteDance', 'ByteDance-Seed',
    'bytedance-research', 'Alibaba-Research', 'alibaba-pai', 'Kwai-Kolors',
    'hpcai-tech', 'Vchitect', 'FastVideo',
    // 이미지
    'black-forest-labs', 'stabilityai', 'stability-ai', 'Qwen', 'Alibaba-NLP',
    'kandinskylab', 'krea', 'OpenMOSS-Team', 'playgroundai', 'PixArt-alpha',
    'Efficient-Large-Model', 'briaai', 'Salesforce', 'deepseek-ai',
    // 마스크·3D·보조
    'facebook', 'facebookresearch', 'ZhengPeng7', 'Ultralytics', 'apple',
    'google', 'google-deepmind', 'microsoft', 'nvidia', 'NVIDIA', 'openai',
    'Tencent-AILab', 'TencentARC', 'VAST-AI', 'tencent-hunyuan3d',
    // 오디오
    'SWivid', 'fishaudio', 'coqui', 'suno-ai', 'MiniMaxAI', 'minimax',
    // 생태계 (도구·노드·학습)
    'comfyanonymous', 'Comfy-Org', 'huggingface', 'kijai', 'city96', 'ltdrdata',
    'lllyasviel', 'ostris', 'bmaltais', 'cubiq', 'rgthree', 'Kosinkadink',
    'danielgatis', 'xinntao', 'Lightricks-Research',
  ].map((s) => s.toLowerCase())
)

/** 캐릭터 LoRA 가 얹히는 애니 그림체 체크포인트. 이걸 기반으로 한 LoRA 가 노이즈의 본체다. */
const ANIME_BASES = [
  'illustrious', 'anima', 'pony', 'noobai', 'animagine', 'ntrmix', 'novaanime',
  'nova anime', 'wai-', 'hassaku', 'autismmix',
]

/**
 * 흔치 않은 작업 분야. 영상·VFX 쪽에서 쓰는 것들이라, 숫자가 작아도
 * "독특한 것"으로 쳐서 메인에 올린다.
 * segmentation 과 bg-remove 는 일부러 뺐다. 항목이 각각 232·171개로 너무 넓고,
 * 자동 분류가 캐릭터 LoRA 를 자주 여기에 넣는다.
 */
const RARE_CATEGORIES = [
  'roto-matting', 'tracking', 'video-edit', 'lipsync', 'interpolate', 'pose-mocap',
]

/**
 * 원본 모델을 받아다 형식만 바꿔 다시 올린 것. 개인이 수백 개씩 찍어낸다.
 * 공식 계정이 직접 낸 양자화판은 이 규칙에 걸리지 않는다(위에서 먼저 통과한다).
 */
const REPACK_WORDS = 'gguf|awq|gptq|fp8|fp4|nvfp4|int4|int8|w4a8|w8a8|bnb|4bit|8bit|mlx|onnx|openvino|tensorrt|safetensors|quantiz\\w*|diffusers'
const REPACK_RE = new RegExp(`\\b(${REPACK_WORDS})\\b`, 'i')
// 같은 패턴의 전역판. test() 와 replace() 가 lastIndex 를 공유하면 안 되므로 따로 둔다.
const REPACK_RE_ALL = new RegExp(`\\b(${REPACK_WORDS})\\b`, 'gi')

/**
 * "oobabooga-webui", "automatic1111-local-ai", "trellis-3d-cuda" 처럼 남의 유명
 * 프로젝트 이름 뒤에 꼬리표만 붙인 재배포본. 설치 파일을 미끼로 쓰는 계정들이다.
 * 원작자는 이 검사에 닿기 전에 공식 계정으로 먼저 통과한다.
 */
const GH_REPOST_RE =
  /-(portable|x64|x86|cuda|local-ai|webui|installer|setup|windows|offline|standalone|download|free|crack|latest)$/i

const lower = (s) => String(s || '').toLowerCase()
const num = (item, key) => Number(item?.stats?.[key]) || 0

/**
 * 분야가 잡히지 않은 것. 큰 계정들은 LLM·로보틱스·임베딩 모델도 같이 쏟아내는데
 * 영상/이미지 작업과는 무관하다. 자동 분류가 아무 분야도 못 붙였다면 그런 것이다.
 */
const OFFTOPIC = ['uncategorized', 'research']

function hasRelevantCategory(item) {
  return (item.categories || []).some((c) => !OFFTOPIC.includes(c))
}

/** 발표처가 공식 계정인가. */
export function isOfficial(item) {
  const who = lower(item.author || item.subtitle).replace(/^u\//, '')
  if (!who) return false
  if (OFFICIAL_ORGS.has(who)) return true
  // GitHub 은 "소유자/리포" 형태가 섞여 들어온다.
  return OFFICIAL_ORGS.has(who.split('/')[0])
}

/** 명백한 쓰레기. 어느 화면에서도 가치가 없다기보다, 메인에는 절대 올리지 않는다. */
export function isNoise(item) {
  if (item.kind === 'lora') {
    const base = lower(item.baseModel).replace(/\s+/g, '')
    if (ANIME_BASES.some((a) => base.includes(a.replace(/\s+/g, '')))) return true
  }
  // Hugging Face 는 받은 사람도 좋아요도 없는 빈 껍데기가 72% 다.
  if (item.source === 'huggingface' && !num(item, 'downloads') && !num(item, 'likes')) return true
  if (item.source === 'github' && item.kind === 'repo') {
    const stars = num(item, 'stars')
    const forks = num(item, 'forks')
    // 별 몇 개짜리는 대부분 태그를 도배한 스팸이다.
    if (stars < 5) return true
    // 별을 사서 붙인 것. 2026-12-04 기준 별 100개 이상 리포 56개 중 41개가
    // 포크 0개였다. 진짜 프로젝트는 별이 수백 개면 포크가 수십 개 따라붙는다.
    if (stars >= 50 && forks === 0) return true
    // 포크까지 같이 사는 경우도 있지만 비율이 티가 난다. 실제 측정값으로
    // 진짜는 2~18:1, 산 것은 36~40:1 이었다.
    if (stars >= 100 && stars / forks > 28) return true
    // 남의 유명 프로젝트 이름에 꼬리표만 붙여 올린 재배포본.
    if (GH_REPOST_RE.test(item.title)) return true
  }
  return false
}

/**
 * 메인 화면에 올릴 항목인가.
 * 여기서 false 라도 "전체보기"에는 그대로 나온다. 버리는 게 아니라 자리를 나누는 것.
 */
export function isMain(item) {
  if (isNoise(item)) return false

  // 모델·글은 분야가 잡힌 것만. 영상 쪽 계정이라도 LLM 을 같이 내놓기 때문이다.
  // 영상·채널·릴리스는 제목만으로 분류가 어려워 이 규칙에서 뺀다.
  if ((item.source === 'huggingface' || item.source === 'rss') && !hasRelevantCategory(item)) {
    return false
  }

  // 공식 계정이 낸 것은 숫자와 무관하게 통과. 발표 당일에는 다운로드가 0 이다.
  if (isOfficial(item)) return true

  // 아래부터는 비공식 계정이다. 원본을 받아다 형식만 바꿔 올린 것은 제외한다.
  if (REPACK_RE.test(item.title)) return false

  // 손으로 고른 소스들. 채널·피드·모델 목록 자체가 이미 큐레이션이다.
  if (item.source === 'youtube' || item.source === 'rss' || item.source === 'fal') return true

  // 감시 중인 리포의 릴리스. 쓰는 도구가 올라갔다는 소식이다.
  if (item.source === 'github' && item.kind === 'release') return true
  // 포크가 따라붙은 리포만. 별 수만 보면 사서 붙인 것이 그대로 올라온다.
  if (item.source === 'github' && num(item, 'stars') >= 300 && num(item, 'forks') >= 5) return true

  // 많이 쓰이는 ComfyUI 노드.
  if (item.source === 'comfy' && num(item, 'downloads') >= 5000) return true

  // 남은 Civitai 는 전부 개인 제작물이라 메인에 올리지 않는다. 캐릭터 LoRA 2,803개가
  // 여기 있고, 자동 분류가 그중 일부를 엉뚱한 분야로 넣기 때문에 아래 "독특한 것"
  // 규칙보다 먼저 끊어야 한다.
  if (item.source === 'civitai') return false

  // 흔치 않은 분야의 물건은 작아도 올린다 - 선생님이 말한 "독특한 것".
  const rare = (item.categories || []).some((c) => RARE_CATEGORIES.includes(c))
  if (rare && (num(item, 'downloads') >= 100 || num(item, 'likes') >= 3 || num(item, 'stars') >= 50)) {
    return true
  }

  // Hugging Face 의 비공식 모델은 어느 정도 쓰여야 올린다.
  if (item.source === 'huggingface' && item.kind === 'model') {
    return num(item, 'downloads') >= 1000 || num(item, 'likes') >= 10
  }

  return false
}

/**
 * 사실상 같은 소식을 한 줄로 줄인다. ComfyUI_frontend 처럼 패치 릴리스를 하루에
 * 몇 번씩 내는 리포가 메인을 혼자 차지하는 것을 막는다.
 *
 * 묶는 기준은 "같은 발표처 + 같은 이름(버전 번호를 뗀 것)"이고, 그중 가장 새것만
 * 남긴다. 입력은 최신순으로 정렬돼 있어야 한다.
 */
export function collapseDuplicates(items) {
  const seen = new Set()
  const out = []
  for (const item of items) {
    const who = lower(item.author || item.subtitle)
    // "ComfyUI_frontend v1.62.0" -> "comfyui frontend"
    // "Kandinsky-ImageSR-2.0-INT8" 과 "...-GGUF" -> 둘 다 "kandinsky imagesr"
    const name = lower(item.title)
      .replace(/\bv?\d+(\.\d+)+\S*/g, ' ')
      .replace(REPACK_RE_ALL, ' ')
      .replace(/[^a-z0-9가-힣]+/g, ' ')
      .trim()
    const stamp = `${item.source}|${who}|${name}`
    if (!name || seen.has(stamp)) continue
    seen.add(stamp)
    out.push(item)
  }
  return out
}
