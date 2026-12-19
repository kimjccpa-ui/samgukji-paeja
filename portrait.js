/* ============================================================
   삼국지 : 패자의 길 — 인물화(portrait) · 삽화(art)
   · 모든 장수(600명)에게 고전 삼국지 3 화풍의 고밀도 흉상 초상화 SVG
     - 그라데이션 병풍 배경 + 구름 · 전장 광채
     - 미늘갑옷 · 견갑 · 금테 · 비단 옷깃 · 흉배
     - 광대뼈·콧대·눈두덩·턱선 명암, 굵기 변화 먹선
     - 홍채·하이라이트·눈매·눈썹 각도·수염 결
     - 치미관·투구·윤건·금관 (장수별 프리셋 63명+)
   · 명령·전투 삽화(수묵풍 인라인 SVG)
   외부 자원·난수 없음. 같은 이름은 언제나 같은 얼굴.
   ============================================================ */
var SG3Portrait = (function () {
  'use strict';

  var INK = '#0b0d12';
  var CX = 60;          // 얼굴 중심 x (viewBox 120)
  var VB = 120;

  var SKINS = ['#eccfa8', '#e2c095', '#d9b287', '#f0d7b2', '#d3a97e', '#c99b70', '#e6c69c', '#ddb890', '#b89068'];
  var ROBES = ['#2f5f8a', '#8a3a2f', '#2f7a4f', '#6a5a2a', '#3f4a6a', '#5a2f4a', '#2f6a6a',
    '#7a4a2a', '#4a2f6a', '#5a5a3a', '#25415a', '#6d3a3a', '#3a5a45', '#7a6a3a'];
  var HAIRS = ['#1a1a20', '#22202a', '#2a2320', '#191919', '#2b2420'];
  var METALS = ['#7c848f', '#6a717b', '#8d95a0', '#5e6670'];
  var GOLDS = ['#c9a24b', '#d8b25a', '#b8913f'];
  var PLUMES = ['#efeae0', '#e6ddc4', '#d9cfae', '#c9b88f'];
  var PAPER = '#e9dfc4';

  /* ============================================================
     고화질 일러스트 오버라이드 (매일 조금씩 늘려 가는 자리)
     · IMAGE_PORTRAITS : 장수 이름 → 초상화 파일 (360×450 WebP)
     · IMAGE_ARTS      : 명령 이름 → 삽화 파일 (720×480 WebP)
     여기에 한 줄만 더하면 그 장수·명령은 사진을 쓰고,
     없는 이름은 지금처럼 SVG 초상화·수묵 삽화로 그린다.
     ============================================================ */
  /* ---------- 스프라이트 시트 좌표표 ----------
     초상화 600명을 10×10 시트 6장(한 장에 100명, 3000×3750)으로 묶어 두었다.
     73차(2026-12-19)에 100명을 더해 시트6(sprites_p6.webp)을 새로 만들었다.
     66차(2026-12-18)에 21명을 더해 시트5의 남은 21칸까지 100칸을 꽉 채웠다.
     48차에 5×5 20장(한 장 25명, 1500×1875)을 100명 단위로 다시 묶어 파일 15개를 줄였다.
     칸 해상도(300×375)는 그대로라 화면에 보이는 얼굴 품질은 같다.
     이 표는 work/samgukji3-tests/pack_sprites.py 가 자동으로 다시 쓴다 — 손으로 고치지 말 것.
     새 장수는 add_image.py(마스터 저장) → pack_sprites.py(시트·이 표 갱신) 순서로 넣는다.
     sheet: 시트 파일, cols·rows: 시트 격자, idx: 시트 안의 칸 번호(0부터, 왼쪽 위 → 오른쪽 아래) */
  /* SPRITE-MAP:BEGIN — pack_sprites.py 가 자동으로 씀(손으로 고치지 말 것) */
  var SPRITE_PORTRAITS = {
    '관우': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 0 },
    '조운': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 1 },
    '제갈량': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 2 },
    '유비': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 3 },
    '장비': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 4 },
    '조조': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 5 },
    '손권': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 6 },
    '여포': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 7 },
    '초선': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 8 },
    '사마의': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 9 },
    '주유': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 10 },
    '마초': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 11 },
    '황충': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 12 },
    '하후돈': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 13 },
    '장료': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 14 },
    '육손': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 15 },
    '태사자': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 16 },
    '감녕': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 17 },
    '대교': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 18 },
    '소교': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 19 },
    '곽가': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 20 },
    '위연': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 21 },
    '강유': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 22 },
    '방통': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 23 },
    '서서': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 24 },
    '조비': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 25 },
    '순욱': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 26 },
    '전위': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 27 },
    '허저': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 28 },
    '여몽': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 29 },
    '노숙': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 30 },
    '원소': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 31 },
    '동탁': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 32 },
    '손상향': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 33 },
    '황월영': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 34 },
    '가후': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 35 },
    '채문희': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 36 },
    '견희': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 37 },
    '문앙': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 38 },
    '등애': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 39 },
    '종회': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 40 },
    '장합': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 41 },
    '마속': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 42 },
    '화웅': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 43 },
    '서황': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 44 },
    '주태': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 45 },
    '정보': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 46 },
    '한당': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 47 },
    '서성': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 48 },
    '주연': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 49 },
    '하후연': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 50 },
    '조인': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 51 },
    '악진': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 52 },
    '우금': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 53 },
    '손견': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 54 },
    '손책': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 55 },
    '방덕': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 56 },
    '마등': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 57 },
    '공손찬': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 58 },
    '황개': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 59 },
    '관흥': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 60 },
    '고순': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 61 },
    '안량': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 62 },
    '문추': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 63 },
    '하후상': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 64 },
    '유표': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 65 },
    '전풍': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 66 },
    '저수': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 67 },
    '진궁': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 68 },
    '법정': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 69 },
    '순유': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 70 },
    '정욱': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 71 },
    '장소': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 72 },
    '원술': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 73 },
    '왕윤': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 74 },
    '장로': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 75 },
    '장흠': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 76 },
    '공융': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 77 },
    '이각': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 78 },
    '마대': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 79 },
    '유언': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 80 },
    '곽사': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 81 },
    '고옹': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 82 },
    '장포': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 83 },
    '도겸': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 84 },
    '주치': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 85 },
    '제갈근': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 86 },
    '기령': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 87 },
    '반장': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 88 },
    '유요': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 89 },
    '문흠': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 90 },
    '사섭': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 91 },
    '황조': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 92 },
    '여범': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 93 },
    '장임': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 94 },
    '공손강': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 95 },
    '한수': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 96 },
    '진등': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 97 },
    '요화': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 98 },
    '포삼랑': { sheet: 'sprites_p1.webp', cols: 10, rows: 10, idx: 99 },
    '사마사': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 0 },
    '사마소': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 1 },
    '사마휘': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 2 },
    '양호': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 3 },
    '두예': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 4 },
    '왕준': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 5 },
    '화흠': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 6 },
    '진군': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 7 },
    '가충': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 8 },
    '종요': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 9 },
    '곽회': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 10 },
    '이엄': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 11 },
    '장완': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 12 },
    '비의': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 13 },
    '마량': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 14 },
    '미축': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 15 },
    '황권': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 16 },
    '제갈각': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 17 },
    '보즐': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 18 },
    '하제': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 19 },
    '감택': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 20 },
    '제갈탄': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 21 },
    '관구검': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 22 },
    '노식': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 23 },
    '황보숭': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 24 },
    '조홍': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 25 },
    '조휴': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 26 },
    '조진': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 27 },
    '조식': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 28 },
    '조창': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 29 },
    '조상': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 30 },
    '하후패': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 31 },
    '유엽': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 32 },
    '왕랑': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 33 },
    '만총': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 34 },
    '동소': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 35 },
    '양수': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 36 },
    '학소': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 37 },
    '문빙': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 38 },
    '관평': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 39 },
    '마충': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 40 },
    '왕평': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 41 },
    '유봉': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 42 },
    '맹달': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 43 },
    '손환': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 44 },
    '전종': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 45 },
    '공손연': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 46 },
    '감부인': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 47 },
    '미부인': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 48 },
    '손로반': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 49 },
    '조훈': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 50 },
    '조앙': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 51 },
    '하후무': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 52 },
    '하후현': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 53 },
    '진태': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 54 },
    '왕기': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 55 },
    '이전': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 56 },
    '왕릉': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 57 },
    '왕창': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 58 },
    '유소': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 59 },
    '배잠': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 60 },
    '가규': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 61 },
    '장익': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 62 },
    '양의': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 63 },
    '오의': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 64 },
    '주환': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 65 },
    '장제': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 66 },
    '여거': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 67 },
    '전단': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 68 },
    '능통': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 69 },
    '진무': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 70 },
    '맹획': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 71 },
    '축융': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 72 },
    '채모': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 73 },
    '괴월': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 74 },
    '순우경': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 75 },
    '황소': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 76 },
    '교유': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 77 },
    '장훈': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 78 },
    '양봉': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 79 },
    '한섬': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 80 },
    '장양': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 81 },
    '원담': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 82 },
    '원희': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 83 },
    '원상': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 84 },
    '조희': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 85 },
    '조안민': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 86 },
    '하후덕': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 87 },
    '조순': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 88 },
    '주령': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 89 },
    '왕쌍': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 90 },
    '진교': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 91 },
    '허유': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 92 },
    '곽도': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 93 },
    '장송': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 94 },
    '진규': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 95 },
    '채옹': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 96 },
    '동승': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 97 },
    '유장': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 98 },
    '보련사': { sheet: 'sprites_p2.webp', cols: 10, rows: 10, idx: 99 },
    '관녕': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 0 },
    '예형': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 1 },
    '엄안': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 2 },
    '뇌부': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 3 },
    '장패': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 4 },
    '손관': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 5 },
    '윤례': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 6 },
    '오돈': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 7 },
    '왕수': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 8 },
    '번능': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 9 },
    '진횡': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 10 },
    '엄백호': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 11 },
    '장위': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 12 },
    '양임': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 13 },
    '염포': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 14 },
    '우번': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 15 },
    '유벽': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 16 },
    '배원소': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 17 },
    '하안': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 18 },
    '이통': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 19 },
    '서질': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 20 },
    '유선': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 21 },
    '유영': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 22 },
    '제갈첨': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 23 },
    '오국태': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 24 },
    '목록대왕': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 25 },
    '장연': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 26 },
    '유우': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 27 },
    '공손도': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 28 },
    '미방': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 29 },
    '손건': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 30 },
    '동윤': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 31 },
    '진도': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 32 },
    '주창': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 33 },
    '손정': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 34 },
    '여대': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 35 },
    '손익': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 36 },
    '손분': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 37 },
    '오경': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 38 },
    '서곤': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 39 },
    '엄준': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 40 },
    '오찬': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 41 },
    '낙통': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 42 },
    '설종': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 43 },
    '주방': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 44 },
    '번조': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 45 },
    '우보': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 46 },
    '서영': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 47 },
    '성렴': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 48 },
    '위속': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 49 },
    '후성': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 50 },
    '동민': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 51 },
    '이숙': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 52 },
    '호진': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 53 },
    '봉기': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 54 },
    '순심': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 55 },
    '신평': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 56 },
    '신비': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 57 },
    '고람': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 58 },
    '여광': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 59 },
    '엄량': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 60 },
    '진림': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 61 },
    '장선': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 62 },
    '초촉': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 63 },
    '여상': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 64 },
    '마연': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 65 },
    '곽원': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 66 },
    '장기': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 67 },
    '여장': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 68 },
    '간옹': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 69 },
    '정봉': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 70 },
    '여의': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 71 },
    '손교': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 72 },
    '유기': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 73 },
    '유종': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 74 },
    '호거아': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 75 },
    '장윤': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 76 },
    '엄상': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 77 },
    '채훈': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 78 },
    '장막': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 79 },
    '장호': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 80 },
    '주준': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 81 },
    '손소': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 82 },
    '손준': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 83 },
    '손침': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 84 },
    '제갈융': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 85 },
    '유찬': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 86 },
    '동습': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 87 },
    '도황': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 88 },
    '부첨': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 89 },
    '곽익': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 90 },
    '나헌': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 91 },
    '유파': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 92 },
    '허정': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 93 },
    '등지': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 94 },
    '오반': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 95 },
    '종예': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 96 },
    '왕충': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 97 },
    '무안국': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 98 },
    '공손수': { sheet: 'sprites_p3.webp', cols: 10, rows: 10, idx: 99 },
    '장수': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 0 },
    '여건': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 1 },
    '양홍': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 2 },
    '진란': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 3 },
    '괴량': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 4 },
    '왕위': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 5 },
    '한현': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 6 },
    '양회': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 7 },
    '냉포': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 8 },
    '등현': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 9 },
    '비관': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 10 },
    '성공영': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 11 },
    '양추': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 12 },
    '후선': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 13 },
    '마휴': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 14 },
    '공손월': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 15 },
    '공손공': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 16 },
    '조표': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 17 },
    '종보': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 18 },
    '장영': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 19 },
    '양백': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 20 },
    '사일': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 21 },
    '사휘': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 22 },
    '공도': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 23 },
    '하의': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 24 },
    '관해': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 25 },
    '하후영': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 26 },
    '전만': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 27 },
    '허의': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 28 },
    '왕경': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 29 },
    '왕관': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 30 },
    '왕숙': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 31 },
    '당자': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 32 },
    '손예': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 33 },
    '고유': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 34 },
    '양부': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 35 },
    '위기': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 36 },
    '부간': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 37 },
    '이책': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 38 },
    '등양': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 39 },
    '이승': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 40 },
    '악침': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 41 },
    '사마망': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 42 },
    '사마유': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 43 },
    '위관': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 44 },
    '호분': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 45 },
    '왕혼': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 46 },
    '유리': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 47 },
    '제갈상': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 48 },
    '장준': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 49 },
    '유복': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 50 },
    '모개': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 51 },
    '황숭': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 52 },
    '두기': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 53 },
    '맹광': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 54 },
    '내민': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 55 },
    '양희': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 56 },
    '요립': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 57 },
    '진식': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 58 },
    '장남': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 59 },
    '풍습': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 60 },
    '부사인': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 61 },
    '왕보': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 62 },
    '유괴': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 63 },
    '고패': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 64 },
    '전기': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 65 },
    '곡리': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 66 },
    '오언': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 67 },
    '심형': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 68 },
    '방덕공': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 69 },
    '황승언': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 70 },
    '석도': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 71 },
    '맹공위': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 72 },
    '병원': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 73 },
    '왕렬': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 74 },
    '착융': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 75 },
    '설례': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 76 },
    '조무': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 77 },
    '관색': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 78 },
    '관은병': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 79 },
    '장성채': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 80 },
    '마운록': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 81 },
    '축융부인': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 82 },
    '왕이': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 83 },
    '신헌영': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 84 },
    '초주': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 85 },
    '이유': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 86 },
    '양표': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 87 },
    '화타': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 88 },
    '한복': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 89 },
    '포신': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 90 },
    '장굉': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 91 },
    '시적': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 92 },
    '반준': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 93 },
    '육개': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 94 },
    '등윤': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 95 },
    '하후위': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 96 },
    '하후혜': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 97 },
    '하후화': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 98 },
    '석포': { sheet: 'sprites_p4.webp', cols: 10, rows: 10, idx: 99 },
    '진건': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 0 },
    '필궤': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 1 },
    '올돌골': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 2 },
    '타사대왕': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 3 },
    '두습': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 4 },
    '조엄': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 5 },
    '왕찬': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 6 },
    '유정': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 7 },
    '서간': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 8 },
    '완우': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 9 },
    '전예': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 10 },
    '견초': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 11 },
    '양습': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 12 },
    '장승': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 13 },
    '온회': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 14 },
    '방회': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 15 },
    '손자': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 16 },
    '유방': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 17 },
    '위진': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 18 },
    '노육': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 19 },
    '전소': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 20 },
    '종육': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 21 },
    '최염': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 22 },
    '누규': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 23 },
    '장범': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 24 },
    '형옹': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 25 },
    '포훈': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 26 },
    '오질': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 27 },
    '서선': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 28 },
    '환계': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 29 },
    '곽유지': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 30 },
    '진진': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 31 },
    '동궐': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 32 },
    '번건': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 33 },
    '유염': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 34 },
    '고상': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 35 },
    '오란': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 36 },
    '뇌동': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 37 },
    '상랑': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 38 },
    '상총': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 39 },
    '이적': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 40 },
    '동화': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 41 },
    '한숭': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 42 },
    '두미': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 43 },
    '주군': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 44 },
    '비시': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 45 },
    '장예': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 46 },
    '정기': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 47 },
    '장휴': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 48 },
    '고담': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 49 },
    '진표': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 50 },
    '장온': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 51 },
    '주소': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 52 },
    '주이': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 53 },
    '전서': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 54 },
    '전역': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 55 },
    '한종': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 56 },
    '오범': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 57 },
    '유돈': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 58 },
    '맹종': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 59 },
    '위소': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 60 },
    '종리목': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 61 },
    '유대': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 62 },
    '교모': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 63 },
    '원유': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 64 },
    '장초': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 65 },
    '전해': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 66 },
    '관정': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 67 },
    '고간': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 68 },
    '왕방': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 69 },
    '마일제': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 70 },
    '대래동주': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 71 },
    '아회남': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 72 },
    '동도나': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 73 },
    '성의': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 74 },
    '양흥': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 75 },
    '정은': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 76 },
    '이감': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 77 },
    '장횡': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 78 },
    '하후은': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 79 },
    '사마랑': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 80 },
    '사마부': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 81 },
    '장집': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 82 },
    '장화': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 83 },
    '진수': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 84 },
    '장억': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 85 },
    '극정': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 86 },
    '진밀': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 87 },
    '조통': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 88 },
    '주거': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 89 },
    '손이': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 90 },
    '손유': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 91 },
    '육항': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 92 },
    '호종': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 93 },
    '육적': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 94 },
    '심배': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 95 },
    '송헌': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 96 },
    '조성': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 97 },
    '장간': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 98 },
    '손등': { sheet: 'sprites_p5.webp', cols: 10, rows: 10, idx: 99 },
    '조충': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 0 },
    '조예': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 1 },
    '조방': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 2 },
    '조모': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 3 },
    '조환': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 4 },
    '사마방': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 5 },
    '사마염': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 6 },
    '왕필': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 7 },
    '완적': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 8 },
    '혜강': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 9 },
    '왕원희': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 10 },
    '하후휘': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 11 },
    '제갈서': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 12 },
    '제갈정': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 13 },
    '이풍': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 14 },
    '호열': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 15 },
    '배수': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 16 },
    '이밀': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 17 },
    '왕침': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 18 },
    '맹건': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 19 },
    '마균': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 20 },
    '관로': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 21 },
    '임준': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 22 },
    '국연': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 23 },
    '원환': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 24 },
    '정혼': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 25 },
    '조숭': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 26 },
    '왕상': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 27 },
    '손례': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 28 },
    '호질': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 29 },
    '팽양': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 30 },
    '유심': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 31 },
    '황호': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 32 },
    '조광': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 33 },
    '제갈교': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 34 },
    '제갈균': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 35 },
    '향랑': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 36 },
    '향총': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 37 },
    '염우': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 38 },
    '여개': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 39 },
    '진지': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 40 },
    '곽준': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 41 },
    '부융': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 42 },
    '이회': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 43 },
    '유민': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 44 },
    '왕련': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 45 },
    '왕항': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 46 },
    '유순': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 47 },
    '장숙': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 48 },
    '등량': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 49 },
    '손화': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 50 },
    '손패': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 51 },
    '손량': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 52 },
    '손휴': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 53 },
    '손호': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 54 },
    '육경': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 55 },
    '육윤': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 56 },
    '육기': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 57 },
    '육운': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 58 },
    '주처': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 59 },
    '능조': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 60 },
    '고제': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 61 },
    '손하': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 62 },
    '하소': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 63 },
    '화핵': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 64 },
    '도준': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 65 },
    '복양흥': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 66 },
    '잠혼': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 67 },
    '설후': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 68 },
    '장엄': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 69 },
    '허소': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 70 },
    '복완': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 71 },
    '복수': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 72 },
    '동귀인': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 73 },
    '우길': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 74 },
    '좌자': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 75 },
    '동봉': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 76 },
    '왕광': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 77 },
    '황역': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 78 },
    '여공': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 79 },
    '왕루': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 80 },
    '선경': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 81 },
    '학맹': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 82 },
    '설란': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 83 },
    '이봉': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 84 },
    '국의': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 85 },
    '공손범': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 86 },
    '악취': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 87 },
    '제갈현': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 88 },
    '장홍': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 89 },
    '단외': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 90 },
    '이몽': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 91 },
    '송건': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 92 },
    '염행': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 93 },
    '마철': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 94 },
    '마완': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 95 },
    '유반': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 96 },
    '가비능': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 97 },
    '답돈': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 98 },
    '어부라': { sheet: 'sprites_p6.webp', cols: 10, rows: 10, idx: 99 }
  };
  /* SPRITE-MAP:END */
  /* 옛 이름 호환 : 장수 이름 → 시트 정보 */
  var IMAGE_PORTRAITS = SPRITE_PORTRAITS;
  var IMAGE_ARTS = {
    '훈련': 'art_drill.webp',
    '출진': 'art_march.webp',
    '개간': 'art_land.webp',
    '일기토': 'art_duel.webp',
    '승전': 'art_victory.webp',
    /* 5차 */
    '상업': 'art_comm.webp',
    '징병': 'art_recruit.webp',
    /* 6차 */
    '순찰': 'art_patrol.webp',
    '수송': 'art_transport.webp',
    '치수': 'art_flood.webp',
    '패배': 'art_lose.webp',
    /* 7차 */
    '유언비어': 'art_rumor.webp',
    '민란': 'art_revolt.webp',
    '동맹': 'art_ally.webp',
    '월진행': 'art_turn.webp',
    /* 9차 */
    '병충해': 'art_pest.webp',
    '보상': 'art_reward.webp',
    '수색': 'art_search.webp',
    '등용': 'art_hire.webp',
    /* 10차 — 역사 이벤트 3종 (도원결의·연환계·삼고초려) */
    '도원결의': 'art_ev_peach.webp',
    '연환계': 'art_ev_diaochan.webp',
    '삼고초려': 'art_ev_straw.webp',
    /* 11차 — 역사 이벤트 3종 더 (관도대전·적벽대전·이릉대전) */
    '관도대전': 'art_ev_guandu.webp',
    '적벽대전': 'art_ev_chibi.webp',
    '이릉대전': 'art_ev_yiling.webp',
    /* 12차 — 마지막 장면 삽화 5종 (임명·거래·이간·편제·가뭄) */
    '임명': 'art_appoint.webp',
    '거래': 'art_trade.webp',
    '이간': 'art_sow.webp',
    '편제': 'art_equip.webp',
    '가뭄': 'art_drought.webp',
    /* 37차 — 전투 연출 3종 (화계·전술·포획) */
    '화계': 'art_fire.webp',
    '전술': 'art_battle.webp',
    '포획': 'art_capture.webp',
    /* 50차 — 출진 오프닝 컷인(말 탄 장수 3명의 돌격) · 전쟁 포로 등용·석방·참수 */
    '출진컷인': 'art_march.webp',
    '포로등용': 'art_captive_recruit.webp',
    '포로석방': 'art_captive_release.webp',
    '포로참수': 'art_captive_execute.webp',
    /* 79차 — 장수 기마 돌진 삽화 (16:9 고전 유화풍) */
    '돌진': 'art_charge.webp'
  };
  /* 삽화 키(train·sortie·land·duel·win·comm·recruit·patrol·transport·flood·lose·rumor·revolt·ally·turn·move)로도 같은 그림을 찾도록 */
  var ART_ALIAS = { train: '훈련', sortie: '출진', land: '개간', duel: '일기토', win: '승전', comm: '상업', recruit: '징병',
    patrol: '순찰', transport: '수송', flood: '치수', lose: '패배', defeat: '패배',
    rumor: '유언비어', revolt: '민란', ally: '동맹', turn: '월진행', move: '월진행',
    pest: '병충해', reward: '보상', search: '수색', hire: '등용',
    peach: '도원결의', diaochan: '연환계', straw: '삼고초려',
    guandu: '관도대전', chibi: '적벽대전', yiling: '이릉대전',
    appoint: '임명', trade: '거래', plot: '이간', equip: '편제', drought: '가뭄',
    fire: '화계', battle: '전술', tactic: '전술', allout: '전술', capture: '포획', fled: '포획',
    cutin: '출진컷인', march: '출진컷인',
    captive_recruit: '포로등용', captive_hire: '포로등용', captive: '포로등용',
    captive_release: '포로석방', captive_execute: '포로참수', captive_kill: '포로참수',
    charge: '돌진', assault: '돌진', sortie_charge: '돌진' };

  /* ---------- 여성 장수 ---------- */
  var FEMALE = {
    '초선': 1, '손상향': 1, '축융': 1, '대교': 1, '소교': 1, '포삼랑': 1,
    '감부인': 1, '미부인': 1, '황월영': 1, '손로반': 1, '보련사': 1, '오국태': 1,
    '채문희': 1, '견희': 1,
    /* 24차 (2026-12-15) — 새 장수 100명 중 여성 6명 */
    '관은병': 1, '장성채': 1, '마운록': 1, '축융부인': 1, '왕이': 1, '신헌영': 1,
    /* 73차 (2026-12-19) — 새 장수 100명 중 여성 4명 */
    '왕원희': 1, '하후휘': 1, '복수': 1, '동귀인': 1
  };
  /* 신무장 — 만든 장수의 성별을 여성 얼굴로 그리게 등록한다 */
  function addFemale(name) { if (name) FEMALE[name] = 1; }

  /* ---------- 명장 전용 프리셋 ----------
     지정하지 않은 값은 해시·역할이 채운다. */
  var PRESET = {
    /* 촉 */
    '유비': { role: 'ruler', hat: 'crown', ear: 'big', eye: 'kind', brow: 'soft', beard: 'goatee', robe: '#2f7a4f', trim: '#f0d48a', mouth: 'smile' },
    '관우': { role: 'warrior', hat: 'band', band: '#2f7a4f', skin: '#a8482f', eye: 'fierce', brow: 'thick', beard: 'long', robe: '#2f7a4f', mouth: 'grim' },
    '장비': { role: 'warrior', hat: 'band', band: '#24242c', skin: '#8f6a4a', eye: 'round', brow: 'thick', beard: 'full', robe: '#3a3a44', mouth: 'grim' },
    '조운': { role: 'warrior', hat: 'helm_plume', metal: '#aab4c0', plume: '#f2efe6', eye: 'kind', beard: 'mustache', robe: '#25415a' },
    '제갈량': { role: 'advisor', hat: 'yungeon', eye: 'narrow', brow: 'thin', beard: 'long', robe: '#b9b09a', mouth: 'flat' },
    '서서': { role: 'advisor', hat: 'band', band: '#3a5a6a', eye: 'narrow', beard: 'full', robe: '#3a5a6a' },
    '방통': { role: 'advisor', hat: 'band', band: '#5a4a2a', skin: '#a87a52', eye: 'narrow', beard: 'full', robe: '#6a5a2a' },
    '황충': { role: 'warrior', hat: 'band', band: '#2f7a4f', old: true, hair: '#ded8ca', brow: 'white', beard: 'long_w', eye: 'kind', robe: '#2f7a4f' },
    '마초': { role: 'warrior', hat: 'helm_plume', metal: '#c9ccd2', plume: '#efeae0', eye: 'sharp', brow: 'angy', beard: 'none', robe: '#3f4a6a' },
    '위연': { role: 'warrior', hat: 'helmet', eye: 'fierce', brow: 'angy', beard: 'full', robe: '#6d3a3a', mouth: 'grim' },
    '강유': { role: 'warrior', hat: 'helm_plume', plume: '#e6ddc4', eye: 'kind', brow: 'soft', beard: 'mustache', robe: '#2f7a4f' },
    '관평': { role: 'warrior', hat: 'band', band: '#2f7a4f', eye: 'kind', beard: 'none', robe: '#2f7a4f' },
    '관흥': { role: 'warrior', hat: 'band', band: '#2f7a4f', eye: 'sharp', beard: 'none', robe: '#2f7a4f' },
    '장포': { role: 'warrior', hat: 'band', band: '#24242c', skin: '#966f4d', eye: 'round', beard: 'none', robe: '#3a3a44' },
    '마속': { role: 'advisor', hat: 'gwan', eye: 'narrow', beard: 'mustache', robe: '#3a5a45' },
    '방덕': { role: 'warrior', hat: 'helmet', eye: 'fierce', beard: 'full', robe: '#6d3a3a' },
    '황월영': { female: 1, role: 'female', hat: 'f_bun', robe: '#3a5a45', eye: 'kind', mouth: 'lips' },
    '포삼랑': { female: 1, role: 'female', hat: 'f_band', band: '#8a3a2f', robe: '#7a4a2a', eye: 'fierce', mouth: 'lips' },
    /* 위 */
    '조조': { role: 'ruler', hat: 'crown_black', eye: 'sharp', brow: 'angy', beard: 'full', robe: '#25415a', trim: '#8a3a2f', mouth: 'grim' },
    '조비': { role: 'ruler', hat: 'crown', eye: 'narrow', brow: 'thin', beard: 'goatee', robe: '#25415a', trim: '#c9a24b' },
    '하후돈': { role: 'warrior', hat: 'helmet', patch: true, eye: 'fierce', brow: 'angy', beard: 'full', robe: '#2b3a4a' },
    '하후연': { role: 'warrior', hat: 'helmet', eye: 'sharp', beard: 'mustache', robe: '#2b3a4a' },
    '전위': { role: 'warrior', hat: 'helm_horn', skin: '#c9946a', eye: 'fierce', brow: 'thick', beard: 'full', robe: '#3f4a6a' },
    '허저': { role: 'warrior', hat: 'topknot', skin: '#8f6a4a', eye: 'fierce', brow: 'thick', beard: 'full', robe: '#3f4a6a' },
    '장료': { role: 'warrior', hat: 'helm_plume', eye: 'sharp', beard: 'full', robe: '#2b3a4a' },
    '서황': { role: 'warrior', hat: 'helmet', eye: 'narrow', beard: 'full', robe: '#2b3a4a' },
    '사마의': { role: 'advisor', hat: 'mogwan', eye: 'narrow', brow: 'thin', beard: 'long', robe: '#2a3348', mouth: 'grim' },
    '곽가': { role: 'advisor', hat: 'gwan', eye: 'kind', beard: 'none', robe: '#3f4a6a' },
    '순욱': { role: 'civil', hat: 'gwan', eye: 'kind', brow: 'soft', beard: 'goatee', robe: '#3a5a45' },
    '가후': { role: 'advisor', hat: 'mogwan', eye: 'narrow', beard: 'goatee', robe: '#3a3a44' },
    '문앙': { role: 'warrior', hat: 'helm_plume', eye: 'fierce', brow: 'angy', beard: 'none', robe: '#3f4a6a' },
    '등애': { role: 'warrior', hat: 'helmet', old: true, eye: 'narrow', beard: 'full', robe: '#2b3a4a' },
    '종회': { role: 'advisor', hat: 'gwan', eye: 'narrow', beard: 'none', robe: '#2a3348' },
    '견희': { female: 1, role: 'female', hat: 'f_bun', robe: '#8a5a6a', eye: 'kind', mouth: 'lips' },
    '채문희': { female: 1, role: 'female', hat: 'f_long', robe: '#5a4a6a', eye: 'kind', mouth: 'lips' },
    /* 오 */
    '손견': { role: 'warrior', hat: 'helmet', eye: 'fierce', beard: 'full', robe: '#c08a1e' },
    '손책': { role: 'warrior', hat: 'helm_plume', eye: 'fierce', brow: 'angy', beard: 'mustache', robe: '#c08a1e' },
    '손권': { role: 'ruler', hat: 'crown', eye: 'sharp', eyeColor: '#3f8a8a', beard: 'full', beardColor: '#5a2a4a', robe: '#8a3a2f', trim: '#c9a24b' },
    '주유': { role: 'advisor', hat: 'gwan', eye: 'kind', brow: 'soft', beard: 'none', robe: '#8a3a2f', mouth: 'smile' },
    '노숙': { role: 'advisor', hat: 'gwan', eye: 'kind', beard: 'full', robe: '#3a5a45' },
    '여몽': { role: 'warrior', hat: 'helm_navy', eye: 'narrow', beard: 'full', robe: '#2f6a6a' },
    '육손': { role: 'advisor', hat: 'gwan', eye: 'narrow', brow: 'thin', beard: 'none', robe: '#3a5a45' },
    '감녕': { role: 'warrior', hat: 'helm_navy', eye: 'fierce', beard: 'full', robe: '#2f6a6a' },
    '주태': { role: 'warrior', hat: 'band', band: '#2b2b33', scar: true, eye: 'sharp', brow: 'angy', beard: 'full', robe: '#6d3a3a', mouth: 'grim' },
    '태사자': { role: 'warrior', hat: 'helmet', eye: 'sharp', beard: 'mustache', robe: '#c08a1e' },
    '정보': { role: 'warrior', hat: 'helm_navy', old: true, beard: 'full_w', eye: 'fierce', robe: '#c08a1e' },
    '손상향': { female: 1, role: 'female', hat: 'f_band', band: '#8a3a2f', robe: '#8a5a2a', eye: 'sharp', mouth: 'lips' },
    '대교': { female: 1, role: 'female', hat: 'f_long', robe: '#8a5a6a', eye: 'kind', mouth: 'lips' },
    '소교': { female: 1, role: 'female', hat: 'f_bun', robe: '#6a5a8a', eye: 'kind', mouth: 'lips' },
    /* 군벌 · 기타 */
    '동탁': { role: 'ruler', hat: 'gwan', skin: '#a87a52', eye: 'sharp', beard: 'full', robe: '#4a2f2a', mouth: 'grim' },
    '여포': { role: 'warrior', hat: 'chimigwan', eye: 'sharp', brow: 'angy', beard: 'mustache', robe: '#8a2f2f', mouth: 'grim' },
    '원소': { role: 'ruler', hat: 'gwan', eye: 'kind', beard: 'full', robe: '#6b4f9a' },
    '원술': { role: 'ruler', hat: 'gwan', eye: 'narrow', beard: 'mustache', robe: '#a0522d' },
    '공손찬': { role: 'warrior', hat: 'helm_plume', eye: 'sharp', beard: 'full', robe: '#556b8a' },
    '마등': { role: 'warrior', hat: 'fur', eye: 'kind', beard: 'full', robe: '#bb6b32' },
    '초선': { female: 1, role: 'female', hat: 'f_bun', robe: '#a8325a', eye: 'kind', mouth: 'lips' },
    '축융': { female: 1, role: 'female', hat: 'f_band', band: '#c9a24b', skin: '#a87a52', robe: '#7a4a2a', eye: 'fierce', mouth: 'lips' },
    '맹획': { role: 'warrior', hat: 'band', band: '#8a6a2a', skin: '#a87a52', eye: 'fierce', beard: 'full', robe: '#7a4a2a' },
    '목록대왕': { role: 'warrior', hat: 'fur', skin: '#966f4d', eye: 'fierce', beard: 'full', robe: '#5a4a2a' },
    '조식': { role: 'civil', hat: 'gwan', eye: 'kind', beard: 'none', robe: '#5a5a3a' },
    '채옹': { role: 'civil', hat: 'gwan', old: true, beard: 'long_w', eye: 'kind', robe: '#3a3a44' },
    '예형': { role: 'advisor', hat: 'band', band: '#3a3a44', eye: 'narrow', beard: 'none', robe: '#3a3a44' },
    '사마휘': { role: 'advisor', hat: 'yungeon', old: true, beard: 'long_w', eye: 'kind', robe: '#cfc7b0' },
    '관녕': { role: 'civil', hat: 'yungeon', old: true, beard: 'long_w', eye: 'kind', robe: '#b9b09a' }
  };

  /* ---------- 색 계산 ---------- */
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function rgbOf(c) {
    var v = String(c || '#808080');
    if (v.charAt(0) !== '#') return [128, 128, 128];
    if (v.length === 4) {
      v = '#' + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3);
    }
    return [parseInt(v.substr(1, 2), 16), parseInt(v.substr(3, 2), 16), parseInt(v.substr(5, 2), 16)];
  }
  function hexOf(r, g, b) {
    function h2(n) {
      var s = Math.max(0, Math.min(255, Math.round(n))).toString(16);
      return s.length < 2 ? '0' + s : s;
    }
    return '#' + h2(r) + h2(g) + h2(b);
  }
  function mix(a, b, t) {
    var x = rgbOf(a), y = rgbOf(b);
    return hexOf(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
  }
  function dark(c, t) { return mix(c, '#05070a', t); }
  function light(c, t) { return mix(c, '#ffffff', t); }
  var LO = false;   /* 작은 얼굴을 그리는 동안 좌표를 정수로 줄인다 */
  function r(n) { return LO ? Math.round(n) : Math.round(n * 10) / 10; }

  /* ---------- 장수 → 얼굴 스펙 ---------- */
  function specOf(name, opts) {
    opts = opts || {};
    var base = (typeof SG3 !== 'undefined' && SG3.OFF) ? SG3.OFF[name] : null;
    var force = base ? base.force : 60;
    var intel = base ? base.intel : 60;
    var pol = base ? base.pol : 60;
    var charm = base ? base.charm : 60;
    var birth = base ? base.birth : 180;
    var trait = base ? base.trait : '';
    var p = PRESET[name] || {};
    var female = !!FEMALE[name] || p.female === 1 || p.role === 'female';
    var age = 0;
    if (opts.age !== undefined && opts.age !== null) age = opts.age;
    else if (opts.year) age = opts.year - birth;
    else age = 225 - birth;
    var seed = hash(name + '|' + force + '|' + intel + '|' + pol + '|' + birth);

    var role = p.role || (female ? 'female' :
      (force >= 85 ? 'warrior' : (intel >= 85 ? 'advisor' : (pol >= 85 ? 'civil' :
        (trait === '수군' ? 'naval' : 'general')))));

    var hatPool = {
      warrior: ['helmet', 'helm_plume', 'helm_horn', 'helmet', 'band'],
      advisor: ['mogwan', 'yungeon', 'gwan', 'band'],
      civil: ['gwan', 'mogwan', 'yungeon', 'band'],
      general: ['band', 'topknot', 'helmet', 'fur'],
      naval: ['helm_navy', 'band', 'helm_plume'],
      ruler: ['crown', 'crown_black', 'gwan'],
      female: ['f_bun', 'f_long', 'f_crown', 'f_band']
    }[role] || ['band'];

    var eyePool = {
      warrior: ['fierce', 'sharp', 'round', 'sharp'],
      advisor: ['narrow', 'sharp', 'kind'],
      civil: ['kind', 'narrow', 'round'],
      general: ['sharp', 'round', 'kind', 'fierce'],
      naval: ['sharp', 'narrow', 'round'],
      ruler: ['sharp', 'kind', 'narrow'],
      female: ['kind', 'sharp', 'narrow']
    }[role] || ['round'];

    var beardPool = {
      warrior: ['full', 'mustache', 'full', 'goatee'],
      advisor: ['goatee', 'long', 'full'],
      civil: ['goatee', 'mustache', 'full'],
      general: ['full', 'mustache', 'goatee', 'none'],
      naval: ['full', 'mustache'],
      ruler: ['full', 'goatee', 'long'],
      female: ['none']
    }[role] || ['mustache'];

    var facePool = ['oval', 'square', 'long', 'round', 'gaunt'];
    var nosePool = ['straight', 'straight', 'hook', 'wide', 'small'];
    var armorOf = { warrior: 'lamellar', naval: 'lamellar', general: 'leather', ruler: 'royal', advisor: 'silk', civil: 'silk', female: 'silk' }[role] || 'silk';

    var hwBase = 20.2 + ((seed >>> 13) % 3) * 1.1;
    var sp = {
      name: name, seed: seed, female: female, role: role,
      force: force, intel: intel, pol: pol, charm: charm, trait: trait,
      age: age,
      skin: p.skin || SKINS[seed % SKINS.length],
      robe: p.robe || ROBES[(seed >>> 3) % ROBES.length],
      trim: p.trim || PAPER,
      band: p.band || dark(p.robe || ROBES[(seed >>> 3) % ROBES.length], 0.1),
      hair: p.hair || HAIRS[(seed >>> 5) % HAIRS.length],
      metal: p.metal || METALS[(seed >>> 7) % METALS.length],
      gold: p.gold || GOLDS[(seed >>> 9) % GOLDS.length],
      plume: p.plume || PLUMES[(seed >>> 11) % PLUMES.length],
      eyeColor: p.eyeColor || ['#241d18', '#2a2118', '#1d2028', '#33251c'][(seed >>> 33) % 4],
      faceShape: p.face || facePool[(seed >>> 27) % facePool.length],
      armor: p.armor || armorOf,
      nose: p.nose || nosePool[(seed >>> 31) % nosePool.length],
      hw: hwBase,
      jawW: 14.4 + ((seed >>> 15) % 3) * 1.3,
      topY: 17.6 + ((seed >>> 21) % 3) * 0.7,
      chinY: 82.4 + ((seed >>> 23) % 3) * 1.1,
      cheekY: 55 + ((seed >>> 25) % 4) * 1.4,
      eyeGap: 15.4 + ((seed >>> 17) % 3) * 0.7,
      eyeY: 47.6 + ((seed >>> 19) % 3) * 0.6,
      browY: 41.2 + ((seed >>> 29) % 3) * 0.6,
      mouthW: 5.7 + ((seed >>> 35) % 3) * 0.8,
      eyeW: 5.5 + ((seed >>> 37) % 3) * 0.35,
      eyeH: 2.5 + ((seed >>> 39) % 3) * 0.35,
      eyeTilt: ((seed >>> 41) % 5) * 0.35,
      browLen: 5.6 + ((seed >>> 43) % 3) * 0.5,
      browTh: 1.5 + ((seed >>> 45) % 3) * 0.45,
      ear: p.ear || (((seed >>> 47) % 5 === 0) ? 'big' : 'normal'),
      patch: !!p.patch,
      scar: p.scar !== undefined ? !!p.scar : (!female && (seed >>> 49) % 11 === 0),
      mole: p.mole !== undefined ? !!p.mole : (!female && (seed >>> 51) % 7 === 0),
      eye: p.eye || eyePool[(seed >>> 4) % eyePool.length],
      brow: p.brow || (age >= 60 ? 'white' : (['thick', 'thin', 'angy', 'soft'][(seed >>> 6) % 4])),
      beard: p.beard || beardPool[(seed >>> 8) % beardPool.length],
      mouth: p.mouth || (['flat', 'grim', 'smile', 'flat'][(seed >>> 10) % 4]),
      hat: p.hat || hatPool[(seed >>> 12) % hatPool.length]
    };
    /* 얼굴형 보정 */
    if (sp.faceShape === 'square') { sp.jawW += 1.6; sp.hw += 0.6; sp.chinY -= 0.6; }
    else if (sp.faceShape === 'long') { sp.chinY += 2.4; sp.jawW -= 0.8; sp.hw -= 0.5; }
    else if (sp.faceShape === 'round') { sp.hw += 1.1; sp.jawW += 1.2; sp.chinY -= 0.8; }
    else if (sp.faceShape === 'gaunt') { sp.hw -= 1.2; sp.jawW -= 1.0; sp.cheekY += 1.2; }
    if (female) { sp.jawW -= 2.8; sp.chinY -= 1.2; sp.hw -= 1.5; }
    if (female) {
      sp.beard = 'none';
      if (sp.mouth === 'grim') sp.mouth = 'lips';
      if (!p.brow) sp.brow = 'thin';
      if (!p.brow) sp.browTh = 1.15;
      if (!p.brow) sp.browLen = 5.2;
    }
    var old = (p.old === true) || (!female && age >= 60 && !p.beard && !p.hair);
    sp.lo = !!opts.size && opts.size < 60;   /* 목록용 작은 얼굴 — 세부 묘사를 덜어낸다 */
    sp.old = old;
    if (old && !p.hair) sp.hair = mix(sp.hair, '#d9d3c6', 0.62);
    if (old && !p.brow) sp.brow = 'white';
    sp.beardColor = p.beardColor || (old ? mix('#e2ddd2', sp.hair, 0.15) : mix(sp.hair, '#000000', 0.2));
    if (sp.beard === 'long_w' || sp.beard === 'full_w') {
      sp.beard = sp.beard === 'long_w' ? 'long' : 'full';
      sp.beardColor = '#e4dfd4';
    }
    if (sp.beard === 'long' && !old && !p.beardColor) sp.beardColor = mix(sp.hair, '#1a1a1a', 0.2);
    if (sp.brow === 'white') sp.browColor = '#ddd8cc';
    else sp.browColor = p.beardColor || mix(sp.hair, '#000000', 0.15);
    return sp;
  }

  /* ---------- 얼굴 기하 ---------- */
  function geo(sp) {
    var g = {};
    g.hw = sp.hw;
    g.top = sp.topY;
    g.chin = sp.chinY;
    g.jaw = sp.jawW;
    g.cheek = sp.cheekY;
    g.eyeY = sp.eyeY;
    g.eyeGap = sp.eyeGap;
    g.browY = sp.browY;
    g.mouthY = sp.chinY - 10.6;
    g.noseY = g.mouthY - 8.4;
    g.hairline = sp.topY + 10.5;
    return g;
  }

  function facePath(sp) {
    var g = geo(sp), hw = g.hw, top = g.top, chin = g.chin, jaw = g.jaw;
    return 'M' + r(CX - hw * 0.52) + ',' + r(top + 1.6) +
      ' C' + r(CX - hw * 0.92) + ',' + r(top + 2.2) + ' ' + r(CX - hw) + ',' + r(top + 8.4) + ' ' + r(CX - hw) + ',' + r(top + 17.4) +
      ' C' + r(CX - hw) + ',' + r(top + 27) + ' ' + r(CX - hw * 0.99) + ',' + r(g.cheek) + ' ' + r(CX - jaw) + ',' + r(chin - 9.2) +
      ' C' + r(CX - jaw * 0.66) + ',' + r(chin - 1.6) + ' ' + r(CX - jaw * 0.3) + ',' + r(chin) + ' ' + CX + ',' + r(chin) +
      ' C' + r(CX + jaw * 0.3) + ',' + r(chin) + ' ' + r(CX + jaw * 0.66) + ',' + r(chin - 1.6) + ' ' + r(CX + jaw) + ',' + r(chin - 9.2) +
      ' C' + r(CX + hw * 0.99) + ',' + r(g.cheek) + ' ' + r(CX + hw) + ',' + r(top + 27) + ' ' + r(CX + hw) + ',' + r(top + 17.4) +
      ' C' + r(CX + hw) + ',' + r(top + 8.4) + ' ' + r(CX + hw * 0.92) + ',' + r(top + 2.2) + ' ' + r(CX + hw * 0.52) + ',' + r(top + 1.6) +
      ' C' + r(CX + hw * 0.2) + ',' + r(top - 0.5) + ' ' + r(CX - hw * 0.2) + ',' + r(top - 0.5) + ' ' + r(CX - hw * 0.52) + ',' + r(top + 1.6) + ' Z';
  }

  /* ---------- defs ---------- */
  function defs(sp, id) {
    var g = geo(sp);
    var s = '<defs>';
    s += '<linearGradient id="' + id + '-bg" x1="0.2" y1="0" x2="0.85" y2="1">' +
      '<stop offset="0" stop-color="' + dark(sp.robe, 0.52) + '"/>' +
      '<stop offset="0.55" stop-color="' + dark(sp.robe, 0.78) + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.robe, 0.92) + '"/></linearGradient>';
    s += '<radialGradient id="' + id + '-glow" cx="0.5" cy="0.42" r="0.55">' +
      '<stop offset="0" stop-color="' + sp.gold + '" stop-opacity="0.30"/>' +
      '<stop offset="0.6" stop-color="' + sp.gold + '" stop-opacity="0.10"/>' +
      '<stop offset="1" stop-color="' + sp.gold + '" stop-opacity="0"/></radialGradient>';
    s += '<linearGradient id="' + id + '-skin" x1="0.18" y1="0.05" x2="0.9" y2="0.95">' +
      '<stop offset="0" stop-color="' + light(sp.skin, 0.16) + '"/>' +
      '<stop offset="0.45" stop-color="' + sp.skin + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.skin, 0.16) + '"/></linearGradient>';
    s += '<linearGradient id="' + id + '-robe" x1="0.15" y1="0" x2="0.85" y2="1">' +
      '<stop offset="0" stop-color="' + light(sp.robe, 0.18) + '"/>' +
      '<stop offset="0.5" stop-color="' + sp.robe + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.robe, 0.42) + '"/></linearGradient>';
    s += '<linearGradient id="' + id + '-metal" x1="0.15" y1="0" x2="0.9" y2="1">' +
      '<stop offset="0" stop-color="' + light(sp.metal, 0.4) + '"/>' +
      '<stop offset="0.45" stop-color="' + sp.metal + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.metal, 0.45) + '"/></linearGradient>';
    s += '<linearGradient id="' + id + '-gold" x1="0.1" y1="0" x2="0.9" y2="1">' +
      '<stop offset="0" stop-color="' + light(sp.gold, 0.45) + '"/>' +
      '<stop offset="0.5" stop-color="' + sp.gold + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.gold, 0.35) + '"/></linearGradient>';
    s += '<linearGradient id="' + id + '-hair" x1="0.3" y1="0" x2="0.8" y2="1">' +
      '<stop offset="0" stop-color="' + light(sp.hair, 0.18) + '"/>' +
      '<stop offset="0.6" stop-color="' + sp.hair + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.hair, 0.35) + '"/></linearGradient>';
    s += '<linearGradient id="' + id + '-beard" x1="0.3" y1="0" x2="0.8" y2="1">' +
      '<stop offset="0" stop-color="' + light(sp.beardColor, 0.16) + '"/>' +
      '<stop offset="0.6" stop-color="' + sp.beardColor + '"/>' +
      '<stop offset="1" stop-color="' + dark(sp.beardColor, 0.28) + '"/></linearGradient>';
    s += '<radialGradient id="' + id + '-vig" cx="0.5" cy="0.45" r="0.62">' +
      '<stop offset="0.55" stop-color="#000000" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#000000" stop-opacity="0.55"/></radialGradient>';
    s += '<clipPath id="' + id + '-clip"><rect x="0" y="0" width="120" height="120" rx="6"/></clipPath>';
    s += '<clipPath id="' + id + '-face"><path d="' + facePath(sp) + '"/></clipPath>';
    s += '</defs>';
    return s;
  }

  /* ---------- 배경 : 병풍 · 구름 · 전장 광채 ---------- */
  function bg(sp, id) {
    var s = '<g clip-path="url(#' + id + '-clip)">';
    s += '<rect x="0" y="0" width="120" height="120" fill="url(#' + id + '-bg)"/>';
    /* 병풍 세로살 */
    var i;
    if (!sp.lo) {
      for (i = 0; i < 6; i++) {
        s += '<path d="M' + r(4 + i * 22.4) + ',0 L' + r(4 + i * 22.4) + ',120" stroke="' + light(sp.gold, 0.2) + '" stroke-width="0.6" stroke-opacity="0.06"/>';
      }
    }
    s += '<path d="M0,6.5 H120" stroke="' + sp.gold + '" stroke-opacity="0.10" stroke-width="0.8"/>';
    s += '<path d="M0,7.6 H120" stroke="#000000" stroke-opacity="0.22" stroke-width="1.4"/>';
    /* 뒤편 산 그림자 */
    s += '<path d="M-6,98 C16,82 30,88 44,74 C56,62 66,70 78,60 C90,50 104,60 126,46 L126,120 L-6,120 Z" fill="' + dark(sp.robe, 0.86) + '" opacity="0.7"/>';
    s += '<path d="M-6,106 C18,94 34,100 50,88 C64,78 76,86 92,76 C104,68 114,72 126,66 L126,120 L-6,120 Z" fill="' + dark(sp.robe, 0.95) + '" opacity="0.7"/>';
    /* 구름 띠 */
    if (sp.lo) { s += '</g>'; s += '<g clip-path="url(#' + id + '-clip)">'; }
    if (!sp.lo) {
    s += '<path d="M-4,44 C14,38 26,44 40,40 C54,36 62,42 76,38 C90,34 106,40 124,34" fill="none" stroke="' + light(sp.gold, 0.4) + '" stroke-width="3.4" stroke-opacity="0.07" stroke-linecap="round"/>';
    s += '<path d="M-4,50 C14,44 26,50 40,46 C54,42 62,48 76,44 C90,40 106,46 124,40" fill="none" stroke="' + light(sp.gold, 0.5) + '" stroke-width="1.1" stroke-opacity="0.10" stroke-linecap="round"/>';
    s += '<path d="M-4,74 C18,68 30,74 46,70 C60,66 72,72 88,68 C100,64 112,68 124,64" fill="none" stroke="' + light(sp.gold, 0.4) + '" stroke-width="1.8" stroke-opacity="0.06" stroke-linecap="round"/>';
    }
    /* 은은한 광채 — 겹친 타원 (미리보기·웹뷰 모두 같은 결) */
    s += '<ellipse cx="60" cy="48" rx="45" ry="42" fill="' + sp.gold + '" opacity="0.045"/>';
    s += '<ellipse cx="60" cy="48" rx="30" ry="28" fill="' + sp.gold + '" opacity="0.05"/>';
    if (!sp.lo) s += '<ellipse cx="60" cy="48" rx="23" ry="22" fill="' + light(sp.gold, 0.35) + '" opacity="0.05"/>';
    /* 금빛 티끌 */
    var hs = sp.seed;
    for (i = 0; i < (sp.lo ? 0 : 5); i++) {
      var px = 10 + ((hs >>> (i * 3 + 2)) % 100);
      var py = 10 + ((hs >>> (i * 3 + 8)) % 68);
      s += '<circle cx="' + px + '" cy="' + py + '" r="' + r(0.5 + (i % 3) * 0.35) + '" fill="' + sp.gold + '" opacity="' + (0.14 + (i % 3) * 0.07).toFixed(2) + '"/>';
    }
    s += '</g>';
    return s;
  }

  /* ---------- 몸 : 갑옷 · 견갑 · 옷깃 · 흉배 ---------- */
  function plate(x, y, w, h, base, id, op) {
    return '<rect x="' + r(x) + '" y="' + r(y) + '" width="' + r(w) + '" height="' + r(h) + '" rx="1.1" fill="' + base + '" fill-opacity="' + (op === undefined ? 0.9 : op) + '" stroke="' + dark(base, 0.55) + '" stroke-width="0.35"/>';
  }

  function torso(sp, id) {
    var robe = sp.robe, s = '';
    /* 어깨 · 가슴 바탕 */
    s += '<path d="M1,120 C2,105 10,96 25,92 C38,89 47,88 60,88 C73,88 82,89 95,92 C110,96 118,105 119,120 Z" fill="url(#' + id + '-robe)" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>';
    s += '<path d="M5,120 C7,107 15,99 28,95 C36,93 43,92 51,92 L51,97 C38,98 27,104 21,113 C19,116 18,120 18,120 Z" fill="' + light(robe, 0.22) + '" opacity="0.30"/>';
    s += '<path d="M115,120 C113,107 105,99 92,95 C84,93 77,92 69,92 L69,97 C82,98 93,104 99,113 C101,116 102,120 102,120 Z" fill="' + dark(robe, 0.45) + '" opacity="0.35"/>';

    /* 갑옷 */
    if (sp.armor === 'lamellar' || sp.armor === 'leather') {
      s += '<path d="M21,99 C35,95 85,95 99,99 L101,120 L19,120 Z" fill="' + dark(sp.armor === 'lamellar' ? sp.metal : robe, 0.58) + '" opacity="0.6" stroke="' + INK + '" stroke-width="0.5"/>';
    }
    if (sp.armor === 'lamellar' && sp.lo) {
      var q0;
      for (q0 = 0; q0 < 3; q0++) {
        s += '<rect x="23" y="' + r(100 + q0 * 6.6) + '" width="74" height="5.6" rx="1" fill="' + (q0 % 2 ? dark(sp.metal, 0.14) : sp.metal) + '" stroke="' + INK + '" stroke-width="0.4"/>';
        s += '<path d="M23,' + r(105.8 + q0 * 6.6) + ' H97" stroke="' + sp.gold + '" stroke-width="0.4" stroke-opacity="0.45"/>';
      }
      s += '<path d="M8,119 C9,105 18,96 33,93 L48,91 L48,98 L35,100 C25,102 19,109 17,119 Z" fill="' + sp.metal + '" stroke="' + INK + '" stroke-width="1"/>';
      s += '<path d="M112,119 C111,105 102,96 87,93 L72,91 L72,98 L85,100 C95,102 101,109 103,119 Z" fill="' + sp.metal + '" stroke="' + INK + '" stroke-width="1"/>';
    } else if (sp.armor === 'lamellar') {
      /* 미늘갑옷 — 가로 3줄, 줄마다 반 칸씩 엇갈림 */
      var q, i;
      for (q = 0; q < 3; q++) {
        var yy = 100 + q * 6.6;
        var off = (q % 2) * 4.4;
        var base = q % 2 === 0 ? sp.metal : dark(sp.metal, 0.14);
        for (i = 0; i < 8; i++) {
          var xx = 23.4 + off + i * 9.2;
          if (xx > 92) continue;
          s += plate(xx, yy, 8.2, 5.8, base, id, 0.95);
        }
        s += '<path d="M22,' + r(yy + 5.9) + ' H98" stroke="' + sp.gold + '" stroke-width="0.45" stroke-opacity="0.45"/>';
      }
      /* 가슴 중앙 흉갑 (옷깃 아래로 보이는 부분) */
      s += '<path d="M54,108 L66,108 L67,120 L53,120 Z" fill="url(#' + id + '-metal)" stroke="' + INK + '" stroke-width="0.7"/>';
      s += '<circle cx="60" cy="114" r="2.4" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.5"/>';
      s += '<circle cx="60" cy="114" r="0.9" fill="' + dark(sp.gold, 0.45) + '"/>';
      /* 견갑 — 겹친 미늘 3장 미늘 3장 */
      s += '<path d="M14,119 C15,108 22,100 34,97 L46,95 L46,101 L36,103 C27,105 22,111 20,119 Z" fill="url(#' + id + '-metal)" stroke="' + INK + '" stroke-width="1.1"/>';
      s += '<path d="M106,119 C105,108 98,100 86,97 L74,95 L74,101 L84,103 C93,105 98,111 100,119 Z" fill="url(#' + id + '-metal)" stroke="' + INK + '" stroke-width="1.1"/>';
      if (!sp.lo) {
        s += '<path d="M14.4,112.4 C17,104 24,98.6 35,96.4 L46,95 L46,98.4 L36,100.4 C27,102.4 21.4,107.4 19.6,113.4 Z" fill="' + dark(sp.metal, 0.2) + '" stroke="' + INK + '" stroke-width="0.5" opacity="0.95"/>';
        s += '<path d="M16.2,118.4 C18.2,110 25,104 36,101.4 L46,100.2 L46,103.4 L37,105.4 C29,107.4 23.4,112 21.8,118.4 Z" fill="' + dark(sp.metal, 0.32) + '" stroke="' + INK + '" stroke-width="0.5" opacity="0.95"/>';
        s += '<path d="M105.6,112.4 C103,104 96,98.6 85,96.4 L74,95 L74,98.4 L84,100.4 C93,102.4 98.6,107.4 100.4,113.4 Z" fill="' + dark(sp.metal, 0.2) + '" stroke="' + INK + '" stroke-width="0.5" opacity="0.95"/>';
        s += '<path d="M103.8,118.4 C101.8,110 95,104 84,101.4 L74,100.2 L74,103.4 L83,105.4 C91,107.4 96.6,112 98.2,118.4 Z" fill="' + dark(sp.metal, 0.32) + '" stroke="' + INK + '" stroke-width="0.5" opacity="0.95"/>';
      }
      s += '<path d="M14.6,118 C15.6,107 22.6,99.4 34,96.6" fill="none" stroke="url(#' + id + '-gold)" stroke-width="1.4"/>';
      s += '<path d="M105.4,118 C104.4,107 97.4,99.4 86,96.6" fill="none" stroke="url(#' + id + '-gold)" stroke-width="1.4"/>';
      if (!sp.lo) {
        s += '<circle cx="20" cy="113" r="0.9" fill="' + light(sp.metal, 0.4) + '"/><circle cx="25" cy="105" r="0.9" fill="' + light(sp.metal, 0.4) + '"/>';
        s += '<circle cx="31" cy="99.6" r="0.9" fill="' + light(sp.metal, 0.4) + '"/><circle cx="100" cy="113" r="0.9" fill="' + light(sp.metal, 0.4) + '"/>';
        s += '<circle cx="95" cy="105" r="0.9" fill="' + light(sp.metal, 0.4) + '"/><circle cx="89" cy="99.6" r="0.9" fill="' + light(sp.metal, 0.4) + '"/>';
      }
      /* 어깨끈 */
      s += '<path d="M40,97 L50,95 L50,100 L41,102 Z" fill="' + dark(sp.metal, 0.35) + '" stroke="' + INK + '" stroke-width="0.4"/>';
      s += '<path d="M80,97 L70,95 L70,100 L79,102 Z" fill="' + dark(sp.metal, 0.35) + '" stroke="' + INK + '" stroke-width="0.4"/>';
    } else if (sp.armor === 'leather') {
      /* 가죽 갑옷 — 가슴 띠와 어깨끈 */
      var i2;
      for (i2 = 0; i2 < 3; i2++) {
        s += '<path d="M24,' + r(101 + i2 * 6) + ' C40,' + r(97 + i2 * 6) + ' 80,' + r(97 + i2 * 6) + ' 96,' + r(101 + i2 * 6) + '" fill="none" stroke="' + dark(robe, 0.5) + '" stroke-width="4.2" stroke-opacity="0.55"/>';
        s += '<path d="M24,' + r(100.4 + i2 * 6) + ' C40,' + r(96.4 + i2 * 6) + ' 80,' + r(96.4 + i2 * 6) + ' 96,' + r(100.4 + i2 * 6) + '" fill="none" stroke="' + light(robe, 0.3) + '" stroke-width="0.6" stroke-opacity="0.4"/>';
      }
      s += '<path d="M30,100 L44,92 L45,96 L32,104 Z" fill="' + dark(robe, 0.55) + '" stroke="' + INK + '" stroke-width="0.5"/>';
      s += '<path d="M90,100 L76,92 L75,96 L88,104 Z" fill="' + dark(robe, 0.55) + '" stroke="' + INK + '" stroke-width="0.5"/>';
      s += '<circle cx="33" cy="100" r="1" fill="' + sp.gold + '"/><circle cx="87" cy="100" r="1" fill="' + sp.gold + '"/>';
    }

    /* 속옷 깃(흰 비단) */
    s += '<path d="M50.4,89 L60,99.6 L69.6,89 L71.6,92.6 L60,105 L48.4,92.6 Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="0.8"/>';
    s += '<path d="M50.4,89 L60,99.6 L69.6,89" fill="none" stroke="' + light(PAPER, 0.3) + '" stroke-width="0.6"/>';
    s += '<path d="M51.6,90.4 L60,99.2 L68.4,90.4" fill="none" stroke="' + dark(PAPER, 0.12) + '" stroke-width="0.5" opacity="0.7"/>';

    /* 겉옷깃 (교임) */
    s += '<path d="M47,88.6 L60,101.6 L55.4,120 L33,120 C36,106 40.4,94 47,88.6 Z" fill="' + dark(robe, 0.12) + '" stroke="' + INK + '" stroke-width="1"/>';
    s += '<path d="M73,88.6 L60,101.6 L64.6,120 L87,120 C84,106 79.6,94 73,88.6 Z" fill="' + light(robe, 0.08) + '" stroke="' + INK + '" stroke-width="1"/>';
    s += '<path d="M47,88.6 L60,101.6 L55.4,120" fill="none" stroke="url(#' + id + '-gold)" stroke-width="2" stroke-opacity="0.9"/>';
    s += '<path d="M73,88.6 L60,101.6 L64.6,120" fill="none" stroke="' + dark(sp.gold, 0.2) + '" stroke-width="1.8" stroke-opacity="0.85"/>';
    s += '<path d="M50,90.6 L60,100.4 L70,90.6 L69.2,92.4 L60,101.6 L50.8,92.4 Z" fill="' + dark(robe, 0.55) + '" opacity="0.4"/>';
    s += '<path d="M52.4,104 L49.4,120 M67.6,104 L70.6,120" stroke="' + light(robe, 0.25) + '" stroke-width="0.5" opacity="0.3"/>';
    if (sp.armor === 'royal') {
      s += badge(sp, 60, 110, 1.05);
      s += '<path d="M26,102 C33,97 39,95 45,95" fill="none" stroke="url(#' + id + '-gold)" stroke-width="1.1" stroke-opacity="0.7"/>';
      s += '<path d="M94,102 C87,97 81,95 75,95" fill="none" stroke="url(#' + id + '-gold)" stroke-width="1.1" stroke-opacity="0.7"/>';
    } else if (sp.armor === 'silk') {
      /* 비단 옷 — 노리개와 옷깃 결 */
      s += '<path d="M38,102 C36,108 36,114 37,120" fill="none" stroke="' + light(robe, 0.24) + '" stroke-width="0.7" stroke-opacity="0.4"/>';
      s += '<path d="M82,102 C84,108 84,114 83,120" fill="none" stroke="' + dark(robe, 0.32) + '" stroke-width="0.7" stroke-opacity="0.4"/>';
      s += '<path d="M52,104 C55,107 65,107 68,104" fill="none" stroke="' + sp.gold + '" stroke-width="0.7" stroke-opacity="0.55"/>';
      s += '<path d="M60,105 L60,111" stroke="' + sp.gold + '" stroke-width="0.9" stroke-opacity="0.8"/>';
      s += '<circle cx="60" cy="113" r="2" fill="#3f7a6a" stroke="' + sp.gold + '" stroke-width="0.55"/>';
      s += '<circle cx="59.4" cy="112.4" r="0.6" fill="#9fd8c6" opacity="0.8"/>';
    }

    /* 허리띠 */
    s += '<path d="M22,116 C40,112.4 80,112.4 98,116 L98,120 L22,120 Z" fill="' + dark(robe, 0.62) + '" stroke="' + INK + '" stroke-width="0.6" opacity="0.95"/>';
    s += '<path d="M23,116.6 C41,113 79,113 97,116.6" fill="none" stroke="' + sp.gold + '" stroke-width="0.6" stroke-opacity="0.5"/>';
    return s;
  }

  /* 흉배(가슴 문양) */
  function badge(sp, x, y, scale) {
    var s = '';
    if (sp.lo) {
      return '<rect x="' + r(x - 7) + '" y="' + r(y - 6) + '" width="14" height="12" rx="1.2" fill="' + dark(sp.robe, 0.6) + '" stroke="' + sp.gold + '" stroke-width="0.6"/>' +
        '<path d="M' + r(x - 3) + ',' + r(y + 2) + ' q3,-5 6,0 q-3,3 -6,0 Z" fill="' + light(sp.gold, 0.4) + '" opacity="0.9"/>';
    }
    s += '<rect x="' + r(x - 8 * scale) + '" y="' + r(y - 7 * scale) + '" width="' + r(16 * scale) + '" height="' + r(14 * scale) + '" rx="1.4" fill="' + dark(sp.robe, 0.6) + '" stroke="' + sp.gold + '" stroke-width="0.7" stroke-opacity="0.9"/>';
    /* 학 — 날개와 목 */
    s += '<path d="M' + r(x - 5 * scale) + ',' + r(y + 2 * scale) + ' C' + r(x - 2 * scale) + ',' + r(y - 3 * scale) + ' ' + r(x + 3 * scale) + ',' + r(y - 3 * scale) + ' ' + r(x + 5 * scale) + ',' + r(y + 1 * scale) + ' C' + r(x + 2 * scale) + ',' + r(y + 3 * scale) + ' ' + r(x - 2 * scale) + ',' + r(y + 3 * scale) + ' ' + r(x - 5 * scale) + ',' + r(y + 2 * scale) + ' Z" fill="' + light(sp.gold, 0.4) + '" fill-opacity="0.85"/>';
    s += '<path d="M' + r(x - 1 * scale) + ',' + r(y + 1.5 * scale) + ' L' + r(x - 2.5 * scale) + ',' + r(y - 4 * scale) + '" stroke="' + light(sp.gold, 0.5) + '" stroke-width="0.6"/>';
    s += '<circle cx="' + r(x - 2.6 * scale) + '" cy="' + r(y - 4.4 * scale) + '" r="' + r(0.7 * scale) + '" fill="#a8321f"/>';
    s += '<path d="M' + r(x - 8 * scale) + ',' + r(y + 6 * scale) + ' L' + r(x + 8 * scale) + ',' + r(y + 6 * scale) + '" stroke="' + sp.gold + '" stroke-width="0.5" stroke-opacity="0.7"/>';
    return s;
  }

  /* ---------- 목 ---------- */
  function neck(sp) {
    var g = geo(sp), s = '', chin = g.chin;
    s += '<path d="M' + r(CX - 8.2) + ',' + r(chin - 9) + ' L' + r(CX + 8.2) + ',' + r(chin - 9) + ' L' + r(CX + 9.6) + ',96 L' + r(CX - 9.6) + ',96 Z" fill="' + dark(sp.skin, 0.22) + '"/>';
    /* 턱 그늘 */
    s += '<path d="M' + r(CX - 8.4) + ',' + r(chin - 6) + ' C' + r(CX - 5) + ',' + r(chin - 1) + ' ' + r(CX + 5) + ',' + r(chin - 1) + ' ' + r(CX + 8.4) + ',' + r(chin - 6) + ' L' + r(CX + 7.4) + ',' + r(chin - 2) + ' C' + r(CX + 4) + ',' + r(chin + 2) + ' ' + r(CX - 4) + ',' + r(chin + 2) + ' ' + r(CX - 7.4) + ',' + r(chin - 2) + ' Z" fill="' + dark(sp.skin, 0.48) + '" opacity="0.6"/>';
    /* 목 힘줄 */
    s += '<path d="M' + r(CX - 3) + ',' + r(chin + 3) + ' C' + r(CX - 3.8) + ',' + r(chin + 7) + ' ' + r(CX - 3.4) + ',' + r(chin + 9) + ' ' + r(CX - 2.6) + ',' + r(chin + 11) + '" fill="none" stroke="' + dark(sp.skin, 0.36) + '" stroke-width="0.55" opacity="0.65"/>';
    s += '<path d="M' + r(CX + 3) + ',' + r(chin + 3) + ' C' + r(CX + 3.8) + ',' + r(chin + 7) + ' ' + r(CX + 3.4) + ',' + r(chin + 9) + ' ' + r(CX + 2.6) + ',' + r(chin + 11) + '" fill="none" stroke="' + dark(sp.skin, 0.36) + '" stroke-width="0.55" opacity="0.65"/>';
    s += '<path d="M' + r(CX - 9) + ',' + r(chin + 12) + ' C' + r(CX - 5) + ',' + r(chin + 15) + ' ' + r(CX + 5) + ',' + r(chin + 15) + ' ' + r(CX + 9) + ',' + r(chin + 12) + '" fill="none" stroke="' + dark(sp.skin, 0.45) + '" stroke-width="1.1" opacity="0.6"/>';
    return s;
  }

  /* ---------- 귀 ---------- */
  function ears(sp, id) {
    var g = geo(sp), s = '';
    var big = sp.ear === 'big';
    var rx = big ? 4.4 : 3.2, ry = big ? 6.6 : 5;
    var cy = g.eyeY + 2.8;
    var lx = CX - g.hw + 0.6, rx2 = CX + g.hw - 0.6;
    s += '<path d="M' + r(lx) + ',' + r(cy - ry) + ' C' + r(lx - rx) + ',' + r(cy - ry + 1) + ' ' + r(lx - rx) + ',' + r(cy + ry - 1.4) + ' ' + r(lx) + ',' + r(cy + ry) + ' C' + r(lx + 2.2) + ',' + r(cy + ry - 1) + ' ' + r(lx + 2.4) + ',' + r(cy - ry + 1.6) + ' ' + r(lx) + ',' + r(cy - ry) + ' Z" fill="' + sp.skin + '" stroke="' + INK + '" stroke-width="1"/>';
    s += '<path d="M' + r(rx2) + ',' + r(cy - ry) + ' C' + r(rx2 + rx) + ',' + r(cy - ry + 1) + ' ' + r(rx2 + rx) + ',' + r(cy + ry - 1.4) + ' ' + r(rx2) + ',' + r(cy + ry) + ' C' + r(rx2 - 2.2) + ',' + r(cy + ry - 1) + ' ' + r(rx2 - 2.4) + ',' + r(cy - ry + 1.6) + ' ' + r(rx2) + ',' + r(cy - ry) + ' Z" fill="' + sp.skin + '" stroke="' + INK + '" stroke-width="1"/>';
    /* 귓바퀴 안쪽 */
    s += '<path d="M' + r(lx - 0.6) + ',' + r(cy - ry + 2) + ' C' + r(lx - rx * 0.75) + ',' + r(cy - 1.4) + ' ' + r(lx - rx * 0.7) + ',' + r(cy + 3) + ' ' + r(lx - 0.4) + ',' + r(cy + ry - 1.6) + '" fill="none" stroke="' + dark(sp.skin, 0.4) + '" stroke-width="0.7" opacity="0.8"/>';
    s += '<path d="M' + r(rx2 + 0.6) + ',' + r(cy - ry + 2) + ' C' + r(rx2 + rx * 0.75) + ',' + r(cy - 1.4) + ' ' + r(rx2 + rx * 0.7) + ',' + r(cy + 3) + ' ' + r(rx2 + 0.4) + ',' + r(cy + ry - 1.6) + '" fill="none" stroke="' + dark(sp.skin, 0.4) + '" stroke-width="0.7" opacity="0.8"/>';
    /* 귓불 */
    s += '<path d="M' + r(lx - 0.8) + ',' + r(cy + ry - 2.6) + ' q1.4,2 0.4,2.6" fill="none" stroke="' + dark(sp.skin, 0.3) + '" stroke-width="0.6" opacity="0.7"/>';
    s += '<path d="M' + r(rx2 + 0.8) + ',' + r(cy + ry - 2.6) + ' q-1.4,2 -0.4,2.6" fill="none" stroke="' + dark(sp.skin, 0.3) + '" stroke-width="0.6" opacity="0.7"/>';
    return s;
  }

  /* ---------- 얼굴 바탕 · 명암 ---------- */
  function faceBase(sp, id) {
    var g = geo(sp), s = '';
    s += ears(sp, id);
    s += '<path d="' + facePath(sp) + '" fill="url(#' + id + '-skin)" stroke="' + INK + '" stroke-width="1.45"/>';
    /* 얼굴형 안쪽 명암 (얼굴선으로 잘라낸다) */
    s += '<g clip-path="url(#' + id + '-face)">';
    /* 이마·광대 빛 — 겹친 타원으로 부드럽게 */
    s += '<ellipse cx="' + r(CX - 7) + '" cy="' + r(g.top + 10) + '" rx="13" ry="9" fill="' + light(sp.skin, 0.55) + '" opacity="0.14"/>';
    s += '<ellipse cx="' + r(CX - 6) + '" cy="' + r(g.top + 12) + '" rx="9" ry="6" fill="' + light(sp.skin, 0.6) + '" opacity="0.12"/>';
    s += '<ellipse cx="' + r(CX - 10) + '" cy="' + r(g.eyeY + 7) + '" rx="7.5" ry="6" fill="' + light(sp.skin, 0.5) + '" opacity="0.13"/>';
    s += '<ellipse cx="' + r(CX + 11) + '" cy="' + r(g.eyeY + 6) + '" rx="8" ry="10" fill="' + dark(sp.skin, 0.36) + '" opacity="0.12"/>';
    s += '<ellipse cx="' + r(CX + 13) + '" cy="' + r(g.cheek + 4) + '" rx="9" ry="12" fill="' + dark(sp.skin, 0.36) + '" opacity="0.14"/>';
    s += '<ellipse cx="' + r(CX - 15) + '" cy="' + r(g.cheek + 3) + '" rx="5.5" ry="9" fill="' + dark(sp.skin, 0.36) + '" opacity="0.10"/>';
    /* 광대뼈 아래 그늘 */
    s += '<path d="M' + r(CX - 18) + ',' + r(g.eyeY + 5) + ' C' + r(CX - 12) + ',' + r(g.eyeY + 11) + ' ' + r(CX - 6) + ',' + r(g.eyeY + 11) + ' ' + r(CX - 3) + ',' + r(g.eyeY + 7) + '" fill="none" stroke="' + dark(sp.skin, 0.36) + '" stroke-width="1.6" opacity="0.22" stroke-linecap="round"/>';
    s += '<path d="M' + r(CX + 18) + ',' + r(g.eyeY + 5) + ' C' + r(CX + 12) + ',' + r(g.eyeY + 11) + ' ' + r(CX + 6) + ',' + r(g.eyeY + 11) + ' ' + r(CX + 3) + ',' + r(g.eyeY + 7) + '" fill="none" stroke="' + dark(sp.skin, 0.36) + '" stroke-width="1.6" opacity="0.18" stroke-linecap="round"/>';
    /* 턱 그늘 */
    s += '<path d="M' + r(CX - g.jaw + 1) + ',' + r(g.chin - 10) + ' C' + r(CX - 6) + ',' + r(g.chin - 3) + ' ' + r(CX + 6) + ',' + r(g.chin - 3) + ' ' + r(CX + g.jaw - 1) + ',' + r(g.chin - 10) + ' C' + r(CX + 5) + ',' + r(g.chin - 1) + ' ' + r(CX - 5) + ',' + r(g.chin - 1) + ' ' + r(CX - g.jaw + 1) + ',' + r(g.chin - 10) + ' Z" fill="' + dark(sp.skin, 0.36) + '" opacity="0.16"/>';
    s += '</g>';
    /* 굵기 변화 외곽선 — 그늘 쪽은 두껍게, 빛 쪽은 밝게 */
    s += '<path d="M' + r(CX + g.hw * 0.2) + ',' + r(g.top - 0.2) + ' C' + r(CX + g.hw * 0.92) + ',' + r(g.top + 2.2) + ' ' + r(CX + g.hw) + ',' + r(g.top + 8.4) + ' ' + r(CX + g.hw) + ',' + r(g.top + 17.4) + ' C' + r(CX + g.hw) + ',' + r(g.top + 27) + ' ' + r(CX + g.hw * 0.99) + ',' + r(g.cheek) + ' ' + r(CX + g.jaw) + ',' + r(g.chin - 9.2) + '" fill="none" stroke="' + INK + '" stroke-width="1.95" opacity="0.92"/>';
    s += '<path d="M' + r(CX - g.hw * 0.5) + ',' + r(g.top + 0.4) + ' C' + r(CX - g.hw * 0.9) + ',' + r(g.top + 2.2) + ' ' + r(CX - g.hw) + ',' + r(g.top + 8.4) + ' ' + r(CX - g.hw) + ',' + r(g.top + 17.4) + '" fill="none" stroke="' + light(sp.skin, 0.6) + '" stroke-width="0.7" opacity="0.5"/>';
    if (sp.female) {
      s += '<ellipse cx="' + r(CX - 11) + '" cy="' + r(g.eyeY + 9) + '" rx="5" ry="3.4" fill="#d4787a" opacity="0.14"/>';
      s += '<ellipse cx="' + r(CX + 11) + '" cy="' + r(g.eyeY + 9) + '" rx="5" ry="3.4" fill="#d4787a" opacity="0.12"/>';
    }
    s += wrinkles(sp);
    return s;
  }

  function wrinkles(sp) {
    var g = geo(sp), c = dark(sp.skin, 0.42), s = '';
    if (sp.old) {
      s += '<path d="M' + r(CX - 9) + ',' + r(g.top + 8) + ' Q' + r(CX - 4) + ',' + r(g.top + 6.6) + ' ' + r(CX - 0.6) + ',' + r(g.top + 8) + '" fill="none" stroke="' + c + '" stroke-width="0.55" opacity="0.6"/>';
      s += '<path d="M' + r(CX + 1) + ',' + r(g.top + 8) + ' Q' + r(CX + 5) + ',' + r(g.top + 6.6) + ' ' + r(CX + 9) + ',' + r(g.top + 8) + '" fill="none" stroke="' + c + '" stroke-width="0.55" opacity="0.6"/>';
      s += '<path d="M' + r(CX - 12) + ',' + r(g.top + 11.5) + ' Q' + r(CX - 4) + ',' + r(g.top + 9.6) + ' ' + r(CX + 3) + ',' + r(g.top + 11.4) + '" fill="none" stroke="' + c + '" stroke-width="0.45" opacity="0.45"/>';
      s += '<path d="M' + r(CX - g.hw + 2) + ',' + r(g.eyeY + 1) + ' q-2.2,3 0.2,5.4" fill="none" stroke="' + c + '" stroke-width="0.6" opacity="0.55"/>';
      s += '<path d="M' + r(CX + g.hw - 2) + ',' + r(g.eyeY + 1) + ' q2.2,3 -0.2,5.4" fill="none" stroke="' + c + '" stroke-width="0.6" opacity="0.55"/>';
      s += '<path d="M' + r(CX - 8) + ',' + r(g.mouthY - 4) + ' q-2.4,4 -1.2,7" fill="none" stroke="' + c + '" stroke-width="0.6" opacity="0.5"/>';
      s += '<path d="M' + r(CX + 8) + ',' + r(g.mouthY - 4) + ' q2.4,4 1.2,7" fill="none" stroke="' + c + '" stroke-width="0.6" opacity="0.5"/>';
      s += '<path d="M' + r(CX - 6) + ',' + r(g.chin - 4) + ' q6,1.6 12,0" fill="none" stroke="' + c + '" stroke-width="0.5" opacity="0.4"/>';
    } else if (sp.age >= 45) {
      s += '<path d="M' + r(CX - 8) + ',' + r(g.mouthY - 4) + ' q-1.6,3 -0.6,5.4" fill="none" stroke="' + c + '" stroke-width="0.5" opacity="0.32"/>';
      s += '<path d="M' + r(CX + 8) + ',' + r(g.mouthY - 4) + ' q1.6,3 0.6,5.4" fill="none" stroke="' + c + '" stroke-width="0.5" opacity="0.32"/>';
    }
    if (sp.scar) {
      s += '<path d="M' + r(CX + 9) + ',' + r(g.top + 13) + ' L' + r(CX + 14) + ',' + r(g.eyeY + 1) + ' L' + r(CX + 12) + ',' + r(g.eyeY + 9) + '" fill="none" stroke="' + dark(sp.skin, 0.5) + '" stroke-width="0.9" opacity="0.55"/>';
      s += '<path d="M' + r(CX + 9.4) + ',' + r(g.top + 14) + ' L' + r(CX + 13.6) + ',' + r(g.eyeY + 2) + '" fill="none" stroke="' + light(sp.skin, 0.5) + '" stroke-width="0.4" opacity="0.45"/>';
    }
    return s;
  }

  /* ---------- 눈 ---------- */
  function eye(sp, cx, side) {
    var y = sp.eyeY, ew = sp.eyeW, eh = sp.eyeH, ty = sp.eye;
    var tilt = sp.eyeTilt * side;
    var outerX = cx + side * ew, innerX = cx - side * ew;
    var outerY = y - tilt, innerY = y + tilt * 0.35;
    if (ty === 'narrow') { eh *= 0.78; }
    if (ty === 'round') { eh *= 1.18; ew *= 0.96; }
    if (ty === 'fierce') { eh *= 1.02; outerY = y - tilt - 0.9; innerY = y + tilt * 0.5 + 0.5; }
    if (ty === 'kind') { outerY = y + 0.5; }
    var s = '';
    /* 눈두덩 그늘 */
    s += '<ellipse cx="' + r(cx) + '" cy="' + r(y - 0.4) + '" rx="' + r(ew * 1.25) + '" ry="' + r(eh * 1.5) + '" fill="' + dark(sp.skin, 0.42) + '" opacity="0.16"/>';
    /* 흰자 */
    s += '<path d="M' + r(innerX) + ',' + r(innerY) + ' Q' + r(cx) + ',' + r(y - eh * 1.25) + ' ' + r(outerX) + ',' + r(outerY) + ' Q' + r(cx + side * ew * 0.15) + ',' + r(y + eh * 0.95) + ' ' + r(innerX) + ',' + r(innerY) + ' Z" fill="#f2ead8" stroke="' + INK + '" stroke-width="0.7"/>';
    /* 윗눈꺼풀 그늘 */
    s += '<path d="M' + r(innerX) + ',' + r(innerY) + ' Q' + r(cx) + ',' + r(y - eh * 1.25) + ' ' + r(outerX) + ',' + r(outerY) + '" fill="none" stroke="' + dark(sp.skin, 0.55) + '" stroke-width="0.6" opacity="0.5"/>';
    /* 홍채 */
    var irisX = cx + side * 0.15, irisY = y - eh * 0.05;
    s += '<ellipse cx="' + r(irisX) + '" cy="' + r(irisY) + '" rx="' + r(2.15) + '" ry="' + r(Math.max(1.85, eh * 0.9)) + '" fill="' + sp.eyeColor + '"/>';
    s += '<path d="M' + r(irisX - 1.8) + ',' + r(irisY + 0.4) + ' Q' + r(irisX) + ',' + r(irisY + 2.2) + ' ' + r(irisX + 1.8) + ',' + r(irisY + 0.4) + '" fill="none" stroke="' + light(sp.eyeColor, 0.4) + '" stroke-width="0.55" opacity="0.55"/>';
    s += '<circle cx="' + r(irisX) + '" cy="' + r(irisY) + '" r="0.98" fill="#0a0a0c"/>';
    s += '<circle cx="' + r(irisX - 0.7) + '" cy="' + r(irisY - 0.9) + '" r="0.62" fill="#ffffff" opacity="0.95"/>';
    s += '<circle cx="' + r(irisX + 0.8) + '" cy="' + r(irisY + 0.8) + '" r="0.32" fill="#ffffff" opacity="0.55"/>';
    /* 위 눈꺼풀 굵은 먹선 */
    s += '<path d="M' + r(innerX) + ',' + r(innerY + 0.15) + ' Q' + r(cx - side * 1.2) + ',' + r(y - eh * 1.42) + ' ' + r(outerX) + ',' + r(outerY - 0.1) + '" fill="none" stroke="' + INK + '" stroke-width="' + (ty === 'narrow' ? 1.9 : 1.55) + '" stroke-linecap="round"/>';
    /* 바깥 눈꼬리 */
    s += '<path d="M' + r(outerX) + ',' + r(outerY) + ' l' + r(side * 1.5) + ',' + r(-0.7) + '" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round"/>';
    /* 속눈썹 */
    if (!sp.female || ty !== 'kind') {
      s += '<path d="M' + r(outerX) + ',' + r(outerY) + ' l' + r(side * 1.3) + ',0.6" stroke="' + INK + '" stroke-width="0.6" opacity="0.8"/>';
      s += '<path d="M' + r(outerX - side * 1.6) + ',' + r(outerY - 0.6) + ' l' + r(side * 1.1) + ',0.3" stroke="' + INK + '" stroke-width="0.5" opacity="0.65"/>';
    }
    /* 아래 눈꺼풀 */
    s += '<path d="M' + r(innerX + side * 0.8) + ',' + r(innerY + 0.5) + ' Q' + r(cx) + ',' + r(y + eh * 1.02) + ' ' + r(outerX - side * 0.6) + ',' + r(outerY + 0.7) + '" fill="none" stroke="' + dark(sp.skin, 0.5) + '" stroke-width="0.55" opacity="0.8"/>';
    /* 쌍꺼풀 주름 */
    s += '<path d="M' + r(innerX + side * 0.6) + ',' + r(innerY - 1.7) + ' Q' + r(cx) + ',' + r(y - eh * 2.1) + ' ' + r(outerX - side * 0.5) + ',' + r(outerY - 1.8) + '" fill="none" stroke="' + dark(sp.skin, 0.42) + '" stroke-width="0.45" opacity="0.6"/>';
    /* 눈 밑 그늘 */
    s += '<path d="M' + r(innerX + side * 0.8) + ',' + r(innerY + 1.5) + ' Q' + r(cx) + ',' + r(y + eh * 1.9) + ' ' + r(outerX - side * 0.7) + ',' + r(outerY + 1.7) + '" fill="none" stroke="' + dark(sp.skin, 0.32) + '" stroke-width="1.1" opacity="0.3"/>';
    if (sp.old) {
      s += '<path d="M' + r(innerX + side * 1) + ',' + r(innerY + 2.6) + ' Q' + r(cx) + ',' + r(y + eh * 2.6) + ' ' + r(outerX - side * 0.8) + ',' + r(outerY + 2.8) + '" fill="none" stroke="' + dark(sp.skin, 0.4) + '" stroke-width="0.5" opacity="0.5"/>';
    }
    return s;
  }

  /* ---------- 눈썹 ---------- */
  function brow(sp, cx, side) {
    var y = sp.browY, len = sp.browLen, th = sp.browTh;
    var innerX = cx - side * len * 0.95, outerX = cx + side * len;
    var arch, innerY, outerY;
    if (sp.brow === 'angy') { innerY = y - 1.4; outerY = y + 0.9; arch = y - 2.6; }
    else if (sp.brow === 'soft') { innerY = y + 0.8; outerY = y + 1.3; arch = y - 1.6; }
    else if (sp.brow === 'white') { innerY = y + 0.9; outerY = y + 1.4; arch = y - 0.6; }
    else if (sp.brow === 'thin') { innerY = y + 0.5; outerY = y + 0.4; arch = y - 1.2; }
    else { innerY = y + 0.9; outerY = y + 0.2; arch = y - 1.5; }
    var s = '';
    s += '<path d="M' + r(innerX) + ',' + r(innerY) + ' Q' + r(cx) + ',' + r(arch) + ' ' + r(outerX) + ',' + r(outerY) +
      ' Q' + r(cx + side * len * 0.2) + ',' + r(arch + th * 1.15) + ' ' + r(innerX + side * 0.6) + ',' + r(innerY + th * 0.8) + ' Z" fill="url(#' + sp.__id + '-beard)"/>';
    /* 눈썹 결 */
    var i;
    for (i = 0; i < 3; i++) {
      var t = 0.25 + i * 0.22;
      var bx1 = innerX + (outerX - innerX) * t;
      var by1 = innerY + (outerY - innerY) * t - th * 0.3;
      s += '<path d="M' + r(bx1) + ',' + r(by1) + ' l' + r(side * (1.4 + i * 0.35)) + ',' + r(-0.9) + '" stroke="' + light(sp.browColor, 0.25) + '" stroke-width="0.35" opacity="0.45"/>';
    }
    return s;
  }

  /* ---------- 코 ---------- */
  function nose(sp) {
    var g = geo(sp), y = g.noseY, nw = sp.nose === 'wide' ? 3.4 : 2.5;
    var tipY = y + (sp.nose === 'hook' ? 1.4 : 0.4);
    var s = '';
    /* 콧대 그늘(오른쪽) */
    s += '<path d="M' + r(CX + 0.4) + ',' + r(g.eyeY + 3) + ' C' + r(CX + 1.3) + ',' + r(g.eyeY + 8) + ' ' + r(CX + 1.5) + ',' + r(tipY - 2) + ' ' + r(CX + 1.2) + ',' + r(tipY) + '" fill="none" stroke="' + dark(sp.skin, 0.35) + '" stroke-width="2.4" opacity="0.52" stroke-linecap="round"/>';
    /* 콧대 하이라이트 */
    s += '<path d="M' + r(CX - 1.5) + ',' + r(g.eyeY + 3.6) + ' C' + r(CX - 2) + ',' + r(g.eyeY + 8) + ' ' + r(CX - 2.2) + ',' + r(tipY - 2.4) + ' ' + r(CX - 1.8) + ',' + r(tipY - 0.6) + '" fill="none" stroke="' + light(sp.skin, 0.5) + '" stroke-width="1.9" opacity="0.5" stroke-linecap="round"/>';
    /* 코끝 */
    s += '<path d="M' + r(CX - nw) + ',' + r(tipY - 1.2) + ' C' + r(CX - nw + 0.4) + ',' + r(tipY + 1.8) + ' ' + r(CX + nw - 0.4) + ',' + r(tipY + 1.8) + ' ' + r(CX + nw) + ',' + r(tipY - 1.2) + '" fill="none" stroke="' + dark(sp.skin, 0.5) + '" stroke-width="1.25" stroke-linecap="round"/>';
    s += '<ellipse cx="' + r(CX - 1) + '" cy="' + r(tipY + 0.5) + '" rx="' + r(nw * 0.55) + '" ry="0.7" fill="' + light(sp.skin, 0.45) + '" opacity="0.45"/>';
    /* 콧방울 · 콧구멍 */
    s += '<path d="M' + r(CX - nw - 0.6) + ',' + r(tipY - 0.4) + ' q-1.1,1.4 0.3,2.2" fill="none" stroke="' + dark(sp.skin, 0.45) + '" stroke-width="0.9" stroke-linecap="round"/>';
    s += '<path d="M' + r(CX + nw + 0.6) + ',' + r(tipY - 0.4) + ' q1.1,1.4 -0.3,2.2" fill="none" stroke="' + dark(sp.skin, 0.45) + '" stroke-width="0.9" stroke-linecap="round"/>';
    s += '<ellipse cx="' + r(CX - nw + 0.9) + '" cy="' + r(tipY + 1.4) + '" rx="0.75" ry="0.5" fill="' + dark(sp.skin, 0.62) + '"/>';
    s += '<ellipse cx="' + r(CX + nw - 0.9) + '" cy="' + r(tipY + 1.4) + '" rx="0.75" ry="0.5" fill="' + dark(sp.skin, 0.62) + '"/>';
    /* 코 밑 그림자 */
    s += '<path d="M' + r(CX - nw) + ',' + r(tipY + 2.6) + ' Q' + r(CX) + ',' + r(tipY + 3.6) + ' ' + r(CX + nw) + ',' + r(tipY + 2.6) + '" fill="none" stroke="' + dark(sp.skin, 0.3) + '" stroke-width="0.8" opacity="0.55"/>';
    return s;
  }

  /* ---------- 입 ---------- */
  function mouth(sp) {
    var g = geo(sp), y = g.mouthY, mw = sp.mouthW;
    var lipD = mix(sp.skin, '#6e2a24', 0.55), lipL = mix(sp.skin, '#9c4a3f', 0.42);
    var s = '';
    if (sp.mouth === 'lips') {
      s += '<path d="M' + r(CX - mw) + ',' + r(y) + ' Q' + r(CX - mw * 0.5) + ',' + r(y - 2.1) + ' ' + r(CX) + ',' + r(y - 1.2) + ' Q' + r(CX + mw * 0.5) + ',' + r(y - 2.1) + ' ' + r(CX + mw) + ',' + r(y) + ' Q' + r(CX) + ',' + r(y + 0.5) + ' ' + r(CX - mw) + ',' + r(y) + ' Z" fill="' + lipD + '" stroke="' + dark(lipD, 0.35) + '" stroke-width="0.45"/>';
      s += '<path d="M' + r(CX - mw) + ',' + r(y + 0.1) + ' Q' + r(CX) + ',' + r(y + 3.4) + ' ' + r(CX + mw) + ',' + r(y + 0.1) + ' Q' + r(CX) + ',' + r(y + 1.1) + ' ' + r(CX - mw) + ',' + r(y + 0.1) + ' Z" fill="' + lipL + '" stroke="' + dark(lipL, 0.3) + '" stroke-width="0.4"/>';
      s += '<path d="M' + r(CX - mw * 0.55) + ',' + r(y + 1.5) + ' Q' + r(CX) + ',' + r(y + 2.3) + ' ' + r(CX + mw * 0.5) + ',' + r(y + 1.4) + '" fill="none" stroke="' + light(lipL, 0.4) + '" stroke-width="0.5" opacity="0.65"/>';
      s += '<path d="M' + r(CX - mw) + ',' + r(y) + ' Q' + r(CX) + ',' + r(y - 0.4) + ' ' + r(CX + mw) + ',' + r(y) + '" fill="none" stroke="' + dark(lipD, 0.45) + '" stroke-width="0.6"/>';
    } else if (sp.mouth === 'smile') {
      s += '<path d="M' + r(CX - mw) + ',' + r(y - 0.6) + ' Q' + r(CX) + ',' + r(y + 2.6) + ' ' + r(CX + mw) + ',' + r(y - 0.6) + '" fill="none" stroke="' + lipD + '" stroke-width="1.3" stroke-linecap="round"/>';
      s += '<path d="M' + r(CX - mw + 0.8) + ',' + r(y + 1.2) + ' Q' + r(CX) + ',' + r(y + 2.6) + ' ' + r(CX + mw - 0.8) + ',' + r(y + 1.2) + '" fill="none" stroke="' + lipL + '" stroke-width="0.9" opacity="0.75"/>';
      s += '<path d="M' + r(CX - mw) + ',' + r(y - 1.6) + ' q0.6,-1 1.6,-0.4" fill="none" stroke="' + dark(sp.skin, 0.35) + '" stroke-width="0.5" opacity="0.6"/>';
      s += '<path d="M' + r(CX + mw) + ',' + r(y - 1.6) + ' q-0.6,-1 -1.6,-0.4" fill="none" stroke="' + dark(sp.skin, 0.35) + '" stroke-width="0.5" opacity="0.6"/>';
    } else if (sp.mouth === 'grim') {
      s += '<path d="M' + r(CX - mw) + ',' + r(y + 1.4) + ' Q' + r(CX) + ',' + r(y - 1.6) + ' ' + r(CX + mw) + ',' + r(y + 1.4) + '" fill="none" stroke="' + lipD + '" stroke-width="1.4" stroke-linecap="round"/>';
      s += '<path d="M' + r(CX - mw) + ',' + r(y + 1.5) + ' q-0.8,1.6 -0.2,2.6" fill="none" stroke="' + dark(sp.skin, 0.4) + '" stroke-width="0.55" opacity="0.65"/>';
      s += '<path d="M' + r(CX + mw) + ',' + r(y + 1.5) + ' q0.8,1.6 0.2,2.6" fill="none" stroke="' + dark(sp.skin, 0.4) + '" stroke-width="0.55" opacity="0.65"/>';
    } else {
      s += '<path d="M' + r(CX - mw) + ',' + r(y) + ' Q' + r(CX) + ',' + r(y - 0.7) + ' ' + r(CX + mw) + ',' + r(y) + '" fill="none" stroke="' + lipD + '" stroke-width="1.25" stroke-linecap="round"/>';
      s += '<path d="M' + r(CX - mw * 0.6) + ',' + r(y + 1.1) + ' Q' + r(CX) + ',' + r(y + 1.9) + ' ' + r(CX + mw * 0.6) + ',' + r(y + 1.1) + '" fill="none" stroke="' + lipL + '" stroke-width="0.8" opacity="0.7"/>';
    }
    /* 인중 */
    s += '<path d="M' + r(CX - 1.1) + ',' + r(g.noseY + 3.4) + ' L' + r(CX - 1.1) + ',' + r(y - 1.8) + '" stroke="' + dark(sp.skin, 0.3) + '" stroke-width="0.5" opacity="0.5"/>';
    s += '<path d="M' + r(CX + 1.1) + ',' + r(g.noseY + 3.4) + ' L' + r(CX + 1.1) + ',' + r(y - 1.8) + '" stroke="' + dark(sp.skin, 0.3) + '" stroke-width="0.5" opacity="0.5"/>';
    /* 턱빛 */
    s += '<ellipse cx="' + r(CX) + '" cy="' + r(y + 5.4) + '" rx="4.6" ry="2.4" fill="' + light(sp.skin, 0.4) + '" opacity="0.18"/>';
    return s;
  }

  /* ---------- 수염 ---------- */
  function mustache(sp) {
    if (sp.beard === 'none' || sp.female) return '';
    var g = geo(sp), y = g.mouthY - 1.7, mw = sp.mouthW + 1.4;
    var c = 'url(#' + sp.__id + '-beard)', s = '';
    var i;
    for (i = 0; i < 2; i++) {
      var sd = i === 0 ? -1 : 1;
      s += '<path d="M' + r(CX + sd * 1.4) + ',' + r(y - 1.3) +
        ' C' + r(CX + sd * 4) + ',' + r(y - 2.7) + ' ' + r(CX + sd * (mw + 2)) + ',' + r(y - 3.5) + ' ' + r(CX + sd * (mw + 3)) + ',' + r(y - 2.1) +
        ' C' + r(CX + sd * (mw + 0.2)) + ',' + r(y - 0.2) + ' ' + r(CX + sd * 3) + ',' + r(y + 1) + ' ' + r(CX + sd * 1.4) + ',' + r(y + 0.8) + ' Z" fill="' + c + '"/>';
      s += '<path d="M' + r(CX + sd * 2) + ',' + r(y - 1.6) + ' C' + r(CX + sd * 5) + ',' + r(y - 2.2) + ' ' + r(CX + sd * (mw + 0.4)) + ',' + r(y - 2.8) + ' ' + r(CX + sd * (mw + 2)) + ',' + r(y - 2.2) + '" fill="none" stroke="' + light(sp.beardColor, 0.34) + '" stroke-width="0.4" opacity="0.45"/>';
    }
    return s;
  }

  function beardBase(sp) {
    var g = geo(sp), s = '', jaw = g.jaw * 0.97;
    if (sp.beard === 'none' || sp.beard === 'mustache') return s;
    if (sp.beard === 'goatee') {
      s += '<path d="M' + r(CX - 3.2) + ',' + r(g.mouthY + 3.4) + ' C' + r(CX - 4.4) + ',' + r(g.mouthY + 8) + ' ' + r(CX - 2.4) + ',' + r(g.chin - 1.4) + ' ' + r(CX) + ',' + r(g.chin - 0.2) + ' C' + r(CX + 2.4) + ',' + r(g.chin - 1.4) + ' ' + r(CX + 4.4) + ',' + r(g.mouthY + 8) + ' ' + r(CX + 3.2) + ',' + r(g.mouthY + 3.4) + ' C' + r(CX + 1.4) + ',' + r(g.mouthY + 4.8) + ' ' + r(CX - 1.4) + ',' + r(g.mouthY + 4.8) + ' ' + r(CX - 3.2) + ',' + r(g.mouthY + 3.4) + ' Z" fill="url(#' + sp.__id + '-beard)"/>';
      s += '<path d="M' + r(CX - 1.2) + ',' + r(g.mouthY + 6) + ' C' + r(CX - 1.6) + ',' + r(g.mouthY + 10) + ' ' + r(CX - 0.6) + ',' + r(g.chin - 3) + ' ' + r(CX) + ',' + r(g.chin - 1.6) + '" fill="none" stroke="' + light(sp.beardColor, 0.3) + '" stroke-width="0.4" opacity="0.5"/>';
      return s;
    }
    /* 턱수염 — 턱선과 볼 아래를 덮는다 */
    var jw = jaw * 1.06 + 1;
    s += '<path d="M' + r(CX - jw) + ',' + r(g.eyeY + 5) +
      ' C' + r(CX - jw - 0.4) + ',' + r(g.mouthY + 3) + ' ' + r(CX - jaw * 0.78) + ',' + r(g.chin - 1.4) + ' ' + r(CX - 3.6) + ',' + r(g.chin + 0.4) +
      ' C' + r(CX - 1.4) + ',' + r(g.chin + 1.2) + ' ' + r(CX + 1.4) + ',' + r(g.chin + 1.2) + ' ' + r(CX + 3.6) + ',' + r(g.chin + 0.4) +
      ' C' + r(CX + jaw * 0.78) + ',' + r(g.chin - 1.4) + ' ' + r(CX + jw + 0.4) + ',' + r(g.mouthY + 3) + ' ' + r(CX + jw) + ',' + r(g.eyeY + 5) +
      ' C' + r(CX + jw - 2.4) + ',' + r(g.mouthY - 2.4) + ' ' + r(CX + sp.mouthW + 3) + ',' + r(g.mouthY - 3.6) + ' ' + CX + ',' + r(g.mouthY - 2.5) +
      ' C' + r(CX - sp.mouthW - 3) + ',' + r(g.mouthY - 3.6) + ' ' + r(CX - jw + 2.4) + ',' + r(g.mouthY - 2.4) + ' ' + r(CX - jw) + ',' + r(g.eyeY + 5) + ' Z" fill="url(#' + sp.__id + '-beard)" opacity="0.96"/>';
    /* 위쪽 경계는 피부로 살짝 번지게 */
    s += '<path d="M' + r(CX - jaw + 0.4) + ',' + r(g.mouthY - 0.6) + ' C' + r(CX - jaw + 2) + ',' + r(g.mouthY - 2.2) + ' ' + r(CX - 3) + ',' + r(g.mouthY - 2.4) + ' ' + CX + ',' + r(g.mouthY - 2.3) + '" fill="none" stroke="' + dark(sp.skin, 0.25) + '" stroke-width="0.8" opacity="0.35"/>';
    /* 수염 결 */
    var i;
    for (i = 0; i < (sp.lo ? 0 : 7); i++) {
      var bx = CX - jaw * 0.8 + i * (jaw * 1.6 / 6);
      s += '<path d="M' + r(bx) + ',' + r(g.mouthY + 1.6) + ' C' + r(bx - 1.4) + ',' + r(g.mouthY + 5) + ' ' + r(bx - 0.8) + ',' + r(g.chin - 3) + ' ' + r(bx + (i - 3) * 0.5) + ',' + r(g.chin + 0.4) + '" fill="none" stroke="' + (i % 2 ? light(sp.beardColor, 0.35) : dark(sp.beardColor, 0.3)) + '" stroke-width="0.4" opacity="0.45"/>';
    }
    if (sp.beard === 'long') {
      /* 가슴까지 흐르는 장髥 — 아래로 갈수록 좁아진다 */
      s += '<path d="M' + r(CX - 7.4) + ',' + r(g.chin - 4) + ' C' + r(CX - 9.6) + ',' + r(g.chin + 8) + ' ' + r(CX - 6) + ',' + r(g.chin + 20) + ' ' + r(CX - 0.6) + ',' + r(g.chin + 31) + ' C' + r(CX + 0.6) + ',' + r(g.chin + 31) + ' ' + r(CX + 2.6) + ',' + r(g.chin + 24) + ' ' + r(CX + 6.6) + ',' + r(g.chin + 10) + ' C' + r(CX + 8) + ',' + r(g.chin + 3) + ' ' + r(CX + 8) + ',' + r(g.chin - 1) + ' ' + r(CX + 7.4) + ',' + r(g.chin - 4) + ' C' + r(CX + 4) + ',' + r(g.chin + 2) + ' ' + r(CX - 4) + ',' + r(g.chin + 2) + ' ' + r(CX - 7.4) + ',' + r(g.chin - 4) + ' Z" fill="url(#' + sp.__id + '-beard)" opacity="0.97"/>';
      for (i = 0; i < 5; i++) {
        s += '<path d="M' + r(CX - 5.2 + i * 2.6) + ',' + r(g.chin + 1) + ' C' + r(CX - 6 + i * 2.6) + ',' + r(g.chin + 11) + ' ' + r(CX - 3.4 + i * 2) + ',' + r(g.chin + 21) + ' ' + r(CX + (i - 2) * 1.1) + ',' + r(g.chin + 29) + '" fill="none" stroke="' + (i % 2 ? light(sp.beardColor, 0.32) : dark(sp.beardColor, 0.3)) + '" stroke-width="0.45" opacity="0.45"/>';
      }
      s += '<path d="M' + r(CX - 3.4) + ',' + r(g.chin + 4) + ' C' + r(CX - 2.4) + ',' + r(g.chin + 14) + ' ' + r(CX - 2) + ',' + r(g.chin + 22) + ' ' + r(CX - 0.8) + ',' + r(g.chin + 29) + '" fill="none" stroke="' + light(sp.beardColor, 0.45) + '" stroke-width="0.4" opacity="0.35"/>';
    }
    if (sp.beard === 'braid') {
      s += '<path d="M' + r(CX - 6.4) + ',' + r(g.chin - 3) + ' C' + r(CX - 8) + ',' + r(g.chin + 8) + ' ' + r(CX - 6.4) + ',' + r(g.chin + 14) + ' ' + r(CX - 4.6) + ',' + r(g.chin + 18) + '" fill="none" stroke="' + sp.beardColor + '" stroke-width="2.4" stroke-linecap="round"/>';
      s += '<path d="M' + r(CX + 6.4) + ',' + r(g.chin - 3) + ' C' + r(CX + 8) + ',' + r(g.chin + 8) + ' ' + r(CX + 6.4) + ',' + r(g.chin + 14) + ' ' + r(CX + 4.6) + ',' + r(g.chin + 18) + '" fill="none" stroke="' + sp.beardColor + '" stroke-width="2.4" stroke-linecap="round"/>';
      s += '<circle cx="' + r(CX - 4.6) + '" cy="' + r(g.chin + 19) + '" r="1.3" fill="' + sp.gold + '"/>';
      s += '<circle cx="' + r(CX + 4.6) + '" cy="' + r(g.chin + 19) + '" r="1.3" fill="' + sp.gold + '"/>';
    }
    return s;
  }

  /* ---------- 관모 · 투구 ---------- */
  function helmDome(sp, id, metal) {
    var s = '';
    s += '<path d="M37,33 C37,14 46,6 60,6 C74,6 83,14 83,33 Z" fill="url(#' + id + '-metal)" stroke="' + INK + '" stroke-width="1.3"/>';
    s += '<path d="M60,6 L60,33" stroke="' + dark(metal, 0.45) + '" stroke-width="0.8" opacity="0.65"/>';
    s += '<path d="M39,26 C48,22 72,22 81,26" fill="none" stroke="' + light(metal, 0.5) + '" stroke-width="0.9" opacity="0.6"/>';
    s += '<path d="M38,18 C46,12 52,10 60,10" fill="none" stroke="' + light(metal, 0.7) + '" stroke-width="1" opacity="0.5"/>';
    /* 가로 띠 */
    s += '<rect x="35.4" y="30.4" width="49.2" height="5" rx="1.6" fill="' + dark(metal, 0.28) + '" stroke="' + INK + '" stroke-width="0.9"/>';
    s += '<path d="M36.4,32 H83.6" stroke="' + sp.gold + '" stroke-width="0.7" stroke-opacity="0.75"/>';
    /* 볼가리개 */
    s += '<path d="M35.4,34 L35.4,47 L40.4,47 L40.4,35 Z" fill="' + dark(metal, 0.34) + '" stroke="' + INK + '" stroke-width="0.8"/>';
    s += '<path d="M84.6,34 L84.6,47 L79.6,47 L79.6,35 Z" fill="' + dark(metal, 0.34) + '" stroke="' + INK + '" stroke-width="0.8"/>';
    s += '<path d="M37.4,38 H39.6 M81.4,38 H83.6" stroke="' + sp.gold + '" stroke-width="0.5" stroke-opacity="0.6"/>';
    /* 리벳 */
    var i;
    for (i = 0; i < (sp.lo ? 0 : 5); i++) {
      s += '<circle cx="' + r(40 + i * 10) + '" cy="32.9" r="0.7" fill="' + light(metal, 0.4) + '" opacity="0.7"/>';
    }
    return s;
  }

  function hatHelmet(sp, id) {
    var s = helmDome(sp, id, sp.metal);
    s += '<path d="M60,6 L60,1.4" stroke="' + sp.gold + '" stroke-width="2.2" stroke-linecap="round"/>';
    s += '<circle cx="60" cy="1.2" r="1.9" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.4"/>';
    return s;
  }

  function hatHelmPlume(sp, id) {
    var s = helmDome(sp, id, sp.metal);
    /* 깃털 — 여러 갈래 + 음영 */
    s += '<path d="M60,5 C63,-4 72,-9 80,-8 C73,-2 67,2 62,7 Z" fill="' + sp.plume + '" opacity="0.95" stroke="' + dark(sp.plume, 0.3) + '" stroke-width="0.5"/>';
    s += '<path d="M60,5 C66,-2 74,-5 80,-4 C74,0 68,3 63,7 Z" fill="' + light(sp.plume, 0.4) + '" opacity="0.6"/>';
    s += '<path d="M60,5 C64,0 70,-3 76,-3" fill="none" stroke="' + dark(sp.plume, 0.25) + '" stroke-width="0.6"/>';
    var i;
    for (i = 0; i < (sp.lo ? 0 : 5); i++) {
      s += '<path d="M' + r(64 + i * 3.2) + ',' + r(2 - i * 1.6) + ' l' + r(1.6 + i * 0.4) + ',' + r(-3.4 - i * 0.5) + '" stroke="' + dark(sp.plume, 0.22) + '" stroke-width="0.5" opacity="0.8"/>';
    }
    s += '<circle cx="60" cy="5.4" r="2.4" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.5"/>';
    return s;
  }

  function hatHelmHorn(sp, id) {
    var s = helmDome(sp, id, sp.metal);
    s += '<path d="M39,23 C31,14 31,4 37,-2 C39,7 42,14 44,20 Z" fill="#e6dfcc" stroke="' + INK + '" stroke-width="0.9"/>';
    s += '<path d="M81,23 C89,14 89,4 83,-2 C81,7 78,14 76,20 Z" fill="#e6dfcc" stroke="' + INK + '" stroke-width="0.9"/>';
    s += '<path d="M38,20 C33,12 33,5 37,1" fill="none" stroke="#fffaf0" stroke-width="0.7" opacity="0.7"/>';
    s += '<path d="M82,20 C87,12 87,5 83,1" fill="none" stroke="#fffaf0" stroke-width="0.7" opacity="0.7"/>';
    s += '<path d="M41,22 L43.5,15 M79,22 L76.5,15" stroke="' + sp.gold + '" stroke-width="0.8"/>';
    return s;
  }

  function hatHelmNavy(sp, id) {
    var s = helmDome(sp, id, sp.metal);
    s += '<path d="M35.4,22 C44,18 76,18 84.6,22 L84.6,26 C76,22.6 44,22.6 35.4,26 Z" fill="#2f5f8a" opacity="0.9" stroke="' + INK + '" stroke-width="0.5"/>';
    s += '<path d="M60,5 C63,-2 69,-5 75,-4 C69,0 65,3 62,7 Z" fill="' + sp.plume + '" opacity="0.9" stroke="' + dark(sp.plume, 0.3) + '" stroke-width="0.4"/>';
    s += '<path d="M60,4 L60,0.6" stroke="' + sp.gold + '" stroke-width="1.8"/>';
    return s;
  }

  function hatChimi(sp, id) {
    var s = helmDome(sp, id, sp.metal);
    /* 치미 — 좌우로 뻗은 금빛 뿔 */
    s += '<path d="M49,10 C42,0 32,-6 22,-8 C30,-3 36,3 40,10 Z" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.7"/>';
    s += '<path d="M71,10 C78,0 88,-6 98,-8 C90,-3 84,3 80,10 Z" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.7"/>';
    s += '<path d="M45,6 C39,0 31,-4 24,-6" fill="none" stroke="' + light(sp.gold, 0.5) + '" stroke-width="0.7" opacity="0.7"/>';
    s += '<path d="M75,6 C81,0 89,-4 96,-6" fill="none" stroke="' + light(sp.gold, 0.5) + '" stroke-width="0.7" opacity="0.7"/>';
    s += '<path d="M36,2 L32,-4 M40,-1 L38,-6 M84,2 L88,-4 M80,-1 L82,-6" stroke="' + sp.gold + '" stroke-width="1"/>';
    s += '<circle cx="60" cy="5" r="3.2" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.6"/>';
    s += '<circle cx="60" cy="5" r="1.2" fill="#7a1f18"/>';
    return s;
  }

  function hatCrown(sp, id, color) {
    var s = '';
    s += '<path d="M42,28 C42,13 50,7 60,7 C70,7 78,13 78,28 Z" fill="' + color + '" stroke="' + INK + '" stroke-width="1.2"/>';
    s += '<path d="M44,26 C50,20 70,20 76,26" fill="none" stroke="' + light(color, 0.25) + '" stroke-width="1.2" opacity="0.5"/>';
    s += '<rect x="38" y="25" width="44" height="6" rx="1.8" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.8"/>';
    s += '<path d="M39.4,27.4 H80.6" stroke="' + light(sp.gold, 0.45) + '" stroke-width="0.7" opacity="0.8"/>';
    /* 보주 */
    s += '<circle cx="60" cy="6" r="3.4" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.6"/>';
    s += '<circle cx="59" cy="5" r="1.1" fill="#fff6dc" opacity="0.8"/>';
    /* 旒(늘어뜨린 구슬) */
    var i;
    for (i = 0; i < 4; i++) {
      s += '<path d="M' + r(44 + i * 10.6) + ',31 L' + r(44 + i * 10.6) + ',' + r(36 + (i % 2) * 1.2) + '" stroke="' + sp.gold + '" stroke-width="0.5" opacity="0.8"/>';
      s += '<circle cx="' + r(44 + i * 10.6) + '" cy="' + r(37 + (i % 2) * 1.2) + '" r="1" fill="' + light(sp.gold, 0.25) + '" stroke="' + dark(sp.gold, 0.4) + '" stroke-width="0.3"/>';
    }
    /* 관대 */
    s += '<path d="M37,30 L30,34 L30,37 L37,33.4 Z" fill="' + dark(color, 0.2) + '" stroke="' + INK + '" stroke-width="0.6"/>';
    s += '<path d="M83,30 L90,34 L90,37 L83,33.4 Z" fill="' + dark(color, 0.2) + '" stroke="' + INK + '" stroke-width="0.6"/>';
    /* 금실 문양 */
    s += '<path d="M48,16 q4,-3 8,0 q-4,3 -8,0 M56,16 q4,-3 8,0" fill="none" stroke="' + sp.gold + '" stroke-width="0.6" opacity="0.7"/>';
    return s;
  }

  function hatGwan(sp, id) {
    var s = '';
    var c = dark(sp.robe, 0.45);
    s += '<path d="M45,30 L45,12 C45,8.4 52,6 60,6 C68,6 75,8.4 75,12 L75,30 Z" fill="' + c + '" stroke="' + INK + '" stroke-width="1.2"/>';
    s += '<path d="M47,28 L47,13 C47,10 54,8.4 60,8.4 C66,8.4 73,10 73,13 L73,28 Z" fill="' + light(c, 0.14) + '" opacity="0.55"/>';
    s += '<rect x="41" y="27" width="38" height="4.6" rx="1.4" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.7"/>';
    s += '<path d="M60,6 L60,2.4" stroke="' + sp.gold + '" stroke-width="2"/>';
    s += '<circle cx="60" cy="2" r="1.5" fill="' + light(sp.gold, 0.3) + '"/>';
    /* 좌우 날개 */
    s += '<path d="M45,29 L34,34 L34,37.2 L45,33 Z" fill="' + light(c, 0.08) + '" stroke="' + INK + '" stroke-width="0.7"/>';
    s += '<path d="M75,29 L86,34 L86,37.2 L75,33 Z" fill="' + dark(c, 0.1) + '" stroke="' + INK + '" stroke-width="0.7"/>';
    s += '<path d="M36.4,33.6 L44,31 M75,31 L84,33.6" stroke="' + sp.gold + '" stroke-width="0.5" opacity="0.7"/>';
    /* 세로 주름 */
    var i;
    for (i = 0; i < 3; i++) {
      s += '<path d="M' + r(51 + i * 4.5) + ',10 L' + r(51 + i * 4.5) + ',27" stroke="' + dark(c, 0.3) + '" stroke-width="0.5" opacity="0.7"/>';
    }
    return s;
  }

  function hatMogwan(sp, id) {
    var s = '';
    s += '<path d="M46,29 L46,11 L74,11 L74,29 Z" fill="#1b1f27" stroke="' + INK + '" stroke-width="1.2"/>';
    s += '<path d="M48.4,27 L48.4,13 L59,13 L59,27 Z" fill="#2a2f3a" opacity="0.8"/>';
    s += '<rect x="43" y="26.4" width="34" height="4.4" rx="1" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.5"/>';
    s += '<rect x="50" y="5.4" width="20" height="6" rx="1.2" fill="#1b1f27" stroke="' + INK + '" stroke-width="1"/>';
    s += '<path d="M52,8 H68" stroke="' + sp.gold + '" stroke-width="0.6" opacity="0.7"/>';
    s += '<path d="M53,13 L53,25 M60,13 L60,25 M67,13 L67,25" stroke="#3a4150" stroke-width="0.6" opacity="0.8"/>';
    /* 관 뒤 깃 */
    s += '<path d="M74,14 C80,16 84,22 84,28" fill="none" stroke="#242a34" stroke-width="2" opacity="0.8"/>';
    return s;
  }

  function hatYungeon(sp, id) {
    var s = '';
    s += '<path d="M38,29 C38,14 46,7 60,7 C74,7 82,14 82,29 Z" fill="#efe9da" stroke="#8f8878" stroke-width="1"/>';
    s += '<path d="M41,26 C47,18 53,14 60,14 C67,14 73,18 79,26" fill="none" stroke="#d8d2c0" stroke-width="1" opacity="0.8"/>';
    s += '<path d="M37,26.4 C46,22.4 74,22.4 83,26.4 L83,30 C74,26.8 46,26.8 37,30 Z" fill="#2a2c33" stroke="' + INK + '" stroke-width="0.6"/>';
    var i;
    for (i = 0; i < 4; i++) {
      s += '<path d="M' + r(45 + i * 10) + ',10 C' + r(46 + i * 10) + ',16 ' + r(46 + i * 10) + ',21 ' + r(45 + i * 10) + ',25" fill="none" stroke="#cfc7b2" stroke-width="0.7" opacity="0.8"/>';
    }
    /* 오른쪽 깃 장식 */
    s += '<path d="M76,13 C84,6 92,7 95,13" fill="none" stroke="#f6f2e8" stroke-width="2.4" stroke-linecap="round"/>';
    s += '<path d="M80,14 L78,19 M85,11.6 L84,17 M90,10.4 L90,16" stroke="#e8e2d2" stroke-width="1.2" stroke-linecap="round"/>';
    s += '<circle cx="76" cy="13" r="1.6" fill="' + sp.gold + '"/>';
    return s;
  }

  function hatBand(sp, id) {
    var s = '';
    var hw = sp.hw, l = r(CX - hw), rr = r(CX + hw), top = sp.topY;
    s += hairCap(sp, id);
    /* 머리띠 */
    s += '<path d="M' + l + ',' + r(top + 13) + ' C' + l + ',' + r(top + 10) + ' ' + r(CX - hw * 0.6) + ',' + r(top + 8) + ' ' + CX + ',' + r(top + 8) + ' C' + r(CX + hw * 0.6) + ',' + r(top + 8) + ' ' + rr + ',' + r(top + 10) + ' ' + rr + ',' + r(top + 13) + ' L' + rr + ',' + r(top + 18) + ' C' + r(CX + hw * 0.6) + ',' + r(top + 13) + ' ' + r(CX - hw * 0.6) + ',' + r(top + 13) + ' ' + l + ',' + r(top + 18) + ' Z" fill="' + sp.band + '" stroke="' + INK + '" stroke-width="0.5"/>';
    s += '<path d="M' + l + ',' + r(top + 13.6) + ' C' + r(CX - hw * 0.6) + ',' + r(top + 10.4) + ' ' + r(CX + hw * 0.6) + ',' + r(top + 10.4) + ' ' + rr + ',' + r(top + 13.6) + '" fill="none" stroke="' + light(sp.band, 0.3) + '" stroke-width="0.4" opacity="0.6"/>';
    /* 매듭과 늘어뜨린 띠 */
    s += '<path d="M' + r(CX + hw - 1) + ',' + r(top + 14) + ' L' + r(CX + hw + 7) + ',' + r(top + 11) + ' L' + r(CX + hw + 7.6) + ',' + r(top + 15) + ' L' + r(CX + hw - 1) + ',' + r(top + 17.6) + ' Z" fill="' + sp.band + '" stroke="' + INK + '" stroke-width="0.5"/>';
    s += '<path d="M' + r(CX + hw + 5.4) + ',' + r(top + 14.6) + ' C' + r(CX + hw + 7) + ',' + r(top + 20) + ' ' + r(CX + hw + 4) + ',' + r(top + 24) + ' ' + r(CX + hw + 2) + ',' + r(top + 26) + '" fill="none" stroke="' + sp.band + '" stroke-width="1.6" stroke-linecap="round"/>';
    return s;
  }

  function hatTopknot(sp, id) {
    var s = hairCap(sp, id);
    s += '<circle cx="60" cy="' + r(sp.topY + 1) + '" r="5.6" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.8"/>';
    s += '<rect x="55" y="' + r(sp.topY + 4.8) + '" width="10" height="3" rx="1" fill="' + sp.gold + '" opacity="0.9"/>';
    s += '<path d="M56,' + r(sp.topY - 1) + ' C58,-4 62,-4 64,' + r(sp.topY - 1) + '" fill="none" stroke="' + light(sp.hair, 0.3) + '" stroke-width="0.7"/>';
    return s;
  }

  function hatFur(sp, id) {
    var s = '';
    s += '<path d="M36,29 C36,15 46,8 60,8 C74,8 84,15 84,29 Z" fill="#4a3a2c" stroke="' + INK + '" stroke-width="1.2"/>';
    var i;
    for (i = 0; i < 9; i++) {
      var x = 37 + i * 5.6;
      s += '<path d="M' + r(x) + ',' + r(26 - (i % 3) * 2) + ' q2.4,-3.4 4.8,0 q-2.4,4 -4.8,0 Z" fill="' + (i % 2 ? '#6a5540' : '#7a6550') + '" opacity="0.9"/>';
    }
    s += '<path d="M36,25 C44,20 76,20 84,25" fill="none" stroke="#8a7458" stroke-width="1.4" opacity="0.7"/>';
    s += '<path d="M60,8 C55,4 50,4 46,8" fill="none" stroke="#8a7458" stroke-width="1.2"/>';
    s += '<circle cx="60" cy="9" r="2" fill="' + sp.gold + '" opacity="0.9"/>';
    return s;
  }

  /* 머리카락 (이마선·옆머리) */
  function hairCap(sp, id) {
    var g = geo(sp), hw = sp.hw, top = sp.topY, s = '';
    var hl = g.hairline;
    s += '<path d="M' + r(CX - hw - 0.9) + ',' + r(top + 18) +
      ' C' + r(CX - hw - 1.1) + ',' + r(top + 7) + ' ' + r(CX - hw * 0.55) + ',' + r(top - 2.4) + ' ' + CX + ',' + r(top - 2.4) +
      ' C' + r(CX + hw * 0.55) + ',' + r(top - 2.4) + ' ' + r(CX + hw + 1.1) + ',' + r(top + 7) + ' ' + r(CX + hw + 0.9) + ',' + r(top + 18) +
      ' C' + r(CX + hw - 2.6) + ',' + r(top + 9.6) + ' ' + r(CX + 5) + ',' + r(hl) + ' ' + CX + ',' + r(hl) +
      ' C' + r(CX - 5) + ',' + r(hl) + ' ' + r(CX - hw + 2.6) + ',' + r(top + 9.6) + ' ' + r(CX - hw - 0.9) + ',' + r(top + 18) + ' Z" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.6"/>';
    /* 가르마 결 */
    var i;
    for (i = 0; i < (sp.lo ? 0 : 5); i++) {
      s += '<path d="M' + r(CX - 10 + i * 5) + ',' + r(top + 1) + ' C' + r(CX - 8 + i * 4.4) + ',' + r(top + 6) + ' ' + r(CX - 6 + i * 3.6) + ',' + r(hl - 3) + ' ' + r(CX - 5 + i * 3) + ',' + r(hl - 0.6) + '" fill="none" stroke="' + (i % 2 ? light(sp.hair, 0.22) : dark(sp.hair, 0.3)) + '" stroke-width="0.45" opacity="0.5"/>';
    }
    /* 관자머리 */
    s += '<path d="M' + r(CX - hw - 0.4) + ',' + r(top + 14) + ' C' + r(CX - hw - 1.4) + ',' + r(top + 22) + ' ' + r(CX - hw + 0.2) + ',' + r(top + 27) + ' ' + r(CX - hw + 2) + ',' + r(top + 28) + ' C' + r(CX - hw + 1) + ',' + r(top + 22) + ' ' + r(CX - hw + 0.8) + ',' + r(top + 18) + ' ' + r(CX - hw + 0.4) + ',' + r(top + 15) + ' Z" fill="' + sp.hair + '" opacity="0.9"/>';
    s += '<path d="M' + r(CX + hw + 0.4) + ',' + r(top + 14) + ' C' + r(CX + hw + 1.4) + ',' + r(top + 22) + ' ' + r(CX + hw - 0.2) + ',' + r(top + 27) + ' ' + r(CX + hw - 2) + ',' + r(top + 28) + ' C' + r(CX + hw - 1) + ',' + r(top + 22) + ' ' + r(CX + hw - 0.8) + ',' + r(top + 18) + ' ' + r(CX + hw - 0.4) + ',' + r(top + 15) + ' Z" fill="' + sp.hair + '" opacity="0.9"/>';
    return s;
  }

  /* ---------- 여성 머리 ---------- */
  function femaleHair(sp, id) {
    var hw = sp.hw, top = sp.topY, s = '', l = r(CX - hw - 1.2), rr = r(CX + hw + 1.2);
    s += '<path d="M' + r(CX - hw - 4.6) + ',' + r(top + 8) + ' C' + r(CX - hw - 8) + ',' + r(top + 22) + ' ' + r(CX - hw - 7) + ',' + r(top + 40) + ' ' + r(CX - hw - 1) + ',' + r(top + 52) + ' L' + r(CX - hw + 2.6) + ',' + r(top + 50) + ' C' + r(CX - hw - 2.4) + ',' + r(top + 38) + ' ' + r(CX - hw - 2.4) + ',' + r(top + 22) + ' ' + r(CX - hw + 0.8) + ',' + r(top + 10) + ' Z" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.7"/>';
    s += '<path d="M' + r(CX + hw + 4.6) + ',' + r(top + 8) + ' C' + r(CX + hw + 8) + ',' + r(top + 22) + ' ' + r(CX + hw + 7) + ',' + r(top + 40) + ' ' + r(CX + hw + 1) + ',' + r(top + 52) + ' L' + r(CX + hw - 2.6) + ',' + r(top + 50) + ' C' + r(CX + hw + 2.4) + ',' + r(top + 38) + ' ' + r(CX + hw + 2.4) + ',' + r(top + 22) + ' ' + r(CX + hw - 0.8) + ',' + r(top + 10) + ' Z" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.7"/>';
    /* 정수리 */
    s += '<path d="M' + l + ',' + r(top + 16) + ' C' + l + ',' + r(top + 2) + ' ' + r(CX - hw * 0.6) + ',' + r(top - 3) + ' ' + CX + ',' + r(top - 3) + ' C' + r(CX + hw * 0.6) + ',' + r(top - 3) + ' ' + rr + ',' + r(top + 2) + ' ' + rr + ',' + r(top + 16) + ' C' + r(CX + hw - 2.4) + ',' + r(top + 5) + ' ' + r(CX + 6) + ',' + r(top + 6.6) + ' ' + CX + ',' + r(top + 6.6) + ' C' + r(CX - 6) + ',' + r(top + 6.6) + ' ' + r(CX - hw + 2.4) + ',' + r(top + 5) + ' ' + l + ',' + r(top + 16) + ' Z" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.6"/>';
    /* 머리 결 — 옆으로 흐르는 결만 (얼굴 위로는 긋지 않는다) */
    var i;
    for (i = 0; i < (sp.lo ? 0 : 3); i++) {
      var sx = CX - hw - 5.4 + i * 1.9;
      s += '<path d="M' + r(sx) + ',' + r(top + 10) + ' C' + r(sx - 2) + ',' + r(top + 24) + ' ' + r(sx - 1.4) + ',' + r(top + 38) + ' ' + r(sx + 0.6) + ',' + r(top + 50) + '" fill="none" stroke="' + (i % 2 ? light(sp.hair, 0.25) : dark(sp.hair, 0.25)) + '" stroke-width="0.5" opacity="0.45"/>';
      var tx = CX + hw + 5.4 - i * 1.9;
      s += '<path d="M' + r(tx) + ',' + r(top + 10) + ' C' + r(tx + 2) + ',' + r(top + 24) + ' ' + r(tx + 1.4) + ',' + r(top + 38) + ' ' + r(tx - 0.6) + ',' + r(top + 50) + '" fill="none" stroke="' + (i % 2 ? light(sp.hair, 0.25) : dark(sp.hair, 0.25)) + '" stroke-width="0.5" opacity="0.45"/>';
    }
    /* 귀걸이 */
    s += '<circle cx="' + r(CX - hw - 2.6) + '" cy="' + r(sp.eyeY + 8) + '" r="1.5" fill="url(#' + id + '-gold)"/>';
    s += '<circle cx="' + r(CX + hw + 2.6) + '" cy="' + r(sp.eyeY + 8) + '" r="1.5" fill="url(#' + id + '-gold)"/>';
    if (sp.hat === 'f_bun') {
      s += '<circle cx="' + r(CX - hw + 4) + '" cy="' + r(top + 1) + '" r="6.2" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.8"/>';
      s += '<circle cx="' + r(CX + hw - 4) + '" cy="' + r(top + 1) + '" r="6.2" fill="url(#' + id + '-hair)" stroke="' + INK + '" stroke-width="0.8"/>';
      s += '<path d="M' + r(CX - 14) + ',' + r(top + 1) + ' L' + r(CX + 14) + ',' + r(top - 2) + '" stroke="url(#' + id + '-gold)" stroke-width="1.6"/>';
      s += '<circle cx="' + r(CX + 14.6) + '" cy="' + r(top - 2.2) + '" r="1.8" fill="url(#' + id + '-gold)"/>';
      s += '<path d="M' + r(CX - 12) + ',' + r(top + 4) + ' q12,4 24,0" fill="none" stroke="' + sp.gold + '" stroke-width="0.6" opacity="0.7"/>';
    } else if (sp.hat === 'f_long') {
      s += '<path d="M' + r(CX - hw - 6) + ',' + r(top + 30) + ' C' + r(CX - hw - 7) + ',' + r(top + 44) + ' ' + r(CX - hw - 5) + ',' + r(top + 52) + ' ' + r(CX - hw - 2) + ',' + r(top + 56) + '" fill="none" stroke="' + light(sp.hair, 0.2) + '" stroke-width="0.6" opacity="0.6"/>';
      s += '<path d="M' + r(CX + hw + 6) + ',' + r(top + 30) + ' C' + r(CX + hw + 7) + ',' + r(top + 44) + ' ' + r(CX + hw + 5) + ',' + r(top + 52) + ' ' + r(CX + hw + 2) + ',' + r(top + 56) + '" fill="none" stroke="' + light(sp.hair, 0.2) + '" stroke-width="0.6" opacity="0.6"/>';
    } else if (sp.hat === 'f_crown') {
      s += '<path d="M47,13 C47,5 52,1 60,1 C68,1 73,5 73,13 Z" fill="url(#' + id + '-gold)" stroke="' + INK + '" stroke-width="0.8"/>';
      s += '<rect x="46" y="11.4" width="28" height="3.4" fill="' + dark(sp.gold, 0.3) + '"/>';
      s += '<circle cx="60" cy="2" r="2.2" fill="' + light(sp.gold, 0.5) + '"/>';
      s += '<circle cx="60" cy="8" r="1.4" fill="#a8321f"/>';
    } else if (sp.hat === 'f_band') {
      s += '<path d="M' + l + ',' + r(top + 9) + ' L' + rr + ',' + r(top + 9) + ' L' + rr + ',' + r(top + 14) + ' L' + l + ',' + r(top + 14) + ' Z" fill="' + sp.band + '" stroke="' + INK + '" stroke-width="0.6"/>';
      s += '<path d="M' + rr + ',' + r(top + 10) + ' L' + r(CX + hw + 9) + ',' + r(top + 7) + ' L' + r(CX + hw + 9) + ',' + r(top + 11) + ' L' + rr + ',' + r(top + 13.4) + ' Z" fill="' + sp.band + '"/>';
      s += '<path d="M' + r(CX - hw + 4) + ',' + r(top + 2) + ' C' + r(CX - hw + 1) + ',' + r(top - 5) + ' ' + r(CX) + ',' + r(top - 6) + ' ' + r(CX + 4) + ',' + r(top - 4) + ' C' + r(CX + 2) + ',' + r(top) + ' ' + r(CX - hw + 8) + ',' + r(top + 1) + ' ' + r(CX - hw + 4) + ',' + r(top + 2) + ' Z" fill="url(#' + id + '-gold)" opacity="0.9"/>';
      s += '<circle cx="' + r(CX - hw + 4) + '" cy="' + r(top + 2) + '" r="1.2" fill="#a8321f"/>';
    }
    return s;
  }

  var HATS = {
    helmet: hatHelmet,
    helm_plume: hatHelmPlume,
    helm_horn: hatHelmHorn,
    helm_navy: hatHelmNavy,
    chimigwan: hatChimi,
    crown: function (sp, id) { return hatCrown(sp, id, '#1b1f27'); },
    crown_black: function (sp, id) { return hatCrown(sp, id, '#14161c'); },
    gwan: hatGwan,
    mogwan: hatMogwan,
    yungeon: hatYungeon,
    band: hatBand,
    topknot: hatTopknot,
    fur: hatFur
  };

  function hairHat(sp, id) {
    if (sp.female) return femaleHair(sp, id);
    var s = '';
    var fn = HATS[sp.hat];
    if (sp.hat !== 'band' && sp.hat !== 'topknot') s += hairCap(sp, id);
    if (fn) s += fn(sp, id);
    return s;
  }

  /* ---------- 얼굴 조립 ---------- */
  function faceShape(sp, id) {
    var g = geo(sp), s = '';
    var gap = g.eyeGap / 2;
    s += brow(sp, CX - gap, -1);
    s += brow(sp, CX + gap, 1);
    s += eye(sp, CX - gap, -1);
    if (!sp.patch) s += eye(sp, CX + gap, 1);
    s += nose(sp);
    s += mouth(sp);
    s += beardBase(sp);
    s += mustache(sp);
    if (sp.patch) {
      var px = CX - gap, py = sp.eyeY;
      s += '<path d="M' + r(px - 4.9) + ',' + r(py - 3.2) + ' L' + r(px + 4.9) + ',' + r(py - 3.6) + ' L' + r(px + 4.4) + ',' + r(py + 3.6) + ' L' + r(px - 4.7) + ',' + r(py + 3.2) + ' Z" fill="#15171d" stroke="#3a3a44" stroke-width="0.8"/>';
      s += '<path d="M' + r(px - 4.4) + ',' + r(py - 3.4) + ' L' + r(CX - g.hw - 0.6) + ',' + r(py - 6.4) + '" stroke="#15171d" stroke-width="1.9"/>';
      s += '<path d="M' + r(px - 4.4) + ',' + r(py + 3.4) + ' L' + r(CX - g.hw - 0.4) + ',' + r(py + 6) + '" stroke="#15171d" stroke-width="1.4"/>';
      s += '<path d="M' + r(px - 3.6) + ',' + r(py - 2) + ' L' + r(px + 3.4) + ',' + r(py - 2.2) + '" stroke="#3f4048" stroke-width="0.5" opacity="0.7"/>';
    }
    if (sp.mole) {
      s += '<circle cx="' + r(CX + g.hw - 4) + '" cy="' + r(sp.eyeY + 8.4) + '" r="0.75" fill="' + dark(sp.skin, 0.5) + '"/>';
    }
    return s;
  }

  /* ---------- 스프라이트 시트 초상화 ----------
     시트 한 칸(300×375 = 4:5, 10×10 격자 = 한 장에 100명)을 CSS 배경으로 잘라 낸다.
     · 칸의 가로·세로가 서로 같은 배율로 커지도록 안쪽 상자 높이를 125%(= 1/0.8)로 잡고
       위를 조금 잘라(cover, object-position 50% 10% 와 같은 결) 얼굴을 남긴다.
     · background-size 를 격자 수만큼(10×10 → 1000% 1000%) 주면 칸 하나가
       안쪽 상자의 가로×세로와 정확히 같아져 얼굴이 찌그러지지 않는다.
     · background-position 은 칸번호/(격자수-1)×100% — 옆 칸 얼굴이 비치지 않는다. */
  var SPRITE_FAIL = {}, SPRITE_CHECKED = {};
  function checkSprite(sheet) {
    if (SPRITE_CHECKED[sheet] || typeof Image === 'undefined') return;
    SPRITE_CHECKED[sheet] = 1;
    var im = new Image();
    im.onerror = function () { SPRITE_FAIL[sheet] = 1; };
    im.src = sheet;
  }
  function pct(v) { return String(Math.round(v * 10000) / 10000); }
  function spritePos(name) {
    var s = SPRITE_PORTRAITS[name];
    if (!s) return null;
    var cols = s.cols || 5, rows = s.rows || 5;
    var idx = s.idx % (cols * rows);
    var col = idx % cols, row = Math.floor(idx / cols);
    return {
      sheet: s.sheet, cols: cols, rows: rows, idx: s.idx, col: col, row: row,
      x: cols > 1 ? (col / (cols - 1)) * 100 : 0,
      y: rows > 1 ? (row / (rows - 1)) * 100 : 0
    };
  }
  function porSprite(name) {
    var p = spritePos(name);
    if (!p) return '';
    checkSprite(p.sheet);
    var st = 'background-image:url(' + p.sheet + ');background-position:' +
      pct(p.x) + '% ' + pct(p.y) + '%;background-size:' +
      (p.cols * 100) + '% ' + (p.rows * 100) + '%';
    return '<span class="por-spr" data-por="' + name + '" data-sheet="' + p.sheet + '" data-idx="' + p.idx + '">' +
      '<i style="' + st + '"></i></span>';
  }

  /* ---------- 85차 — 신무장 전용 유화풍 초상화 20종 · 직접 그림 업로드 ----------
     sprites_custom.webp : 5×4 시트(1500×1500), 한 칸 300×375(4:5).
     칸 0~9 = 남성 custom_m1~custom_m10 · 칸 10~19 = 여성 custom_f1~custom_f10.
     · 신무장 초상화는 만든 이름으로 찾는다 — ① 직접 올린 그림(customPortraitData)
       ② 고른 20종(portraitId) ③ 옛 신무장 데이터(초상화 정보 없음)면 성별 기본 유화 초상화.
     · 성 패널·장수 목록·전투·일기토·설전·사망 알림 모두 SG3Portrait.portrait(name) 하나를
       쓰므로 여기서만 갈래를 정하면 게임 안 모든 자리에 똑같이 그려진다. */
  var CUSTOM_SHEET = 'sprites_custom.webp';
  var CUSTOM_COLS = 5, CUSTOM_ROWS = 4, CUSTOM_PER = 10;
  var CUSTOM_STORE_KEY = 'samgukji3_custom';
  var UP_W = 240, UP_H = 300, UP_MAX_KB = 45;   // 직접 올린 그림 — 4:5, 45KB 이하로 압축
  var CUSTOM_P = {};        // 이름 → { id: 'custom_m3' | 'upload', data: 'data:image/...' | null, sex: 'm'|'f' }
  var CUSTOM_IDS = { m: [], f: [] };
  (function () {
    for (var i = 1; i <= CUSTOM_PER; i++) {
      CUSTOM_IDS.m.push('custom_m' + i);
      CUSTOM_IDS.f.push('custom_f' + i);
    }
  })();
  function escA(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }
  function galleryIds(sex) { return (sex === 'f' ? CUSTOM_IDS.f : CUSTOM_IDS.m).slice(); }
  function defaultPortraitId(sex) { return sex === 'f' ? 'custom_f1' : 'custom_m1'; }
  function isGalleryId(id) { return typeof id === 'string' && /^custom_[mf](10|[1-9])$/.test(id); }
  function galleryCell(id) {
    var m = /^custom_([mf])(10|[1-9])$/.exec(String(id || ''));
    if (!m) return null;
    var n = parseInt(m[2], 10);
    var idx = (m[1] === 'f' ? CUSTOM_PER : 0) + (n - 1);
    return { sheet: CUSTOM_SHEET, cols: CUSTOM_COLS, rows: CUSTOM_ROWS, idx: idx,
      col: idx % CUSTOM_COLS, row: Math.floor(idx / CUSTOM_COLS) };
  }
  function spriteStyle(pos) {
    return 'background-image:url(' + pos.sheet + ');background-position:' +
      pct(pos.cols > 1 ? (pos.col / (pos.cols - 1)) * 100 : 0) + '% ' +
      pct(pos.rows > 1 ? (pos.row / (pos.rows - 1)) * 100 : 0) + '%;background-size:' +
      (pos.cols * 100) + '% ' + (pos.rows * 100) + '%';
  }
  /* 시트 한 칸(유화 초상화 20종) — data-por 가 있으면 신무장 이름으로 표시 */
  function galleryHtml(id, name) {
    var pos = galleryCell(id);
    if (!pos) return '';
    checkSprite(CUSTOM_SHEET);
    return '<span class="por-spr por-cust-spr" data-gid="' + id + '" data-sheet="' + CUSTOM_SHEET + '" data-idx="' + pos.idx + '"' +
      (name ? ' data-por="' + escA(name) + '"' : '') + '><i style="' + spriteStyle(pos) + '"></i></span>';
  }
  function uploadHtml(data, name) {
    return '<img class="por-img por-cust-img" src="' + data + '" alt="" draggable="false" decoding="async"' +
      (name ? ' data-por="' + escA(name) + '" onerror="SG3Portrait.fb(this)"' : '') + '/>';
  }
  /* 신무장 초상화 등록 — 엔진 registerCustom · 세이브 이관 · 테스트가 부른다 */
  function registerCustomPortrait(name, info) {
    if (!name) return null;
    info = info || {};
    var sex = info.sex === 'f' ? 'f' : 'm';
    var id = info.portraitId || info.id || '';
    var data = String(info.customPortraitData || info.data || '');
    if (!/^data:image\//.test(data)) data = '';
    if (data) {
      CUSTOM_P[name] = { id: 'upload', data: data, sex: sex };
    } else {
      CUSTOM_P[name] = { id: isGalleryId(id) ? id : defaultPortraitId(sex), data: null, sex: sex };
    }
    return CUSTOM_P[name];
  }
  function loadCustomList() {
    try {
      if (typeof localStorage === 'undefined') return [];
      var a = JSON.parse(localStorage.getItem(CUSTOM_STORE_KEY) || '[]');
      return Object.prototype.toString.call(a) === '[object Array]' ? a : [];
    } catch (e) { return []; }
  }
  function customInfoOf(name) {
    if (!name) return null;
    if (CUSTOM_P[name]) return CUSTOM_P[name];
    /* 앱을 새로 열어도 localStorage 에 남은 만든 장수의 초상화를 그대로 찾는다 */
    var list = loadCustomList();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].name === name) return registerCustomPortrait(name, list[i]);
    }
    /* 옛 신무장 데이터 — 초상화 정보가 없으면 성별 기본 유화 초상화로 (만화풍 SVG 금지) */
    var off = (typeof SG3 !== 'undefined' && SG3.OFF) ? SG3.OFF[name] : null;
    if (off && off.custom) return registerCustomPortrait(name, { sex: off.sex });
    return null;
  }
  /* 초상화 고르기 미리보기 — cdraft 의 porId/올린 그림으로 그린다 (이름 등록 전) */
  function draftPortrait(porId, data, arg) {
    if (data && /^data:image\//.test(String(data))) return uploadHtml(data, '');
    var id = isGalleryId(porId) ? porId : defaultPortraitId('m');
    return galleryHtml(id, '');
  }
  /* 직접 올린 그림 — 브라우저 Canvas 로 4:5(240×300) 가운데 크롭 + WebP/JPEG 압축 */
  function resizeToPortrait(src, cb) {
    if (typeof Image === 'undefined' || typeof document === 'undefined') { cb('이 환경에서는 그림을 줄일 수 없습니다.'); return; }
    var im = new Image();
    im.onload = function () {
      try {
        var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
        if (!w || !h) { cb('그림 크기를 읽지 못했습니다.'); return; }
        var canvas = document.createElement('canvas');
        var tw = UP_W, th = UP_H, q = 0.82;
        canvas.width = tw; canvas.height = th;
        var ctx = canvas.getContext('2d');
        var out = '';
        for (var attempt = 0; attempt < 4; attempt++) {
          ctx.fillStyle = '#0b1018'; ctx.fillRect(0, 0, tw, th);
          var sc = Math.max(tw / w, th / h);
          var dw = w * sc, dh = h * sc;
          var dx = (tw - dw) / 2;
          var dy = (th - dh) * 0.20;   // 얼굴이 위쪽에 오게 위 여백을 남기고 자른다
          ctx.drawImage(im, dx, dy, dw, dh);
          out = '';
          try { out = canvas.toDataURL('image/webp', q); } catch (e) { out = ''; }
          if (!/^data:image\/webp/.test(out)) out = canvas.toDataURL('image/jpeg', q);
          var bytes = out.length * 0.75;   // base64 길이 → 바이트 어림
          if (bytes <= UP_MAX_KB * 1024) break;
          q -= 0.12;
          if (q < 0.5) { tw = Math.max(160, Math.round(tw * 0.82)); th = Math.round(tw * 1.25); canvas.width = tw; canvas.height = th; q = 0.78; }
        }
        cb(null, out);
      } catch (e) { cb('그림을 바꾸지 못했습니다.'); }
    };
    im.onerror = function () { cb('그림 파일을 열지 못했습니다.'); };
    im.src = src;
  }
  function prepareUpload(file, cb) {
    if (!file) { cb('그림 파일이 없습니다.'); return; }
    if (typeof FileReader === 'undefined') { cb('이 기기에서는 업로드를 쓸 수 없습니다.'); return; }
    if (file.size && file.size > 20 * 1024 * 1024) { cb('그림이 너무 큽니다(20MB 이하로 골라 주세요).'); return; }
    var fr = new FileReader();
    fr.onerror = function () { cb('그림 파일을 읽지 못했습니다.'); };
    fr.onload = function () { resizeToPortrait(String(fr.result || ''), cb); };
    fr.readAsDataURL(file);
  }

  /* ---------- 사진 초상화 / 사진 삽화 ---------- */
  function porImg(name, file) {
    return '<img class="por-img" src="' + file + '" alt="" draggable="false" decoding="async"' +
      ' data-por="' + name + '" onerror="SG3Portrait.fb(this)"/>';
  }
  /* 사진이 없거나 못 읽으면 그 자리에서 되돌린다 — 신무장은 성별 기본 유화 초상화, 나머지는 SVG */
  function porFallback(img) {
    var nm = (img && img.getAttribute) ? img.getAttribute('data-por') : '';
    if (!nm) { if (img) img.style.display = 'none'; return; }
    var ci = customInfoOf(nm);
    if (ci) {
      try { img.outerHTML = galleryHtml(defaultPortraitId(ci.sex), nm); } catch (e) { img.style.display = 'none'; }
      return;
    }
    try { img.outerHTML = svg(nm, {}); } catch (e) { img.style.display = 'none'; }
  }
  function hasPortrait(name) { return !!(SPRITE_PORTRAITS[name] || customInfoOf(name)); }
  /* portrait(장수명, px) 또는 portrait(장수명, {size, age}) */
  function portrait(name, arg) {
    var opts = (typeof arg === 'number') ? { size: arg } : (arg || {});
    var ci = customInfoOf(name);
    if (ci) {
      if (ci.data) return uploadHtml(ci.data, name);
      return galleryHtml(isGalleryId(ci.id) ? ci.id : defaultPortraitId(ci.sex), name);
    }
    var sp = spritePos(name);
    if (sp && !SPRITE_FAIL[sp.sheet]) return porSprite(name);
    return svg(name, opts);
  }

  /* opts: { size:px, age, year } */
  function svg(name, opts) {
    opts = opts || {};
    var sp = specOf(name, opts);
    var id = 'pg' + hash(name).toString(36);
    sp.__id = id;
    LO = !!sp.lo;
    var size = opts.size;
    var dim = size ? ' width="' + size + '" height="' + size + '"' : ' width="100%" height="100%"';
    var s = '<svg viewBox="0 0 120 120"' + dim + ' preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" class="por-svg" data-por="' + name + '">';
    s += defs(sp, id);
    s += bg(sp, id);
    s += torso(sp, id);
    s += neck(sp);
    s += faceBase(sp, id);
    s += faceShape(sp, id);
    s += hairHat(sp, id);
    /* 금테 액자 */
    s += '<rect x="0.9" y="0.9" width="118.2" height="118.2" rx="6" fill="none" stroke="' + sp.gold + '" stroke-opacity="0.34" stroke-width="1.2"/>';
    s += '<rect x="3.4" y="3.4" width="113.2" height="113.2" rx="4" fill="none" stroke="' + sp.gold + '" stroke-opacity="0.12" stroke-width="0.7"/>';
    s += '</svg>';
    LO = false;
    return s;
  }

  /* ============================================================
     삽화 — 명령·전투 장면 (수묵풍 인라인 SVG, 120×56)
     ============================================================ */
  var A = '#e3d7b8';
  var A2 = '#e3d7b8';
  var GOLD = '#c9a24b';
  var RED = '#a8462f';
  var JADE = '#5f9a76';
  var BLUE = '#5b8fb8';

  function scene(inner) {
    return '<svg viewBox="0 0 120 56" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" class="art-svg">' +
      '<rect x="0" y="0" width="120" height="56" rx="7" fill="#12161d"/>' +
      '<path d="M0,44 Q30,40 60,44 T120,42" fill="none" stroke="' + A + '" stroke-opacity="0.14" stroke-width="1"/>' +
      inner +
      '<rect x="0.6" y="0.6" width="118.8" height="54.8" rx="7" fill="none" stroke="' + GOLD + '" stroke-opacity="0.26" stroke-width="1"/>' +
      '</svg>';
  }
  function line(d, color, w, op) {
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + (w || 1.2) + '" stroke-opacity="' + (op === undefined ? 0.8 : op) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function poly(d, color, op) {
    return '<path d="' + d + '" fill="' + color + '" fill-opacity="' + (op === undefined ? 0.85 : op) + '"/>';
  }

  var SCENES = {
    /* 개간 — 밭고랑과 쟁기 */
    land: function () {
      var s = '';
      s += '<circle cx="100" cy="14" r="7" fill="' + GOLD + '" fill-opacity="0.22"/>';
      s += '<circle cx="100" cy="14" r="3" fill="' + GOLD + '" fill-opacity="0.5"/>';
      var i;
      for (i = 0; i < 4; i++) {
        s += line('M6,' + (44 + i * 3.4) + ' Q40,' + (40 + i * 3.4) + ' 114,' + (45 + i * 3.4), A, 1, 0.3 + i * 0.05);
      }
      s += line('M30,44 L48,22', A, 2.2, 0.9);
      s += line('M48,22 L58,24', A, 1.6, 0.8);
      s += poly('M44,30 L56,33 L49,41 Z', A, 0.7);
      s += line('M72,42 l0,-7', JADE, 1.6, 0.9);
      s += line('M72,38 l-3,2 M72,38 l3,2', JADE, 1.2, 0.9);
      s += line('M18,40 l0,-6', JADE, 1.4, 0.8);
      s += line('M18,37 l-2.4,1.6 M18,37 l2.4,1.6', JADE, 1, 0.8);
      return s;
    },
    /* 상업 — 저잣거리와 엽전 */
    comm: function () {
      var s = '';
      s += poly('M20,20 L96,20 L104,28 L12,28 Z', A, 0.18);
      s += line('M20,20 L96,20 L104,28 L12,28 Z', A, 1.4, 0.7);
      s += line('M18,30 L18,46 M102,30 L102,46', A, 1.6, 0.6);
      s += line('M14,46 L110,46', A, 1.8, 0.8);
      var i;
      for (i = 0; i < 5; i++) {
        s += '<circle cx="' + (30 + i * 14) + '" cy="15" r="2.6" fill="' + GOLD + '" fill-opacity="0.8"/>';
        s += '<rect x="' + (28.6 + i * 14) + '" y="14.4" width="2.8" height="1.2" fill="#12161d"/>';
      }
      s += '<ellipse cx="42" cy="39" rx="7" ry="7" fill="' + A + '" fill-opacity="0.16" stroke="' + A + '" stroke-opacity="0.5"/>';
      s += line('M36,39 q6,-4 12,0', A, 1, 0.5);
      s += poly('M62,32 L74,32 L72,45 L64,45 Z', RED, 0.35, 0);
      s += line('M62,32 L74,32 L72,45 L64,45 Z', RED, 1.2, 0.7);
      s += line('M66,26 L70,26 L70,32 L66,32 Z', A, 1.1, 0.6);
      return s;
    },
    /* 치수 — 물길과 둑 */
    flood: function () {
      var s = '';
      s += poly('M6,50 C20,44 32,48 46,44 C60,40 74,46 88,42 C100,39 110,42 116,40 L116,56 L6,56 Z', BLUE, 0.2);
      s += line('M0,44 C14,38 26,42 40,38 C54,34 68,40 82,36 C96,32 108,36 120,34', BLUE, 1.8, 0.9);
      s += line('M0,50 C14,44 26,48 40,44 C54,40 68,46 82,42 C96,38 108,42 120,40', BLUE, 1.2, 0.55);
      var i;
      for (i = 0; i < 5; i++) {
        s += line('M' + (16 + i * 12) + ',32 L' + (16 + i * 12) + ',20', A, 1.4, 0.6);
        s += '<rect x="' + (13 + i * 12) + '" y="20" width="6" height="4" fill="' + A + '" fill-opacity="0.25" stroke="' + A + '" stroke-opacity="0.5"/>';
      }
      s += line('M10,32 L110,32', A, 1.8, 0.8);
      s += poly('M52,10 L68,10 L68,20 L52,20 Z', A, 0.2);
      s += line('M52,10 L68,10 L68,20 L52,20 Z', A, 1.1, 0.6);
      s += line('M60,10 L60,20', A, 1, 0.4);
      return s;
    },
    /* 민란 — 들고 일어난 백성과 성루 */
    revolt: function () {
      var s = '';
      s += poly('M4,50 L4,26 L16,26 L16,22 L24,22 L24,26 L34,26 L34,50 Z', A, 0.10);
      s += line('M4,50 L4,26 L16,26 L16,22 L24,22 L24,26 L34,26 L34,50', A, 1.5, 0.75);
      s += line('M8,34 L14,34 L14,40 L8,40 Z', A, 0.9, 0.35);
      s += line('M19,30 L30,30', A, 1.1, 0.4);
      /* 뒤편 연기 */
      s += line('M20,20 q6,-6 2,-12 M30,18 q7,-4 4,-11', A, 1.1, 0.22);
      /* 붉은 깃발 */
      s += line('M54,52 L54,14', A, 2.2, 0.9);
      s += poly('M54,16 L78,22 L54,30 Z', RED, 0.55);
      s += line('M54,16 L78,22 L54,30 Z', RED, 1.2, 0.8);
      /* 막대·낫을 든 군중 */
      var i;
      for (i = 0; i < 5; i++) {
        var x = 66 + i * 10;
        s += '<circle cx="' + x + '" cy="34" r="2.6" fill="' + A + '" fill-opacity="0.6"/>';
        s += line('M' + x + ',37 L' + x + ',48', A, 1.6, 0.7);
        s += line('M' + x + ',48 L' + (x - 3) + ',54 M' + x + ',48 L' + (x + 3) + ',54', A, 1.2, 0.55);
        s += line('M' + x + ',38 L' + (x + (i % 2 ? 5 : -5)) + ',28', A, 1.3, 0.7);
      }
      s += '<circle cx="112" cy="12" r="5" fill="' + RED + '" fill-opacity="0.35"/>';
      return s;
    },
    /* 병충해 — 메뚜기떼와 이삭 */
    pest: function () {
      var s = '';
      var i;
      for (i = 0; i < 6; i++) {
        var x2 = 10 + i * 19;
        s += line('M' + x2 + ',54 L' + x2 + ',34', A, 1.5, 0.55);
        s += line('M' + x2 + ',40 l-4,-4 M' + x2 + ',45 l-4,-4 M' + x2 + ',40 l4,-4 M' + x2 + ',45 l4,-4', A, 1, 0.4);
        s += poly('M' + (x2 - 2) + ',34 L' + (x2 + 2) + ',34 L' + x2 + ',26 Z', GOLD, 0.5);
      }
      for (i = 0; i < 9; i++) {
        var gx = 26 + (i * 11) % 80, gy = 10 + (i * 7) % 20;
        s += line('M' + gx + ',' + gy + ' l3,-3 M' + gx + ',' + gy + ' l-3,-3', A, 1.1, 0.5 + (i % 3) * 0.12);
        s += '<circle cx="' + gx + '" cy="' + (gy + 1) + '" r="0.9" fill="' + A + '" fill-opacity="0.5"/>';
      }
      s += line('M0,20 Q20,16 40,20 T80,19 T120,21', A, 1, 0.15);
      return s;
    },
    /* 순찰 — 성벽과 횃불 */
    patrol: function () {
      var s = '';
      s += poly('M4,50 L4,32 L40,32 L40,50 Z', A, 0.12);
      s += line('M4,50 L4,32 L40,32 L40,50', A, 1.6, 0.8);
      var i;
      for (i = 0; i < 3; i++) {
        s += line('M' + (8 + i * 11) + ',32 L' + (8 + i * 11) + ',26 M' + (14 + i * 11) + ',32 L' + (14 + i * 11) + ',26', A, 1.4, 0.7);
      }
      s += line('M56,46 L56,16', A, 2, 0.85);
      s += poly('M56,18 L78,23 L56,28 Z', RED, 0.55);
      s += line('M56,18 L78,23 L56,28 Z', RED, 1.2, 0.8);
      s += '<circle cx="88" cy="34" r="4" fill="' + GOLD + '" fill-opacity="0.35"/>';
      s += line('M84,38 L92,38 L91,44 L85,44 Z', A, 1.2, 0.7);
      s += line('M96,40 q3,2 0,4', A, 1, 0.4);
      s += line('M104,36 q3,2 0,4', A, 1, 0.3);
      return s;
    },
    /* 징병 — 깃발과 창 */
    recruit: function () {
      var s = '';
      var i;
      for (i = 0; i < 6; i++) {
        var x = 64 + i * 8;
        s += line('M' + x + ',50 L' + (x + 2) + ',18', A, 1.3, 0.45 + (i % 2) * 0.15);
        s += poly('M' + (x + 2) + ',18 L' + (x + 6) + ',21 L' + (x + 2) + ',24 Z', A, 0.6);
      }
      s += line('M24,50 L24,14', A, 2.2, 0.9);
      s += poly('M24,16 L50,21 L24,28 Z', RED, 0.6);
      s += line('M24,16 L50,21 L24,28 Z', RED, 1.2, 0.85);
      s += '<ellipse cx="16" cy="42" rx="9" ry="6" fill="' + A + '" fill-opacity="0.18" stroke="' + GOLD + '" stroke-opacity="0.5"/>';
      s += line('M16,36 L16,48', GOLD, 1, 0.5);
      s += line('M0,36 C4,32 8,36 12,34', A, 1, 0.3);
      return s;
    },
    /* 훈련 — 과녁과 화살 */
    train: function () {
      var s = '';
      s += '<circle cx="88" cy="28" r="15" fill="' + A + '" fill-opacity="0.10" stroke="' + A + '" stroke-opacity="0.55" stroke-width="1.4"/>';
      s += '<circle cx="88" cy="28" r="9" fill="none" stroke="' + RED + '" stroke-opacity="0.55" stroke-width="1.2"/>';
      s += '<circle cx="88" cy="28" r="3.4" fill="' + RED + '" fill-opacity="0.6"/>';
      s += line('M88,44 L88,52', A, 1.6, 0.6);
      s += line('M74,52 L102,52', A, 1.4, 0.5);
      s += line('M12,44 L64,26', A, 1.2, 0.75);
      s += poly('M64,26 L58,23 L61,30 Z', GOLD, 0.85);
      s += line('M12,44 L20,48 M18,41 L26,45', A, 1, 0.5);
      s += line('M30,16 L40,32 M40,16 L30,32', A, 1.8, 0.6);
      return s;
    },
    /* 포상 — 금과 비단 */
    reward: function () {
      var s = '';
      s += '<ellipse cx="40" cy="38" rx="20" ry="7" fill="' + A + '" fill-opacity="0.10"/>';
      s += '<path d="M26,36 C26,28 32,24 40,24 C48,24 54,28 54,36 C54,40 48,42 40,42 C32,42 26,40 26,36 Z" fill="' + GOLD + '" fill-opacity="0.30" stroke="' + GOLD + '" stroke-opacity="0.65"/>';
      s += '<path d="M30,30 C34,27 46,27 50,30" fill="none" stroke="' + GOLD + '" stroke-opacity="0.5"/>';
      s += '<path d="M62,20 C74,20 84,24 84,32 C84,40 74,44 62,44 C68,40 68,24 62,20 Z" fill="' + RED + '" fill-opacity="0.22" stroke="' + RED + '" stroke-opacity="0.55"/>';
      s += line('M70,22 C74,28 74,36 70,42', RED, 1, 0.45);
      s += line('M78,23 C82,29 82,35 78,41', RED, 1, 0.35);
      s += '<circle cx="100" cy="20" r="3.2" fill="' + GOLD + '" fill-opacity="0.7"/>';
      s += '<rect x="98.6" y="19.4" width="2.8" height="1.2" fill="#12161d"/>';
      s += '<circle cx="108" cy="34" r="2.6" fill="' + GOLD + '" fill-opacity="0.55"/>';
      return s;
    },
    /* 수색 — 산과 등불 */
    search: function () {
      var s = '';
      s += line('M6,48 L24,22 L40,46', A, 1.6, 0.55);
      s += line('M28,48 L46,18 L66,48', A, 1.6, 0.7);
      s += line('M56,48 L74,26 L92,48', A, 1.4, 0.5);
      s += line('M0,48 L120,48', A, 1.2, 0.45);
      s += line('M46,18 L46,12', A, 1.2, 0.5);
      s += '<circle cx="100" cy="30" r="5" fill="' + GOLD + '" fill-opacity="0.5"/>';
      s += '<circle cx="100" cy="30" r="9" fill="' + GOLD + '" fill-opacity="0.12"/>';
      s += line('M96,36 L104,36 L103,42 L97,42 Z', A, 1.2, 0.7);
      s += line('M20,52 l4,-2 M30,52 l4,-2 M40,52 l4,-2', A, 1, 0.3);
      return s;
    },
    /* 등용 — 마주 앉은 두 사람과 편지 */
    hire: function () {
      var s = '';
      s += '<circle cx="26" cy="20" r="7" fill="' + A + '" fill-opacity="0.25" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<path d="M14,46 C14,34 20,30 26,30 C32,30 38,34 38,46 Z" fill="' + A + '" fill-opacity="0.16" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<circle cx="92" cy="22" r="7" fill="' + A + '" fill-opacity="0.25" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<path d="M80,46 C80,36 86,32 92,32 C98,32 104,36 104,46 Z" fill="' + A + '" fill-opacity="0.16" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<rect x="50" y="20" width="22" height="16" rx="1.5" fill="' + A + '" fill-opacity="0.18" stroke="' + A + '" stroke-opacity="0.65"/>';
      s += line('M50,20 L61,29 L72,20', A, 1, 0.55);
      s += line('M44,40 L78,40', A, 1, 0.25);
      s += line('M50,14 L72,14', A, 1.2, 0.35);
      return s;
    },
    /* 임명 — 인장과 관모 */
    appoint: function () {
      var s = '';
      s += '<rect x="44" y="26" width="34" height="22" rx="2" fill="' + RED + '" fill-opacity="0.22" stroke="' + RED + '" stroke-opacity="0.6"/>';
      s += line('M50,32 L72,32 M50,37 L72,37 M50,42 L64,42', A, 1, 0.5);
      s += '<path d="M40,24 L40,14 C40,10 44,8 50,8 C56,8 60,10 60,14 L60,24 Z" fill="' + A + '" fill-opacity="0.20" stroke="' + A + '" stroke-opacity="0.6"/>';
      s += line('M36,24 L64,24', A, 1.6, 0.6);
      s += line('M50,8 L50,4', A, 1.4, 0.5);
      s += '<circle cx="92" cy="30" r="8" fill="' + GOLD + '" fill-opacity="0.25" stroke="' + GOLD + '" stroke-opacity="0.6"/>';
      s += line('M88,30 L96,30 M92,26 L92,34', GOLD, 1.2, 0.7);
      return s;
    },
    /* 외교 — 두 깃발과 맹서 */
    ally: function () {
      var s = '';
      s += line('M14,50 L14,14', A, 2, 0.85);
      s += poly('M14,16 L38,21 L14,27 Z', RED, 0.5);
      s += line('M14,16 L38,21 L14,27 Z', RED, 1.1, 0.8);
      s += line('M106,50 L106,14', A, 2, 0.85);
      s += poly('M106,16 L82,21 L106,27 Z', BLUE, 0.5);
      s += line('M106,16 L82,21 L106,27 Z', BLUE, 1.1, 0.8);
      s += '<rect x="46" y="20" width="28" height="20" rx="2" fill="' + A + '" fill-opacity="0.14" stroke="' + A + '" stroke-opacity="0.55"/>';
      s += line('M52,26 L68,26 M52,31 L68,31 M52,36 L62,36', A, 1, 0.45);
      s += '<circle cx="60" cy="46" r="4.6" fill="' + GOLD + '" fill-opacity="0.35" stroke="' + GOLD + '" stroke-opacity="0.6"/>';
      return s;
    },
    /* 상인 — 수레와 자루 */
    trade: function () {
      var s = '';
      s += line('M6,48 L114,48', A, 1.4, 0.5);
      s += '<circle cx="46" cy="44" r="7" fill="none" stroke="' + A + '" stroke-opacity="0.7" stroke-width="1.6"/>';
      s += '<circle cx="72" cy="44" r="7" fill="none" stroke="' + A + '" stroke-opacity="0.7" stroke-width="1.6"/>';
      s += line('M30,32 L38,42 M38,32 L82,32 L82,42 M38,32 L34,24', A, 1.6, 0.75);
      s += '<path d="M44,22 C44,16 52,14 56,18 C60,14 68,16 68,22 L68,32 L44,32 Z" fill="' + A + '" fill-opacity="0.22" stroke="' + A + '" stroke-opacity="0.6"/>';
      s += line('M56,18 L56,32', A, 1, 0.4);
      s += '<circle cx="98" cy="26" r="5" fill="' + GOLD + '" fill-opacity="0.6"/>';
      s += '<rect x="95.6" y="25.2" width="4.8" height="1.6" fill="#12161d"/>';
      s += '<circle cx="108" cy="38" r="3.6" fill="' + GOLD + '" fill-opacity="0.45"/>';
      return s;
    },
    /* 이간 — 속삭임과 쐐기 */
    plot: function () {
      var s = '';
      s += '<circle cx="30" cy="22" r="7" fill="' + A + '" fill-opacity="0.22" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<path d="M18,48 C18,36 24,32 30,32 C36,32 42,36 42,48 Z" fill="' + A + '" fill-opacity="0.14" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<circle cx="88" cy="24" r="7" fill="' + A + '" fill-opacity="0.22" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += '<path d="M76,48 C76,38 82,34 88,34 C94,34 100,38 100,48 Z" fill="' + A + '" fill-opacity="0.14" stroke="' + A + '" stroke-opacity="0.45"/>';
      s += poly('M58,10 L64,24 L54,24 Z', RED, 0.6);
      s += line('M58,10 L64,24 L54,24 Z', RED, 1, 0.8);
      s += line('M56,26 L52,32 M60,26 L64,32', RED, 1, 0.5);
      s += line('M44,26 q6,-4 12,0 M46,32 q5,-3 10,0', A, 1, 0.35);
      return s;
    },
    /* 유언비어 — 말풍선과 바람 */
    rumor: function () {
      var s = '';
      s += '<ellipse cx="34" cy="20" rx="16" ry="10" fill="' + A + '" fill-opacity="0.14" stroke="' + A + '" stroke-opacity="0.5"/>';
      s += line('M28,30 L24,38 L34,30', A, 1.1, 0.5);
      s += line('M26,18 L42,18 M26,23 L38,23', A, 1, 0.5);
      s += '<ellipse cx="86" cy="32" rx="14" ry="9" fill="' + A + '" fill-opacity="0.12" stroke="' + A + '" stroke-opacity="0.4"/>';
      s += line('M78,30 L94,30 M80,35 L90,35', A, 1, 0.4);
      s += line('M52,14 C60,10 68,14 74,10', A, 1.2, 0.4);
      s += line('M52,44 C60,40 68,44 74,40', A, 1.2, 0.3);
      s += line('M96,12 C104,8 110,12 116,8', A, 1, 0.3);
      return s;
    },
    /* 이동 — 길과 행군 깃발 */
    move: function () {
      var s = '';
      s += poly('M0,56 C20,44 40,48 60,40 C80,32 100,36 120,26 L120,56 Z', A, 0.08);
      s += line('M0,56 C20,44 40,48 60,40 C80,32 100,36 120,26', A, 1.6, 0.45);
      var i;
      for (i = 0; i < 3; i++) {
        s += line('M' + (24 + i * 28) + ',52 L' + (24 + i * 28) + ',26', A, 1.6, 0.65);
        s += poly('M' + (24 + i * 28) + ',28 L' + (40 + i * 28) + ',32 L' + (24 + i * 28) + ',37 Z', i === 1 ? RED : A, 0.45);
      }
      s += line('M8,50 l4,-2 M16,47 l4,-2 M32,45 l4,-2 M44,42 l4,-2', A, 1, 0.3);
      return s;
    },
    /* 수송 — 소와 군량 수레 */
    transport: function () {
      var s = '';
      s += line('M0,50 L120,50', A, 1.4, 0.45);
      s += '<path d="M18,40 C18,34 24,30 32,30 C40,30 46,34 46,40 L46,46 L18,46 Z" fill="' + A + '" fill-opacity="0.16" stroke="' + A + '" stroke-opacity="0.55"/>';
      s += line('M18,36 C14,34 12,30 14,26 C18,28 20,32 20,35', A, 1.2, 0.6);
      s += line('M22,46 L22,52 M42,46 L42,52', A, 1.5, 0.6);
      s += '<circle cx="70" cy="42" r="8" fill="none" stroke="' + A + '" stroke-opacity="0.7" stroke-width="1.5"/>';
      s += '<circle cx="96" cy="42" r="8" fill="none" stroke="' + A + '" stroke-opacity="0.7" stroke-width="1.5"/>';
      s += line('M56,32 L74,32 L74,42 M74,32 L106,32 L106,42', A, 1.5, 0.7);
      s += '<path d="M60,22 C60,16 68,14 72,18 C76,14 84,16 84,22 L84,32 L60,32 Z" fill="' + A + '" fill-opacity="0.2" stroke="' + A + '" stroke-opacity="0.55"/>';
      return s;
    },
    /* 편제 — 검·활·말 */
    equip: function () {
      var s = '';
      s += line('M16,46 L36,14', A, 2.4, 0.85);
      s += line('M16,46 L22,48', A, 2.4, 0.7);
      s += line('M14,40 L24,44', GOLD, 2.2, 0.8);
      s += line('M36,14 L40,10', A, 1.6, 0.6);
      s += '<path d="M52,12 C62,20 62,40 52,48" fill="none" stroke="' + A + '" stroke-opacity="0.8" stroke-width="1.6"/>';
      s += line('M52,12 L52,48', A, 1, 0.35);
      s += line('M52,12 L60,18 M52,48 L60,42', A, 1, 0.4);
      s += line('M64,46 L82,22 M64,22 L82,46', A, 1.2, 0.35);
      s += '<path d="M92,44 C92,36 96,32 102,32 C108,32 112,36 112,40 C112,44 108,46 104,46 L100,44 L100,48" fill="none" stroke="' + A + '" stroke-opacity="0.7" stroke-width="1.6"/>';
      s += line('M104,30 C106,24 110,22 113,23', A, 1.2, 0.5);
      return s;
    },
    /* 출진 — 성문과 진군 */
    sortie: function () {
      var s = '';
      s += poly('M6,50 L6,18 L40,18 L40,50 Z', A, 0.10);
      s += line('M6,50 L6,18 L40,18 L40,50', A, 1.7, 0.75);
      s += '<path d="M16,50 L16,34 C16,28 26,28 26,34 L26,50 Z" fill="#12161d" stroke="' + A + '" stroke-opacity="0.7" stroke-width="1.4"/>';
      var i;
      for (i = 0; i < 5; i++) {
        s += line('M' + (8 + i * 7) + ',18 L' + (8 + i * 7) + ',13', A, 1.3, 0.6);
      }
      s += line('M58,50 L58,16', A, 2.2, 0.9);
      s += poly('M58,18 L84,23 L58,29 Z', RED, 0.6);
      s += line('M58,18 L84,23 L58,29 Z', RED, 1.2, 0.85);
      s += line('M76,50 L78,24 M88,50 L90,24 M100,50 L102,26', A, 1.3, 0.45);
      return s;
    },
    /* 승전 — 깃발과 해 */
    win: function () {
      var s = '';
      s += '<circle cx="94" cy="16" r="10" fill="' + GOLD + '" fill-opacity="0.22"/>';
      s += '<circle cx="94" cy="16" r="5" fill="' + GOLD + '" fill-opacity="0.45"/>';
      s += line('M30,52 L30,10', A, 2.4, 0.9);
      s += poly('M30,12 L62,19 L30,27 Z', RED, 0.6);
      s += line('M30,12 L62,19 L30,27 Z', RED, 1.3, 0.9);
      s += '<text x="46" y="22" font-size="9" fill="#f6ecd3" font-family="serif" text-anchor="middle" opacity="0.9">勝</text>';
      var i;
      for (i = 0; i < 4; i++) {
        s += line('M' + (70 + i * 10) + ',52 L' + (72 + i * 10) + ',22', A, 1.2, 0.4);
        s += poly('M' + (72 + i * 10) + ',22 L' + (76 + i * 10) + ',25 L' + (72 + i * 10) + ',28 Z', A, 0.5);
      }
      return s;
    },
    /* 패전 — 부러진 깃발과 연기 */
    lose: function () {
      var s = '';
      s += '<circle cx="98" cy="14" r="8" fill="' + A + '" fill-opacity="0.10" stroke="' + A + '" stroke-opacity="0.35"/>';
      s += '<path d="M14,50 L14,16 L26,22 L16,26 Z" fill="' + A + '" fill-opacity="0.18" stroke="' + A + '" stroke-opacity="0.4"/>';
      s += line('M30,50 L38,30 L44,42', A, 1.4, 0.35);
      s += '<path d="M56,44 C50,38 56,32 62,34 C68,30 76,34 74,40 C80,42 78,48 72,48 L58,48 Z" fill="' + A + '" fill-opacity="0.10" stroke="' + A + '" stroke-opacity="0.25"/>';
      s += '<path d="M84,46 C80,42 84,38 88,40 C94,36 100,40 98,44 C102,46 100,50 96,50 L86,50 Z" fill="' + A + '" fill-opacity="0.10" stroke="' + A + '" stroke-opacity="0.2"/>';
      s += '<text x="62" y="24" font-size="12" fill="#c98a7a" font-family="serif" text-anchor="middle" opacity="0.55">敗</text>';
      return s;
    },
    /* 일기토 — 맞부딪힌 두 칼 */
    duel: function () {
      var s = '';
      s += line('M16,48 L56,10', A, 2.6, 0.9);
      s += line('M14,42 L22,46', GOLD, 2.4, 0.8);
      s += line('M64,48 L104,10', A, 2.6, 0.9);
      s += line('M62,42 L70,46', GOLD, 2.4, 0.8);
      s += '<circle cx="60" cy="14" r="6" fill="' + GOLD + '" fill-opacity="0.25"/>';
      s += line('M60,4 L60,10 M60,18 L60,24 M50,14 L56,14 M64,14 L70,14', GOLD, 1.4, 0.8);
      s += line('M40,30 L44,34 M76,30 L72,34', A, 1, 0.4);
      return s;
    },
    /* 79차 — 기마 돌진 (삽화 로딩 실패 시 대체) — 달리는 말과 치켜든 창 */
    charge: function () {
      var s = '';
      s += '<circle cx="92" cy="16" r="9" fill="' + GOLD + '" fill-opacity="0.22"/>';
      s += line('M10,50 L110,50', A, 1.4, 0.4);
      s += line('M22,44 L34,30 L44,38 L54,24 L68,34 L82,22 L96,30', A, 2, 0.85);
      s += line('M46,40 L88,10', A, 2.4, 0.9);
      s += line('M88,10 L94,6 L90,14 Z', GOLD, 1.6, 0.9);
      s += line('M30,36 L24,46 M40,32 L34,46 M58,28 L54,44 M74,24 L70,44', A, 1.2, 0.55);
      return s;
    },
    /* 월 진행 — 해와 달 */
    turn: function () {
      var s = '';
      s += '<circle cx="42" cy="26" r="13" fill="' + GOLD + '" fill-opacity="0.22"/>';
      s += '<circle cx="82" cy="26" r="11" fill="' + A + '" fill-opacity="0.10" stroke="' + A + '" stroke-opacity="0.4"/>';
      s += '<path d="M86,20 C80,22 80,30 86,32 C82,33 78,30 78,26 C78,22 82,19 86,20 Z" fill="' + A + '" fill-opacity="0.25"/>';
      s += line('M10,46 L110,46', A, 1.2, 0.3);
      var i;
      for (i = 0; i < 4; i++) {
        s += line('M' + (18 + i * 26) + ',46 L' + (18 + i * 26) + ',38', A, 1, 0.3);
      }
      return s;
    }
  };

  var ART_OF = {
    devLand: 'land', devComm: 'comm', devFlood: 'flood', fortify: 'flood', patrol: 'patrol',
    recruit: 'recruit', train: 'train', reward: 'reward', search: 'search',
    hire: 'hire', appoint: 'appoint', ally: 'ally', break: 'ally', declare: 'sortie',
    plot: 'plot', rumor: 'rumor', instigate: 'plot', ambush: 'plot', move: 'move', transport: 'transport', equip: 'equip',
    sortie: 'sortie', win: 'win', lose: 'lose', duel: 'duel', turn: 'turn',
    revolt: 'revolt', pest: 'pest', tax: 'turn',
    buyFood: 'trade', sellFood: 'trade', buyHorse: 'trade', buyCrossbow: 'trade', buyHeavy: 'trade',
    trade: 'trade'
  };

  function artFile(key) {
    var k = ART_ALIAS[key] || key;
    return IMAGE_ARTS[k] || IMAGE_ARTS[key] || '';
  }
  function hasArt(key) { return !!artFile(key); }
  function artFallback(img) {
    var k = (img && img.getAttribute) ? img.getAttribute('data-k') : '';
    try { img.outerHTML = scene((SCENES[k] || SCENES.turn)()); } catch (e) { img.style.display = 'none'; }
  }
  function art(key) {
    var f = artFile(key);
    if (f) {
      return '<img class="art-photo" src="' + f + '" alt="" draggable="false" decoding="async"' +
        ' data-k="' + (SCENES[key] ? key : (ART_ALIAS[key] || 'turn')) + '" onerror="SG3Portrait.artFb(this)"/>';
    }
    var fn = SCENES[key] || SCENES.turn;
    return scene(fn());
  }
  function artOf(act) { return ART_OF[act] || 'turn'; }

  return {
    svg: svg,
    portrait: portrait,
    hasPortrait: hasPortrait,
    fb: porFallback,
    images: SPRITE_PORTRAITS,
    sprites: SPRITE_PORTRAITS,
    spritePos: spritePos,
    imageArts: IMAGE_ARTS,
    spec: specOf,
    art: art,
    artOf: artOf,
    hasArt: hasArt,
    artFile: artFile,
    artFb: artFallback,
    addFemale: addFemale,
    /* 85차 — 신무장 유화풍 초상화 20종 + 직접 그림 업로드 */
    customGallery: galleryIds,
    customDefault: defaultPortraitId,
    customSheet: CUSTOM_SHEET,
    isGalleryId: isGalleryId,
    registerCustomPortrait: registerCustomPortrait,
    customInfo: customInfoOf,
    hasCustom: function (name) { return !!customInfoOf(name); },
    draftPortrait: draftPortrait,
    galleryThumb: function (id) { return galleryHtml(id, ''); },
    prepareUpload: prepareUpload,
    resizeToPortrait: resizeToPortrait,
    sceneKeys: function () { var k = []; Object.keys(SCENES).forEach(function (x) { k.push(x); }); return k; },
    presets: function () { var k = []; Object.keys(PRESET).forEach(function (x) { k.push(x); }); return k; },
    females: function () { var k = []; Object.keys(FEMALE).forEach(function (x) { k.push(x); }); return k; }
  };
})();
