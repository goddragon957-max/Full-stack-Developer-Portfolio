# 농가 앞 한 구역 수정본

실행: `http://127.0.0.1:4193/?village=frontage`

기본 주소는 기존 화면을 유지한다. `?village=code` 실험의 미술 판정은 철회했으며, 이 수정본은 원본 PNG를 그대로 사용한다. 마을 전체로 확장하지 않고 사용자 확인을 받기 위한 한 구역이다.

## 변경 범위

- `src/game/farmhouseFrontage.ts`: 원본 스냅샷을 변경하지 않는 표시 전용 변환. 농가 이미지의 x만 16px 옮겨 문 중앙을 접근 칸 중앙에 맞춘다. 기존 건물 충돌·입장·귀환·저장 좌표는 바꾸지 않는다.
- 원본 농가, 전체 배경, 주인공 12장, 주변 건물과 NPC는 그대로 보존했다. 문 앞의 96x54 진입부 이미지만 추가했다.
- 원본 캐릭터의 중립 자세는 1번 프레임이다. 기존 0번 대기는 다리를 벌린 보행 자세였다.
- 원본 캐릭터의 실제 발끝은 64px 캔버스의 y62다. 표시 위치를 6px 올려 논리 칸 중앙과 발끝을 맞추고, 카메라 역시 보이는 발을 추적한다.
- `WorldScene.ts` / `bridge.ts`: 기존 렌더 경유점 동작을 코드 아트 선택과 분리했다. 새 옵션에서는 주인공만 적용되며 원본 NPC 동작은 바뀌지 않는다. 회전 시 진행 중인 경유점을 마친다.
- 짧은 키·터치 입력이 React의 walking=true 갱신보다 먼저 끝나면 보행 프레임이 사라지는 현상을 실제 브라우저에서 재현했다. 이동 가능한 원본 프레임 목록을 유지하고 실제 이동 거리 동안에만 재생하도록 수정했다. 정지·벽에서는 중립 자세다.
- 입력 이동 간격 170ms와 게임 속도는 유지했다. 원본 0-1-2-1 보행 순서를 사용하며 자세당 이동 거리는 이 비교 모드에서만 12px다.
- `MossbellFarmGame.tsx` / `styles.css`: URL로 분리한 비교와 DOM 대체 화면의 동일한 농가·진입부 배치.

## 검증

- `npm test`, `npm run lint`, `npm run build`, `git diff --check` 통과.
- `scripts/test-farmhouse-frontage.mjs`: 원본·스냅샷 보존, 문/발 정렬, 짧은 입력의 프레임 유지, 도구 동작 보존. 구현 전 및 짧은 입력 수정 전 실패를 확인했다.
- `scripts/test-code-village-motion.mjs`: 원본 아트 + grounded 옵션을 포함한 실제 Scene/bridge 시뮬레이션 17개 통과. 기본 모드의 이전 동작도 검사한다.
- `scripts/test-browser-farmhouse-frontage.mjs`: PC 1440x900 및 터치 에뮬레이션 844x390, 각각 실제 이동 입력 39회와 이동 중 샘플 272개. 농가 주변 이동·중립 정지·벽·농가 출입과 기존 위치 귀환, 모바일 회전 통과. PC/모바일 콘솔 오류 없음. 별도 DOM 배치 검사 통과.
- 증거: `.omx/state/farmhouse-frontage/browser-results.json`과 같은 폴더의 화면·녹화.
- `deliverables/before-after.png`: 동일한 게임 배율, 같은 좌표(4,7)의 화면을 동일 영역으로 잘라 배치했다. 캐릭터나 그림을 합성해 꾸민 화면이 아니다.
- `deliverables/walking-desktop.mp4`, `walking-mobile.mp4`: 실제 브라우저 조작 녹화에서 잘라낸 각 12초 영상.

## 남은 확인

기능 검증과 사용자의 미술 승인은 별개다. 정지 화면과 녹화의 연속 장면은 검토했으나, 원본 미감에 맞는지와 걷는 느낌에 대한 사용자 확인 전에는 확대 적용하지 않는다. 발 미끄러짐이 모든 보행 구간에서 0이라고 주장하지 않는다.

이번 화면 검수는 봄의 농가 앞이다. 다른 계절의 새 진입부 색감, 다른 구역, 실기기 Android/iOS 및 Safari는 미검증이다. DOM 대체 모드는 배치·대기 자세만 확인했고, 렌더 경유점/발 추적 검증은 Phaser 기준이다. 기존 Vite 큰 청크 경고는 남아 있다. 원본 게임의 저장 데이터를 수정하거나 기존 자산을 삭제하지 않았다.

## 진입부 이미지 출처 / 재현

- 생성 방식: 내장 imagegen. 별도 CLI/API 또는 새 의존성 설치 없음.
- 보존한 생성 원본: `public/assets/farmhouse-frontage-v1/source/entrance.png`
- 게임용 결과: `public/assets/farmhouse-frontage-v1/entrance.png`
- `scripts/process-farmhouse-frontage.mjs`는 투명 여백 자르기, nearest-neighbor 크기 정규화와 기존 binary-alpha 계약만 처리한다. SHARP_MODULE_PATH를 이미 설치된 sharp 경로로 설정한 뒤 실행한다.

최종 생성 프롬프트:

> Create ONE isolated transparent-background pixel-art game ground prop, a modest worn cottage entrance apron for a cozy high-detail 2D farming RPG. It will sit BEHIND an existing blue-roof cottage, below its front threshold, on a vivid yellow-green grass map with ochre dirt roads. Do not draw any house or character. Pure orthographic top-down ground view, no isometric diamond, no floating slab, no perspective vanishing point. The ground patch is roughly 2.5:1 wide, logical pixel art footprint 112 x 44 pixels, shown enlarged with crisp nearest-neighbor blocks. At the upper middle is a short weathered grey-beige stone doorstep landing about 30 logical pixels wide, flowing into a narrow softly worn ochre dirt approach toward the bottom middle. The dirt approach is only about 22 logical pixels wide, with an organic taper, NOT a broad plaza. On each side a few irregular low flat flagstones partially sunk in moss and sparse tiny warm-green grass tufts, seamlessly fading into transparent gaps. Keep middle walkable and undecorated. Rich but restrained hand-authored pixel clusters, grey limestone with muted warm highlights and earthy dark cracks, tiny moss in joints, upper-left soft daylight, no thick cartoon outlines. No huge shadow, no solid grass rectangle, no blur, no vignette, no labels, no checkerboard painted into the image, no UI. Actual transparent background and generously transparent surrounding canvas. The complete object must be unclipped. This is a small atmospheric ground-contact detail to preserve the existing village's rich original pixel-art look, not a new tileset or redesign.
