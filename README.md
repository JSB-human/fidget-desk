# 손끝 작업실

폰에서 만지는 입체 피젯 14가지. 빌드 없이 파일을 그대로 올린다. 소리는 전부 그 자리에서 만들어 음원 파일이 없다.

## 도구
| 이름 | 파일 | 움직임 |
|---|---|---|
| 뽁뽁이 | `toys/bubble.js` | 방울마다 눌림과 터짐, 빈 방울은 구겨진 채 남음 |
| 키캡 | `toys/keys.js` | 키 스프링, 축마다 다른 소리, 실제 키보드 입력 |
| 스위치 | `toys/switches.js` | 토글·덮개·손잡이·미닫이, 켠 만큼 바늘이 움직임 |
| 금고 | `toys/safe.js` | 세 자리를 손맛으로 찾기, 안에서 나오는 물건 12가지 |
| 스피너 | `toys/spinner.js` | 관성과 베어링 마찰 |
| 슬라임 | `toys/slime.js` | 용수철 그물 + 부피, 눌린 자국, 색 섞임 |
| 진자 | `toys/cradle.js` | 구슬끼리 탄성 충돌 |
| 주사위 | `toys/dice.js` | cannon-es 강체, 1~5개 |
| 모래 | `toys/sand.js` | 높이 그림, 갈퀴·손·쇠구슬 |
| 연못 | `toys/pond.js` | 물결 계산, 먹이를 따라오는 잉어 |
| 먹물 | `toys/ink.js` | 물기 따라 번짐, 빠른 붓은 갈라짐 |
| 칼림바 | `toys/kalimba.js` | 튕긴 만큼 떨림, 따라 치기 |
| 오르골 | `toys/musicbox.js` | 태엽과 핀, 다섯 곡 |
| 불멍 | `toys/fire.js` | 장작, 바람, 마시멜로 |

## 뼈대
- `app.js` 화면·서랍·믹서·저장, `toys/world.js` 카메라·빛·입력, `toys/kit.js` 재료와 모양, `toys/foley.js` 만지는 소리, `sound.js` 배경음과 루프.
- 도구 파일은 `(w) => ({ frame, skins, actions, down, move, up, update, dispose … })` 를 내보낸다. 한 번에 하나만 켜고 나갈 때 치운다.
- `vendor/` 는 three.js 0.180 과 cannon-es 0.20 을 직접 담은 것 (둘 다 MIT). 첫 도구를 열 때 불러온다.
- 입체 그림을 못 쓰는 기기에서는 `img/<도구>.webp` 사진으로 바뀐다. 시험은 `window.__noGL = 1`.
- 저장: `fidget_desk_count_v1`(만진 횟수), `fidget_desk_prefs_v3`(설정), `fidget_toys_v1`(도구별 진행).
- 파일을 고치면 `index.html` 의 `?v=`, `app.js` 의 `VER`, `sw.js` 의 이름을 함께 올린다. 새 파일은 `sw.js` 목록에도 넣는다.
