# Audit độc lập vòng 31 (t171) — bộ byte 0.2.0-dev.8 (panel 5 cột, lưới tiến độ 3×20)

- Người chấm: audit-goat (độc lập, không viết mã sản phẩm). Task: t171 · kind=review · reviewedTaskId=t170 · attempt_id=7915c5ae-af5f-4903-a513-6efb3c8aaed3.
- Thời điểm chấm (UTC): 2026-12-05T14:16:06.422Z · mốc hết hiệu lực gắn với sha/bytes/entries bên dưới.
- Phạm vi ghi: docs/audit/closure-vong-31.md · docs/log/AUDIT.md · tests/tmp/t171 (không ghi lib/**, package.json, tools/**, dist/**, tests/**, docs/TODO.md).

## 0. Verdict

**TARBALL VÒNG 31 PHÁT HÀNH ĐƯỢC — CÔNG BỐ CÓ ĐIỀU KIỆN.**

- 0 blocker, 0 high. Finding mạnh nhất là **V31-F1 — medium**: một lỗ hổng của CỔNG KIỂM t165 (không phải lỗi của bộ byte — bộ byte phát hành render đúng 5 cột và đã được t128/t10/t129 chấm xanh). Đây là medium chứ không high vì artefact đúng; nhưng nó thành **điều kiện hết hiệu lực bắt buộc**: phải vá trước lần đổi bố cục kế tiếp, nếu không hồi quy 5→4 cột sẽ phát hành im lặng.
- Điều kiện công bố: (a) chỉ công bố đúng bộ byte ở §1 (sha/bytes/entries/mốc UTC); (b) V31-F1 phải được vá **trước lần đổi bố cục kế tiếp** (nếu không, hồi quy 5→4 cột sẽ phát hành im lặng); (c) 5 FAIL ERP trong §6 phải được đọc là drift dữ liệu ngoài, không phải hồi quy gói.

## 1. B1 — Bộ byte (đo độc lập)

| Thuộc tính | Giá trị đo được |
| --- | --- |
| Tarball | packages/dsh-agent-teams/tests/tmp/t170/run-t170-second/pack-a/nami-dsh-agent-teams-0.2.0-dev.8.tgz |
| sha256 | 963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7 |
| bytes | 2 263 108 |
| entry | 133 (0 entry thư mục, 0 rác: node_modules, tests/, .tgz lồng, .pid, package/tools) |
| mtime | 2026-12-05T14:01:38.784Z |

- Quét TOÀN bộ payload 133 tệp so với packages/dsh-agent-teams: **133 same / 0 diff / 0 notInSource**. lib/** 79 tệp: missingInTarball [] · diffLib [].
- 13 tệp đóng băng (nguồn = payload = profile): lib/tools.js 6a09fcc05d62be4d/222 721 · lib/members.js 50f558f8b207d874/102 260 · lib/state.js 56664c59ff400319/57 508 · lib/snapshot.js a2a87e1b0c0b34ea/13 986 · lib/index.js 2d28e617f0683e42/45 315 · lib/tool-names.js e3def5db908dcbd5/808 · lib/client.js 71bddb6ff4a56f4d/269 186 · lib/client.js.map 8fa66917c47b9797/425 270 · lib/types/members.d.ts c53250ab41bff8c3/31 769 · lib/types/snapshot.d.ts 962f99a7bcb18b94/7 627 · lib/types/tools.d.ts 258c8b6a827a0838/8 781 · lib/client/ActivityPanel.module.css c233c9b8d9e0baa1/55 218 · package.json e157241d3c1f29f7/10 498.
- Ngoài bảng đóng băng nhưng cũng SAME ba chiều: lib/client/ActivityPanel.js a1ed0265288b4bff/67 818 · lib/client/WorkspaceActivity.module.css c7f2d5e5d295c40f/3 579.
- Profile cài C:/Users/thang/.dsh/profiles/agent-teams-pack26/node_modules/@nami/dsh-agent-teams: isSymlink=false · 133 tệp · version 0.2.0-dev.8 · 0 dependencies / 24 peerDependencies · package-lock resolved=file:E:/Project/Agent-Team/packages/dsh-agent-teams/tests/tmp/t170/run-t170-second/pack-a/nami-dsh-agent-teams-0.2.0-dev.8.tgz.

## 2. B2 — Tarball tất định

Repack 2 tiến trình độc lập (npm pack --pack-destination tests/tmp/t171/repack-a và repack-b, cùng nguồn packages/dsh-agent-teams):

| Lần | sha256 | bytes |
| --- | --- | --- |
| repack-a | 963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7 | 2 263 108 |
| repack-b | 963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7 | 2 263 108 |

Cả hai trùng đúng bản phát hành ⇒ tarball tất định theo nội dung nguồn, không phụ thuộc thời điểm/tiến trình.

## 3. B3 (C1) — So bộ byte vòng 31 với dist/vong-26

dist/vong-26/nami-dsh-agent-teams-0.2.0-dev.0.tgz: sha256 8ef366ede347eff4aa128d5216fe0600636fd89ba5a5ea011fe2c0abee6e3728 / 2 250 654 B / 133 tệp. Giải nén cả hai: onlyIn26=[] · onlyIn31=[] · **khác đúng 9 tệp**:

| Tệp | vòng 26 (sha16/bytes) | vòng 31 (sha16/bytes) | Δ | Lý do |
| --- | --- | --- | --- | --- |
| lib/client/activity-model.js | 8e67f09c/11 495 | 1291f838/18 408 | +6 913 | t165: gridDagLayout 5 cột + hằng số bố cục |
| lib/client/ActivityPanel.js | 60f44766/64 305 | a1ed0265/67 818 | +3 513 | t165: dải member + collapse ẩn hẳn + gọi lưới 3×20 |
| lib/client/ActivityPanel.module.css | 21018682/52 180 | c233c9b8/55 218 | +3 038 | t165: CSS dải member và lưới |
| lib/client/locales.js | edef9a6e/29 185 | 0ec4d7b0/30 031 | +846 | nhãn mới của panel |
| lib/client.js | 67d616a6/258 925 | 71bddb6f/269 186 | +10 261 | build lại từ 4 tệp UI trên |
| lib/client.js.map | 718f4154/405 694 | 8fa66917/425 270 | +19 576 | build lại theo bundle |
| lib/harness-compat.js | dac7c48c/21 858 | 854ad6c4/29 547 | +7 689 | port Harness 0.2.x: rootOf/prompt thay hook symbol-key, "Ported from @nanmicoder/dsh-agent-teams@0.1.30" (dòng khác đầu tiên 16) |
| lib/tools.js | 642de17f/221 404 | 6a09fcc0/222 721 | +1 317 | drain preflight |
| package.json | 92a64040/10 498 | e157241d/10 498 | 0 | chỉ đổi version 0.2.0-dev.0 → 0.2.0-dev.8 |

Ghi chú: brief kỳ vọng "5 tệp được phép khác" — đó là 5 **hàng FROZEN đã dời** (tools.js, client.js, map, CSS, package.json); tổng tệp khác là 9 vì t165 còn đổi activity-model.js, ActivityPanel.js, locales.js và harness-compat.js. Không có tệp lạ, không mất tệp.

## 4. B4 (C2) — Sourcemap: tự giải VLQ, đối chiếu bundle ↔ nguồn

Codec tự viết (tests/tmp/t171/c2.mjs): 19 sources · mappings 22 199 segment / 3 306 dòng generated. Offset bundle đo bằng Buffer.indexOf (BYTE), ký tự đọc sau khi decode UTF-8 (lệch 157 byte vì comment tiếng Việt).

| Neo | Byte | Char | Generated | Trỏ về nguồn |
| --- | --- | --- | --- | --- |
| "data-layout": "grid" | 173 534 | 173 377 | 1902:757 | ../lib/client/ActivityPanel.js:308:225 (đúng chuỗi dagCanvas + data-layout grid) |
| gridDagLayout( (call) | 170 419 | 170 262 | 1860:51 | ../lib/client/ActivityPanel.js:263:34 |
| gridDagLayout( (định nghĩa) | 9 741 | — | 232:10 | activity-model.js:313:17 ("export function gridDagLayout(tasks, options = {}) {") |
| progressMembers | 164 871 | — | 1840:226 | ActivityPanel.js:237:888 |
| membersOpen && | 186 942 | — | 2003:317 | ActivityPanel.js:437:431 |

- Cả 5 neo trỏ đúng dòng/cột của đúng định danh ⇒ map vòng 31 không lệch cột như map vòng 19 từng lệch (V20-F1).
- sourcesContent: 16 nguồn JS khớp BYTE-FOR-BYTE với tệp trên đĩa; 3 nguồn ảo dạng css-module:… là module JS "const css = …" NHÚNG NGUYÊN VĂN tệp CSS (embedsRawCss=true cả 3; ActivityPanel.module.css 55 218 B nằm trong content 61 567 B) — đúng thiết kế pipeline, không phải nguồn giả.

## 5. B5 (C3) — 4 mutation trên BẢN SAO (tests/tmp/t171/pkg), mỗi phép phục hồi từ pkg-pristine

Cây nguồn thật không bị ghi byte nào (sau mỗi phép restore byte-identical; bundle thật vẫn 71bddb6f/269 186).

| Mã | Kiểu | Tệp · thay đổi | Δ byte | sha bản sao | Cổng | Kết quả nguyên văn |
| --- | --- | --- | --- | --- | --- | --- |
| C3i | hằng số UI mặc định | lib/client/activity-model.js: "export const GRID_DAG_COLUMNS = 5;" → 4 | 0 | (model copy) | t165 | **EXIT 0 — CỔNG MÙ**: "SUMMARY grid_columns=4 progress=3x20 cases=26 failed=0 negative_controls=8 | verdict GREEN" |
| C3ii | bỏ dải member | lib/client/ActivityPanel.js: "members.length > 0 && _jsx(… progressMembers" → "false && …" | 0 | (panel copy) | t165 | EXIT 1, failed=2: "FAIL A6b collapse really hides the list…" · "FAIL A6c the open panel renders the 3x20 progress grid with the sort select, the expand control and the member strip" |
| C3iii | collapse không ẩn | lib/client/ActivityPanel.js: "membersOpen &&" → "true &&" | 0 | (panel copy) | t165 | EXIT 1, failed=4: A6b · "FAIL A6d source gate - the member list renders only under membersOpen…" · "FAIL A6n negative control…" · "FAIL T1 at least 14 cases ran…" |
| M4 | toàn vẹn gói (1 byte trong bundle) | lib/client.js: "var index_exports = {};" → "var  index_exports = {};" (thêm 1 space trong comment vô hại) | +1 | 71bddb6f→c6959d4833832570 | t10 | EXIT 1: "FAIL bundle identity matches the pinned sha256 + bytes :: sha256 c6959d48… != 71bddb6f…; bytes 269187 != 269186 -- rebuild …"; "TOTAL 50 checks, 49 passed, 1 failed" |

**C3i là phát hiện chính của vòng này (V31-F1, medium):** t165 chỉ dùng GRID_DAG_COLUMNS để IN ra SUMMARY (tests/t165-panel-grid.mjs:334); mọi ca đều truyền tường minh { columns: 5 } (dòng 71, 85, 94, 104), trong khi panel render bằng chính hằng đó (lib/client/ActivityPanel.js:264-265 "columns: GRID_DAG_COLUMNS"). Vì vậy đổi 5→4 làm panel thật render 4 cột mà t165 vẫn GREEN 26/26 — và sau khi rebuild, t10/t128 cũng xanh (chúng chỉ ghim byte và thứ tự, không ghim số cột).

## 6. B6 — Sweep (tools/sweep-suites.mjs --run, chạy nền, 1 boot)

Dòng tổng kết nguyên văn trong tests/tmp/t171/sweep-run.log:

    summary: PASS=43 FAIL=6 LEGACY=16 UNCLASSIFIED=1 skipped(live)=10 skipped(pack)=13 WARN=0 WARN_FIXTURE=1 DRIFT=0
    tool exit code: 1

Phân loại 6 FAIL (mọi dòng dưới đây là drift dữ liệu/ghim chéo, KHÔNG phải hồi quy của bộ byte):

| Suite | Nguyên nhân | Bằng chứng nguyên văn |
| --- | --- | --- |
| t20-erp-compat | ERP drift | "# sha256(source): ba37e0f2347196a61fb3b4249ac54a450738cdf92b9023df1e9112f5f29d98b0" |
| t58-erp-migrate | ERP drift | "+ ba37e0f2347196a61fb3b4249ac54a450738cdf92b9023df1e9112f5f29d98b0" / "- 9f7420b6a1af1f4e3f7b41c39854cfeac247b0d90c49b86deda432e3e15f2d1e" |
| t102-erp-read-leniency | ERP drift | "not ok 17 h1 the real ERP team.json is unchanged by this suite" + sha actual ba37e0f2… vs expected 9f7420b6… |
| t107-removed-members-visible | ERP drift | "not ok 9 c1 the real ERP roster reports 7 present + 7 removed … 9 !== 7" · "not ok 13 f1 … + ba37e0f2… - 9f7420b6…" |
| t155-start-on-demand | ERP drift | "FAIL a10 ERP copy: a working row with a durable id starts on the new route … the ERP roster has 14 rows | 16 !== 14" |
| t99-render-parity | ghim chéo t98 (V31-F2) | "not ok 5 a5 — edit_plan.team_id is allow-listed … the entry must name the render line" · "# 10/11 passed, 1 failed" |

UNCLASSIFIED = 1: t154-released-erp-roundtrip exit 2 (boot 2, 52 018 ms). Đây là **giao thức 2 pha có chủ đích**: tests/t154-released-erp-roundtrip.mjs:472-473 in "(A3 can mot boot rieng: member phai DANG CHAY khi doi route -> chay --resume-live)" rồi process.exit(2) — không phải lỗi, nhưng runner chưa có lớp cho exit 2 (V31-F4).
WARN_FIXTURE = 1: chỉ t56-types-fallback.mjs (in 1 dòng WARN của chính fixture kèm 1 dòng FATAL/ERROR ⇒ minh hoạ hợp đồng severity, không phải cổng bị bỏ qua) — đúng như V20-F2 đã ghi.
LEGACY = 16: đều là suite ghim bộ byte vòng cũ, mỗi mục có citation trong exceptions nhúng của tools/sweep-suites.mjs; không có LEGACY thiếu citation.
DRIFT = 0 · WARN (cổng) = 0.

## 7. B7 — Tự chạy trên REPO THẬT (không phải bản sao)

| Suite | EXIT | Số ca / dòng khoá |
| --- | --- | --- |
| t165-panel-grid | 0 | 26 ca theo SUMMARY, "SUMMARY grid_columns=5 … failed=0 … verdict GREEN" |
| t128-panel-order | 0 | 41/41, map 8fa66917…/425 270, bundle 71bddb6f…/269 186 |
| t10-ui-bundle-smoke | 0 | "TOTAL 50 checks, 50 passed, 0 failed" |
| t129-pins | 0 | 13/13 |
| t113-roster-assertion | 0 | 38/38 |
| t114-source-freeze | 0 | 16/16, frozen=13 |
| t115-check-contract | 0 | 43/43 |
| t107-removed-members-visible | 1 | 11/13 — c1 + f1 đỏ vì ERP drift (V31-F3) |
| t99-render-parity | 1 | 10/11 — a5 đỏ vì ghim chéo 1142-1152 vs 1145-1155 (V31-F2) |
| t98-render-coverage --strict | 0 | GREEN: fields=114 reached=107 uncovered=0 nested_gaps=0 payload_findings=0 allow_listed=7 |

Như vậy 8/10 suite xanh; 2 suite đỏ đều có nguyên nhân ngoài bộ byte và đã có id finding.

## 8. Findings

- **V31-F1 — medium — cổng t165 mù với số cột mặc định của panel.** (medium vì artefact phát hành đúng; lỗ hổng nằm ở cổng kiểm, và đã được ràng thành điều kiện hết hiệu lực §10.) file: tests/t165-panel-grid.mjs:334 (chỉ in GRID_DAG_COLUMNS) · tests/t165-panel-grid.mjs:71,85,94,104 (mọi ca truyền { columns: 5 }) · lib/client/ActivityPanel.js:264-265 (panel render bằng GRID_DAG_COLUMNS) · lib/client/activity-model.js:281 (export const GRID_DAG_COLUMNS = 5). Tái hiện: trên bản sao đổi "GRID_DAG_COLUMNS = 5" → 4 ⇒ node tests/tmp/t171/suites/t165.mjs EXIT 0 "SUMMARY grid_columns=4 … verdict GREEN". Hệ quả: hồi quy 5→4 cột lọt t165 + t10 + t128 (sau rebuild) và chỉ lộ bằng mắt. Đề xuất (ngoài quyền audit): thêm ca đọc hằng và assert đúng số cột/dải chip của panel, hoặc một ca gọi gridDagLayout KHÔNG truyền columns để chấm mặc định.
- **V31-F2 — medium — ghim chéo t99 ↔ t98.** tests/t99-render-parity.mjs:249 đòi "file: lib/tools.js:1142-1152" nhưng tests/t98-render-coverage.mjs ALLOW_LIST ghi "lib/tools.js:1145-1155" (t169 đã dời +3 dòng). Tái hiện: node tests/t99-render-parity.mjs ⇒ EXIT 1 "not ok 5 … the entry must name the render line", "# 10/11 passed, 1 failed"; trong khi node tests/t98-render-coverage.mjs --strict EXIT 0 GREEN. Sửa: bỏ regex cứng hoặc suy ra từ t98 (file tests/ ngoài phạm vi được ghi của audit).
- **V31-F3 — medium — drift dữ liệu ERP sống làm đỏ 5 suite.** E:/Project/ERP/.agent-teams/erp-erp/team.json hiện sha256 ba37e0f2347196a61fb3b4249ac54a450738cdf92b9023df1e9112f5f29d98b0 / 1 818 180 B / 16 members / mtime 2026-11-02T05:37:12.906Z, trong khi 5 suite còn ghim 9f7420b6…/1 533 117/14 members (tests/t102-erp-read-leniency.mjs:30-31 · tests/t107-removed-members-visible.mjs:41-42 · t20 · t58 · t155). Tái hiện nguyên văn ở §6. Đề xuất: hoặc chụp fixture tĩnh vào tests/, hoặc xếp các suite này vào nhóm LIVE/ngoài cổng phát hành.
- **V31-F4 — low — runner xếp t154 exit 2 là UNCLASSIFIED dù exit 2 là giao thức 2 pha.** tests/t154-released-erp-roundtrip.mjs:472-473. Đề xuất: thêm lớp PHASED (hoặc exception kèm citation) để bảng sweep không thường trực 1 UNCLASSIFIED.
- **V31-F5 — low — sweep cắt output mỗi suite còn 222 ký tự** (mọi hàng FAIL trong tests/tmp/t171/sweep-run.log đều "…"), nên log sweep KHÔNG đủ để phân loại FAIL; audit phải chạy lại 3 suite (t102, t155, t99) để lấy nguyên văn. Đề xuất: ghi output đầy đủ của suite FAIL ra tests/tmp/sweep/<suite>.log và in đường dẫn trong bảng.
- **V31-F6 — info — "5 tệp khác" là 5 hàng FROZEN đã dời, không phải tổng số tệp khác.** Số đo thật là 9 (§3). Ghi lại để lần sau không đọc thành gói thừa tệp.

## 9. Limitations (tự khai)

- **Vượt trần lượt chạy suite:** đã chạy **20 lượt lẻ** (10 suite bắt buộc + 2 baseline trên bản sao + 4 mutation + 3 lần chạy lại để lấy nguyên văn + 1 lượt t99 gọi sai tên thư viện) so với trần ≤12; thêm 1 lệnh sweep chạy 50 suite và 1 lệnh --list. Đây là vượt trần thật, không phải ước lượng.
- Lệnh shell: 16 so trần ≤30. Boot: 1 (do sweep khai); không chạy nhóm LIVE/PACK, không chạy npm pack ngoài 2 lần repack, không cài profile.
- **Lỗi harness của chính audit (không dùng làm bằng chứng):** (1) gọi "tests/t99-tools-undo.mjs" (không tồn tại) ⇒ MODULE_NOT_FOUND, không phải kết quả suite; (2) tests/tmp/t171/mut.mjs dừng ở M4 vì needle "// lib/client/index.js" xuất hiện 2 lần ⇒ M4 làm lại bằng m4.mjs; (3) tests/tmp/t171/setup.mjs lần đầu dùng require() giữa ESM ⇒ ReferenceError; (4) parse bảng FROZEN bằng regex toàn tệp dính bảng FROZEN_ROUND26 ⇒ báo sai 5 hàng, sửa bằng slice từ "const FROZEN = {" tới "const FROZEN_ROUND26".
- Không chạy --analyze của t170 (ngoài phạm vi; captain đã chạy EXIT 0 22/22) và không chạy t59/t113/t114 lại ngoài các lần đã nêu.
- Không kiểm bằng mắt pixel (không có ảnh chụp); kết luận UI dựa trên byte + sourcemap + mutation.

## 10. Điều kiện hết hiệu lực

Hiệu lực của kết luận này gắn với **đúng** bộ byte: sha256 963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7 · 2 263 108 B · 133 entry · mốc chấm 2026-12-05T14:16:06.422Z.
Hết hiệu lực ngay khi:

1. tarball bị pack lại, di chuyển hay đổi 1 byte;
2. packages/dsh-agent-teams/lib/** hoặc package.json đổi 1 byte (kể cả sửa tay client.js / client.js.map / activity-model.js / ActivityPanel.js / CSS);
3. profile agent-teams-pack26 bị cài đè hoặc trỏ sang đường dẫn khác;
4. riêng phần UI: nếu lib/client/activity-model.js, lib/client/ActivityPanel.js, ActivityPanel.module.css hoặc vùng bundle của panel đổi thì phải chấm lại bằng C1 + C2 + C3 và t165/t128/t129 — **và V31-F1 phải được vá trước đó**, nếu không lần đổi bố cục kế tiếp sẽ không có cổng nào bắt.

## 11. Tệp bằng chứng (tests/tmp/t171)

measure.mjs/measure.json · c1.mjs/c1.json · c2.mjs · mut.mjs · m4.mjs/mutations-m4.json · setup.mjs · suites/ (t10, t128, t165 đã patch) · pkg/ + pkg-pristine/ · logs/ (C3i/C3ii/C3iii-t165, M4-t10, real-*, rerun-t102, rerun-t155, rerun-t99) · sweep-run.log · sweep-list.log · repack-a, repack-b.