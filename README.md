# DaWith Mascot Studio

DaWith의 꽃잎 마스코트를 실시간으로 움직이고, 테마를 바꾸고, SVG·투명 PNG·HTML 임베드 코드로 바로 내보내는 인터랙티브 스튜디오입니다. 의존성 0, 빌드 도구 없이 동작하는 단일 웹 컴포넌트 `<dawith-mascot>`을 포함합니다.

- **라이브**: https://dawith-mascot.pages.dev
- **구성**: 커스텀 엘리먼트 `dawith-mascot` (vanilla JS + inline SVG, zero dependency)
- **라이선스**: MIT

## 파일

| 파일 | 역할 |
| --- | --- |
| `dawith-mascot.js` | 웹 컴포넌트 본체. 이 파일 하나만 붙이면 어디서든 동작 |
| `index.html` | 스튜디오 페이지 (상태·테마·크기·내보내기 UI) |
| `studio.css` | 스튜디오 스타일 |
| `studio.js` | 스튜디오 동작 (전환·다운로드·임베드 코드) |
| `build.mjs` | 배포용 단일 파일 빌드 (CSS/JS 인라인 → `dist/`) |

## 캐릭터

CI의 살구·하늘·연두·연보라 4색 꽃잎을 등 뒤로 세우고, 가슴에 `Dw` 엠블럼, 양옆에 두 손을 둔 오리지널 실루엣입니다. 얼굴은 눈·볼터치·입이 상태에 따라 함께 움직이고, 네 장의 꽃잎은 각자 다른 박자로 흔들립니다.

### 움직임 구현 방식

| 요소 | 방식 |
| --- | --- |
| 스쿼시·스트레치 | 스프링 적분(240Hz 서브스텝)으로 클릭·점프·착지 반응 |
| 시선 추적 | 얼굴을 구(sphere)로 보고 yaw/pitch 회전으로 눈 위치·원근 축소 계산 |
| 깜빡임 | 다음 깜빡임을 랜덤 스케줄, 16% 확률로 두 번 깜빡임 |
| 표정 전환 | 눈 모양(타원/아치/감은 눈)을 스프링 값으로 크로스페이드 |
| 유휴 시선 | 포인터가 없으면 마이크로 사카드로 천천히 둘러봄 |
| 꽃잎 | 꽃잎마다 다른 위상의 사인파 + 클릭 시 지터 |

이 물리·시선·표정 모델은 MIT 라이선스 오픈소스 프로젝트들의 동작 원리를 옮겨 적용했습니다.

- [victoriawu-77/blob-atelier](https://github.com/victoriawu-77/blob-atelier) — 스프링 스쿼시, 얼굴 구체 위의 시선 투영, 깜빡임 스케줄, 상태별 동작, SVG/PNG 내보내기 구조
- [0oooh/open-mascot-studio](https://github.com/0oooh/open-mascot-studio) — 표정 크로스페이드, 마이크로 사카드
- [neka-nat/kugutu](https://github.com/neka-nat/kugutu) — 부위별 슬롯으로 파츠(얼굴·손·꽃잎)를 나눠 구동하는 리깅 방식 참고

캐릭터 아트, 테마 시스템, 스튜디오 UI는 DaWith 오리지널 작업입니다.

### 상태 6종

| 상태 | 설명 |
| --- | --- |
| `idle` | 호흡·깜빡임·커서 추적 |
| `happy` | 폴짝 뛰기, 웃는 눈, 손 들기, 반짝이 |
| `thinking` | 위쪽 시선, 손을 뺨에, 생각 풍선, 눈썹 |
| `working` | 좌우 스캔, 회전하는 궤도 링, 분주한 손 |
| `celebrate` | 색종이, 체크 배지, 활짝 웃는 입 |
| `sleep` | 감은 눈, Zzz, 느린 호흡 |

### 테마 3종

`pastel`(기본) · `dark`(다크 테크) · `paper`(웜 페이퍼)

## 쓰는 방법

```html
<script src="https://dawith-mascot.pages.dev/dawith-mascot.js"></script>

<dawith-mascot state="idle" theme="pastel" size="260" bg="off"></dawith-mascot>
```

| 속성 | 값 | 기본 |
| --- | --- | --- |
| `state` | `idle` `happy` `thinking` `working` `celebrate` `sleep` | `idle` |
| `theme` | `pastel` `dark` `paper` | `pastel` |
| `size` | px (40–2000) | `280` |
| `bg` | `on` `off` — 브랜드 배경 포함 | `on` |
| `still` | 있으면 정지(스틸 이미지용) | – |
| `label` | 스크린리더용 라벨 | 상태 기반 자동 |

`prefers-reduced-motion: reduce` 환경에서는 자동으로 정지 자세로 표시됩니다(`motion` 속성을 주면 무시).

```js
const m = document.querySelector('dawith-mascot');

m.setState('working');            // 상태 전환
m.setTheme('dark');               // 테마 전환
m.poke();                         // 말랑 반응 (poke 이벤트 발생)
m.lookAt(0.6, -0.3);              // 시선 고정 (-1..1), lookAt(null)로 해제

const svg = m.toSVG(1024, true);            // SVG 문자열 (배경 포함)
const canvas = await m.toPNG(1024, false);  // 투명 PNG 캔버스

m.addEventListener('poke', () => console.log('poked'));
```

## 로컬에서 개발하기

```bash
# 스튜디오만 열기 (빌드 불필요 — index.html은 같은 폴더의 파일을 그대로 불러옵니다)
npx serve .        # 또는 아무 정적 서버

# 배포용 단일 파일 빌드
node build.mjs     # → dist/index.html (자체 완결), dist/dawith-mascot.js
```

## 배포

`dist/` 폴더를 Cloudflare Pages(또는 어떤 정적 호스팅이든)에 그대로 올리면 됩니다.

```bash
npx wrangler pages deploy dist --project-name dawith-mascot
```

## 라이선스

MIT. 위에 밝힌 참고 프로젝트들의 라이선스는 각 저장소를 따릅니다.
