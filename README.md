# 디지털 동행 (Digital Companion)

고령층이 키오스크와 디지털 기기를 혼자 쓸 수 있게 돕는 AI 웹앱입니다.
핵심 방향: **① 카메라로 키오스크 비추면 AI 안내** + ② 매장 QR + ③ 매장별 가상 연습

## 진행 단계

| 부 | 내용 | 상태 |
|---|---|---|
| **1부** | 프로젝트 기반: 서버(AI 연결), DB 스키마·보안정책, 매장 템플릿 6곳 | ✅ (무료 버전으로 수정) |
| 2부 | 공통 화면: 메인 화면 8카드, 하단 메뉴, 글씨·버튼 크기, 고대비, 음성 읽기·듣기, 음성 질문·영어 번역 | ✅ |
| 3부 | ① 카메라·화면공유 AI 도우미 (동의·켜짐 표시·자동 꺼짐·사진 미저장, 다음/다른 말로/잘못 눌렀어요/영어 뜻/크게 보기) | ✅ |
| 4부 | ③ 매장별 가상 키오스크 연습(따라 하기·혼자·자유) + 결과 분석·추천·AI 조언 + 학습 기록(이 기기) | ✅ |
| 5부 | ② 매장 QR 만들기·포스터 인쇄, 앱 안 QR 찍기(가짜 QR 경고), 매장 안내 페이지 | ✅ |
| 6부 | 회원가입·로그인·비밀번호 찾기(Supabase Auth), 설정·연습 기록·질문 계정 저장, 개인정보 설정, 가족 공유(동의·링크·끊기) | ✅ |

## 1부 파일 구성 (읽는 순서 추천)

```
shared/stores.ts     ← 매장 키오스크 템플릿 (화면 순서·버튼·연습 과제). 4부·3부가 같이 씀
server/ai.ts         ← AI 호출 전부. 화면 안내(/api/guide), 대화(/api/chat)
                       Gemini(무료)·Claude(유료) 중 Secrets에 있는 키로 자동 선택
server/index.ts      ← 서버 입구. 입력 검사, 사용량 제한, 화면 파일 제공
supabase/schema.sql  ← 테이블 4개 + RLS(본인 데이터만 접근) + 가입 시 프로필 자동 생성
src/App.tsx          ← 화면 주소(라우트) 목록
src/lib/settings.tsx ← 접근성 설정(글씨·버튼·고대비·음성 속도·쉬운 말), 이 기기에 저장
src/lib/speech.ts    ← 읽어주기(TTS)·말로 입력(STT) — 브라우저 내장 기능, 무료
src/lib/features.ts  ← 메인 화면 8개 기능 목록 (준비 중 표시 포함)
src/components/      ← 공통 틀(위·아래 메뉴)과 큰 버튼·스위치
src/lib/camera.ts    ← 카메라·화면 공유 켜기/끄기, 사진 한 장 만들기(크게 보기 자르기 포함)
src/lib/qr.ts        ← 매장 QR 만들기·읽기(BarcodeDetector, 없으면 jsQR)·외부 QR 판별
src/lib/supabase.ts  ← Supabase 연결, 로그인 오류를 쉬운 말로
src/lib/auth.tsx     ← 로그인 상태·프로필, 설정을 프로필과 맞추기
src/lib/cloud.ts     ← 연습 기록·질문 계정 저장, 가족 공유 링크
src/lib/records.ts   ← 연습 기록 저장·요약·다음 연습 추천(규칙 기반)
src/components/KioskScreen.tsx ← 가상 키오스크 화면
src/pages/           ← 화면별 파일 (Home, Helper, PracticeList, PracticePlay, Records, Scan, StoreLanding, StoresQR, StorePoster, Ask, Translate, MyPage, Learn, ComingSoon)
```

### 꼭 알아 둘 설계 3가지
0. **무료로 시작** — 기본 AI는 Google Gemini 무료 등급입니다. 결제 정보를 연결하지 않으면 요금이 나가지 않습니다.
   - 단, 무료 등급은 보낸 사진·글이 Google 제품 개선에 쓰일 수 있습니다. 시험·발표용으로만 쓰고, 실제 서비스는 유료 등급이나 Claude(ANTHROPIC_API_KEY)로 바꾸세요.
   - 무료 모델 이름은 자주 바뀝니다. "모델 이름이 바뀌었어요" 오류가 나면 AI Studio에서 지금 이름을 확인해 `GEMINI_MODEL`에 넣으세요.
1. **API 키는 서버에만** — 화면 코드는 `/api/...`만 부르고, AI 키는 `server/ai.ts`에서만 읽습니다.
2. **사진은 저장하지 않음** — `/api/guide`로 온 사진은 AI에 전달만 하고 함수가 끝나면 사라집니다. DB 어디에도 사진 칸이 없습니다.
3. **AI 답을 정해진 틀로 받음** — `give_guidance` 도구(tool)를 강제해서 "지금 화면 / 할 일 / 버튼 이름 / 위치 / 영어 뜻 / 민감 화면 여부 / 확신도"를 항상 같은 모양으로 받습니다. 그래서 3부 화면에서 깔끔하게 보여 줄 수 있습니다.

## GitHub Codespaces에서 실행하기 (무료)

> Replit 무료(Starter) 플랜은 2026-11 현재 새 프로젝트 만들기가 막혀 있어 Codespaces를 씁니다.
> GitHub 무료 계정은 매달 2코어 기준 약 60시간을 무료로 쓸 수 있습니다. 카드를 등록하지 않으면 한도를 넘어도 요금이 나가지 않고 멈춥니다.

1. GitHub 저장소 화면 → 초록색 **Code** 버튼 → **Codespaces** 탭 → **Create codespace on main**
2. 1~2분 기다리면 브라우저 안에 편집기가 열리고, 자동으로 `npm install`과 `.env` 파일 만들기가 실행됩니다
3. 왼쪽 파일 목록에서 **`.env`** 를 열고 값 3개를 채웁니다 (이 파일은 GitHub에 올라가지 않습니다)
   ```
   GEMINI_API_KEY=AI Studio에서 만든 키
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_... (또는 eyJ...)
   ```
4. 아래 **터미널**에 입력: `npm run build && npm start`
5. 오른쪽 아래 "포트 3000에서 앱이 실행 중" 알림 → **브라우저에서 열기**
6. 휴대폰·태블릿에서 보려면: 아래 **포트(PORTS)** 탭 → 3000 줄 오른쪽 클릭 → **포트 공개 범위 → Public** → 주소 복사

> 다 쓰면 왼쪽 아래 **Codespaces → Stop Current Codespace** 로 꺼 두세요. 켜져 있는 시간만큼 무료 시간이 줄어듭니다. (30분 동안 쓰지 않으면 자동으로 꺼집니다)

### Replit 유료 플랜으로 쓸 때
`.replit` 파일이 그대로 있어서 Import 후 Secrets에 위 3개 값을 넣고 Run 하면 됩니다.

## Supabase 설정
1. **SQL Editor** → `supabase/schema.sql` 전체 붙여넣기 → **Run** (1부)
2. **SQL Editor** → `supabase/002_part6_family_share.sql` 전체 붙여넣기 → **Run** (6부: 가족 공유, 틀린 횟수 칸)
3. **Authentication → URL Configuration**
   - Site URL: `https://digital-companion-p4ya.onrender.com`
   - Redirect URLs: `https://digital-companion-p4ya.onrender.com/**`
   (가입 확인·비밀번호 찾기 메일의 링크가 이 주소로 돌아오게 하는 설정)
4. 참고: Supabase 기본 메일 발송은 시간당 보낼 수 있는 수가 적어요. 실제 서비스로 많이 쓰려면 Authentication → SMTP에 별도 메일 서비스를 연결하세요.

## 직접 확인해 보기 (Shell)
```bash
curl -s localhost:3000/api/health   # Codespaces 터미널에서
# {"ok":true,"ai":true,"provider":"gemini","model":"gemini-3.8-flash",...}  ← ai가 false면 키 확인
```

## 1부에서 테스트한 것
- 타입 검사·빌드 통과
- 매장 템플릿 6곳의 모든 버튼 연결과 연습 과제 경로 자동 검사 통과 (`validateStores()`)
- 서버: 키 없을 때·사진 없을 때·잘못된 요청 → 한국어 안내 메시지 확인
- 키 없음 / 가짜 키 / 인터넷 연결 실패 때 한국어 안내와 Console 원인 기록 확인
- 실제 AI 응답은 진짜 키로 Codespaces에서 확인이 필요합니다
