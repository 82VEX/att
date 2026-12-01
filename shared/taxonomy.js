// Shared between the collectors (Node) and the UI (Vite). Plain ESM so both can import it.

/** @typedef {{ key: string, group: string, label: string }} Category */

/** @type {Category[]} */
export const CATEGORIES = [
  { key: 'image-gen', group: '이미지', label: '이미지 생성' },
  { key: 'image-edit', group: '이미지', label: '편집 · 인페인트' },
  { key: 'upscale', group: '이미지', label: '업스케일 · 복원' },
  { key: 'lora-style', group: '이미지', label: 'LoRA · 스타일' },

  { key: 'video-gen', group: '영상', label: '영상 생성' },
  { key: 'video-edit', group: '영상', label: '영상 편집' },
  { key: 'interpolate', group: '영상', label: '보간 · 프레임' },

  { key: 'segmentation', group: '마스크 · 분리', label: '세그멘테이션' },
  { key: 'roto-matting', group: '마스크 · 분리', label: '로토 · 매팅' },
  { key: 'bg-remove', group: '마스크 · 분리', label: '배경 제거' },

  { key: 'gen-3d', group: '3D · 모션', label: '3D 생성' },
  { key: 'pose-mocap', group: '3D · 모션', label: '포즈 · 모캡' },
  { key: 'tracking', group: '3D · 모션', label: '트래킹' },

  { key: 'tts-voice', group: '오디오', label: '음성 · TTS' },
  { key: 'music', group: '오디오', label: '음악 생성' },
  { key: 'lipsync', group: '오디오', label: '립싱크' },

  { key: 'control', group: '기타', label: '컨트롤 · 조건' },
  { key: 'tools', group: '기타', label: '툴 · 워크플로우' },
  { key: 'research', group: '기타', label: '연구 · 논문' },
  { key: 'uncategorized', group: '기타', label: '미분류' },
]

export const CATEGORY_GROUPS = ['이미지', '영상', '마스크 · 분리', '3D · 모션', '오디오', '기타']

export const SOURCES = [
  { key: 'huggingface', label: 'Hugging Face', color: '#ffb400' },
  { key: 'civitai', label: 'Civitai', color: '#3ba9ff' },
  { key: 'github', label: 'GitHub', color: '#8b8b8b' },
  { key: 'reddit', label: 'Reddit', color: '#ff4500' },
  { key: 'comfy', label: 'ComfyUI', color: '#00d4aa' },
  { key: 'replicate', label: 'Replicate', color: '#ea4c89' },
  { key: 'fal', label: 'fal.ai', color: '#7c5cff' },
  { key: 'arxiv', label: 'arXiv', color: '#b31b1b' },
  { key: 'youtube', label: 'YouTube', color: '#ff0033' },
  { key: 'facebook', label: 'Facebook', color: '#1877f2' },
  { key: 'rss', label: 'RSS · 기타', color: '#f59e0b' },
  { key: 'manual', label: '직접 추가', color: '#22c55e' },
]

// Keyword rules. Matched case-insensitively against title + tags + description.
// A single item can land in several categories; all matches are kept.
const RULES = [
  ['lipsync', ['lipsync', 'lip-sync', 'lip sync', 'talking head', 'talking-head', 'wav2lip', 'latentsync', 'sadtalker', 'echomimic', 'hallo', 'float']],
  ['tts-voice', ['text-to-speech', 'text to speech', 'tts', 'voice clone', 'voice-clone', 'speech synthesis', 'speech-to-text', 'asr', 'whisper', 'vits', 'rvc', 'xtts', 'f5-tts', 'kokoro', 'chatterbox', 'voice conversion', 'speaker', 'audio-to-audio', 'automatic-speech-recognition', 'text-to-audio']],
  ['music', ['music generation', 'text-to-music', 'musicgen', 'audiocraft', 'stable audio', 'suno', 'riffusion', 'ace-step', 'song', 'sound effect', 'foley', 'audio generation']],

  ['bg-remove', ['background removal', 'remove background', 'background-removal', 'rembg', 'briarmbg', 'rmbg', 'birefnet', 'inspyrenet', 'transparent background', 'cutout', '누끼']],
  ['roto-matting', ['matting', 'rotoscop', 'roto', 'alpha matte', 'trimap', 'video matting', 'robust video matting', 'rvm', 'matteanything', 'human matting', 'green screen', 'keying']],
  ['segmentation', ['segmentation', 'segment anything', 'sam2', 'sam-2', 'sam ', 'instance segmentation', 'semantic segmentation', 'panoptic', 'grounded-sam', 'grounding dino', 'groundingdino', 'mask generation', 'image-segmentation', 'mask2former', 'oneformer', 'yolo-seg']],

  ['interpolate', ['frame interpolation', 'interpolation', 'rife', 'film ', 'optical flow', 'slow motion', 'slowmo', 'fps boost', 'gimm-vfi', 'vfi']],
  ['video-edit', ['video editing', 'video-to-video', 'video to video', 'v2v', 'video inpainting', 'video style transfer', 'propainter', 'rerender', 'tokenflow', 'video outpainting', 'video restoration', 'video relight', 'video upscal']],
  ['video-gen', ['text-to-video', 'text to video', 'image-to-video', 'image to video', 't2v', 'i2v', 'video generation', 'video diffusion', 'video model', 'wan2', 'wan 2', 'wanvideo', 'hunyuanvideo', 'hunyuan video', 'cogvideo', 'ltx-video', 'ltxvideo', 'mochi', 'animatediff', 'svd', 'stable video', 'veo', 'kling', 'sora', 'seedance', 'pyramid-flow', 'open-sora', 'framepack', 'videocrafter', 'dynamicrafter', 'allegro', 'easyanimate', 'vace', 'skyreels', 'magi-1', 'lumina-video', 'ruyi']],

  ['upscale', ['upscal', 'super resolution', 'super-resolution', 'esrgan', 'real-esrgan', 'swinir', 'hat ', '4x-', '2x-', 'restoration', 'face restoration', 'gfpgan', 'codeformer', 'denois', 'deblur', 'supir', 'ccsr', 'stablesr', 'seesr', 'invsr']],
  ['image-edit', ['inpaint', 'outpaint', 'image editing', 'image-to-image', 'instruct', 'ip2p', 'relight', 'object removal', 'face swap', 'faceswap', 'instantid', 'photomaker', 'pulid', 'ic-light', 'omnigen', 'flux-fill', 'kontext', 'qwen-image-edit', 'try-on', 'tryon', 'virtual try', 'image-editing', 'nano banana', 'seededit']],
  ['lora-style', ['lora', 'locon', 'lycoris', 'dora ', 'style transfer', 'embedding', 'textual inversion', 'hypernetwork', 'slider', 'character lora', 'style lora', 'ti ']],
  ['image-gen', ['text-to-image', 'text to image', 't2i', 'image generation', 'diffusion model', 'checkpoint', 'stable diffusion', 'sdxl', 'sd 1.5', 'sd15', 'sd3', 'flux', 'pony', 'illustrious', 'noobai', 'chroma', 'hidream', 'lumina', 'kolors', 'playground', 'pixart', 'auraflow', 'sana', 'qwen-image', 'seedream', 'midjourney', 'imagen', 'dall-e', 'janus']],

  ['pose-mocap', ['pose estimation', 'openpose', 'dwpose', 'motion capture', 'mocap', 'smpl', 'body tracking', 'hand tracking', 'keypoint', 'skeleton', 'animatable', 'retarget', 'motion transfer', 'champ', 'animate anyone', 'mimicmotion', 'unianimate']],
  ['tracking', ['object tracking', 'point tracking', 'cotracker', 'tapir', 'camera tracking', 'visual odometry', 'slam', 'track anything', 'bytetrack', 'deepsort', 'megasam', 'camera pose']],
  ['gen-3d', ['3d generation', 'text-to-3d', 'image-to-3d', 'mesh', 'gaussian splat', 'splatting', '3dgs', 'nerf', 'trellis', 'hunyuan3d', 'triposr', 'tripo', 'instantmesh', 'craftsman', 'zero123', 'sf3d', 'unique3d', 'point cloud', 'texture generation', 'uv unwrap', 'partcrafter', 'depth anything', 'depth estimation', 'normal map']],

  ['control', ['controlnet', 'ip-adapter', 'ipadapter', 't2i-adapter', 'conditioning', 'canny', 'depth map', 'scribble', 'lineart', 'softedge', 'tile ', 'union-controlnet', 'redux', 'reference-only', 'regional prompt']],
  // Deliberately excludes library/format tags like `diffusers`, `safetensors` and
  // `gguf`: those describe how a model was packaged, not a tool you install.
  ['tools', ['comfyui', 'comfy-', 'custom node', 'custom_node', 'node pack', 'webui', 'a1111', 'automatic1111', 'invokeai', 'swarmui', 'extension', 'workflow', 'trainer', 'training script', 'kohya', 'onetrainer', 'ai-toolkit', 'nunchaku', 'sageattention', 'teacache']],
  ['research', ['arxiv', 'we propose', 'benchmark', 'ablation', 'state-of-the-art', 'sota']],
]

// Categories that only describe an item when nothing more specific applies.
const WEAK = new Set(['tools', 'research', 'uncategorized'])

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Short keywords ("sam", "flux", "t2v") must match as whole words or they fire on
// every substring; longer phrases are safe to match anywhere.
function compile(words) {
  const exact = []
  const loose = []
  for (const w of words) {
    const t = w.trim()
    if (!t) continue
    if (t.length <= 5 && /^[a-z0-9.\-]+$/.test(t)) exact.push(escapeRe(t))
    else loose.push(escapeRe(t))
  }
  const parts = []
  if (exact.length) parts.push(`(?<![a-z0-9])(?:${exact.join('|')})s?(?![a-z0-9])`)
  if (loose.length) parts.push(`(?:${loose.join('|')})`)
  return new RegExp(parts.join('|'), 'i')
}

const MATCHERS = RULES.map(([key, words]) => [key, compile(words)])

// Pipeline tags from Hugging Face map straight onto categories, no guessing needed.
export const HF_PIPELINE_MAP = {
  'text-to-image': 'image-gen',
  'image-to-image': 'image-edit',
  'inpainting': 'image-edit',
  'text-to-video': 'video-gen',
  'image-to-video': 'video-gen',
  'video-to-video': 'video-edit',
  'image-segmentation': 'segmentation',
  'mask-generation': 'segmentation',
  'depth-estimation': 'gen-3d',
  'image-to-3d': 'gen-3d',
  'text-to-3d': 'gen-3d',
  'text-to-speech': 'tts-voice',
  'text-to-audio': 'music',
  'automatic-speech-recognition': 'tts-voice',
  'audio-to-audio': 'tts-voice',
  'keypoint-detection': 'pose-mocap',
  'object-detection': 'segmentation',
  'image-feature-extraction': 'control',
  'unconditional-image-generation': 'image-gen',
}

/**
 * Assign categories from free text.
 * @param {string} text  title + tags + description, already joined
 * @param {string[]} [seed]  categories already known from structured metadata
 * @returns {string[]}
 */
export function classify(text, seed = []) {
  const hay = ` ${String(text || '').toLowerCase()} `
  const seeded = new Set(seed.filter(Boolean))
  const hits = new Set(seeded)
  for (const [key, re] of MATCHERS) {
    if (re.test(hay)) hits.add(key)
  }
  // Drop weak categories once a concrete capability matched - unless the caller
  // seeded them from structured metadata, which is authoritative (a GitHub repo
  // really is a tool even when it also does video generation).
  if ([...hits].some((k) => !WEAK.has(k))) {
    for (const w of WEAK) {
      if (!seeded.has(w)) hits.delete(w)
    }
  }
  if (hits.size === 0) hits.add('uncategorized')
  return [...hits]
}
