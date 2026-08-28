# Mossbell Farm 플레이 가능성 / 모바일 가로 QA

## 범위와 현재 상태

2026-08-28. 사용자의 추가 요구에 따라 모바일 주 플레이 기준을 세로 390×844에서 **가로 844×390**으로 변경했다. 세로는 회전 안내를 제공하는 보조 화면으로 유지한다.

최종 `--full --soak`는 2026-08-28 01:00:05 UTC에 exit 0으로 완료됐다. **21개 검사 통과, 실패 0개**이며 `.omx/state/playability-v2/soak-results.json`에 결과, 세션 시간, 입력 수와 57개 체크포인트를 보관했다.

검증한 프로덕션 빌드: `index-BTFnQmtE.css`, `index-qjzVXMNn.js`, `config-KO0A1HGU.js`. 실행 중 빌드를 교체하지 않았다.

## 핵심 변경

| 영역 | 구현 / 수정 | 주요 파일 |
| --- | --- | --- |
| 가로 터치 | 전체 폭 월드, 왼손 이동·오른손 행동, 6개 빠른 도구, 목적지 지도, BAG 서랍 | `src/components/MossbellFarmGame.tsx`, `src/components/game/TouchControls.tsx`, `src/styles.css` |
| 회전·접근성 | 누른 이동 해제, 진행 상태 유지, 닫힌 서랍 inert, BAG으로 포커스 복원, 메뉴 위 안내/알림 방지 | 같은 UI 파일, `src/game/movementInput.ts` |
| 카메라 | 포인터 기반 화면 정책 공유, 데스크톱 fit 유지, 터치 가독성, CSS·캔버스·GPU 크기 동기화 | `src/game/phaser/bridge.ts`, `src/game/phaser/cameraController.ts`, `src/components/game/PhaserGameHost.tsx`, `src/game/phaser/scenes/WorldScene.ts` |
| 첫 플레이 | 우편함 앞 NEW GAME, 바라보는 대상 우선, 단계별 농사 안내, 실제 대상 지도 표시, 정직한 상점 안내 | `src/game/interactionTarget.ts`, `src/game/questGuide.ts`, `src/game/openWorld.ts`, `src/components/MossbellFarmGame.tsx` |
| 생활 루프 | 도달 가능한 출하함, 침대 사용 후 다음 날 아침, 최신 수확 상태와 의뢰 피드백 | `src/game/villageLayout.ts`, `src/game/interiorWorld.ts`, `src/components/MossbellFarmGame.tsx` |
| 탐험 | 숲의 기존 하단 다리·동쪽 길에 맞춘 17개 통행 셀, 동굴 입구와 분리된 철광석 접근 | `src/game/worldTerrain.ts`, `scripts/build-terrain-masks.mjs`, `src/game/foragingLoop.ts` |
| 에셋 이력 | 게시판 v2 생성 원본을 버전 폴더에 보존하고 source/runtime 해시·개수 정합성 복원 | `public/assets/art-remaster-v1/source/quest-board-v2.png`, `public/assets/art-remaster-v1/manifest.json`, `scripts/smoke-content.mjs` |
| 자동 검증 | 실제 입력 전체 투어, 화면 회전 매트릭스, 10분 지속 세션, 렌더러 종료 후 지연 이미지 회귀 | `scripts/test-browser-playability.mjs`, `scripts/test-phaser-renderer.mjs`, `scripts/test-viewport-layout.mjs`, `scripts/test-interaction-targeting.mjs`, `scripts/test-open-world.mjs` |
| 문서 | 실제 조작법, 포인터/카메라 규칙, 재현 명령과 검증 범위 명시 | `README.md`, `DESIGN.md`, `VERIFY.md`, 이 QA 보고서 |

저장소 접근 실패 방어는 같은 작업의 `5bf5cd4` 커밋에 분리되어 있다. 기존 저장 키·스키마를 유지하며 새 게임과 농사·경제·출하·도구 저장에서 예외가 플레이 전체를 중단하지 않게 한다.

중복되던 화면 판단은 카메라/서랍의 공통 정책으로, 첫 의뢰 안내는 HUD/지도/월드의 공통 `questGuide`로 모았다. 별도 게임 로직이나 새 의존성은 추가하지 않았다. React 좌표, 140ms 이동 간격, 입력 bridge, 기존 저장 키와 512×352 맵 규격은 유지한다. 숲 충돌 변경은 실제 그림에 존재하는 길만 열며 주변 물·벽은 계속 막는다.

## 검증 결과

- `npm test`: 통과. 26개 스크립트와 저장 관련 44개 하위 테스트 포함.
- `npm run lint`: 통과.
- `npm run build`: 통과. 기존 Phaser 청크의 500kB 초과 번들 경고는 남아 있다. 브라우저 콘솔 경고와 구분한다.
- `python scripts/clean-sprite-mattes.py --check`: 통과. 리마스터 288개와 계절·스토리 등 기존 검사 범위를 포함한다.
- `git diff --check`: 통과. Windows LF/CRLF 안내는 있으나 whitespace 오류는 없다.
- 최종 브라우저: 21개 검사 통과. 페이지 예외·콘솔 오류·경고·실패 요청·취소 요청 모두 0개.
- 게시판 v2 런타임 이미지: 두 전체 플레이 세션에서 HTTP 200 확인.
- 수동 스크린샷 판정: 93/100, `pass`. 실제 기기 성능이나 재미를 점수화한 결과는 아니다.
- 독립 읽기 전용 검토: 최종 수정 범위에서 남은 구체적 결함 없음. 단위 테스트·타입 진단도 재확인했다.

| 실제 입력 세션 | 경과 시간 | 이동 입력 | 상호작용 입력 | 추가 재배·출하 반복 |
| --- | ---: | ---: | ---: | ---: |
| 데스크톱 1440×900 / 키보드 | 124.934초 | 519 | 46 | 전체 투어만 |
| 모바일 가로 844×390 / 터치 | 603.745초 | 1,920 | 226 | 15회 |

모바일 시간은 NEW GAME 이후 첫 의뢰와 전체 탐험을 포함한 연속 세션이다. 반복은 감자 구매·재배 경로를 사용했고, 3회마다 새로고침/CONTINUE로 의뢰·밭 수·수확 수·낚시 수·날짜의 보존을 확인했다. 603.745초를 채우기 위한 유휴 대기는 넣지 않았다.

### 실제 브라우저 방식

격리된 headless Edge 컨텍스트에서 실제 키 입력과 터치 이벤트를 보낸다. 사용자의 프로필이나 저장 게임을 사용하지 않는다. 소스의 충돌 데이터는 걷는 경로 계산에만 사용하고, 위치·인벤토리·날짜·의뢰 상태를 주입하지 않는다. 이미지의 `ERR_ABORTED`는 이동/새로고침 취소 목록으로 분리하고 나머지 네트워크 실패와 모든 페이지 오류·콘솔 경고는 실패 처리한다.

주 화면은 데스크톱 1440×900과 가로 터치 844×390이다. 568×256, 480×320, 768×1024, 390×844는 열린 대화문, 44px 조작 버튼, 겹침/잘림, 메뉴, 가방을 연 채 회전, Escape·배경 닫기·Tab 접근을 검사한다. 작은 화면의 검사 통과를 해당 크기에서 전체 게임을 플레이한 결과와 혼동하지 않는다.

전체 투어는 씨앗 유료 구매, 밭 추가, 심기/물주기/3회 수확, 헛간, 첫 의뢰, 출하 취소·재등록·정산, 동물 다음 날 생산물, 낚시, 숲 채집/토끼 관찰, 바다 항해, 채광/동굴/딱정벌레 관찰, 5개 실내, 메뉴와 새로고침 복원을 포함한다. 지속 세션은 이 투어 이후에도 정상적인 구매·농사·낚시·출하·휴식·재접속을 반복한다.

### 보관 증거

`.omx/state/playability-v2/` 아래:

- `soak-results.json`: 최종 전체 투어 및 지속 세션의 결과·시간·입력 수·체크포인트
- `mobile-landscape-ready.png`, `mobile-dialogue-resize.png`: 주 가로 화면과 열린 대화
- `desktop-quest-complete.png`, `mobile-quest-complete.png`: 실제 첫 의뢰 완료
- `mobile-sea.png`, `mobile-cavern.png`: 확장 탐험
- `touch-568x256-dialogue.png`, `touch-480x320-dialogue.png`, `touch-390x844-menu.png`: 작은 화면과 메뉴
- `mobile-ten-minute-session.png`: 지속 플레이 종료 화면
- `ralph-progress.json`: 수동 스크린샷 시각 판정

게시판 원본 SHA-256: `fee504290ab3bf78bbc8eab8784f1f41095528924fa6f9a2e1638562ea963c2a`.
게시판 런타임 SHA-256: `5dbfe86dfbad6869169f4000507817b73a0155968b8ca584f88331e2564a0296`.

## 사람·실기기에서 남은 확인

- 실제 Android/iOS, Safari, 주소창/노치/키보드 변동과 장시간 발열·배터리·터치감·음질
- 처음 접한 사람의 안내 이해도, 난이도와 재미
- 계절 전체 및 최종 스토리의 수동 완주: 상태 머신 테스트와 이번 첫 플레이 투어는 다르다.
- 저장 권한/용량이 거부된 환경의 영구 저장: 예외 방어는 메모리에서 계속 플레이할 수 있게 할 뿐 저장 성공을 보장하지 않는다.

배포나 외부 서비스 변경은 수행하지 않았다. 재현 명령과 더 넓은 콘텐츠 체크리스트는 `VERIFY.md`에 있다.
