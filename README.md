# Arcane Doom · Motion Fighter 3

모바일 전면 카메라 기반 **1인칭(DOOM 스타일) 모션캡쳐 마법 액션 웹게임** 샘플입니다.  
별도 빌드나 서버 비용 없이 **GitHub Pages (HTTPS)** 에서 바로 실행됩니다.

- 플레이 URL: https://kiuza1004.github.io/motion_fighter3/

## 주요 특징

- **고전 DOOM 스타일 1인칭 도시 엔진 (`Canvas 2D DDA Raycaster`)**
  - 네온 상가, 고층 빌딩, 마법 룬 기둥, 시타델 보스 광장으로 구성된 24×24 도시 맵
  - MediaPipe와 WebGL 컨텍스트 충돌이 없는 순수 2D 렌더링으로 모바일에서도 쾌적한 프레임 유지
- **2가지 이동 모드 실시간 전환 지원**
  1. **🚶 모션 자유 이동 (추천):** 제자리 걸음(어깨/상체 리듬 바운스)으로 전진 + 상체 좌우 기울임으로 회전
  2. **🧭 자동 순찰 이동:** 도시 경로를 따라 자동 이동하고, 몬스터 조우 시 정지해 모션 마법 전투에 집중
- **4종 모션 마법 (`@mediapipe/tasks-vision@0.10.14` PoseLandmarker Lite)**
  - **🔥 파이어볼:** 한 손을 앞으로 펀치/찌르기
  - **❄️ 프로스트 웨이브:** 양팔을 가슴 앞에서 좌우로 활짝 펼치기 (전방 광역 빙결)
  - **⚡ 체인 라이트닝:** 양손을 머리 위로 번쩍 들기 (연쇄 번개 + 스턴)
  - **🛡️ 아케인 실드:** 양팔을 가슴 앞에서 X자로 교차 (적 탄환 방어 + 반사)
- **하위 호환성 & 폴백**
  - SIMD/비-SIMD WASM을 모두 포함하는 안정 버전 `@mediapipe/tasks-vision@0.10.14` 사용
  - 오프라인/구형 기기에서는 경량 Optical Flow 모션 센서 및 터치/키보드 모드로 자동 폴백

## 로컬 실행 방법

```bash
npx serve .
# 또는
python -m http.server 8080
```

> 모바일에서 카메라 권한(`getUserMedia`)을 사용하려면 **HTTPS(GitHub Pages)** 또는 `localhost` 환경에서 접속해야 합니다.
