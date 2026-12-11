/**
 * Single source of truth for client version display & release notes.
 * Keep synchronized with version.json and CHANGELOG.md on every release.
 */

export const APP_VERSION = 'v1.7.1';
export const BUILD_TAG = '1.7.1';
export const BUILD_DATE = '2026-12-12';

export const RELEASE_NOTES = [
  {
    version: 'v1.7.1',
    date: '2026-12-12',
    items: [
      '치명적 버그 수정: _showHud() 내부 this.dom.cameraPip 오타(TypeError) 수정',
      '🏠 메인 화면 복귀 버튼, 카메라 PiP(공격 게이지), 2D 바디 레이더, 좌하단 360° 조이스틱 모두 정상 표시 및 작동 확인 (실제 Chrome 모바일 E2E 테스트 검증)'
    ]
  },
  {
    version: 'v1.7.0',
    date: '2026-12-12',
    items: [
      '화면 내 실시간 모션 민감도 설정 패널(⚙️ 감도) 추가: 공격(1~10)·전진/후진 기울기(1~10)·좌/우 회전(1~10)·이동 속도(0.5x~1.8x) 개별 슬라이더 지원',
      '1탭 프리셋 3종(🛡️ 안정 / ⚖️ 표준 / ⚡ 초민감) 및 localStorage 자동 저장 지원',
      '설정 패널을 열면 몬스터 공격은 안전하게 일시정지되고 카메라 실시간 감지 테스트 게이지만 작동해 즉시 튜닝 가능'
    ]
  },
  {
    version: 'v1.6.0',
    date: '2026-12-12',
    items: [
      '체계적 버전 관리 도입 (로비·HUD 상시 버전 표시, version.json 자동 최신 버전 감지 및 1탭 강제 새로고침)',
      '앱 내 4탭 상세 설명서 모달(이동·마법·지역/몬스터·버전 이력) 및 MANUAL.md / CHANGELOG.md 문서 추가',
      '모듈 로드 안정성 강화(DOMContentLoaded 즉시 초기화 가드) 및 Git 태그 릴리즈 관리 시작'
    ]
  },
  {
    version: 'v1.5.0',
    date: '2026-12-12',
    items: [
      '모든 CSS/JS/ESM 경로 캐시 버스팅 적용으로 구버전 스크립트 잔류 문제 해결',
      '피크-투-피크(예비동작+펀치) 스캔 알고리즘 및 카메라 PiP 실시간 공격 게이지 바 추가',
      '🏠 메인 버튼 최상위 레이어(z-index) 분리 및 PiP 간격 정리'
    ]
  },
  {
    version: 'v1.4.0',
    date: '2026-12-12',
    items: [
      '게임 중 메인 화면 복귀 버튼(🏠 메인) 추가 및 카메라 AI 모델 재사용 즉시 재시작',
      '모션블러 프레임 누락 허용 및 세로 폰 상단 만세(라이트닝) 인식 개선'
    ]
  },
  {
    version: 'v1.3.0',
    date: '2026-12-12',
    items: [
      '5개 선택형 3D 지역(고층 도시·강변 도시·산 기슭·넓은 초원·공장지대) 추가',
      '강변 흐르는 3D 강물, 3D 소나무/활엽수 숲, 로비 실시간 3D 미리보기 및 게임 중 지역 이동 지원'
    ]
  },
  {
    version: 'v1.2.0',
    date: '2026-12-12',
    items: [
      'MediaPipe 25Hz/60Hz 시간차 버그 수정으로 정지 상태 오발 공격 제거',
      '상체 앞/뒤 기울임 이동·고개 좌/우 회전·2D 원형 바디 레이더·좌하단 360° 아날로그 조이스틱 도입'
    ]
  },
  {
    version: 'v1.1.0',
    date: '2026-12-12',
    items: [
      '초경량 Three.js r152 3D 실사 도시 + 512px 투명 실사 몬스터 하이브리드 엔진 업그레이드',
      '손끝에서 표적까지 포물선 화염 궤적과 동적 벽면 광원 반사 연출 구현'
    ]
  },
  {
    version: 'v1.0.0',
    date: '2026-12-12',
    items: [
      '최초 샘플 출시: 1인칭 DOOM 레이캐스터, MediaPipe Pose 모션 마법 4종, 자유/자동 이동 모드'
    ]
  }
];
