// Single source of truth, grounded in github.com/raghavatgit (19 public repos, language stats).

export const PROFILE = {
  name: 'Raghav Goyal',
  handle: 'raghavatgit',
  bio: "South Asian University '29",
  location: 'Delhi, India',
  university: 'South Asian University',
  batch: '2029',
  site: 'https://crag.web.app',
  portal: 'https://contactraghav.web.app',
  email: 'goyalraghav1289@gmail.com',
  discord: '@johnmaybesnow',
  github: 'https://github.com/raghavatgit',
  linkedin: 'https://www.linkedin.com/in/raghav-goyal-linkd/',
  youtube: 'https://www.youtube.com/@socrates-anxious',
  instagram: 'https://instagram.com/ykraghv',
  joined: 2026,
}

export const LANGUAGES: { name: string; pct: number; color: string }[] = [
  { name: 'JavaScript', pct: 67.1, color: '#F7DF1E' },
  { name: 'TypeScript', pct: 6.3, color: '#3B82F6' },
  { name: 'C#', pct: 5.9, color: '#A855F7' },
  { name: 'Dart', pct: 3.5, color: '#00E5FF' },
  { name: 'PowerShell', pct: 3.2, color: '#38BDF8' },
  { name: 'Python', pct: 2.6, color: '#22C55E' },
  { name: 'CSS', pct: 2.6, color: '#EC4899' },
  { name: 'HTML', pct: 2.4, color: '#FB923C' },
  { name: 'C++', pct: 1.8, color: '#F43F5E' },
  { name: 'Java', pct: 1.6, color: '#F59E0B' },
  { name: 'C', pct: 1.3, color: '#94A3B8' },
  { name: 'Rust', pct: 1.1, color: '#FF7849' },
]

export interface Skill {
  id: string
  label: string
}

export const SKILLS: Skill[] = [
  { id: 'rust', label: 'Rust' },
  { id: 'tauri', label: 'Tauri' },
  { id: 'winapi', label: 'Windows API' },
  { id: 'csharp', label: 'C#' },
  { id: 'wpf', label: 'WPF UI' },
  { id: 'powershell', label: 'PowerShell' },
  { id: 'cpp', label: 'C++' },
  { id: 'esp32', label: 'ESP32' },
  { id: 'lora', label: 'LoRa Radio' },
  { id: 'ble', label: 'Bluetooth LE' },
  { id: 'flutter', label: 'Flutter' },
  { id: 'python', label: 'Python' },
  { id: 'kalman', label: 'Smart Filter' },
  { id: 'tcn', label: 'Motion AI' },
  { id: 'fastapi', label: 'FastAPI' },
  { id: 'websockets', label: 'Live Streams' },
  { id: 'react', label: 'React' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'css3d', label: 'CSS 3D' },
  { id: 'threejs', label: 'Three.js' },
  { id: 'webaudio', label: 'Web Audio' },
  { id: 'firebase', label: 'Firebase' },
  { id: 'tailwind', label: 'Tailwind' },
]

export type LabId = 'mesh' | 'inertial' | 'cloak'

export interface Work {
  id: string
  title: string
  year: string
  kind: string
  line: string
  facts: string[]
  skills: string[]
  color: string
  brick: number
  repo?: string
  live?: string
  image?: string
  lab?: LabId
}

export const WORKS: Work[] = [
  {
    id: 'streamshield',
    title: 'StreamShield',
    year: '2026',
    kind: 'Screen privacy',
    line: 'Cloaks private windows from OBS, Discord, and Zoom.',
    facts: ['Windows display privacy flag', '< 25 MB memory', 'Rust + Tauri core'],
    skills: ['rust', 'tauri', 'winapi', 'typescript', 'react'],
    color: '#FF4757',
    brick: 0,
    repo: 'https://github.com/raghavatgit/StreamShield',
    image: '/assets/projects/streamshield-logo.png',
    lab: 'cloak',
  },
  {
    id: 'anxiouslyoptimized',
    title: 'AnxiouslyOptimized',
    year: '2026',
    kind: 'Windows speedup',
    line: '275 KB Windows tuner that launches in under 50 ms.',
    facts: ['Win 10 & 11 engine', 'Auto restore backups', 'Zero external runtimes'],
    skills: ['csharp', 'wpf', 'powershell', 'winapi'],
    color: '#0066FF',
    brick: 1,
    repo: 'https://github.com/raghavatgit/AnxiouslyOptimized',
  },
  {
    id: 'aegis-raksha',
    title: 'Aegis-Raksha',
    year: '2026',
    kind: 'Offline mesh',
    line: 'Long-range LoRa radios relaying SOS alerts off-grid.',
    facts: ['Smart hop loop guard', 'Offline Bluetooth app', 'USB field telemetry'],
    skills: ['cpp', 'esp32', 'lora', 'ble', 'flutter', 'python'],
    color: '#FFA502',
    brick: 4,
    repo: 'https://github.com/raghavatgit/Aegis-Raksha',
    lab: 'mesh',
  },
  {
    id: 'navdrishti',
    title: 'NavDrishti',
    year: '2026',
    kind: 'Indoor tracking',
    line: 'Tracks footsteps inside tunnels and buildings without GPS.',
    facts: ['6-axis motion AI', 'Zero-velocity drift reset', 'SIH 2026 build'],
    skills: ['python', 'tcn', 'kalman', 'javascript'],
    color: '#00E676',
    brick: 3,
    repo: 'https://github.com/raghavatgit/NavDrishti',
    lab: 'inertial',
  },
  {
    id: 'bitverse-agrostat',
    title: 'Bitverse Agrostat',
    year: '2026',
    kind: 'Smart farming',
    line: 'Live ESP32 soil probes streaming into a crop-risk view.',
    facts: ['NPK & moisture stream', 'FastAPI risk model', 'Live React charts'],
    skills: ['esp32', 'python', 'fastapi', 'websockets', 'react'],
    color: '#10B981',
    brick: 5,
    repo: 'https://github.com/raghavatgit/Bitverse-Agrostat',
  },
  {
    id: 'contactme',
    title: 'ContactMe',
    year: '2026',
    kind: 'CSS 3D',
    line: 'Velocity-tilted 3D space in pure CSS under 15 KB.',
    facts: ['< 1 ms frame loop', '15 KB gzipped', 'Firebase edge'],
    skills: ['css3d', 'javascript', 'firebase'],
    color: '#8B5CF6',
    brick: 5,
    repo: 'https://github.com/raghavatgit/ContactMe',
    live: 'https://contactraghav.web.app',
  },
  {
    id: 'sidereal',
    title: 'Sidereal',
    year: '2026',
    kind: '3D space sim',
    line: 'Flyable spacecraft inside a live 3D gravity system.',
    facts: ['Real orbital gravity', 'Custom GLSL sun glow', 'Locked 60 FPS'],
    skills: ['threejs', 'typescript', 'javascript'],
    color: '#00F0FF',
    brick: 2,
    image: '/assets/projects/sidereal.png',
  },
  {
    id: 'vencord-ytm-player',
    title: 'YTM Player',
    year: '2026',
    kind: 'Audio plugin',
    line: 'YouTube Music inside Discord with ambient album lighting.',
    facts: ['Auto loudness balance', 'Zero-lag playback', 'Live Discord status'],
    skills: ['typescript', 'react', 'webaudio'],
    color: '#38BDF8',
    brick: 7,
    repo: 'https://github.com/raghavatgit/vencord-ytm-player',
  },
  {
    id: 'brandnest',
    title: 'BrandNest',
    year: '2026',
    kind: '4K showcase',
    line: 'Zero-buffer 4K brand reel platform.',
    facts: ['Instant 4K start', 'Zero layout shift', 'Custom display type'],
    skills: ['react', 'tailwind', 'typescript'],
    color: '#EC4899',
    brick: 6,
    image: '/assets/projects/brandnest.png',
  },
  {
    id: 'orbit-smartcity',
    title: 'Orbit SmartCity',
    year: '2026',
    kind: 'City portal',
    line: 'Unified transit, civic services, and dispatch hub.',
    facts: ['React 18 + Vite', 'Tailwind system', 'Modular routing'],
    skills: ['react', 'tailwind', 'javascript'],
    color: '#6366F1',
    brick: 1,
    repo: 'https://github.com/raghavatgit/Orbit-SmartCity',
  },
]

export const STATS = [
  { value: 910, suffix: '+', label: 'Commits (2026)' },
  { value: 210, suffix: '+', label: 'DSA solved' },
  { value: 110, suffix: '+', label: 'Systems notes' },
  { value: 19, suffix: '', label: 'Public repos' },
]

export const SERVICES = [
  { n: '01', title: 'Native apps', line: 'C#, Rust & Tauri desktop tools.' },
  { n: '02', title: '3D web', line: 'Spatial interfaces with tiny bundles.' },
  { n: '03', title: 'MVPs', line: 'Concept to live cloud product.' },
]
