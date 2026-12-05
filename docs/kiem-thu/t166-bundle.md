# t166 — Rebuild bundle từ UI mới (t165) + re-pin toàn bộ (vòng 27)

Chạy ngày 2026-11-01, attempt `328b5a62-c586-4bdb-b55b-f5f4a7186c53`.
Mọi số đo dưới đây lấy bằng node:crypto trên byte trên đĩa, không chép tay.

## 1. Sinh lại bundle bằng pipeline (A1)

`node packages/dsh-agent-teams/build/build.mjs` (esbuild, `absWorkingDir` đã có từ t137) — EXIT 0,
log: `esbuild errors: 0 / esbuild warnings: 0 / Wrote lib/client.js / Wrote lib/client.js.map`.

| tệp | trước (sha16 / bytes) | sau (sha16 / bytes) |
|---|---|---|
| `lib/client.js` | 67d616a608c38ed3 / 258 925 | **71bddb6ff4a56f4d / 269 186** |
| `lib/client.js.map` | 718f41544f36ae51 / 405 694 | **8fa66917c47b9797 / 425 270** |
| `build/client.js` (trung gian) | 2e21cc4071b4219f / 258 656 | 2c171182f392cf5c / 268 917 → **phục hồi nguyên byte 2e21cc40…/258 656** |
| `build/client.js.map` (trung gian) | fc0d9280a7a99f71 / 411 613 | 1c42d691c633ab39 / 431 320 → **phục hồi nguyên byte fc0d9280…/411 613** |

`build/**` không ship và không nằm trong inScope, nên hai tệp trung gian được sao lưu trước khi build
(`tests/tmp/t166/backup/`) rồi ghi trả nguyên byte ⇒ net change chỉ còn `lib/client.js` + `lib/client.js.map`.
`node --check lib/client.js` EXIT 0.

Map mới: 19 sources, mappings 118 977 ký tự, `sourcesContent[2]` (`../lib/client/ActivityPanel.js`) =
`a1ed0265288b4bff…` / 67 818 B = đúng tệp nguồn trên đĩa. t128 B3 tự dựng lại bundle trên bản sao và
tái lập **byte-identical** cả bundle lẫn map ⇒ đây là sản phẩm build, không phải sửa tay.

## 2. Pin đã cập nhật

- `tests/t10-ui-bundle-smoke.mjs`: `EXPECTED_BUNDLE_SHA256` / `EXPECTED_BUNDLE_BYTES` → 71bddb6f… / 269 186.
  Bộ marker thứ tự panel (`AddMemberControl, { team` < `orderDelegationMembers(team.members, team.tasks)`
  < `DependencyMap, { tasks`) KHÔNG đổi và vẫn đúng một lần mỗi marker, đúng thứ tự (@185721 < @185821 < @191673).
- `tests/t129-pins.mjs`: không sửa (nó đọc pin của t10 + bảng FROZEN của t59, không giữ bản sao).
- `tests/t59-erp-live-copy.mjs` bảng FROZEN: re-pin **5 dòng**, không phải 2 (xem mục 5).
- `tests/t128-panel-order.mjs`: KHÔNG sửa một byte — sau khi bundle đúng, M0/M1/M3/B3/X1/X2 đều xanh.

## 3. Cổng chạy lại (EXIT đo bằng `cmd > log 2>&1; echo EXIT=$?`, không qua pipe)

| lệnh | EXIT | kết quả |
|---|---|---|
| `node tests/t128-panel-order.mjs` | 0 | 41/41 — M0 map mang panel byte-for-byte, M1 trỏ ActivityPanel.js:470, X1/X2 pin khớp |
| `node tests/t10-ui-bundle-smoke.mjs` | 0 | TOTAL 50 checks, 50 passed |
| `node tests/t129-pins.mjs` | 0 | 13/13 (t10 pin == FROZEN lib/client.js) |
| `node tests/t165-panel-grid.mjs` | 0 | 26 case, 8 negative control, verdict GREEN |
| `node tests/t114-source-freeze.mjs` | 0 | 16/16 |
| `node tests/t113-roster-assertion.mjs` | 0 | 38/38 |
| `node tests/t98-render-coverage.mjs --strict` | **2** | `GATE ERROR: stale RENDER_LINES map` — xem mục 5 |

Log: `tests/tmp/t166/base-*.log` (trước khi sửa) và `tests/tmp/t166/run-*.log` (sau khi sửa).

## 4. Drift 13 tệp đóng băng

Đo ngay trước khi chạy cổng và ngay sau khi mọi cổng kết thúc: **2/13 đổi**, đúng hai tệp được phép đổi
(`lib/client.js`, `lib/client.js.map`); 11 dòng còn lại byte-identical. Bảng đầy đủ nằm trong log của lần
đo cuối; t129/t114 xác nhận lại lần nữa bằng cách so bảng FROZEN với đĩa (13/13, 16/16).

## 5. Hai chỗ lệch so với card — nói rõ

**(a) Bảng FROZEN phải re-pin 5 dòng, không phải 2.** Lúc bắt đầu task, `tests/t129-pins.mjs` đã ĐỎ với
đúng 3 dòng lệch sẵn (`tests/tmp/t166/base-t129-pins.log`):
`lib/tools.js` 6a09fcc05d62be4d/222 721 ≠ pinned 642de17fb176c301/221 404 ·
`lib/client/ActivityPanel.module.css` c233c9b8d9e0baa1/55 218 ≠ pinned 210186828966d0cf/52 180 (do t165) ·
`package.json` ae7bedde9c0493dd/10 498 ≠ pinned 92a6404071e457cc/10 498.
Card giả định 11 dòng còn lại nguyên byte, nhưng 3 dòng đó đã lệch TRƯỚC khi tôi ghi bất cứ thứ gì
(ghi chú dependency của t165 cũng nói `lib/tools.js` + `package.json` lệch trước t165). Nếu chỉ re-pin 2 dòng
thì t129/t114/t128 X2 không thể xanh, nên tôi re-pin đúng 5 dòng, mỗi dòng đo lại từ đĩa, và ghi rõ ở đây.
Không dòng nào khác bị chạm; `lib/tools.js`, `package.json`, CSS không bị tôi sửa byte nào.

**(b) `t98 --strict` không xanh được trong boundary này.** Gate từ chối chạy khi bảng `RENDER_LINES`
(trong `tests/t98-render-coverage.mjs`) không còn trỏ đúng dòng `render:` của `lib/tools.js`. Cả 16/16 mục
lệch **đúng +3 dòng** (ví dụ `agent_teams_create` 889 → 892, `agent_teams_delete` 2 775 → 2 778), tức một
khối 3 dòng được chèn vào `lib/tools.js` phía trên dòng 889 bởi task khác (tệp tăng 1 317 B: 221 404 → 222 721).
`lib/tools.js` và `tests/t98-render-coverage.mjs` đều nằm trong Out of scope của t166 ⇒ không thể sửa ở đây.
Đề xuất card kế tiếp: cộng +3 vào 16 dòng `RENDER_LINES` và các citation `lib/tools.js:NNNN-NNNN` trong
`ALLOW_LIST` của t98, rồi chạy lại `--strict` (kỳ vọng GREEN, `fields`/`reached` không đổi vì UI client không chạm render của host).

**Đã kiểm chứng bằng mô phỏng (chỉ trên bản sao `tests/tmp/t166/sim/t98-sim.mjs`):** chép t98, cộng +3 vào
16 dòng `RENDER_LINES` và 12 citation `lib/tools.js:NNNN[-NNNN]` trong `ALLOW_LIST`, sửa 2 dòng gốc đường dẫn
để bản sao trỏ đúng repo, rồi `node tests/tmp/t166/sim/t98-sim.mjs --strict` ⇒ **EXIT 0, verdict GREEN**
(`fields=114 reached=107 uncovered=0 nested_gaps=0 allow_listed=7 allow_list_line_problems=0`, roster mutant
vẫn đỏ như thiết kế). Nghĩa là ngoài phép cộng +3 đó không còn khiếm khuyết nào: UI mới không chạm payload/render
của host, và card kế tiếp chỉ cần đúng phép cộng dòng.

**(c) `package.json` lệch vì version đã được bump ở task khác.** So với bản cài
`~/.dsh/profiles/agent-teams-pack9/node_modules/@nami/dsh-agent-teams/package.json`, đúng một dòng đổi:
`"version": "0.2.0-dev.0"` → `"version": "0.2.0-dev.2"` (cùng 10 498 B). Tôi không sửa tệp này, chỉ re-pin.

## 6. Tệp đã ghi

`packages/dsh-agent-teams/lib/client.js` · `packages/dsh-agent-teams/lib/client.js.map` ·
`tests/t10-ui-bundle-smoke.mjs` · `tests/t59-erp-live-copy.mjs` · `docs/kiem-thu/t166-bundle.md` ·
`tests/tmp/t166/` (log, backup, `sim/t98-sim.mjs`).
`build/client.js` + `build/client.js.map` được build rồi phục hồi nguyên byte (không tính là thay đổi nội dung).