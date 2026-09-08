# 확장 마을 실제 플레이 연결

사용자는 64×44 배치안을 확인한 뒤 실제 게임 제작을 요청했다. 이번 단계는 원본 도트 미술을 유지해 주택–종 광장 거리를 실제 이동·상호작용과 연결하는 작업이다.

- 확장판: `http://127.0.0.1:4194/?village=expanded`. 기존 4193과 origin이 달라 저장이 격리된다. 4193에서는 확장 플래그가 켜지지 않는다.
- 승인 배치: `public/planning/village-layout-v1.json`. 건물·문·물·길 위치를 공유한다.
- 원본 PNG를 삭제/덮어쓰지 않고 추가 자산만 사용한다. 종은 낮은 받침과 한 구조물로 제작한다. 새 배경에는 이전의 바위 언덕을 넣지 않는다.
- 원본 모드의 32×22 지역과 게임 기능은 유지한다. 확장판의 Farm Village만 64×44이며 연결 지역과 실내의 원래 크기는 보존한다.
- 저장 격리를 검증하고 PC/모바일 가로에서 실제 걷기, 집 출입, NPC/종 상호작용을 확인한다. 테스트 결과를 미술 승인으로 대신하지 않는다.
- 검증 명령: `npm test`, `npm run lint`, `npm run build`, 관련 확장판 브라우저 검사.

범위 밖: 다른 지역 전체 미술 교체, 새 게임 시스템, 원본 저장의 자동 이사, 실기기 검증 완료 주장.

## 실제 반영 내용

- 기존 React+Phaser 게임에 확장 프로필을 연결했다. 별도 시연 컨트롤러가 아니라 원래 우편·대화·가게·농사·실내·퀘스트·저장 흐름을 그대로 사용한다.
- Farm Village만 64×44 / 2048×1408 월드로 확장했다. 화면 배율 하한을 유지해 지도 확대 때문에 집과 캐릭터가 작아지지 않는다. 연결 지역은 기존 32×22, 실내는 24×16이다.
- 건물 6채, 종, 게시판·우편함·출하함, 주민 순찰, 기존 밭·목장을 새 배치에 맞췄다. 나무/가로등의 통행 판정은 표시 위치와 공유하며 길을 막지 않는 위치만 사용한다.
- 마당은 잔디 정원으로 두고 문 앞 연결로만 흙으로 조립했다. 원본 집/주민/캐릭터/나무/꽃/가로등 PNG를 사용한다. 종+낮은 받침과 광장 석재 소재만 새로 생성했다.
- 이전 농가 시안의 중립 자세·짧은 입력 보행·렌더 발 카메라를 재사용했다. 확장판의 가림 순서도 실제 발 위치로 정렬한다.
- 미니맵 격자·탐험 기록·큰 좌표 저장·실내 귀환·지역 출구/빠른 이동을 지역별 크기에 맞췄다.
- 4194에서 플래그 없이 열면 React 게임을 마운트하기 전에 확장 주소로 이동한다. 확장 세이브를 작은 원본 맵으로 읽어 좌표를 잘라내지 않는다. 4193/5173 기본 실행은 바뀌지 않는다.

## 변경 파일 그룹

- `src/game/villageExpansion.ts`, `villageLayout.ts`, `expandedVillagePresentation.ts`: 확장 조건, 좌표, 소품과 표시.
- `MossbellFarmGame.tsx`, `main.tsx`, `styles.css`: 기존 게임 연결, 안전한 진입, DOM/미니맵 표시.
- `openWorld.ts`, `worldTerrain.ts`, `minimap.ts`, `phaser/worldRegions.ts`, `seasonSystem.ts`: 지역 크기, 지형/물, 저장/탐험, 출구와 지도 경로.
- `farmLoop.ts`, `villageLife.ts`, `interiorWorld.ts`: 기존 기능의 확장 위치와 저장 복원.
- `farmhouseFrontage.ts`, `phaser/bridge.ts`, `cameraController.ts`, `WorldScene.ts`: 기존 보행 재사용과 배율/깊이.
- `scripts/test-expanded-*.mjs`, `test-browser-expanded-village.mjs`: 새 프로필·실제 입력 검사. 기존 테스트 로더에는 기본 모드 false 스텁만 보완했다.
- `scripts/build-expanded-village-map.py`, `process-expanded-bell.mjs`, `public/assets/village-expansion-v1/`: 재생성 스크립트·원본/런타임 이미지·manifest.

## 검증 결과

- `npm test`, `npm run lint`, `npm run build`, `git diff --check` 통과. 기존 Vite 큰 청크 경고는 남아 있다.
- 확장 월드 8개 검사, 렌더 Scene/bridge 18개 검사, 배치·밭/울타리 저장·원본 프로필·진입 경계 검사 통과.
- `python scripts/build-expanded-village-map.py --check`: 1024×704, 2,816셀, 물 65셀, 문 앞 8곳 건조 지면, 물과 길 겹침 0. 마당 136셀 중 79셀은 잔디 정원이다.
- 실제 입력 전체 루프: PC1440×900/터치844×390 각각 **176회 이동, 62회 상호작용**. 우편함 → 농가 출입 → 루미 대화 → 종 → 가게 구매·실내 새로고침·x46 귀환 → 3회 수확 → 헛간 → 게시판 첫 의뢰 완료 → x39 저장 복원. 같은 테스트 컨텍스트의 원본4193 새 게임 진행이 오염되지 않는 것도 재접속으로 확인했다.
- 전체 루프 보고: `.omx/state/expanded-village/play-final/results.json`, `2026-09-08T05:29:11.668Z`, 오류 0. 움직이는 발/카메라 샘플 PC146개/터치147개.
- 마지막 북쪽 수관 배치·진입 가드·DOM 깊이 조정 뒤 별도 실제 검수: PC/터치 각각 47회 이동. 큰 미니맵2816칸·64열44행·x39/y26 탐험 표시, 플래그 없는4194주소 자동보정 뒤 저장복원, 모바일회전, 원본4193 보존 통과.
- 최종 화면 보고: `.omx/state/expanded-village/visual-final/results.json`, `2026-09-08T05:43:12.823Z`, 오류 0. DOM 대체 화면은2048×1408 표시와 초기 플레이어 깊이125, 이미지 배치를 별도로 확인했다.
- 독립 읽기 전용 코드 검토: blocking 지적 없음. 변경 TS17개 진단 오류0, 기본 프로필의 상수66개·충돌4224셀을 기준 HEAD와 대조했다. 브라우저 결과와 별개의 코드 검토다.

## 화면과 녹화

- 최신 주택/종/미니맵: `.omx/state/expanded-village/visual-final/desktop-home.png`, `desktop-bell.png`, `desktop-map.png`, 모바일 대응 PNG.
- 실제 조작 영상: `.omx/state/expanded-village/deliverables/walking-desktop.mp4`와 `walking-mobile.mp4`, 각각12초 H.264. 영상의 연속 장면도 직접 검토했다. 화면을 새로 그린 컨셉 영상이 아니다.
- 전체 루프 녹화는 각 보고서의 video 경로에 남아 있다. 원본 브라우저 프로필이 아닌 격리된 검증 컨텍스트를 사용했다.

재현: PLAYWRIGHT_MODULE_PATH를 설치된 Playwright로 설정한 뒤 `node scripts/test-browser-expanded-village.mjs` 또는 `node scripts/test-browser-expanded-village.mjs --visual`. EXPANDED_TEST_OUTPUT으로 증거 폴더를 분리할 수 있다.

## 남은 범위와 한계

이번 미술 검수의 중심은 주택–종 광장 거리다. 64×44 전체 마을의 최종 꾸밈이나 사용자 미술 승인을 뜻하지 않는다. 다른 지역의 전체 플레이 투어, 모든 계절의 확장 미술, 실기기 Android/iOS·Safari·장시간 성능/발열은 미검증이다. 확장 마을은 현재 모든 계절에서 같은 봄 지형을 사용한다. DOM의 상세 보행 품질은 Phaser와 동등하다고 주장하지 않는다. 기존4193 세이브를4194로 자동 복사하지 않았다.

## 이미지 출처

새 이미지 생성은 내장 imagegen을 사용했다. 원본과 최종 프롬프트는 `public/assets/village-expansion-v1/source/prompts.json`에 기록했다. 종 원본은 `source/bell.png`, 결과는 `props/bell.png`(80×112). 석재 원본은 `source/paving.png`, 지도 조립 결과는 `maps/farm-village-spring.png`다. 상세 원본 크롭·해시·지형 조립은 `docs/village-expansion-map-art.md`와 지도 manifest를 따른다.
