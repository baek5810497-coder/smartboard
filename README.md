# 우리반 알리미 · 사용·이사 안내서

다른 계정으로 옮겨도 지금과 똑같이 동작하도록 필요한 파일과 순서를 정리했습니다.
처음부터 끝까지 **30분 정도** 걸립니다. 위에서부터 순서대로 따라 하세요.

---

## 📦 패키지 안에 든 것

| 폴더·파일 | 내용 |
|---|---|
| `웹앱/` | 실제 앱. 이 폴더 안의 파일을 GitHub에 올리면 됩니다 |
| `웹앱/index.html` | 앱 화면 전부 (시간표·급식·D-day·수행평가·시험범위·관리자 기능) |
| `웹앱/manifest.webmanifest`, `웹앱/sw.js`, `웹앱/icons/` | 휴대폰·크롬 앱 설치와 앱 아이콘 |
| `supabase/setup.sql` | 데이터베이스 초기 설정 (수행평가·시험범위 표, 관리자 권한) |
| `supabase/functions/neis/index.ts` | 나이스·날씨를 받아오는 서버 함수 |
| `README.md` | 이 안내서 |

---

## 다른 선생님·학생이 쓰는 법 (GitHub·Supabase 계정 필요 없음)

앱은 **주소만 있으면** 누구나 씁니다. 계정·설치·파일 다운로드가 필요 없습니다.

- **학생·학부모**: 담임 선생님이 보내 준 **우리 반 링크**를 열면 끝. 홈 화면에 추가하면 앱처럼 쓸 수 있습니다.
- **다른 반 선생님**: 앱 주소를 열고 위쪽 **학교 이름 ▾**를 눌러 학교·학년·반을 고릅니다.
  → **🔗 우리 반 링크 복사**를 누르면 그 반으로 바로 열리는 주소가 복사됩니다. 단톡방에 붙여넣어 학생들에게 보내세요.
  (고른 반은 기기마다 저장되어 다음에 열 때도 그대로입니다)
- **수행평가·시험범위를 입력할 선생님**: 앱 주인(Supabase 계정 가진 분)이 관리자 계정을 하나 만들어 주면 됩니다 → 아래 4단계.
  선생님은 받은 이메일·비밀번호로 앱 맨 아래 **🔒 관리자 로그인**만 하면 됩니다.
  수행평가는 반별로, 시험범위는 학년별로 저장됩니다.

---

## 0단계 · 지금 계정이 끝나기 전에 꼭 할 일

1. **데이터 백업**: 지금 쓰는 앱(https://baek5810497-coder.github.io/smartboard/)에서
   맨 아래 **🔒 관리자 로그인** → **💾 백업 받기**를 누릅니다.
   `alimi-backup-날짜.sql` 파일이 내려받아지는데, 이 안에 입력한 수행평가와 시험범위가 모두 들어 있습니다.
2. **나이스 인증키 확인**: [나이스 교육정보 개방 포털](https://open.neis.go.kr) → 마이페이지 → 인증키 발급내역에서 키를 확인해 둡니다.
   나이스 계정이 사라지면 새 계정으로 다시 발급받으면 됩니다(무료, 바로 발급).
   (선택) 기상청 날씨를 쓰려면 [공공데이터포털](https://www.data.go.kr)의 "기상청_단기예보 조회서비스" 키도 확인합니다.

> 인증키는 채팅이나 파일에 적어 두지 말고, 아래 3단계에서 Supabase 화면에만 넣으세요.

---

## 1단계 · 새 Supabase 프로젝트 만들기 (데이터베이스·서버)

1. 새 계정으로 https://supabase.com 에 로그인 → **New project**
   - Name: `smartboard` (아무 이름이나)
   - Region: **Northeast Asia (Seoul)**
   - Database Password: 아무거나 정해서 적어 두기
2. 프로젝트가 만들어지면(1~2분) 왼쪽 메뉴 **SQL Editor** → **New query**
3. `supabase/setup.sql` 파일을 메모장으로 열어 **전체 복사 → 붙여넣기 → Run**
   → 아래에 "Success"가 나오면 완료

## 2단계 · 서버 함수 올리기 (나이스·날씨 중계)

1. 왼쪽 메뉴 **Edge Functions** → **Deploy a new function** → **Via Editor**
2. 함수 이름을 정확히 **`neis`** 로 정합니다 (다른 이름이면 앱이 못 찾습니다)
3. 편집기의 기본 코드를 모두 지우고 `supabase/functions/neis/index.ts` 내용을 **전체 붙여넣기** → **Deploy**
4. 배포된 `neis` 함수 → **Details**(또는 Settings) → **Verify JWT** 를 **끄기(OFF)** → 저장
   → 이걸 꺼야 누구나 앱에서 시간표·급식을 볼 수 있습니다

## 3단계 · 인증키 넣기

1. **Edge Functions** → **Secrets** (또는 Project Settings → Edge Functions)
2. **Add new secret**
   - Name: `NEIS_KEY` / Value: 나이스 인증키 → Save
   - (선택) Name: `KMA_KEY` / Value: 기상청 인증키 → Save
     넣지 않으면 날씨는 Open-Meteo(무료, 키 없음)로 자동 표시됩니다
3. 잘 됐는지 확인: 브라우저 주소창에 아래 주소를 넣어 봅니다 (`프로젝트주소`는 6단계 1번에서 확인)
   `https://프로젝트주소.supabase.co/functions/v1/neis?type=school&name=루원중`
   → `"ok":true,"keyed":true` 와 학교 이름이 보이면 성공

## 4단계 · 관리자(선생님) 계정 만들기

1. 왼쪽 메뉴 **Authentication** → **Users** → **Add user** → **Create new user**
   - 선생님 이메일, 비밀번호 입력 · **Auto Confirm User** 체크 → Create user
2. **SQL Editor**에서 아래 한 줄의 이메일을 바꿔서 Run
   ```sql
   insert into public.admins (user_id, email) select id, email from auth.users where email = '선생님이메일@example.com';
   ```
   선생님이 여러 분이면 계정마다 반복합니다.
3. (권장) **Authentication → Sign In / Providers → Email** 에서 **Allow new users to sign up** 을 끕니다.
   끄지 않아도 관리자로 등록된 계정만 수정할 수 있지만, 모르는 계정이 생기는 것을 막아 줍니다.

## 5단계 · 데이터 옮기기

1. **SQL Editor** → New query
2. 0단계에서 받은 `alimi-backup-날짜.sql` 을 메모장으로 열어 **전체 붙여넣기 → Run**
   → 수행평가·시험범위가 그대로 옮겨집니다

## 6단계 · 앱이 새 Supabase를 쓰도록 두 줄 바꾸기

1. Supabase → **Project Settings → API**(또는 **Connect** 버튼)에서 두 가지를 복사합니다
   - **Project URL** (예: `https://abcdefgh.supabase.co`)
   - **Publishable key** (`sb_publishable_…` 로 시작하는 키 · 공개해도 되는 키입니다)
     ⚠️ `service_role` / `secret` 키는 절대 넣지 마세요
2. `웹앱/index.html` 을 **메모장**(또는 VS Code)으로 열고 `const SUPABASE_URL` 을 검색합니다
3. 아래 두 줄의 따옴표 안을 새 값으로 바꾸고 저장합니다
   ```js
   const SUPABASE_URL = 'https://새프로젝트주소.supabase.co';
   const SUPABASE_KEY = 'sb_publishable_새키';
   ```
   (기본 학교를 바꾸려면 바로 아래 `let SCHOOL = …` 줄을 고치거나, 앱 화면에서 학교를 골라도 됩니다)

## 7단계 · 새 GitHub에 올리고 주소 만들기

1. 새 계정으로 https://github.com 로그인 → 오른쪽 위 **+** → **New repository**
   - Repository name: `smartboard` (주소에 들어갑니다) · **Public** · Create repository
2. **uploading an existing file** 링크(또는 Add file → Upload files) 클릭
3. `웹앱` 폴더 **안의 파일과 icons 폴더를 모두** 끌어다 놓기 → **Commit changes**
   - `index.html`, `manifest.webmanifest`, `sw.js`, `icons` 폴더가 저장소 맨 위에 있어야 합니다
   - `.nojekyll` 은 숨김 파일이라 안 보일 수 있는데, 없어도 동작합니다
4. 저장소 **Settings → Pages**
   - Source: **Deploy from a branch** · Branch: **main** · 폴더: **/ (root)** → Save
5. 1~2분 뒤 같은 화면 위쪽에 주소가 나옵니다
   **`https://새아이디.github.io/smartboard/`** ← 이게 새 앱 주소입니다

## 8단계 · 확인

- [ ] 새 주소를 열었을 때 위쪽에 **NEIS 실시간** 초록 배지가 보인다 (예시 데이터가 아니라 실제 데이터)
- [ ] 시간표·급식·D-day가 나온다
- [ ] 맨 아래 **🔒 관리자 로그인** → 4단계 계정으로 로그인 → **🔓 관리자 모드**
- [ ] 수행평가 탭 **+ 수행평가 추가**, 정기고사 탭 **✏️ 범위** 가 보이고 저장된다
- [ ] 5단계에서 옮긴 수행평가·시험범위가 보인다

## 9단계 · 휴대폰 앱 다시 설치

주소가 바뀌었으므로 학생·선생님 휴대폰의 예전 앱은 지우고 새 주소에서 다시 설치합니다.

- **안드로이드**: 새 주소 열기 → 맨 아래 **📲 앱 설치** (없으면 브라우저 메뉴 → 홈 화면에 추가)
- **아이폰**: Safari로 새 주소 열기 → 공유(□↑) → **홈 화면에 추가**
- **PC 크롬**: 주소창 오른쪽 설치 아이콘(⊕)

새 주소는 학급 단톡방·가정통신문으로 안내하세요.

---

## 자주 막히는 곳

| 증상 | 확인할 것 |
|---|---|
| 위쪽 배지가 "예시 데이터" | 2단계 함수 이름이 `neis` 인지, Verify JWT 를 껐는지, 3단계 `NEIS_KEY` 를 넣었는지 |
| 3단계 확인 주소에서 `"keyed":false` | `NEIS_KEY` 이름 철자 확인 (대문자) |
| 로그인하면 "이메일 또는 비밀번호가 맞지 않아요" | 4단계에서 만든 비밀번호 다시 확인. 모르겠으면 SQL Editor에서 `update auth.users set encrypted_password = extensions.crypt('새비밀번호', extensions.gen_salt('bf')) where email = '이메일';` |
| 로그인하면 "관리자로 등록되지 않은 계정" | 4단계 2번 SQL을 실행했는지, 이메일 철자 |
| 저장하면 "저장 권한이 없어요" | 위와 같음 (admins 표에 등록돼야 저장 가능) |
| 휴대폰에 예전 화면이 보임 | 앱을 완전히 닫았다 다시 열기. 맨 아래 버전 번호(v…)로 최신인지 확인 |
| Supabase 무료 프로젝트가 멈춤 | 1주일 넘게 아무도 안 쓰면 일시정지될 수 있음 → Supabase 대시보드에서 **Restore project** |

## 참고 · 앱 구조

```
브라우저(휴대폰·PC·전자칠판)
  ├─ GitHub Pages ─ index.html (화면)
  └─ Supabase
       ├─ Edge Function "neis" ─ 나이스(시간표·급식·학사일정·학교검색), 날씨
       │     └─ 비밀값 NEIS_KEY, (KMA_KEY)
       ├─ Database ─ tasks(수행평가), exam_ranges(시험범위), admins(관리자)
       └─ Auth ─ 선생님 로그인
```

- 정기고사 일정은 나이스 시간표의 "기말시험-국어" 같은 교시에서 자동으로 찾습니다.
- 일과시간(교시별 시각)은 `index.html` 의 `TIMETABLE` → `times`, `ends` 에 있습니다.
- Claude와 계속 수정하려면 새 계정에서 이 패키지(zip)를 올리거나, 7단계 GitHub 저장소를 연결하면 됩니다.
