export type KingdomSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type KingdomTimeMode = 'day' | 'night';
export type AdventurerClass = 'knight' | 'mage' | 'engineer';

export interface AtelierProject {
  id: string;
  category: 'flagship' | 'workflow' | 'backend' | 'operations' | 'profile';
  categoryLabel: string;
  name: string;
  shortLabel: string;
  tagline: string;
  badge: string;
  accent: string;
  roofTone: 'teal' | 'plum' | 'crimson' | 'emerald';
  tileX: number;
  tileY: number;
  doorTileX: number;
  doorTileY: number;
  spawnTileX: number;
  spawnTileY: number;
  kind: 'atelier' | 'monument';
  summary: string;
  highlights: string[];
  stack: string[];
  judgmentNote: string;
}

export interface AdventurerInfo {
  id: AdventurerClass;
  name: string;
  role: string;
  blurb: string;
}

export const ADVENTURER_CLASSES: readonly AdventurerInfo[] = [
  {
    id: 'knight',
    name: '기사',
    role: 'System Guardian',
    blurb: '운영 중인 시스템의 경계를 읽고 안전하게 바꿉니다.',
  },
  {
    id: 'mage',
    name: '마법사',
    role: 'AI Workflow',
    blurb: '에이전트와 검증 루프로 반복 작업을 줄입니다.',
  },
  {
    id: 'engineer',
    name: '엔지니어',
    role: 'Full-Stack & 3D',
    blurb: '화면·API·DB·3D 뷰어 흐름을 하나로 연결합니다.',
  },
] as const;

export interface KingdomTrack {
  id: string;
  title: string;
  src: string;
  subtitle: string;
}

export const KINGDOM_TRACKS: readonly KingdomTrack[] = [
  {
    id: 'village-day',
    title: 'Citadel Morning',
    subtitle: 'Full-Stack Courtyard',
    src: '/assets/audio/village-day.mp3',
  },
  {
    id: 'forest-day',
    title: 'Whispering Meadow',
    subtitle: 'Outer Road & Woods',
    src: '/assets/audio/forest-day.mp3',
  },
  {
    id: 'coast-day',
    title: 'Riverbridge Breeze',
    subtitle: 'East Crossing',
    src: '/assets/audio/coast-day.mp3',
  },
  {
    id: 'night',
    title: 'Lanterns After Dusk',
    subtitle: 'Night Watch',
    src: '/assets/audio/night.mp3',
  },
] as const;

/**
 * Source-grounded portfolio entries from docs/content-map.md and DESIGN-BRIEF.md.
 * Keeps private resume fields strictly excluded.
 */
export const KINGDOM_ATELIERS: readonly AtelierProject[] = [
  {
    id: 'awp-bim',
    category: 'flagship',
    categoryLabel: '핵심 경력',
    name: 'AWP · 3D/BIM 아틀리에',
    shortLabel: 'AWP · 3D/BIM',
    tagline: '건설·플랜트 업무 시스템과 3D/BIM 뷰어 개발 및 검증',
    badge: 'MAIN',
    accent: '#4cc9f0',
    roofTone: 'teal',
    tileX: 10,
    tileY: 10,
    doorTileX: 12.5,
    doorTileY: 14,
    spawnTileX: 12.5,
    spawnTileY: 14.9,
    kind: 'atelier',
    summary:
      '건설·플랜트 현장의 Workpackage, IWP, BIM 할당, 도면·문서·MTO 및 리비전 이력을 다루는 업무 웹 시스템과 3D/BIM 뷰어를 개발·검증했습니다.',
    highlights: [
      'Next.js · React · TypeScript 기반 업무 화면과 MUI · AG Grid 대용량 목록/입력 UI 구현',
      'Spring Boot REST API · PostgreSQL/MS SQL · MyBatis · JWT Stateless 인증 흐름 설계',
      'xeokit SDK / XKT 기반 3D 뷰어의 tile·LOD, selection, hide, x-ray, clipping, camera fit 검증',
      'pgvector 기반 문서/데이터 검색 흐름과 AI/Copilot 연동 구조 검토 및 구현',
    ],
    stack: ['Next.js', 'React', 'TypeScript', 'MUI', 'AG Grid', 'Spring Boot', 'MyBatis', 'xeokit / XKT', 'pgvector'],
    judgmentNote:
      '복잡한 3D 모델과 업무 그리드가 맞물릴 때, 화면 편의성보다 데이터 정합성과 변경 영향 범위를 먼저 확인합니다.',
  },
  {
    id: 'ai-workflow',
    category: 'workflow',
    categoryLabel: 'AI 워크플로우',
    name: 'AI 워크플로우 공방',
    shortLabel: 'AI 워크플로우',
    tagline: '판단 대체가 아닌 반복 제거를 위한 에이전트 개발 루프',
    badge: 'AI',
    accent: '#c084fc',
    roofTone: 'plum',
    tileX: 21,
    tileY: 10,
    doorTileX: 23.5,
    doorTileY: 14,
    spawnTileX: 23.5,
    spawnTileY: 14.9,
    kind: 'atelier',
    summary:
      'GPT, Cursor, Codex, OpenCode와 AGENTS.md, Skills, MCP, subagent/workflow 구성을 실무 코드 탐색·비교·리팩터링·반복 검증에 적용합니다.',
    highlights: [
      'AGENTS.md와 도메인별 SKILL.md로 프로젝트 규칙·레이어 경계·검증 기준을 명시화',
      'MCP 도구와 역할 프롬프트로 코드베이스 탐색 및 구현 대안 비교 시간 단축',
      '문서화·테스트·회귀 검증 반복을 자동화해 최종 설계 판단에 시간을 집중',
      '자동 생성 코드를 그대로 믿지 않고 diff·테스트·실제 동작으로 교차 검증',
    ],
    stack: ['GPT', 'Cursor', 'Codex', 'OpenCode', 'AGENTS.md', 'Skills', 'MCP', 'Subagent Workflow'],
    judgmentNote:
      'AI는 판단을 대신하는 도구가 아니라, 검색·초안·검증 반복을 줄여 개발자가 핵심 결정에 집중하게 만드는 장치입니다.',
  },
  {
    id: 'fullstack-api',
    category: 'backend',
    categoryLabel: '서비스 · API',
    name: '풀스택 · API 대장간',
    shortLabel: '풀스택 · API',
    tagline: '문자 발송 서버, 앱 API, 관리자 페이지와 AWS 운영 흐름',
    badge: 'API',
    accent: '#fb7185',
    roofTone: 'crimson',
    tileX: 10,
    tileY: 17,
    doorTileX: 12.5,
    doorTileY: 21,
    spawnTileX: 12.5,
    spawnTileY: 21.9,
    kind: 'atelier',
    summary:
      'Java/Spring 기반 문자 발송 서버와 웹 서비스, 모바일 앱 API 및 관리자 페이지를 구축하고 AWS 환경에서 배포·운영했습니다.',
    highlights: [
      'Java · Spring Boot · REST API 기반 백엔드 서비스와 Vue.js 프론트엔드 연동',
      'AWS EC2 · S3 · CloudFront · RDS 구성과 CI/CD 배포 파이프라인 운영',
      '앱·웹 간 API 계약 관리, 관리자 기능 개선 및 운영 중 장애 원인 추적·대응',
      '화면부터 API, DB 쿼리, 서버 로그까지 단일 흐름으로 연결해 디버깅',
    ],
    stack: ['Java', 'Spring Boot', 'REST API', 'Vue.js', 'AWS EC2/S3/RDS', 'CloudFront', 'CI/CD'],
    judgmentNote:
      '새 기능을 빠르게 붙이는 것보다 운영 중인 트래픽과 기존 데이터 흐름을 깨뜨리지 않는 변경 단위를 잡는 데 집중합니다.',
  },
  {
    id: 'legacy-ops',
    category: 'operations',
    categoryLabel: '운영 · 유지보수',
    name: '운영 · 유지보수 서고',
    shortLabel: '운영 · 유지보수',
    tagline: 'PHP/CodeIgniter 레거시부터 시작된 실전 운영 기반',
    badge: 'OPS',
    accent: '#4ade80',
    roofTone: 'emerald',
    tileX: 21,
    tileY: 17,
    doorTileX: 23.5,
    doorTileY: 21,
    spawnTileX: 23.5,
    spawnTileY: 21.9,
    kind: 'atelier',
    summary:
      '쇼핑몰·홈페이지·웹뷰 앱의 PHP/CodeIgniter 유지보수에서 출발해 Linux 서버, MySQL/PostgreSQL, PG 결제 API까지 운영 전반을 다뤄왔습니다.',
    highlights: [
      '문서화가 부족한 기존 PHP/CodeIgniter 코드베이스를 읽고 오류 수정 및 기능 개선',
      'Linux · Apache/Nginx 환경에서 MySQL · MariaDB · PostgreSQL 운영 및 쿼리 점검',
      'PG 결제 연동 및 외부 API 장애 대응, 점진적 리팩터링 경험 축적',
      '운영 현장에서 익힌 안정성 감각을 현재의 Spring Boot · Next.js 풀스택 개발로 확장',
    ],
    stack: ['PHP', 'CodeIgniter', 'Linux', 'Apache / Nginx', 'MySQL', 'PostgreSQL', 'PG API'],
    judgmentNote:
      '이미 돌아가는 시스템을 존중하고, 전체를 갈아엎기 전에 꼭 필요한 변경 범위를 정확히 짚어내는 것이 강점입니다.',
  },
  {
    id: 'developer-profile',
    category: 'profile',
    categoryLabel: '개발자 소개',
    name: '엄신용 · 성채 기념비',
    shortLabel: '엄신용 소개',
    tagline: '이미 돌아가는 시스템을 읽고, 필요한 만큼 바꾸는 풀스택 개발자',
    badge: 'ABOUT',
    accent: '#facc15',
    roofTone: 'teal',
    tileX: 16.5,
    tileY: 15.5,
    doorTileX: 17.5,
    doorTileY: 17.5,
    spawnTileX: 17.5,
    spawnTileY: 18.6,
    kind: 'monument',
    summary:
      'PHP/CodeIgniter 유지보수에서 시작해 Java/Spring Boot, Next.js/React, TypeScript 기반 화면·API·DB·서버·배포 흐름을 함께 다뤄온 풀스택 개발자입니다.',
    highlights: [
      '핵심 강점: 운영 중인 시스템에서 어디까지 안전하게 바꿀 수 있는지 읽어내는 판단력',
      '현재 주력: 건설·플랜트 AWP 업무 시스템 및 xeokit/XKT 3D·BIM 뷰어 개발/검증',
      '개발 방식: AI 도구를 반복 탐색·초안·검증 축소에 활용해 최종 의사결정 품질 강화',
      '탐험 가이드: 성채 안 4곳의 아틀리에를 걸어 들어가거나 우측 목록에서 바로 워프할 수 있습니다',
    ],
    stack: ['Full-Stack', 'Next.js / React', 'Spring Boot', '3D / BIM', 'Service Ops', 'AI Workflow'],
    judgmentNote:
      '화려한 새 기술 자체보다 실제 서비스가 멈추지 않고 다음 단계로 넘어가게 만드는 구조를 지향합니다.',
  },
] as const;
