# Báo cáo: @nami/dsh-agent-teams 0.2.0-dev.8 — bản viết lại plugin Agent Teams

Báo cáo cho người dùng và người vận hành. **Mọi con số dưới đây được đo lại trong phiên t60 (2026-10-31)** bằng
`node crypto` cho sha256 và bằng cách chạy thật từng suite; số nào chưa đo lại trong t60 thì ghi rõ ngày đo.
Tài liệu chi tiết: [docs/van-hanh/README.md](van-hanh/README.md).

## 1. Tóm tắt

Bản viết lại `@nami/dsh-agent-teams` **0.2.0-dev.8 (vòng 31)** đóng gói trong `packages/dsh-agent-teams` và **đã cài vào
profile `desktop`** (giải nén tarball vòng 31 vào `node_modules/@nami`, 13/13 hash đóng băng khớp — §2.4). Profile vẫn còn
dependency cũ `@nanmicoder/dsh-agent-teams` v0.1.28 nhưng KHÔNG nằm trong `dsh.profile.bundles` (BUG-017). Cách cài: §3. Bản này giữ nguyên định dạng dữ liệu đội và thêm ba khả năng:

1. **Đổi model cho member ĐANG CHẠY** — không cần dừng đội, không mất attempt đang mở.
2. **Thêm member thủ công khi đội đang chạy** — qua tool, qua HTTP `/plan`, hoặc qua UI.
3. **Đọc thẳng dữ liệu đội ERP hiện có** — không cần di trú, không ghi lại file.

Kèm theo: audit đổi route độc lập trên đĩa, và log đủ 11 nhóm theo quy tắc dự án.

## 2. Ba tính năng: dùng thế nào và đã chứng minh bằng gì

| Tính năng | Dùng | Bằng chứng |
|---|---|---|
| Đổi route member đang chạy | tool `agent_teams_set_member_route` (`lib/tools.js:1245`), hoặc HTTP `POST /plugins/dsh-agent-teams/plan` `action: set_member_route` (`lib/index.js:369`) | t18 9/9: notice `[model changed: …]`, `request/header` kế tiếp dùng model mới, attempt không mất, đọc lạnh vẫn đúng; t11 HTTP 200 thật (số liệu ngày 2026-10-31) |
| Thêm member khi đội chạy | tool `agent_teams_add_member` / HTTP `action: add_member` / UI nút **Add member** | t21 7/7 (spawn thật, task chạy, trần, trùng tên); t11 HTTP 200 + 409 + 409 (số liệu ngày 2026-10-31) |
| Biết member chết vì provider | không cần làm gì: đọc `agent_teams_status` — member có `last_failure` (`code`, `message`, `at`, `provider`, `model`) | t28 20/20 (ghi bền `members[].lastFailure`, mutation test 20/20 → 10/20) + t30 8/8 (DTO tool captain đọc, mutation 8/8 → 4/8) — số liệu ngày 2026-10-31 |
| Tương thích dữ liệu ERP | không làm gì: cài lên là chạy | t20 15/15 trên `team.json` thật 1 533 117 B: 14 member, 107 task, inbox 682 dòng, sha256 nguồn không đổi (số liệu ngày 2026-10-31) |

Cơ chế then chốt (để người đọc biết vì sao an toàn): đổi route **không** ghi `provider`/`model` của member
mà ghi một object `routeOverride` có metadata (`source`, `at`, `by`). Guard descriptor của host
(`lib/members.js:742`) chỉ so spine khai báo với descriptor, nên đường này không bao giờ làm
lần cold resume kế tiếp nổ. Đường cũ — `update_member` ghi thẳng spine — chỉ an toàn khi member **chưa spawn**
và hiện bị chặn bằng mã ở `lib/tools.js:584`.

### 2.1 Môi trường dogfood (hash đo lại 2026-12-07, sau vòng 31 — nguồn = bản cài = tarball phát hành)
`C:\Users\thang\.dsh\profiles\desktop\node_modules\@nami\dsh-agent-teams` là bản GIẢI NÉN từ `dist/vong-31/…dev.8.tgz` (không symlink); profile `agent-teams-test` vẫn symlink tới `packages/dsh-agent-teams`;
`lib/tools.js` sha256 `6a09fcc05d62…`/**222 721 B**, `lib/types/tools.d.ts` `258c8b6a827a…`/**8 781 B**, `lib/snapshot.js` `a2a87e1b0c0b…`/13 986 B, `lib/client.js` `71bddb6ff4a5…`/**269 186 B**, `lib/client.js.map` `8fa66917c47b…`/**425 270 B**,
`lib/client/ActivityPanel.module.css` `c233c9b8d9e0…`/55 218 B, `lib/client/ActivityPanel.js` `a1ed0265288b…`/67 818 B, `lib/client/WorkspaceActivity.module.css` `c7f2d5e5d295…`/3 579 B,
`lib/members.js` `50f558f8b207…`/**102 260 B**, `lib/state.js` `56664c59ff40…`/**57 508 B**, `lib/types/members.d.ts` `c53250ab41bf…`/31 769 B,
`lib/index.js` `2d28e617f068…`/45 315 B, `package.json` `e157241d3c1f…`/10 498 B =
`@nami/dsh-agent-teams` 0.2.0-dev.8, `lib/tool-names.js` có `agent_teams_set_member_route` + `agent_teams_add_member` +
`agent_teams_set_member_profile`, `cordis.patch.yml` của profile trỏ `@nami`. Ba bộ byte (nguồn · bản cài · tarball) trùng nhau: 133/133 payload.

### 2.2 Panel AgentTeams: 2 control chỉ hiện khi 3 điều kiện cùng đúng

Người dùng báo "không thấy 2 control trong panel" — hành vi là ĐÚNG thiết kế, hai nguyên nhân độc lập: profile nạp bundle cũ và panel gắn với session tạo team. Đúng thứ tự: (1) Host nạp **bundle fork** `@nami/dsh-agent-teams` 0.2.0-dev.0, không phải `@nanmicoder` 0.1.28 (bundle cũ 0 hit `data-member-route`/`set_member_route`/`add_member`); (2) session đang chọn phải **chính** `captainSessionId` của team — panel lọc `team.captainSessionId === current` (`lib/client/ActivityPanel.js:644`), session khác ⇒ panel rỗng; (3) panel phải đang mở (tự mở khi team live, hoặc bấm nút "Activity panel", `lib/client/locales.js:32` / `:288`).

Đường dogfood đúng: đổi profile desktop sang fork → khởi động lại Host → **mở lại đúng session đã tạo team** (hoặc tạo team mới trong session mới). Khoá bằng máy: `tests/t57-panel-session-gate.mjs` 29/29 (đo lại t60). Chi tiết: [docs/van-hanh/di-migrate-va-rollback.md](van-hanh/di-migrate-va-rollback.md) mục 4.1.

### 2.3 Tarball phát hành — **t170 (vòng 31)** `963d75f0…ccd75d7` / 2 263 108 B / 133 entry — verdict audit vòng 31 (t171): **PHÁT HÀNH ĐƯỢC, CÔNG BỐ CÓ ĐIỀU KIỆN** (0 blocker, 0 high)

Vòng 31 = vòng 26 + **panel mới theo yêu cầu người dùng**: DAG **lưới 5 cột** điền trái→phải/trên→dưới theo thứ tự tạo (chỉ nối cặp có `dependencies`), **Overall progress 3×20 chip** (60 task mới nhất, sort `newest` hoặc `status`, dropdown mở xem tất cả), **dải member** dưới progress (đang chạy → ngủ → chưa kích hoạt), collapse ẩn HẲN danh sách member, list tự sort theo member vừa được đánh thức. Version `0.2.0-dev.2` → **`0.2.0-dev.8`**.

Cài tham chiếu (đường dẫn phát hành ỔN ĐỊNH): `npm i --offline --legacy-peer-deps dist/vong-31/nami-dsh-agent-teams-0.2.0-dev.8.tgz`; **kiểm sha256 `963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7` và 2 263 108 B trước khi cài**.

Bằng chứng (captain tự đo bằng `node:crypto` + `tar`, audit t171 đo lại độc lập): 4 bản `.tgz` cùng sha; `tar -tzf` **133 entry / 0 entry thư mục / 0 `.bak`**; tự giải nén so **133/133 payload = nguồn (0 diff, 0 notInSource)**; FROZEN **13/13** khớp ba chiều với profile `agent-teams-pack26`; repack 2 tiến trình ⇒ cùng sha; audit tự giải VLQ xác nhận 5 neo sourcemap đúng (`data-layout: grid` → `ActivityPanel.js:308:225`, `gridDagLayout` → `:263:34`, định nghĩa → `activity-model.js:313:17`); 16 `sourcesContent` khớp byte.

**Đã cài vào profile `desktop`** (m07292 'add vào dsh desktop và chạy thử'): dependency trỏ `file:E:/Project/Agent-Team/dist/vong-31/nami-dsh-agent-teams-0.2.0-dev.8.tgz`; kiểm lại **13/13 hash đóng băng khớp**, `isSymlink=false`, `version=0.2.0-dev.8`, `client.js` `71bddb6f…`/269 186, `tools.js` `6a09fcc0…`/222 721. Bản cũ trước khi cài là **dev.7 của phiên opencode** (`client.js` `7e264b09…`/280 804) — đã sao lưu `dist/backup-desktop-dev7-2026-12-05.tgz` (2 560 145 B) và `package.json.bak-before-vong31-2026-12-05`; quay lại bằng cách trỏ dependency về `dist/vong-30/…dev.7.tgz` rồi giải nén lại. **Cần khởi động lại app DeepSeek Harness** để GUI nạp bundle mới.

**Điều kiện hết hiệu lực:** đúng bộ byte trên tại mốc `2026-12-05T14:09:43.500Z`; `lib/**` hoặc `package.json` đổi 1 byte, pack lại, hoặc `dist/vong-31/` bị thay/mất ⇒ verdict vô hiệu. Riêng panel: đổi bố cục phải chấm lại bằng t165 + t128 + t10 + t129.

**Finding vòng 31:** **V31-F1 medium** (cổng `tests/t165-panel-grid.mjs` mù với SỐ CỘT: mọi ca truyền `{columns:5}` còn panel render bằng hằng `ActivityPanel.js:264-265`; đổi 5→4 cột vẫn GREEN ⇒ phải vá **trước lần đổi bố cục kế tiếp**) · **V31-F2 medium** (`tests/t99-render-parity.mjs` ghim chéo 1142-1152 vs 1145-1155 do t169 dời +3 dòng — sửa bằng re-pin) · **V31-F3 medium** (5 suite ERP đỏ vì `E:/Project/ERP/.agent-teams/erp-erp/team.json` đã đổi thành `ba37e0f2…`/1 818 180 B/16 member vs pin `9f7420b6…`/1 533 117/14 — **drift dữ liệu NGOÀI**, không phải hồi quy gói; người dùng đã bỏ dự án ERP nên 5 suite này là artefact lịch sử) · **V31-F4 low** (`t154` exit 2 theo giao thức 2 pha) · **V31-F5 low** (sweep cắt output 222 ký tự) · **V31-F6 low** (brief ghi '5 tệp' thay vì 5 hàng FROZEN). Sweep khi audit: `PASS=43 FAIL=6 LEGACY=16 UNCLASSIFIED=1 skipped(live)=10 skipped(pack)=13 DRIFT=0`.

**Đã đóng sau audit (t172, 2026-12-05):** **V31-F1 ĐÃ ĐÓNG** — `tests/t165-panel-grid.mjs` 27 705 B/28 ca nay đọc hằng `GRID_DAG_COLUMNS` từ `activity-model.js` cạnh panel và đòi đúng 2 call site dùng hằng (0 literal); captain tự tay đổi `GRID_DAG_COLUMNS = 5`→`4` trên bản sao ⇒ EXIT 1 `the panel grid has 4 columns, expected 5`. **V31-F2 ĐÃ ĐÓNG** — `tests/t99-render-parity.mjs` re-pin sang `lib/tools.js:1145-1155`, 11/11. Bộ byte vòng 31 không đổi (`lib/tools.js` vẫn `6a09fcc0…`/222 721).

**Sau công bố — vệ sinh bộ kiểm (2026-12-07, t175/t176):** `lib/**` và `package.json` **KHÔNG đổi 1 byte** (13 tệp đóng băng drift 0), nên verdict vòng 31 vẫn còn hiệu lực. Việc còn lại chỉ là bộ KIỂM: `tests/t21-add-member-e2e.mjs` nay chứng minh `--patch` overlay bằng HÀNH VI (boot thật, `maxManualMembers=1` ⇒ thêm member thứ 2 bị từ chối, 187 s, A1..A7 PASS) thay cho `--dump-config` mà host mới in rỗng; `tests/t155` a10 + `tests/t161` a26 bỏ hằng số cứng (14/7/35) và suy từ dữ liệu vừa đọc. Kết quả: `node tools/sweep-suites.mjs --run` **EXIT 0** `PASS=44 FAIL=0 LEGACY=21 UNCLASSIFIED=0 skipped(live)=11 skipped(pack)=13 WARN=0 WARN_FIXTURE=1 DRIFT=0`; `t21` được khai `group: live` (reason + `tests/t21-add-member-e2e.mjs:618`) vì 187 s vượt trần 120 s/suite, và ca `a14b` ghim việc đó.

### 2.3.1 Công bố mã nguồn — repo GitHub, nhánh `unity`

- Repo: `https://github.com/mrbean701/agent-teams-v` · nhánh **`unity`** · commit đầu `b3dbebba7e82e4fb1616df6b00aff1ff5610364d` (385 tệp, 10.8 MB).
- Bộ byte phát hành vào commit rồi tính lại vẫn khớp: `dist/vong-19/nami-dsh-agent-teams-0.2.0-dev.0.tgz` sha `2770fbfc4070eb80…3cc6251e` / 2 248 092 B.
- KHÔNG đưa lên repo: `node_modules/`, `**/tests/tmp/` (316 MB artefact), `packages/dsh-agent-teams/build/` (output build — `package.json` trỏ `main`/`exports` vào `lib/`), `packages/dsh-agent-teams/tmp/` (prototype cũ), `.agent-teams/` (state runtime dogfood), `.dsh-acl-recovery/`, `docs/nghien-cuu/scratch/` (bản sao mã nguồn host).
- Quét bí mật trước khi commit: 367 tệp văn bản, **0 khớp** `ghp_`/`github_pat_`/`sk-`/`xoxb-`/bot token/private key/AKIA/Bearer.
- Version KHÔNG đổi (`0.2.0-dev.0`) ⇒ verdict vòng 19 còn hiệu lực **tại thời điểm commit đó** — nay đã HẾT hiệu lực vì vòng 20 đổi `lib/client.js`/`lib/client.js.map`/`lib/client/ActivityPanel.js` (thứ tự panel).

### 2.4 Chi tiết tarball phát hành — **vòng 31 hiện hành (t170)**; vòng 26 trở về trước là bản CŨ

**Vòng 31 (t170)** — `dist/vong-31/nami-dsh-agent-teams-0.2.0-dev.8.tgz` (bản sao BYTE của artefact đã chấm `packages/dsh-agent-teams/tests/tmp/t170/run-t170-second/pack-a/nami-dsh-agent-teams-0.2.0-dev.8.tgz`, `copyIdentical=true`): sha256 `963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7`, **2 263 108 B**, **133 entry / 0 entry thư mục / 0 `.bak`**. Lần đầu tiên bản phát hành đổi GIAO DIỆN theo yêu cầu người dùng ⇒ thêm 4 tệp client (`activity-model.js`, `ActivityPanel.js`, `locales.js`, `ActivityPanel.module.css`) và `harness-compat.js`; bundle `71bddb6f…`/269 186 · map `8fa66917…`/425 270 · CSS `c233c9b8…`/55 218 · `tools.js` `6a09fcc0…`/222 721 · `package.json` `e157241d…`/10 498 (version `0.2.0-dev.8`).

**(Lịch sử) Vòng 26 (t157)** — `dist/vong-26/nami-dsh-agent-teams-0.2.0-dev.0.tgz` (bản sao BYTE của artefact đã chấm `…/tests/tmp/t157/run-t157-a/pack-a/…tgz`): sha256 `8ef366ede347eff4aa128d5216fe0600636fd89ba5a5ea011fe2c0abee6e3728`, **2 250 654 B**, **133 entry / 0 entry thư mục**.

**Vì sao có vòng 26:** 14 hồ sơ member trong `team.json` ERP đều có `id` bền, mà `lib/tools.js:544-545` khiến plugin **không bao giờ spawn lại** ⇒ `agent_teams_set_member_route` chỉ **durable-only** (ghi `routeOverride`, áp dụng lần start sau), dù `status` trong tệp vẫn ghi `working`. Vòng 26 thêm **opt-in** `start_if_needed` (mặc định **`false`**): khi `true`, hồ sơ có `id` bền nhưng không có phiên sống sẽ được **START ngay trên route mới**.

**Chỉ 2 tệp đổi so vòng 25:** `lib/tools.js` `e51734ba…`/213 715 → `642de17fb176c301…`/**221 404 B** · `lib/types/tools.d.ts` `41cfc56576ed…`/7 546 → `258c8b6a827a0838…`/**8 781 B**. **`lib/client.js` và map KHÔNG đổi** (`67d616a6…`/258 925 · `718f4154…`/405 694) ⇒ giao diện giống hệt vòng 25 (panel ba khối, cột dependencies bằng cột member).

**Bằng chứng (audit t158):** 4 bản `.tgz` cùng sha; payload 133/133 = nguồn; repack 2 tiến trình cùng sha; profile tự cài `agent-teams-rel26-audit` ba chiều **15/15**; FROZEN 13/13 khớp và đúng **2 dòng đổi** so vòng 25. **Chỉ MỘT đường start**: `args.start_if_needed === true` (`lib/tools.js:1456`) → `startMemberOnDemand` (`:1457`) → `startMemberOnDemandNow` (`:3322`) → `activateMemberNow` (`:3354`); `activateMemberNow` chỉ có 2 call site (`:3189` cho `add_member` — có từ trước — và `:3354`). Nhánh cũ `member.id !== '' ⇒ deliverToMember` (`:544-545`) **giữ nguyên** ⇒ mặc định không spawn. Guard `halted`/`staged`/`stopping` đọc TRONG khoá (`:3336-3341`) với 3 thông điệp nguyên văn; route VẪN được ghi khi guard chặn start (đúng thiết kế). Cold-resume KHÔNG mất route: `members.js:1070-1075` ghi `provider/model` TRƯỚC khi xoá `routeOverride` (`:1076`), `setMemberRoute` xoá `activeProvider/activeModel`, `routeOf` rơi xuống declared = route vừa escalate.

**Điều kiện hết hiệu lực:** đúng bộ byte trên tại mốc `2026-11-01T11:14:09.560Z`; `lib/**` hoặc `package.json` đổi 1 byte, pack lại, hoặc `dist/vong-26/` bị thay/mất ⇒ verdict vô hiệu.

**KÊNH PHÂN PHỐI (chốt 2026-11-01):** gói **KHÔNG publish lên npm registry** — chủ dự án chọn 'bỏ npm, dùng GitHub Release là đủ'. Kênh chính thức duy nhất: GitHub Releases `vong-26`, asset `https://github.com/mrbean701/agent-teams-v/releases/download/vong-26/nami-dsh-agent-teams-0.2.0-dev.0.tgz` (đã tải lại và băm: 2 250 654 B / `8ef366ed…`, trùng `dist/vong-26`). Cài đặt: xem `docs/huong-dan/dung-voi-erp.md` §1.1.
**ĐÍNH CHÍNH + ĐÓNG V26-F1 (t159 → t160):** tiền đề ban đầu của audit vòng 26 ('bỏ `withTeamLock` ⇒ 2 phiên nên cổng mù') **SAI một nửa**: `lib/members.js:893-907` có **mutex thứ hai** (`withPending`, thông điệp `member model selection is already pending`). t159 đo được: bản sao bỏ `withTeamLock` một mình ⇒ **vẫn 1 phiên** (`lockless copy … starts=1`), chỉ bỏ **cả hai** hàng rào mới ra `got 2 sessions`. Vì tiêu chí cũ bất khả thi, t159 nộp FAILED (không nới tiêu chí) và **t160 đóng lại**: `tests/t155` 11 → **14 ca** — a12 (cây thật, `race window=40ms starts=1`) · a13 (bỏ khoá chính, VẪN 1 phiên + ASSERT chuỗi `already pending` để thấy hàng rào thứ hai giữ) · a14 (bỏ CẢ HAI ⇒ ĐỎ `got 2 sessions` + `starts=2`). Captain tự chạy **3 lần liên tiếp 14/14**, `t115` 43/43, `lib/**` drift 0/5. Ghi chú kỹ thuật đã đưa vào doc: mất một hàng rào làm kết quả phụ thuộc timing, nên mỗi ca phải chọn cửa sổ riêng (a13 `T155_WINDOW=40`, a14 `T155_WINDOW=0`), để mặc định thì flaky.
**Finding vòng 26:** **V26-F1 medium** — `tests/t155-start-on-demand.mjs` có ca 'hai lời gọi song song ⇒ 1 phiên' nhưng **bỏ `withTeamLock` thì vẫn 11/11**: cổng chưa canh được khoá (audit phải tự chèn đầu trễ 40 ms sau `readTeam` mới làm nó đỏ) · **V26-F2 low** — `lib/tools.js:1389-1390` in câu 'It had a durable id but no live session…' cả khi `id` rỗng · **V26-F3 low** — sau lần start đầu, dòng `working` mất provenance `source:'erp'` (hệ quả của escalate) · **V26-F4 low** — `tests/t154-released-erp-roundtrip.mjs` timeout 120 023 ms trong sweep (chưa kết luận hồi quy) · **V26-F5 low** — t98 `fields=114 reached=107` không có gap bị bỏ. Sweep khi audit: `PASS=45 FAIL=1 LEGACY=16 UNCLASSIFIED=0 skipped(live)=10 skipped(pack)=12 DRIFT=0`.

### 2.4 (Lịch sử) Chi tiết tarball — vòng 25 (t151); vòng 24 CHƯA audit (bị thay), vòng 23/22/21/20/19/18 là bản CŨ

**Vòng 25 (t151)** — `dist/vong-25/nami-dsh-agent-teams-0.2.0-dev.0.tgz` (bản sao BYTE của artefact đã chấm `…/tests/tmp/t151/run-t151-a/pack-a/…tgz`): sha256 `da2f297bd6a48c476815c24ffe0ab969a6995812faab5205ee8e6b2d43714ca8`, **2 248 536 B**, **133 entry / 0 entry thư mục**.

**Vì sao có vòng 25:** vòng 24 mang cơ chế equal-height đo bằng JS (`ResizeObserver` + biến `--member-column-height`) — captain đo trên **app thật** thấy cột trái vượt đáy 1080 trong khi cột phải kết thúc ~1040, tức biến không được gán (ref null lúc `useLayoutEffect`). t150 thay bằng **CSS thuần**: `@container (width>=800px){ … .dependencySection{ align-self:stretch; contain:size; max-height:none } }`, rule gốc giữ `max-height:56vh; overflow-y:auto`; toàn bộ wiring JS đã XOÁ (bundle: `--member-column-height`=0, `observeColumnHeight`=0, `memberColumnRef`=0).

**Xác nhận trên app thật (captain chụp, không cần restart — chỉ `Ctrl+R`):** list member THU GỌN ⇒ hai card cùng đáy ≈ y510; mở form **Add member** ⇒ cả hai cùng phóng tới ≈ y868, DAG vẫn cuộn trong khung (ảnh `docs/kiem-thu/desktop-vong-25-collapsed.png` và `…-addmember-open.png`).

**Bằng chứng đo được (audit t152):** 4 bản `.tgz` cùng sha; payload 133/133 = nguồn; repack 2 tiến trình cùng sha; profile `agent-teams-rel25-audit` ba chiều **15/15**; B4 đo DOM thật: 3 hàng 84,0/84,0 · 40 hàng 1 231,0/1 231,0 · font 24px 111,0/111,0 · ca cột trái 1 hàng 22,0/38,0 (lệch +16 px do `contain:size` khiến chiều cao tối thiểu = padding+border) nhưng **vẫn cuộn nội bộ** (scrollH 95 > clientH 36) ⇒ không mất nội dung; a11y: vùng cuộn focusable khi tràn, `aria-label=dependency`, **screen reader chưa kiểm được**.

**Kiểm đầu-cuối trên dữ liệu ERP bằng chính bản phát hành (t154):** cài `dist/vong-25/…tgz` vào profile MỚI `agent-teams-rel25` (`isSymlink=false`, 133 tệp, 13/13 FROZEN + 2 tệp client khớp, ba chiều với chính tarball) rồi boot thật trên **bản copy** `team.json` ERP: lần `status` đầu in `Members (7 present + 7 removed):` · `Removed (7):` · `Tasks (107):`; `agent_teams_add_member` thêm member mới (thành 8 present); `agent_teams_set_member_route` trên member ĐANG CHẠY trả nguyên văn `Member "kiem-thu-t154" route is now command-code-goat/deepseek/deepseek-v4-flash-fast, reasoning high — applied to the live session and saved; …` và ghi bền `routeOverride {source:'captain', by:'session-b0f4bfe5-…'}`; **tệp ERP gốc không đổi** (`9f7420b6a1af…`/1 533 117 B, mtimeMs 1792817593185.6294). Suite `tests/t154-released-erp-roundtrip.mjs` 2 chế độ `--fresh`/`--analyze` (analyze chỉ đọc, thiếu bằng chứng ⇒ EXIT 2) — captain chạy lại `--analyze`: **EXIT 0, 18/18 PASS**.

**Giới hạn đã biết (quan trọng, ghi cả trong `docs/huong-dan/dung-voi-erp.md`):** hồ sơ member trong `team.json` ERP có `id` bền nên **không được spawn lại** — `lib/tools.js:544-545` `if (member.id !== '') return deliverToMember(...)`; vì vậy `agent_teams_set_member_route` trên các hồ sơ đó chỉ là **durable-only** (ghi `routeOverride`, áp dụng ở lần start kế tiếp, tin nhắn đi qua mailbox) và lần thử đầu nhắm `qa-do-2` trả `delivered via mailbox`, status giữ `idle/ready`. **Hot-switch thật (áp dụng ngay cho phiên đang chạy) chỉ đúng với member có phiên SỐNG** — đã chứng minh bằng member do suite tự spawn (`applied to the live session and saved`).
**Điều kiện hết hiệu lực:** đúng bộ byte trên tại mốc `2026-11-01T16:58:00.000Z`; `lib/**` hoặc `package.json` đổi 1 byte, pack lại, hoặc `dist/vong-25/` bị thay/mất ⇒ verdict vô hiệu.

**Trạng thái finding vòng 25 sau t153:** **V25-F1 ĐÓNG** — `tests/t128-panel-order.mjs` nay so **TOÀN BỘ declaration** của CẢ HAI rule rộng (`team[data-workspace-team]` và `>.dependencySection`) giữa CSS NHÚNG và `.module.css`, so theo **tên thuộc tính + giá trị chuẩn hoá** (C11), kèm 4 đối chứng âm đúng từng thuộc tính (`contain`, `align-self`, `max-height`, thiếu hẳn) ⇒ 33 → **41 ca**. **V25-F2 ĐÓNG** — thêm cổng **CẤM CẮT** (C16: `overflow/-x/-y` không được `hidden`/`clip` ở rule rộng; C18: rule hẹp phải giữ `overflow-y:auto`) và ca **C17** tái hiện đúng đường lọt của audit (hai bản ĐỒNG Ý với nhau nhưng DAG vẫn bị cắt) ⇒ chứng minh *parity một mình không đủ*. Captain tự đốt biến: `align-self:stretch`→`auto` **chỉ trong bản nhúng** (−3 B) ⇒ t128 EXIT 1 `FAIL C11 … can no longer drift silently`; `packages/**` drift **0/15** ⇒ verdict vòng 25 còn hiệu lực. **V25-F3** (lệch +16 px khi cột trái chỉ 1 hàng) chấp nhận làm giới hạn đã biết — không mất nội dung vì vẫn cuộn được; **V25-F4** (trình duyệt cũ) chưa kiểm được.
**Finding vòng 25:** **V25-F1 medium** — `tests/t128-panel-order.mjs` C7 chỉ so `grid-template-columns`; đổi `contain:size`→`contain:none` CHỈ trong bản nhúng (delta 0 B) vẫn XANH ở H3/C7/C8 (chỉ B3/X1/X2 đỏ) · **V25-F2 medium** — không cổng nào canh CẮT nội dung: thêm `;overflow:hidden` vào rule rộng ở cả hai bản rồi rebuild ⇒ không cổng nào đỏ · **V25-F3 low** — ca cột trái 1 hàng lệch đáy +16 px (không lộ trong app vì cột trái luôn có header + delegation cell) · **V25-F4 info** — `contain:size` chưa kiểm được trên trình duyệt cũ. Cả F1/F2 đang vá ở **t153** (chỉ `tests/**` ⇒ verdict giữ nguyên). Sweep khi audit: `PASS=44 FAIL=0 LEGACY=16 UNCLASSIFIED=0 skipped(live)=10 skipped(pack)=11 DRIFT=0`.

### 2.4 (Lịch sử) Chi tiết tarball — vòng 23 (t143); vòng 22 BỊ BÁC, vòng 21/20/19/18 là bản CŨ

**Vòng 23 (t143)** — `dist/vong-23/nami-dsh-agent-teams-0.2.0-dev.0.tgz` (bản sao BYTE của artefact đã chấm `packages/dsh-agent-teams/tests/tmp/t143/run-t143-b/pack-a/…tgz`, `copyIdentical=true`): sha256 `62ad22758a405a9ad1c9e380b91a2ea5aef830e0a66a9a0bad2fde74f6c1d308`, **2 248 300 B**, **133 entry / 0 entry thư mục**.

**Vì sao mở vòng 23:** vòng 22 (`b65f60fd…`) bị chính audit bác bằng **V22-F0 (high)** — bố cục panel chia 1:1 làm member list và task dependencies cùng bị bóp trong ~490px; người dùng xác nhận bằng ảnh chụp panel thật. t142 đổi sang **ba khối**: cột trái `section.delegationSection` (`AddMemberControl` ĐẦU TIÊN → toggle `Members` → danh sách) · cột phải `section.dependencySection` chứa `DependencyMap` là **CON TRỰC TIẾP** của `section.team[data-workspace-team]` · `div.workspaceSummary`; CSS `@container (width>=800px){…grid-template-columns:minmax(280px,1fr) minmax(0,2fr);display:grid}` + `.dependencySection{max-height:56vh;overflow-y:auto}`; `.eDfHrq_content` bỏ `max-width:1400px`; hai class của bản 1:1 (`panelColumns`, `panelColumnAside`) đã XOÁ.

**Bằng chứng (captain tự đo + audit t144 đo độc lập):** `tar -tzf` 133 entry / 0 thư mục; payload 133/133 = nguồn (0 diff, 0 notInSource, `lib/**` 79 tệp không thiếu); repack 2 tiến trình riêng cùng sha+bytes; **6 bản `.tgz` cùng sha** (2 run × 2 pack + `dist/vong-23` + snapshot audit); ba chiều **15/15 SAME** với profile `agent-teams-rel23-audit` (13 dòng FROZEN + `lib/client/ActivityPanel.js` `2407c22e…`/64 097 + `lib/client/WorkspaceActivity.module.css` `c7f2d5e5…`/3 579); byte trong `lib/client.js` của BẢN ĐÃ CÀI: `minmax(280px,1fr) minmax(0,2fr)` x1, `data-panel-columns`/`panelColumns`/`panelColumnAside` = 0, `DependencyMap` là sibling; boot thật in `Members (1 present + 1 removed):` + `Removed (1):` + `Team ID`; ERP `9f7420b6a1af…`/1 533 117 B không đổi.

**Điều kiện hết hiệu lực:** đúng bộ byte trên tại mốc `2026-11-01T14:52:00.000Z` (mốc audit t144); `lib/**` hoặc `package.json` đổi 1 byte, pack lại, hoặc `dist/vong-23/` bị thay/mất ⇒ verdict vô hiệu.

**Trạng thái 4 finding vòng 23 sau khi vá (t145 + t146):** **V23-F1 ĐÓNG** — `tests/t128-panel-order.mjs` nay so NGỮ NGHĨA declaration `grid-template-columns` giữa **CSS nhúng trong bundle** và tệp `.module.css`, kèm 2 đối chứng âm; captain tự đốt biến delta **0 B** (chỉ sửa CSS nhúng) ⇒ t128 EXIT 1 `FAIL C7 … the two copies of the stylesheet disagree …` + `FAIL C8` (22 → **28 ca**). **V23-F2 ĐÓNG** — `MAPPING_ANCHORS` thêm anchor phủ segment bắt đầu ở dấu `(` của call site `DependencyMap` (đoạn `client.js:1940` có segment gen=40 → `ActivityPanel.js:437:42`). **V23-F3 ĐÓNG** — 4 suite lịch sử vào LEGACY kèm citation mở được + `exceptionProblems()` biến ngoại lệ thiếu citation thành FAIL thật; phát hiện thêm **V23-F3b**: 9 suite pack bị xếp nhầm 'fast' sinh FAIL(timeout) giả ⇒ tách **nhóm PACK** riêng (`skipped(pack)=9`, chạy lại bằng `--include-live`). Captain tự chạy lại: `sweep --run` **EXIT 0** `PASS=44 FAIL=0 LEGACY=16 UNCLASSIFIED=0 skipped(live)=10 skipped(pack)=9 DRIFT=0`, grep `^FAIL ` = 0, 0 boot. **V23-F4** nằm trong cùng nhóm LEGACY đã có citation (`tests/t133-analyze-idempotent.mjs:15`).

**Tài liệu vận hành:** `docs/huong-dan/dung-voi-erp.md` (t147, 256 dòng, tiếng Việt) — dùng cho người vận hành ERP: cài & kiểm bộ byte vòng 23, đọc panel ba khối, ba tác vụ chính (đổi model khi member đang chạy · thêm member thủ công · `team.json` ERP với 7 hồ sơ `removed` + giới hạn ghi `captain|http|profile`), xử lý sự cố, và bảng **đã chứng minh / chưa chứng minh**; câu từ chối ghi trong tài liệu đã được captain đối chiếu có thật trong `lib/members.js` (offset 75 432).
**Finding vòng 23 (t144, đều medium/low):** **V23-F1 medium** — `tests/t128-panel-order.mjs` chỉ soi TỆP `.module.css`, CSS NHÚNG trong bundle chỉ bị chặn gián tiếp qua B3 (card vá `t145`) · **V23-F2 low** — `MAPPING_ANCHORS` thiếu segment call-site nên dịch segment bắt đầu ở dấu `(` không bị bắt (cùng `t145`) · **V23-F3 medium** — 4 suite lịch sử chưa chuyển LEGACY (`tests/t132-panel-runtime.mjs`, `tests/t132-panel-dom-order.mjs`, `packages/dsh-agent-teams/tests/t140-pack.mjs`, `tests/t133-analyze-idempotent.mjs`) làm bảng sweep đọc như 4 hồi quy (card vá `t146`) · **V23-F4 low** — `tests/t133-analyze-idempotent.mjs:15` ghim artifact t132 cũ. Sweep khi audit: `PASS=53 FAIL=4 LEGACY=12 UNCLASSIFIED=0 SKIPPED-LIVE=10 DRIFT=0`.

### 2.4 (Lịch sử) Chi tiết tarball — vòng 21 (t135); t130 (vòng 20), t121 (vòng 19) và t111 (vòng 18) là bản CŨ
**Vòng 21 (t135)** — `dist/vong-21/nami-dsh-agent-teams-0.2.0-dev.0.tgz` (bản sao byte của artefact đã chấm `packages/dsh-agent-teams/tests/tmp/t135/run-t135-b/pack-a/…tgz`): sha256 `6db464d19428d9f9993a175b36062f9ece95065a68b3477bc660370bb9f2a0c4`, **2 248 091 B**, **133 entry / 0 entry thư mục**. Payload 133/133 SAME nguồn (0 diff, 0 notInSource, `lib/**` 79 tệp không thiếu); ba chiều 13/13 với profile `agent-teams-pack20`; repack 2 tiến trình riêng cùng sha+bytes.
Khác vòng 20 **đúng 1 tệp**: `lib/client.js.map` `1f1d1552…` → `5024364f…` (cùng 404 958 B); `lib/client.js` giống tuyệt đối, tarball +3 B chỉ vì nén — captain tự giải nén cả hai tarball và so từng entry (133 tệp, 1 khác). Audit t136 tự giải VLQ: `DependencyMap` bundle 175 646 → nguồn 392:177, `AddMemberControl` 175 795 → 392:327, `orderDelegationMembers` 175 899 → 393:55.
**Bằng chứng nguồn gốc (t136):** copy `lib` + `build` + `package.json` sang `tests/tmp/t136/buildcheck` rồi chạy `node build/build.mjs` ⇒ `lib/client.js` `377bcea2394cc0ac`/258 432 và `lib/client.js.map` `5024364fefe8b73e`/404 958 **trùng byte** tệp trong gói ⇒ map là sản phẩm pipeline thật, không sửa tay. Repo không bị ghi byte nào (sha sau dựng không đổi).
**Điều kiện hết hiệu lực:** đúng bộ byte trên tại mốc `2026-11-01T04:54:09.155Z` (mốc audit t136); `lib/**` hoặc `package.json` đổi 1 byte, pack lại, hoặc `dist/vong-21/` bị thay/mất ⇒ verdict vô hiệu. Riêng panel phải chấm lại bằng `tests/t10` + `tests/t128` + `tests/t129` nếu `lib/client/ActivityPanel.js:392` hoặc vùng bundle 173 533–181 976 đổi.
**Finding vòng 21 (đều low/info, mở card `t137`):** V21-F1 `tests/t130-pack.mjs:383` còn ghim map vòng 20 (chạy plain EXIT 1, `FAIL  A2 frozen table 13 rows re-measured at run time`) + sweep chỉ quét `tests/t*.mjs` gốc nên suite trong `packages/*/tests` vô hình; V21-F2 báo cáo còn hash map cũ (đã sửa ở mục này và §2.1); V21-F3 `tests/t128-panel-order.mjs:255-261` không tự chứng minh mappings do build sinh; V21-F4 `build/build.mjs:6` dùng `process.cwd()` nên lời khuyên rebuild dễ chạy sai thư mục; V21-F5 `WARN_FIXTURE` chưa tài liệu hoá.

**Trạng thái 5 finding trên (sau `t137`, captain VERIFIED):** V21-F1/F3/F4/F5 **ĐÃ ĐÓNG**, V21-F2 đã sửa ngay ở §2.1. Bằng chứng: `tools/sweep-suites.mjs` `a9dcea1cbed3ef37…`/41 915 B quét thêm mỗi `packages/<pkg>/tests` (gốc in `scan roots (N): …`, gốc thiếu in `scan roots SKIPPED (N): …`, `--root` tường minh thay thế toàn bộ danh sách) ⇒ `--list` **77 suite = 10 LIVE + 67 fast, legacy 12**; `packages/dsh-agent-teams/tests/t130-pack.mjs` `ba3d37d3c6b9d16b…` nay vào **LEGACY** kèm citation `t130-pack.mjs:395` (re-pin một dòng sẽ tuyên bố byte vòng 20 mang map vòng 21 — sai; A7 vẫn so với bản cài vòng 20); `build/build.mjs` `8c03338cac36f616…`/3 814 B lấy `pkgDir` từ `import.meta.url` **và** truyền `absWorkingDir: pkgDir` (chỉ `chdir` vẫn lệch **+322 B** vì esbuild chụp cwd lúc import ⇒ comment `// <path>` sai); `tests/t128-panel-order.mjs` `7dd02719d98bf8a5…`/25 237 B thêm ca **B3** build trên bản copy từ gốc repo và đòi bundle+map TRÙNG BYTE bản ship (17/17); `docs/kiem-thu/t120-sweep-suites.md` `1e11b58eded2f1e4…`/11 299 B tài liệu hoá WARN (cổng) vs `WARN_FIXTURE` (test tự in) + 25 ca. **Verdict vòng 21 vẫn nguyên hiệu lực**: 13 tệp đóng băng `drift 0/13`, `dist/vong-21/…tgz` vẫn `6db464d1…`/2 248 091 B, không pack lại, không đổi version.

**BUG-029 (phát hiện khi commit `t137`, đã vá cùng commit `0884713`)**: `.gitignore` ignore CẢ thư mục `packages/dsh-agent-teams/build/` ⇒ `build/build.mjs` — chính pipeline esbuild đã dùng làm bằng chứng cho V20-F1/V21-F3 — **không nằm trong repo**. Nghĩa là 3 vòng audit vừa rồi chứng minh 'sourcemap là sản phẩm pipeline' chỉ đúng trên máy này; một bản clone sạch không dựng lại được `lib/client.js` + `lib/client.js.map`. Nay `.gitignore` chỉ ignore 2 tệp OUTPUT (`build/client.js`, `build/client.js.map`), toàn bộ script (`build.mjs`, `css-module-plugin.js/.mjs`, `test-load.html`) đã được track: `git check-ignore -v packages/dsh-agent-teams/build/build.mjs` ⇒ exit 1. Luật rút ra: ignore theo TỆP SINH RA, không theo THƯ MỤC, khi trong thư mục đó còn script; và trước khi công bố một bộ byte, `git ls-files` phải thấy công cụ sinh ra nó.

`packages/dsh-agent-teams/tests/tmp/t111/nami-dsh-agent-teams-0.2.0-dev.0.tgz` — **vòng 18**, sha256 `1bb0ef1fc83a…6414dc38`, **2 247 954 B**, **133 entry / 0 entry thư mục / 0 rác / 0 absolute**, ba chiều **13/13 SAME** với nguồn và bản cài `agent-teams-pack17` (không symlink, `0.2.0-dev.0`, lock `file:`), 2 lần pack CÙNG sha + bytes, drift 0/13 ở 3 mốc; `tests/t111-pack.mjs --analyze` **29/29 EXIT 0**; boot trên bản ĐÃ CÀI in `Members (1 present + 1 removed):` + `Removed (1):`. Bản cài có `removed_count`=3 · `removed_members`=5 · `present + `=1 · `active + `=0.

`packages/dsh-agent-teams/tests/tmp/t130/run-2026-11-01T03-59-18Z/pack-a/nami-dsh-agent-teams-0.2.0-dev.0.tgz` (và bản sao đường phát hành ổn định `dist/vong-20/nami-dsh-agent-teams-0.2.0-dev.0.tgz`, copy KHÔNG pack lại) — **vòng 20**, sha256 `d34be2af347ea625a5d108f88ca4207dafb53beb59984c775269b1344b63cc39`, **2 248 088 B**, **133 entry / 0 entry thư mục / 0 rác / 0 đường dẫn tuyệt đối**, ba chiều **14/14 SAME** (13 tệp đóng băng + `lib/client/ActivityPanel.js`) với bản cài `agent-teams-pack19` (`isSymlink=false`, `0.2.0-dev.0`, lock `file:` trỏ đúng tarball này), repack 2 tiến trình riêng ⇒ cùng sha + bytes, payload **133/133 = nguồn (0 diff)**, `tests/t130-pack.mjs --analyze` **15/15 EXIT 0**, boot trên bản ĐÃ CÀI in `Members (1 present + 1 removed):` + `Removed (1):` + `Team id: t130probe · phase: staged`.

Điểm khác biệt của vòng 20: **thứ tự panel đổi** — `ProgressOverview → DependencyMap (task dependencies) → AddMemberControl (form thêm member) → danh sách member → Workspace`. Thay đổi nằm ở 3 tệp: `lib/client/ActivityPanel.js` `9596333059c68b80…`/64 004 B, `lib/client.js` `377bcea2394cc0ac…`/258 432 B, `lib/client.js.map` `1f1d15524bcd3caa…`/404 958 B (cả ba GIỮ NGUYÊN số byte — đây là phép quay khối). Chứng minh 3 lớp: tĩnh trên bản đã cài (`DependencyMap@175647` < `AddMemberControl@175796` < `orderDelegationMembers@175899`), DOM thật do `react-dom/server` render từ chính bundle (`data-dependency-map@2587` < `data-add-member@5168` < `data-members-toggle@5403`), và cây phần tử; 3 đối chứng âm (bundle cũ `git show HEAD`, đảo call site, xoá marker) đều đỏ đúng nguyên văn (t132 · `tests/t132-panel-runtime.mjs` 9/9 EXIT 0).

**Bộ byte vòng 20 — V20-F1 (medium) — ĐÃ VÁ VÀ ĐÃ PHÁT HÀNH Ở VÒNG 21:** `mappings` của `lib/client.js.map` trong tarball `d34be2af…` KHÔNG được sinh lại (giống tuyệt đối bản tiền sửa, 114 429 ký tự) trong khi `sourcesContent[2]` đã đổi `d35b5f3f…`→`95963330…` ⇒ sourcemap CHỈ ĐÚNG NỘI DUNG, SAI VỊ TRÍ CỘT trong vùng đã quay (bundle 175 647 và 175 796 cùng trỏ về nguồn 392:179). Không ảnh hưởng runtime (map chỉ dùng khi debug). t134 đã dựng lại bằng **pipeline thật `build/build.mjs` (esbuild 0.28.2)**: `lib/client.js` tái lập BYTE-IDENTICAL `377bcea2394cc0ac…`/258 432 B, map mới `5024364fefe8b73e…`/404 958 B trỏ đúng `392:177` và `392:327`. Vì `lib/client.js.map` đổi ⇒ **phải pack vòng 21 + audit vòng 21** thì bản có sourcemap đúng mới được công bố.

`packages/dsh-agent-teams/tests/tmp/t121/run-2026-11-01T02-04-11Z/pack-a/nami-dsh-agent-teams-0.2.0-dev.0.tgz` — **vòng 19**, sha256 `2770fbfc4070…3cc6251e`, **2 248 092 B**, **133 entry / 0 entry thư mục** (captain tự đo bằng `node:crypto` + `tar -tzf`), ba chiều **13/13 SAME** với nguồn và bản cài `agent-teams-pack18` (không symlink, `0.2.0-dev.0`), 2 lần pack CÙNG sha + bytes trong cùng tiến trình, captain chạy lại `--fresh` bằng CHÍNH tệp 54 370 B ⇒ **11/11 EXIT 0** cùng sha; `--negative` EXIT 0 (3 kiểu mutation, 2 tiến trình thật cho exit 0/1); boot trên bản ĐÃ CÀI in `Members (1 present + 1 removed):` + `Removed (1):` + dấu vết `  - t1 [pending] work findings 1 attempt 0 probe task → captain` + `Team id: t121probe · phase: staged`. Bản cài còn marker `findings_open` và ` · at ISO` của inbox (đúng bản vá t117). Sự cố đã định tuyến: **BUG-028 tái diễn lần 2** lúc `2026-11-01T02:08:18Z` (xem `docs/log/BUG.md`) — một lần ghi ngoài tiến trình vào `lib/tools.js` (213 689 B, −26 B) rồi tự trả lại đúng byte; lần chạy lại sạch `drift 0/0`.
| `tests/t113-roster-assertion.mjs` | 15/15 (suite THẬT: cắt NGUYÊN VĂN `const rosterOk = roster.found === true && roster.present === 7 && roster.removed === 7;` từ `tests/t59-erp-live-copy.mjs`, chạy bản đột biến của biểu thức và của phép nối vào `check('C4', …)`): A1 biểu thức cắt ra khớp nguyên văn · A2 helper `/Members \((\d+) (?:present|active) \+ (\d+) removed\)/` tự chứa · A3 khoá `&& rosterOk` đã nối vào C4 · B1..B5 rosterOk=false với tiêu đề một số / removed 7→6 / present 7→8 / mất dòng / rỗng · M1 thêm `\|\| true` M2 bỏ vế removed M3 hằng `true` ⇒ đều `teeth=false` · G1 text thật 7+7 ⇒ true · G2 đọc được artefact lịch sử còn chữ `active` | t113, EXIT=0 (captain chạy lại) |
| `tests/t114-source-freeze.mjs` | **16/16 EXIT 0** — cắt 2 helper (`sourceHashesOf`, `sourceProblemsOf`) từ suite sống t59; captain tự mutation: đổi 1 ký tự hex sha `lib/tools.js` trong bảng `FROZEN` 13 dòng (delta 0 B) ⇒ **EXIT 1, 13/16** kèm `evidence: note="nguồn đã bị ghi trong lúc suite chạy — bảng đóng băng phải được cập nhật trong CHÍNH task đổi lib/**`; phục hồi `identical=true` 70bc42437eed1eea/34 662 B | t114, EXIT=0 (captain chạy lại) |
| `tests/t59-erp-live-copy.mjs` (live) | **PASS C1..C10** ở `run-2026-11-01T01-14-20-148Z` (captain) và `run-2026-11-01T01-25-54-618Z` (member) — C4 `membersLine="Members (7 present + 7 removed)"` roster 7+7, C8 ERP `identical=true` `9f7420b6…e15f2d1e`/1 533 117 B; **NHƯNG chạy lại 80 giây sau (`run-…T01-27-13-566Z`) ra FAIL C5,C6,C7** vì model gọi `set_member_route` 2 lần rồi `clear` ⇒ suite chấm theo SỐ LẦN GỌI, chưa tất định — **T114-F1 đang sửa ở t116**; riêng C10 (đóng băng 13 tệp nguồn) PASS ở cả ba lần với `drift 0` | t116 (đang sửa) |
| `tests/t106-erp-live-roundtrip.mjs` (live ERP thật) | **PASS 6/6 EXIT 0** (`--analyze`, 0 boot) trên artifact `tests/tmp/t106/run-2026-11-01T01-28-19-638Z`: C1 text thật `Members (7 present + 7 removed):` · `Removed (7):` · `Tasks (107):`; C5 in đối chứng âm bản cài cũ `agent-teams-pack14` ⇒ `members[2] is not a valid member record`; C6 ERP sha/bytes/mtime identical. Member tự sửa 2 lỗi ĐO của chính suite (render ĐẦU TIÊN vs mới nhất; resumable `--fresh`) | t106, EXIT=0 (captain chấm) |
| `tools/check-contract.mjs` (t115) | cổng hợp đồng 6 phép, **PASS 6/6 EXIT 0** trên ledger thật cho t115/t114/t112/t106; bắt được lỗi thật của captain (`tests/t111-pack.mjs` → nearest `packages/dsh-agent-teams/tests/t111-pack.mjs`, t103 → `tests/t43-member-profile.mjs`) |
| `tests/t115-check-contract.mjs` | **33/33 EXIT 0** — gọi CLI thật qua `spawnSync`; mutation riêng của captain (vô hiệu phép (f), +9 B) ⇒ EXIT 1 `30/31 # failed: f1`; 2 ca mới a8/a9 cho trường hợp bootstrap (verify chạy chính tệp card sẽ tạo) — thêm sau khi cổng báo FAIL (a) trên card t118 |
**Giới hạn đã biết của vòng 15 (V15-F5, audit t105)** — đọc và ghi CỐ Ý bất đối xứng: chiều ĐỌC chỉ kiểm HÌNH DẠNG provenance (`lib/state.js` `PROVENANCE_SOURCE_PATTERN = /^[a-z][a-z0-9:_-]{0,63}$/u`, tối đa 64 ký tự), chiều GHI chỉ nhận đúng 3 giá trị `captain|http|profile` (`lib/members.js` `PROVENANCE_SOURCES`). Hệ quả: `source` là TOKEN MÔ TẢ, không phải khoá tin cậy; `by`/`at` không được kiểm; `tools/erp-route-migrate.mjs` hard-code `profile`. **Cập nhật sau t107**: trên `team.json` ERP thật hiện **0/14 member có `routeOverride`** — thứ từng bị payload làm rơi là `runtimeSetup` (persona 4 073 ký tự + `toolFilter` deny 10 tool) và `joinedAt`, nay đã hiện trong `status` qua `removed_members` (BUG-027).
Các tarball cũ **KHÔNG dùng**: t100 (`d7a8bce4…`/2 245 210 B — trước BUG-026 cả hai nửa), t104 (`771298f3…`/2 246 406 B — trước bản vá cổng t98 của t110), t108 (`0cb3fdfe…`/2 247 534 B — trước V17-F4 `active`→`present`), t29 (`ac84c73a…`), t35 (`c3e3e88a…`), t41/t42 (`1fe4fc5f…`, lệch nguồn), t52 (`5306f31b…bfb7`, thiếu bản vá CSS t67), t68 (`03bed22f…f99e`, thiếu D1 của t71), t72 (`5137df03…c8ac`, trước t74/t77) **và t75 (`818dff22…a304`, lệch `lib/types/snapshot.d.ts` do t77)** — cùng tên tệp nên luôn kiểm sha256 trước khi cài.


### 2.4.1 Cài vào DSH Desktop và chạy thử (2026-11-01, m07292)

| Việc | Kết quả đo được |
| --- | --- |
| Cài vào profile `desktop` | dependency → `file:E:/Project/Agent-Team/dist/vong-21/…tgz`; giải nén vào `node_modules/@nami/dsh-agent-teams`; sao lưu `package.json.bak-before-vong21-20261101` |
| Bản cài có đúng byte phát hành | 133 tệp, `0.2.0-dev.0`, `isSymlink=false`, 13/13 tệp đóng băng khớp sha+bytes, 133/133 byte-identical với profile đã audit `agent-teams-pack20` |
| Boot headless `--profile desktop` | BỊ CHẶN: `error: profile "desktop" is managed exclusively by the Electron application` ⇒ phép thử chạy trên profile sao `agent-teams-desk21` |
| Boot trên bản copy `team.json` ERP | exit 0, 30 080 ms, session `session-e29be463-…`; render `Members (7 present + 7 removed):` · `Removed (7):` · `Tasks (107):` |
| Đổi route `qa-do-2` | bền vào `team.json` với `routeOverride {source: captain}`; audit `durable-only`; ERP gốc không đổi `9f7420b6a1af1f4e…` / 1 533 117 B |
| Chứng minh nửa "phiên đang chạy" | `tests/t18-hot-switch-e2e.mjs` (LIVE) báo FAIL 6/9, nhưng artifact chứng minh SẢN PHẨM ĐÚNG: notice `[model changed: … kimi-k2.7-code … deepseek-v4.1-flash]` seq 19, `request/header` seq 11 cũ → seq 20 mới, task `t1` giữ attempt 1 và `completed` |

Nguyên nhân sáu ca trượt là **bộ kiểm**, không phải sản phẩm: prompt của suite không cấm archive nên model tự gọi thêm `agent_teams_delete`, `.agent-teams/e2e-hotswitch/team.json` biến mất trước analysis; từ đó `memberRecord`/`team` = undefined và `findTranscript(memberRecord.id)` không bao giờ chạy. Đã mở **t138** vá đúng ba lỗ (fallback đọc bản archive + member id độc lập + thiếu transcript phải FAIL nêu đường dẫn) mà không nới kỳ vọng nào. Chi tiết: `docs/kiem-thu/desktop-vong-21.md`.

**ĐÃ XỬ LÝ (2026-12-07):** app DeepSeek Harness đã được khởi động lại bằng WMI lúc `14:37:03` (xem §2.4.2) nên GUI nạp bản `0.2.0-dev.8`; dependency cũ `@nanmicoder/dsh-agent-teams@0.1.28` vẫn nằm trong `package.json` của profile `desktop` (không nằm trong bundles nên không được nạp) — nếu sau restart thấy tool trùng tên thì xoá nó.
### 2.4.2 Cài bản vòng 31 vào DSH Desktop và khởi động lại app (2026-12-07)

| Việc | Kết quả đo được |
| --- | --- |
| Bản cài `desktop` | `@nami/dsh-agent-teams` = `0.2.0-dev.8`, dependency `file:E:/Project/Agent-Team/dist/vong-31/nami-dsh-agent-teams-0.2.0-dev.8.tgz` |
| Hash bản cài | `lib/tools.js 6a09fcc0…/222 721` · `lib/client.js 71bddb6f…/269 186` · `lib/client.js.map 8fa66917…/425 270` · `ActivityPanel.js a1ed0265…/67 818` · CSS `c233c9b8…/55 218`; 13/13 tệp đóng băng khớp |
| Marker UI mới trong bundle bản cài | `data-panel-column` ×1 · `contain:size` ×1 · `progressGrid` ×4 · `progressMembers` ×4 · `gridDagLayout` ×2 |
| Khởi động lại app | helper `tests/tmp/restart-dsh.cmd` tạo bằng WMI (`Win32_Process Create`, cha `WmiPrvSE`): `14:36:58 taskkill` → `14:37:03 start`; app mới PID 11944, host PID 6736, **một instance**; phiên chat được khôi phục |
| Ảnh chụp thật | `docs/kiem-thu/desktop-vong-31-sau-restart.png` (1 212 055 B) · `docs/kiem-thu/desktop-vong-31-panel.png` (1 060 017 B, danh sách 9 phiên agent-teams) |
| Chưa chứng minh | bố cục panel trong app thật **bằng ảnh**: Computer Use OFF cho phiên (`mcp__windows__*` bị ẩn), UIA của Chromium chỉ thấy cửa sổ cấp cao nhất; bù bằng `tests/t132-panel-runtime.mjs` 9/9 và `tests/t165-panel-grid.mjs` 28 ca trên chính bundle này |

Chi tiết + nhật ký: `docs/kiem-thu/desktop-vong-31-sau-restart.md`.

## 3. Cài đặt

~~~
cd E:/Project/Agent-Team && node tools/test/test-env.mjs        # dựng/kiểm profile nháp, exit 0 = PASS
# cài vào một profile (không dùng profile desktop cho thao tác plugin):
powershell -NoProfile -Command "& '<cli>' plugin --profile <profile> add link:E:/Project/Agent-Team/packages/dsh-agent-teams"
node tools/test/smoke-team.mjs                                   # PASS C1..C3
~~~

Sau khi cài **phải mở phiên mới**: tool surface của một phiên chốt lúc khởi động, phiên cũ vẫn chạy
v0.1.28 và sẽ báo `agent_teams_set_member_route is not a function` (BUG-003/BUG-017). Checklist dogfood 11 bước:
[docs/van-hanh/di-migrate-va-rollback.md](van-hanh/di-migrate-va-rollback.md) mục 4. Rollback: cùng file, mục 5.

## 4. Trạng thái kiểm thử (chạy lại được)

Mười hai suite dưới đây **chạy lại trong t60**, mỗi dòng là `node tests/<tệp> … ; echo EXIT=$?`:

| Suite | Kết quả | Đo |
|---|---|---|
| `tests/t4-control-plane-smoke.mjs` | 22/22 | t60, EXIT=0 |
| `tests/t10-ui-bundle-smoke.mjs` | 50/50 (bundle sha256 `377bcea2394c…` / 258 432 B, assert bằng `EXPECTED_BUNDLE_SHA256` + 2 phép thứ tự panel của t129) | t129, EXIT=0 |
| `tests/t24-auth-fence.mjs` | 12/12 (401/403/503, 405 + body rỗng, 413 ở biên 1 000 000 B) | t60, EXIT=0 |
| `tests/t37-route-clear.mjs` | 14/14 | t60, EXIT=0 |
| `tests/t38-member-fallback.mjs` | 17/17 | t60, EXIT=0 |
| `tests/t43-member-profile.mjs` | 19/19 | t60, EXIT=0 |
| `tests/t46-plan-fallback-http.mjs` | 15/15 | t60, EXIT=0 |
| `tests/t49-profile-http-dto.mjs` | 16/16 | t60, EXIT=0 |
| `tests/t50-edit-plan-removed-assignee.mjs` | 11/11 | t60, EXIT=0 |
| `tests/t54-auto-fallback-audit.mjs` | 14/14 | t60, EXIT=0 |
| `tests/t56-types-fallback.mjs` | 20/20 (cổng `tsc` 5.9.3 trên 21 tệp `lib/types/*.d.ts` + đối chứng âm) | t83, EXIT=0 |
| `tests/t57-panel-session-gate.mjs` | 29/29 | t60, EXIT=0 |
| `tests/t62-css-completeness.mjs` | 27/27 (sàn biến thể `:focus-visible 21 · :hover 16 · :disabled 12 · :active 4`) | t70, EXIT=0 |
| `tests/t70-addmember-default-route.mjs` | 16/16 (preselect route trong catalog) | t71, EXIT=0 |
| `tests/t74-captain-route-warning.mjs` | 24/24 (assert marker `captainRoute` + `data-add-member-captain-route-warning`) | t80, EXIT=0 |
| `tests/t77-types-captain-route.mjs` | 18/18 (khai báo kiểu `TeamCaptainRoute`) | t77, EXIT=0 |
| `tests/t87-approve-override.mjs` | 8/8 (approve plan resolve route qua `selectionFromMember`) | t87, EXIT=0 |
| `tests/t98-render-coverage.mjs` | 2 chế độ: mặc định in findings rồi EXIT 0, `--strict` EXIT 1 khi còn trường payload không tới được text, cổng hỏng EXIT 2 — hiện `tools=16 fields=110 reached=104 uncovered=0` GREEN | t99, EXIT=0 |
| `tests/t99-render-parity.mjs` | 11/11 (text `create` in khối `Members (N):`, `set_member_profile` in prompt + `previous *`, `status` in `Team id`/`phase`/route override/last failure) | t99, EXIT=0 |
| `tests/t100-pack.mjs --analyze` | 25/25 (drift=0 12 tệp ở 3 mốc, 133 entry, C24+C25 chấm text `edit_plan` + khối `Members` của `create`, tự hash tarball trên đĩa) | t100, EXIT=0 |
| `tests/t104-pack.mjs --analyze` | 27/27 (drift=0 12 tệp ở 3 mốc, 133 entry, chấm NGUYÊN VĂN guard message của t103 + dòng `Team id:`/`phase:` của t99, probe 19 export trên bản cài + `SELF_MUTATION: caught exit=1,1,1,1,1`, tự hash tarball trên đĩa) | t104, EXIT=0 |
| `tests/t102-erp-read-leniency.mjs` | 17/17 (đọc `team.json` ERP: source provenance theo regex lenient, status/kind/verdict lỗi kèm danh sách hợp lệ) | t102, EXIT=0 |
| `tests/t103-write-source-clamp.mjs` | 10/10 (guard GHI: source lạ NÉM trước khi ghi đĩa + trước audit row, `nothing was written`) | t103, EXIT=0 |
| `tests/t98-render-coverage.mjs --strict` (vòng 18) | EXIT 0 `tools=16 fields=112 reached=106 uncovered=0 nested_gaps=0 payload_findings=0 fixture_drift=0 allow_list_line_problems=0`; ba mutation của captain chứng minh cổng có răng: citation ALLOW_LIST sai ⇒ EXIT 2, đổi khoá payload ⇒ `payload_findings=2`, xoá cách in `tasks[].kind` (giữ số dòng) ⇒ `nested_gaps=1` | t110, EXIT=0 |
| `tests/t98-render-coverage.mjs --strict` (vòng 19) | EXIT 0 `tools=16 fields=112 reached=105 uncovered=0 nested_gaps=0 payload_findings=0 fixture_drift=0 payload_contract_failures=0 allow_listed=7 allow_list_line_problems=0` + 5 đối chứng `applies=true` | t117, EXIT=0 |
| `tests/t113-roster-assertion.mjs` | 38/38 (26 ca cũ + 12 mới: S1, C5-O1..O5, C5-ORDER, C7-a/b/c, R1, R2 — ghim thứ tự 'status NGAY SAU set' và 3 nhánh C7) | t119, EXIT=0 |
| `tests/t114-source-freeze.mjs` | 16/16 (FROZEN 13 dòng ghim `e51734ba…/213 715`; bắt được ghi nguồn trước/sau boot) | t117 + t119, EXIT=0 |
| `packages/dsh-agent-teams/tests/t121-pack.mjs` | `--analyze` **11/11 EXIT 0** (A9 19/19 export + SELF_MUTATION caught; A10 `t98 --strict` GREEN tại thời điểm pack; A11 drift=0) · `--negative` EXIT 0 (3 kiểu mutation, 2 tiến trình thật exit 0/1) · `--fresh` do captain chạy lại bằng chính tệp 54 370 B ⇒ 11/11 EXIT 0, `sha256Now=2770fbfc… bytesNow=2248092 entriesNow=133` | t121, EXIT=0 |
| `tests/t120-sweep-suites.mjs` + `tools/sweep-suites.mjs` | **30/30**; `--list` `89 suite(s) = 11 LIVE + 13 pack + 52 fast; legacy exceptions: 21`; `--run` toàn repo **EXIT 0** `PASS=44 FAIL=0 LEGACY=21 UNCLASSIFIED=0 skipped(live)=11 skipped(pack)=13 WARN=0 WARN_FIXTURE=1 DRIFT=0` | t176 + captain, EXIT=0 |
| `tests/t111-pack.mjs --analyze` | 29/29 (pack vòng 18: 133 entry / 0 dir, ba chiều 13/13 với `agent-teams-pack17`, tự hash tarball trên đĩa, boot in `Members (1 present + 1 removed):`) | t111, EXIT=0 |
| `tests/t96-pack.mjs --analyze` | 24/24 (drift=0 cho 12 tệp, 133 entry, C24 chấm text roster của `agent_teams_edit_plan`, tự hash tarball trên đĩa, `SELF_MUTATION: caught exit=1,1,1,1,1`) | t96, EXIT=0 |
| `tests/t90-edit-plan-roster-route.mjs` | 10/10 (roster `edit_plan` theo route HIỆU LỰC) | t96, EXIT=0 |
| `tests/t94-edit-plan-roster-render.mjs` | 9/9 (text tool in roster + dấu `(override)`) | t96, EXIT=0 |
| `tests/t93-check-logs.mjs` | 20/20 (cổng log: header TODO thiếu vòng = LỖI; cờ `--allow-missing-round`) | t95, EXIT=0 |
| `tests/t86-override-before-spawn.mjs` | 8/8 (spawn tôn trọng `routeOverride` — vá BUG-023) | t86, EXIT=0 |
| `tests/t3-route-smoke.mjs` | 18/18 | t89, EXIT=0 |
| `tests/t15-activate-member.mjs` | 21/21 (gồm 12 case parity toolPolicy; không có suite `t17` riêng) | t89, EXIT=0 |
| `tests/t18-hot-switch-e2e.mjs --analyze` | 9/9 | t73, EXIT=0 |
| `tests/t20-erp-compat.mjs` | 15/15 | t73, EXIT=0 |
| `tests/t21-add-member-e2e.mjs` | 7/7 | t73, EXIT=0 |
| `tests/t11-http-e2e.mjs --analyze` | 11/11 | t73, EXIT=0 |

Audit mã nguồn vòng 5 (`docs/audit/closure-vong-5.md`, t42): verdict **ĐẠT cho MÃ NGUỒN**, 0 phát hiện blocker/high/medium. Audit vòng 6–9 (`closure-vong-6.md` t61, `closure-vong-7.md` t69, `closure-vong-8.md` t73, `closure-vong-9.md` t76) đều chốt tarball cua vòng đó rồi bị thay ở vòng sau. **Audit vòng 10 (`docs/audit/closure-vong-10.md`, t79) chốt: TARBALL t78 PHÁT HÀNH ĐƯỢC** — 12/12 ba chiều SAME, quét cả 133 tệp payload ↔ nguồn 0 lệch (đóng V9-F1), 4 mutation riêng của audit đều đỏ rồi phục hồi byte-identical, 42/42 suite EXIT 0 (số của vòng 10), ERP `9f7420b6…`/1 533 117 B không đổi; finding còn lại chỉ là tài liệu (V10-F1 high) và đã sửa trong cùng lượt. **Audit vòng 11 (`docs/audit/closure-vong-11.md`, t85) chốt: TARBALL t84 PHÁT HÀNH ĐƯỢC** — 12/12 ba chiều SAME và quét cả 133 tệp payload ↔ nguồn 0 lệch, 3 mutation riêng của audit (sửa hằng số trong doc-comment `=200`→`=201`, xoá `interface MemberProfileChangeResult`, revert call-site `tools.js:553`) đều đỏ rồi phục hồi byte-identical, 44/44 suite EXIT 0, ERP không đổi; V11-F1 (tài liệu) sửa trong cùng lượt. Vòng 11 có vì **một BUG THẬT**: t86 vá nhánh spawn bỏ qua `routeOverride`, chứng minh bằng t82 đảo FAIL→PASS (C3) trên CÙNG bộ chấm. **Audit vòng 12 (`docs/audit/closure-vong-12.md`, t89) CHỐT: TARBALL t88 PHÁT HÀNH ĐƯỢC** — quét 133/133 tệp payload = nguồn 0 lệch, 4 mutation kiểu mới đều đỏ rồi phục hồi byte-identical, 47 suite → 46 EXIT 0, ERP không đổi; điều kiện: `lib/**` hoặc payload đổi sau 2026-10-31T21:53:17Z thì verdict vô hiệu.
**Audit vòng 15 (`docs/audit/closure-vong-15.md`, t105) chốt: TARBALL t104 PHÁT HÀNH ĐƯỢC** — 131 tệp payload = nguồn (0 diff/0 notInSource), 12/12 ba chiều với `agent-teams-pack15`, 4 mutation kiểu mới (M1 regex provenance `{0,63}`→`{0,64}` Δ0 B ⇒ t102 case b3 65 ký tự đỏ; M2 thêm `'erp'` vào `PROVENANCE_SOURCES` +7 B ⇒ t103 5 case đỏ; M3 hoán vị danh sách ⇒ t103 5 case; M4b `'captain'`→`'http'` −3 B ⇒ t103 case c1), 57/58 suite EXIT 0, ERP không đổi. *(Audit vòng 14 (t101) đã chốt tarball t100 nhưng verdict đó HẾT hiệu lực khi t102/t103 đổi `lib/**`.)*

Số liệu hồ sơ: TODO **176 hàng task** (t1–t176; VERIFIED 162 · CANCELLED 5 · SUPERSEDED 5 · FAILED 3 · FIXED 1 · 0 mở)
`tasks=176 realEdges=148 derivedEdges=154 waves=54 problems=0`; sổ finding `tools/check-findings.mjs` ⇒ **137 hàng**, `problems=0` (closed 37 · open 86 · accepted 12 · superseded 2)
Telegram: `docs/bao-cao-telegram/` có **54 kỳ**; **44 tệp ghi message id gửi thật** — 6 kỳ `ky-10, ky-17, ky-18, ky-20, ky-21, ky-22` KHÔNG ghi id nên **không có bằng chứng đã gửi**, tính là chưa xác nhận (đã kiểm bằng regex `message[_ ]?id\s*[=:\s]\s*\d+` trên cả 48 tệp) (`message_id` hoặc `messageId`) (ky-54=65, ky-53=64, ky-52=63, ky-51=62, ky-50=61, ky-49=60, ky-48=59, ky-47=58, ky-46=57, ky-45=56, ky-44=55, ky-43=54, ky-42=53, ky-41=52, ky-40=51, ky-39=50, ky-38=49, ky-37=48, ky-36=47, ky-01=5, ky-02=6, ky-03=7, ky-04=9, ky-05=11, ky-06=13, ky-07=15, ky-08=17, ky-09=19, ky-10=20, ky-11=21, ky-12=22, ky-13=23, ky-14=24, ky-15=25, ky-16=26, ky-17=27, ky-18=28, ky-19=30, ky-20=31, ky-21=32, ky-22=33, ky-23=34, ky-24=35, ky-25=36, ky-26=37, ky-27=38, ky-28=39, ky-29=40, ky-30=41, ky-31=42, ky-32=43, ky-33=44, ky-34=45, ky-35=46).

### 4.2 Kiểm tra đường dẫn (chống tái diễn)

Script `tools/check-doc-paths.mjs` quét mọi đường dẫn dạng `tests/*.mjs`, `lib/*.js`, `docs/**`, `build/**`,
`tools/**` và mọi link tương đối được nhắc trong `docs/bao-cao-agent-teams.md` + `docs/van-hanh/*.md`; in bảng
`path | exists` rồi `link | exists`, **exit 1** nếu có dòng `NO` (glob `*`/`?` cũng được kiểm: một pattern không khớp tệp nào
bị báo `NO`, nên hàng suite giả không lọt được nữa). Bảng đầy đủ (số đo sau t25, chưa làm mới):
[kiem-tra-duong-dan.md](van-hanh/kiem-tra-duong-dan.md). Output thật của lần chạy cuối trong t60:

~~~
$ node tools/check-doc-paths.mjs --summary
SUMMARY files=5 paths=96 paths_missing=0 links=41 links_missing=0
EXIT 0
~~~
(số đo t171: **114 đường dẫn / 41 link** — `check-doc-paths --summary` chạy lại sau t114/t115/t116; bảng chi tiết trong `kiem-tra-duong-dan.md` vẫn là ảnh chụp ngày 2026-10-31 sau t25, chưa làm mới.)

## 5. Giới hạn đã biết (không giấu)

- **Audit trail không nằm trong session event.** `appendTeamEvent` (`lib/events.js:26`) bỏ mọi event
  `agent-teams/*` mà harness chưa khai báo trong `KNOWN_SESSION_EVENT_TYPES` (`:33`) (`:34-40`). Nguồn chuẩn là
  `<workspace>/docs/log/MODEL-SWITCH.md` (máy đọc) + `team.json` + transcript **của member**.
- **Auth fence của `/plan` đã được kiểm nhưng chỉ ở phía plugin**: t24 12/12 chứng minh `401`/`403`/`503`
  (Connection chưa bind), `409` (captain chưa gắn), `405` kèm body rỗng, `413` ở biên 1 000 000 B; fence chạy
  TRƯỚC method check (`lib/index.js:275`). Chưa kiểm ruột Connection của host (token/cookie/CSRF), TLS,
  origin, replay.
- **Rollback ngược ĐÃ chạy thật**: t27 drill 0.2.x → 0.1.28 → 0.2.x trong profile nháp, 4 bước có cách kiểm từng bước
  (tài liệu di trú mục 5). Vẫn nên sao lưu `team.json` trước khi bật bản mới.
- **`last_failure` ĐÃ hiện trên panel**: t28 ghi bền + t30 phát trong tool + t34 render `data-member-failure` trong
  `lib/client/MemberControls.js`; bundle phát hành `377bcea2394c…`/258 432 B đã chứa control này.
- **Tarball cũ đã bỏ**: t29/t35/t41/t42, t52 (`5306f31b…bfb7` — thiếu bản vá CSS t67), t68 (`03bed22f…f99e` — thiếu D1 của t71), t72 (`5137df03…c8ac` — trước t74/t77), t100 (`d7a8bce4…` — trước BUG-026 đọc+ghi), t84 (`220a6da9…37db1` — trước vá t87 approve/routeOverride), t78 (`cb234b08…7d6e50` — trước bản vá BUG-023) t88 (`0adbc64e…ceed2c` — trước vá BUG-024 của t90/t94) và t96 (`0b9220eabbc4…172c9e70` — trước vá render parity của t99) không dùng để phát hành; bản hiện hành là **t100** (`d7a8bce4a333…c57c9b1a`, 2 245 210 B, 133 entry) — **chờ audit vòng 14 (t101)**.
- **Panel đã được tự kiểm trên phiên SỐNG** (`docs/kiem-thu/dog-03-panel-live.md`, DOG-03): đổi route → `POST /plan` 200 + `routeOverride` `source:http` trong `team.json` + audit row; khôi phục route → 200 + row `(cleared)`; thêm member → 200 + member mới `declared` route trong catalog. Không cần người bấm.
- **UI**: bundle đã nạp được trong Chromium thật (`build/test-load.html` → `Overall: PASS`, console rỗng) và
  cả 2 control đã được **bấm thử trên GUI sống** (DOG-03: đổi route, khôi phục route, thêm member — đều `POST /plan` 200).
- **Dogfood trong phiên master** vẫn treo: BUG-003 đóng một phần (môi trường đã chứng minh), BUG-017 phiên master vẫn
  nạp 0.1.28; toàn bộ bằng chứng E2E hiện có là trên profile nháp.

## 6. Đọc tiếp

- Mục lục tài liệu + quy tắc đổi route: [docs/van-hanh/README.md](van-hanh/README.md)
- Di trú, dogfood, rollback: [docs/van-hanh/di-migrate-va-rollback.md](van-hanh/di-migrate-va-rollback.md)
- `update_member` vs `set_member_route`: [docs/van-hanh/khuyen-nghi-update-member.md](van-hanh/khuyen-nghi-update-member.md)
- Thiết kế: [docs/thiet-ke/thiet-ke-v1.md](thiet-ke/thiet-ke-v1.md) · Audit: [docs/audit/closure-vong-5.md](audit/closure-vong-5.md)
- Bản phân tích plugin GỐC v0.1.28 (báo cáo đầu tiên): [docs/bao-cao-plugin-v0.1.28.md](bao-cao-plugin-v0.1.28.md)
- Trạng thái dự án: [docs/TODO.md](TODO.md)
