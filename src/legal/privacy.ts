// Privacy Policy, in Markdown. Shown at /privacy (Korean for Korean pages, English otherwise).
// Keep it in line with what the code actually stores: update it when that changes.

export const privacy = {
    ko: `# 개인정보처리방침

Norabox(이하 "서비스")를 운영하는 Imgyeong Lee(이하 "운영자")는 이용자의 개인정보를 소중히 여기며, 서비스 운영에 꼭 필요한 정보만 처리합니다.

## 1. 수집하는 정보

**회원가입 시**
- 이메일 주소 (필수): 계정을 구분하고 스팸·무분별한 게시물을 막기 위한 목적, 그리고 본인 확인 메일과 비밀번호 재설정 메일을 보내는 데에만 씁니다. 광고나 뉴스레터를 보내지 않습니다.
- 사용자 이름 (필수): 다른 이용자에게 공개됩니다.
- 비밀번호 (필수): 원래 값으로 되돌릴 수 없는 형태(해시)로만 저장하며, 운영자도 알 수 없습니다.

**서비스를 이용하면서 회원이 직접 올리는 정보**
- 프로필 사진 (선택), 플레이리스트와 메모, 좋아요 등 게시물
- 플레이리스트에 담은 곡은 공개 범위와 상관없이 둘러보기 페이지에 나올 수 있어요. 곡 정보만 보이고, 플레이리스트와 그 제목, 작성자, 메모는 보이지 않아요.
- 방 테마 (이메일 인증을 마친 회원만, 선택): 방 배경화면으로 쓸 이미지와 그 보정 값, 컴포넌트 색과 불투명도, 배치. 방 배경화면은 그 방에 들어온 모든 사람에게 보입니다.
- 내 테마 (선택, 최대 10개): 저장한 테마의 이름과 설정, 배경화면 이미지. 서비스 화면에서는 본인에게만 보입니다.
- 이미지는 올리기 전에 브라우저에서 크기를 줄여 다시 저장하므로, 사진에 담긴 위치 정보 등 메타데이터는 올라가지 않습니다. 저장된 이미지는 추측할 수 없는 무작위 주소로 제공되며, 그 주소를 아는 사람은 열어 볼 수 있습니다.

**로그인 없이 방을 이용할 때**
- 방에서 쓰는 표시 이름: 방에 있는 동안에만 쓰이며 저장하지 않습니다.
- 방을 만든 사람을 알아보기 위한 무작위 식별자: 이용자의 브라우저에만 저장됩니다.
- 방의 이름과 재생목록: 아무도 없는 상태로 24시간이 지나면 삭제됩니다.

**자동으로 생성되는 정보**
- 쿠키: 로그인 유지, 선택한 언어, 배경 애니메이션 설정, 흰색·검은색 화면 설정 (아래 6항)
- 서버 접속 기록(IP 주소, 브라우저 정보 등): 보안과 장애 대응을 위해 서비스를 호스팅하는 업체가 일정 기간 보관합니다.
- 방문 통계: 쿠키를 쓰지 않는 익명 통계(Vercel Web Analytics)로, 개인을 식별하지 않습니다.

## 2. 보관 기간과 파기
- 회원 정보(이메일 주소 포함)와 프로필 사진, 플레이리스트, 메모, 좋아요 등 게시물은 탈퇴하면 즉시 삭제합니다.
- 방 정보는 24시간 동안 활동이 없으면 삭제합니다. 탈퇴 전에 방에 남은 사용자 이름, 방 이름과 재생목록, 방 배경화면도 이때 함께 삭제됩니다.
- 방 배경화면은 이미지를 바꾸거나 지우거나 방을 다른 테마로 바꾸면 즉시 삭제합니다. 내 테마와 그 이미지는 삭제하면 즉시 삭제합니다. 내 테마를 적용한 방은 이미지의 사본을 따로 가지므로, 내 테마를 지워도 그 방의 배경화면은 방이 삭제될 때까지 남습니다.
- 이미지를 삭제하면 저장소와 함께 전송 업체(Cloudflare)의 캐시에서도 지웁니다. 다만 이미 이미지를 본 이용자의 브라우저에는 사본이 한동안 남을 수 있습니다.
- 다만 관련 법령에 따라 보관 의무가 있는 정보는 해당 기간 동안 보관합니다.
- 삭제한 정보는 복구할 수 없는 방법으로 파기합니다.

## 3. 제3자 제공
운영자는 이용자의 개인정보를 판매하거나 제3자에게 제공하지 않습니다. 다만 법령에 따른 요청이 있는 경우는 예외로 합니다.

## 4. 처리 위탁 및 국외 이전
서비스 운영을 위해 아래 업체의 서버를 이용하며, 정보는 해당 국가에 저장됩니다.

| 업체 | 하는 일 | 위치 |
|---|---|---|
| Vercel Inc. | 웹사이트 호스팅, 익명 방문 통계 | 미국 |
| Render Services, Inc. | 실시간 동기화 서버 호스팅 | 미국 |
| Supabase, Inc. | 데이터베이스 (회원 정보, 게시물, 방) | 미국 |
| Amazon Web Services, Inc. | 프로필 사진 저장 | 미국 |
| Cloudflare, Inc. | 방 배경화면과 내 테마 이미지의 저장(R2)과 전송(CDN) | 저장: 아시아·태평양 지역 / 전송: 전 세계 캐시 서버 |
| Google LLC (YouTube) | 영상 재생 | 미국 |
| Cloudflare, Inc. | 가입·로그인·비밀번호 찾기 시 로봇 확인 (Turnstile): IP 주소와 브라우저 정보를 확인 | 미국 등 |
| Upstash, Inc. | 가입·로그인·메일 요청·방 만들기·테마 저장 시도 횟수 제한: IP 주소를 최대 1시간 보관 | 미국 |
| Sendinblue SAS (Brevo) | 본인 확인·비밀번호 재설정 메일 발송: 이메일 주소와 사용자 이름, 메일 내용을 처리하며 발송 기록을 보관 | 프랑스 등 유럽연합 |

방에서 영상을 재생하면 YouTube가 자체 쿠키를 설정할 수 있으며, 이에는 [Google 개인정보처리방침](https://policies.google.com/privacy)이 적용됩니다.

## 5. 이용자의 권리
- 프로필 화면에서 사용자 이름, 프로필 사진, 비밀번호를 바꿀 수 있습니다.
- 내 테마 페이지에서 저장한 테마와 그 이미지를 고치거나 삭제할 수 있고, 방의 설정 탭에서 방 배경화면을 바꾸거나 지울 수 있습니다(방을 만든 사람만).
- 프로필 화면에서 언제든지 탈퇴할 수 있으며, 탈퇴하면 위 2항에 따라 정보가 즉시 삭제됩니다.
- 그 밖에 개인정보의 열람, 정정, 삭제를 원하면 아래 연락처로 요청해 주세요.

## 6. 쿠키
| 쿠키 | 용도 | 보관 기간 |
|---|---|---|
| norabox_session | 로그인 유지 | 30일 |
| norabox_locale | 선택한 언어 | 1년 |
| norabox_motion | 방 배경 애니메이션을 끈 경우 | 1년 |
| norabox_plain | 흰색·검은색 화면으로 바꾼 경우 | 24시간 |
| norabox_pending | 가입 후 이메일 인증을 기다리는 동안, 인증 메일을 다시 보낼 수 있게 함 | 최대 1일 |
| norabox_reset | 비밀번호 재설정 링크를 연 경우, 새 비밀번호를 정할 때까지 | 최대 1시간 |
| norabox_verify_later | 이메일 인증 안내 배너에서 "나중에"를 누른 경우 | 브라우저를 닫을 때까지 |

브라우저 설정에서 쿠키를 삭제하거나 차단할 수 있습니다. 로그인 쿠키를 차단하면 로그인할 수 없습니다.

## 7. 만 14세 미만 아동
만 14세 미만은 회원으로 가입할 수 없습니다.

## 8. 개인정보 보호책임자 및 문의
- 책임자: Imgyeong Lee
- 이메일: [imgyeonglee@gmail.com](mailto:imgyeonglee@gmail.com)

## 9. 처리방침의 변경
이 처리방침을 바꿀 때는 시행 7일 전부터 서비스 내에 공지합니다.

이 처리방침은 KST 2026년 12월 24일부터 시행합니다.
`,
    en: `# Privacy Policy

Imgyeong Lee (the "Operator"), who runs Norabox (the "Service"), values your privacy and processes only the information the Service needs.

## 1. Information We Collect

**When you sign up**
- Email address (required): used only to tell accounts apart, to prevent spam and indiscriminate posting, and to send you email-verification and password-reset emails. We never send ads or newsletters.
- Username (required): shown to other users.
- Password (required): stored only in a form that can't be turned back into the original (a hash), so even the Operator can't see it.

**What members add while using the Service**
- Profile image (optional), and content such as playlists, memos and likes
- Songs you add to any playlist, whatever its visibility, may appear on the Explore page. Only the song is shown, never the playlist, its title, author or memos.
- Room themes (optional, members with a confirmed email only): an image to use as the room's wallpaper with its adjustments, and the components' colors, opacity and layout. A room's wallpaper is shown to everyone who enters the room.
- My themes (optional, up to 10): the names and settings of themes you save, and their wallpaper images. On the Service, only you see them.
- Images are shrunk and saved again in your browser before they are uploaded, so metadata such as a photo's location is not uploaded. Stored images are served at random addresses that can't be guessed; anyone who has an address can open it.

**When you use a room without logging in**
- The display name you use in a room: used only while you're in the room, and not stored.
- A random ID that recognizes who created a room: stored only in your browser.
- Room names and playlists: deleted after 24 hours with nobody in the room.

**Created automatically**
- Cookies: to keep you logged in, and to remember your language, background animation and white & black look settings (section 6)
- Server logs (IP address, browser information, etc.): kept for a limited time by our hosting providers, for security and troubleshooting.
- Visit statistics: anonymous statistics without cookies (Vercel Web Analytics) that don't identify you.

## 2. Retention and Deletion
- Member information (including the email address) and content such as your profile image, playlists, memos and likes are deleted immediately when you delete your account.
- Room information is deleted after 24 hours without activity. Usernames, room names, playlists and room wallpapers left in rooms before you deleted your account are deleted with it at that time.
- A room's wallpaper is deleted immediately when it is replaced or removed, or when the room switches to another theme. A saved theme and its image are deleted immediately when you delete the theme. Rooms that use one of your saved themes keep their own copy of its image, which stays until the room is deleted.
- Deleting an image removes it from storage and from the delivery provider's (Cloudflare's) cache. Browsers that have already shown the image may keep a copy for a while.
- Information that must be kept by law is kept for the period the law requires.
- Deleted information is destroyed so that it can't be recovered.

## 3. Sharing With Third Parties
The Operator does not sell your personal information or provide it to third parties, except when required by law.

## 4. Service Providers and Transfers Abroad
The Service runs on the following providers' servers, and information is stored in these countries.

| Provider | What it does | Location |
|---|---|---|
| Vercel Inc. | Website hosting, anonymous visit statistics | United States |
| Render Services, Inc. | Real-time sync server hosting | United States |
| Supabase, Inc. | Database (member information, content, rooms) | United States |
| Amazon Web Services, Inc. | Profile image storage | United States |
| Cloudflare, Inc. | Storing (R2) and delivering (CDN) room wallpapers and saved theme images | Storage: Asia-Pacific / Delivery: cache servers worldwide |
| Google LLC (YouTube) | Video playback | United States |
| Cloudflare, Inc. | Bot check on sign-up, log-in and password recovery (Turnstile): checks your IP address and browser information | United States and elsewhere |
| Upstash, Inc. | Limits on sign-up, log-in, email requests, room creation and theme saving: keeps your IP address for up to 1 hour | United States |
| Sendinblue SAS (Brevo) | Sending email-verification and password-reset emails: processes your email address, username and the email's content, and keeps sending logs | France and elsewhere in the EU |

When a video plays in a room, YouTube may set its own cookies, which are covered by the [Google Privacy Policy](https://policies.google.com/privacy).

## 5. Your Rights
- You can change your username, profile image and password on your profile page.
- You can edit or delete your saved themes and their images on the My themes page, and change or remove a room's wallpaper in the room's Settings tab (the room's creator only).
- You can delete your account at any time on your profile page. Your information is then deleted immediately, as described in section 2.
- To access, correct or delete any other personal information, contact us below.

## 6. Cookies
| Cookie | Purpose | Kept for |
|---|---|---|
| norabox_session | Keeps you logged in | 30 days |
| norabox_locale | Your chosen language | 1 year |
| norabox_motion | Set if you turn off room background animation | 1 year |
| norabox_plain | Set if you switch to the white & black look | 24 hours |
| norabox_pending | While a new account waits for its email to be confirmed, so the confirmation email can be sent again | Up to 1 day |
| norabox_reset | Set when you open a password-reset link, until you choose the new password | Up to 1 hour |
| norabox_verify_later | Set if you press "Later" on the email-verification banner | Until you close the browser |

You can delete or block cookies in your browser settings. If you block the login cookie, you won't be able to log in.

## 7. Children Under 14
Children under 14 may not sign up as members.

## 8. Privacy Contact
- Person in charge: Imgyeong Lee
- Email: [imgyeonglee@gmail.com](mailto:imgyeonglee@gmail.com)

## 9. Changes to This Policy
Changes to this policy are announced on the Service at least 7 days before they take effect.

This policy takes effect on December 24, 2026 (KST).
`,
};
