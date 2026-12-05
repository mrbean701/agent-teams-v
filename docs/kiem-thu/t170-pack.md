# t170 — pack vòng 31 (version 0.2.0-dev.8), bản phát hành đầu tiên của panel mới

Mục đích: đóng gói bản phát hành có GIAO DIỆN MỚI (5 cột dependencies, lưới Overall progress
3x20 chip có sắp xếp + mở rộng, dải member, collapse ẩn hẳn) thành tarball cài được, và chứng minh
bằng số đo rằng byte trong BAN CÀI đúng là byte đang có trên đĩa. Vòng 31 / `0.2.0-dev.8` được chọn
vì `dist/vong-27..30` và `0.2.0-dev.1..dev.7` đã bị phiên opencode dùng trước — trùng số là lẫn hàng.

## 1. Version bump (thay đổi duy nhất ngoài suite/doc)
`packages/dsh-agent-teams/package.json`: `0.2.0-dev.2` -> `0.2.0-dev.8`.
bytes KHÔNG đổi: 10 498 (hai chuỗi cùng độ dài); sha256 `ae7bedde9c0493dd…` -> `e157241d3c1f29f7d944aa465bc902ae7de8e8bd0247a598339af4f6f6a94968`.

## 2. Tarball phát hành (đo lại từ đĩa, không chép)
- đường dẫn: `packages/dsh-agent-teams/tests/tmp/t170/run-t170-second/pack-a/nami-dsh-agent-teams-0.2.0-dev.8.tgz`
- sha256 `963d75f010e2af1bbc338ed03cadd2c17ff4b1d20741d355fa4c21393ccd75d7` · 2 263 108 B · 133 entry · 0 entry thư mục · 0 rác · 0 đường dẫn tuyệt đối
- lần chạy độc lập thứ hai: `run-2026-12-05T14-00-09Z/pack-a` cùng sha256/bytes/entries; `pack-b` (tiến trình con riêng) cũng cùng sha256 — ba tiến trình, một danh tính byte

## 3. Bảng đóng băng 13 tệp (ĐO MỚI tại HEAD, không chép bảng vòng 26)
| tệp | sha256 (16) | bytes |
|---|---|---|
| lib/tools.js | 6a09fcc05d62be4d | 222721 |
| lib/members.js | 50f558f8b207d874 | 102260 |
| lib/state.js | 56664c59ff400319 | 57508 |
| lib/snapshot.js | a2a87e1b0c0b34ea | 13986 |
| lib/index.js | 2d28e617f0683e42 | 45315 |
| lib/tool-names.js | e3def5db908dcbd5 | 808 |
| lib/client.js | 71bddb6ff4a56f4d | 269186 |
| lib/client.js.map | 8fa66917c47b9797 | 425270 |
| lib/types/members.d.ts | c53250ab41bff8c3 | 31769 |
| lib/types/snapshot.d.ts | 962f99a7bcb18b94 | 7627 |
| lib/types/tools.d.ts | 258c8b6a827a0838 | 8781 |
| lib/client/ActivityPanel.module.css | c233c9b8d9e0baa1 | 55218 |
| package.json | e157241d3c1f29f7 | 10498 |

Tệp thứ 14 (không tính điểm đóng băng, nhưng nằm trong bảng ba chiều): `lib/client/ActivityPanel.js` `a1ed0265288b4bff` / 67 818 B.

## 4. Năm dòng đã đổi so với vòng 26 (mọi dòng khác byte-identical)
`lib/tools.js` 642de17f/221 404 -> 6a09fcc0/222 721 (drain preflight) · `lib/client.js` 67d616a6/258 925 -> 71bddb6f/269 186 ·
`lib/client.js.map` 718f4154/405 694 -> 8fa66917/425 270 · `lib/client/ActivityPanel.module.css` 21018682/52 180 -> c233c9b8/55 218 ·
`package.json` 92a64040 -> e157241d (chỉ số version). Tám dòng còn lại SAME (A19 in ra đúng 5/8).

## 5. Cài đặt (ba chiều)
profile mới `agent-teams-pack26` (xem mục 9 vì sao không phải `pack22`): `isSymlink=false`, `isDirectory=true`,
`version=0.2.0-dev.8`, `npm exit=0`, dependencySpec và lockResolved đều là `file:` trỏ đúng tarball vòng 31:
`file:E:/Project/Agent-Team/packages/dsh-agent-teams/tests/tmp/t170/run-t170-second/pack-a/nami-dsh-agent-teams-0.2.0-dev.8.tgz`.
Bảng ba chiều **14/14 SAME** (tarball payload / bản cài / nguồn); payload scan so TOÀN BỘ entry: 133/133 khớp nguồn, 0 diff, 0 bỏ qua.

## 6. Boot thật trên bản ĐÃ CÀI (session-af01a4f0-6ffc-4ebe-944e-e78026223ec7, 6 tool call)
In nguyên văn từ status của bản cài:
```
Members (1 present + 1 removed):
Removed (1):
  - bob [qa] opencode-go/deepseek-v4.1-flash
Tasks (1):
  - t1 [pending] work findings 1 attempt 0 probe task -> captain
Team id: t170probe · phase: staged
```
Team được tạo bằng chính tool của bản cài (create -> remove_member -> status -> edit_plan -> update_task(findings) -> status),
boot exit 0, không hand-write state. Dòng findings ` findings 1` là bằng chứng t117 vẫn sống sau khi đóng gói.

## 7. Bằng chứng BYTE trong `lib/client.js` bản cài (269 186 B)
| marker | count | offset byte |
|---|---|---|
| `"data-layout": "grid"` | 1 | 173 534 |
| `gridDagLayout(` | 2 | 9 741 |
| `progressGrid` | 4 | 80 986 |
| `repeat(20, minmax(0,1fr))` (lưới 20 chip) | 1 | 81 021 |
| `progressMembers` | 4 | 83 032 |
| `data-progress-sort` | 1 | 164 075 |
| `data-progress-expand` | 1 | 164 533 |
| `data-progress-members` | 1 | 164 889 |
| `data-member-row` | 1 | 187 465 |
| `contain:size` | 1 | 84 251 |
| `max-height:56vh` (fallback) | 1 | 84 114 |
| `DependencyMap` (call site) | 1 | 191 834 |

ĐÃ BIẾN MẤT (đếm = 0, cả trong bundle lẫn trong `ActivityPanel.js` + `ActivityPanel.module.css`): `runningMembers`,
`data-panel-columns`, `panelColumns`, `panelColumnAside`, `--member-column-height`, `observeColumnHeight`, `memberColumnRef`.
Ghi chú kỹ thuật: sau biên dịch JSX, HTML literal `data-layout="grid"` không tồn tại — bundle chỉ có dạng prop
`"data-layout": "grid"`. Vì vậy phép kiểm bám dạng prop, không bám dạng HTML (nói đúng cái đang đo).

## 8. Đối chứng âm và chế độ `--analyze`
- `--analyze <run dir>`: tự hash lại tarball trên đĩa (`sha256Now=963d75f0… bytesNow=2263108 entriesNow=133`), đo lại bảng FROZEN tại lúc chấm (13/13 khớp), chấm 22/22, EXIT 0.
- `--negative`: bảng sạch EXIT 0; lật 1 byte `lib/tools.js` trong BẢNG (trong bộ nhớ) -> DIFF `applies=false delta=-1`; lật 16 hex `lib/members.js` -> `shaApplies=false`;
  giải nén payload rồi nối 1 byte vào `lib/state.js` -> DIFF `[payload] applies=true delta=+1`; và **lật 1 byte trong thân entry `package/lib/state.js` của BẢN COPY .tgz**
  (`offset=958016`, re-gzip, bản gốc không đụng): child `--analyze` trả `copyExit=1` + `payload diff lib/state.js kind=sha-differs`, bản gốc `originalExit=0`.
  Hai tiến trình thật: bảng sạch exit 0 (13/13), bảng bị sửa exit 1 (12/13). Tổng `caught=true`.

## 9. Lệch có khai báo: profile `pack26` thay vì `pack22`
Card ghi `agent-teams-pack22`, nhưng `~/.dsh/profiles/agent-teams-pack22` đã bị vòng 23 dùng (dependency trỏ `tests/tmp/t143/...tgz`);
các tên pack21/23/24/25 cũng đã có chủ (t140/t149/t151/t157). Xoá profile cũ sẽ phá bằng chứng của các vòng đó, nên task dùng tên TRỐNG
`agent-teams-pack26` và ghi rõ ở đây thay vì lặng lẽ ghi đè. Mọi tiêu chí của A6 (mới, không symlink, đúng version, lock `file:` trỏ tarball vòng 31) vẫn được kiểm nguyên.

## 10. Lan can chạy kèm (EXIT đo bằng `<lệnh> > log 2>&1; echo $?`, node thật, không qua pipe)
| lệnh | EXIT | ghi chú |
|---|---|---|
| `node packages/dsh-agent-teams/tests/t170-pack.mjs --fresh` | 0 | 22/22, run `run-2026-12-05T14-00-09Z` |
| `node packages/dsh-agent-teams/tests/t170-pack.mjs --fresh run-t170-second` | 0 | 22/22, cùng sha256 |
| `node packages/dsh-agent-teams/tests/t170-pack.mjs --analyze packages/dsh-agent-teams/tests/tmp/t170/run-t170-second` | 0 | 22/22 |
| `node packages/dsh-agent-teams/tests/t170-pack.mjs --negative` | 0 | 5 nhánh âm đều bắt |
| `node tests/t114-source-freeze.mjs` | 0 | 16/16 (bảng t59 parse 13 dòng khớp đĩa) |
| `node tests/t113-roster-assertion.mjs` | 0 | 38/38 |
| `node tests/t98-render-coverage.mjs --strict` (trong suite) | 0 | GREEN, fields=114 reached=107 uncovered=0 |
| `node tests/t10-ui-bundle-smoke.mjs` / `t128` / `t129-pins.mjs` (trong suite) | 0 / 0 / 0 | A18 |

## 11. Drift
Trong cửa sổ pack: **0/13** (cả hai lần chạy, in `drift sau pack=0` và `drift sau cài+boot=0`).
So với bảng đo ngay trước task: **1/14** — chỉ `package.json` (do chính task bump version); 13 tệp lib/types/css còn lại byte-identical.

## 12. Suite pack cũ sẽ đỏ (đúng thiết kế, KHÔNG sửa)
`tests/t157-pack.mjs`, `t151`, `t149`, `t143`, `t140`, `t135`, `t130`, `t121`, `t111`, `t108`, `t104`, `t100`, `t96`, `t92`, `t88`, `t84`, `t35`, `tests/t118-pack.mjs`, `tests/t126-released-bytes-boot.mjs`
— tất cả ghim hash nguồn hoặc tarball của vòng cũ; chúng là artefact lịch sử và đã nằm trong danh sách LEGACY của `tools/sweep-suites.mjs` (trừ các vòng chưa bị liệt kê).

## 13. Giới hạn trung thực
- `--fresh` chạy 2 lần, mỗi lần 2 pack (pack-a + pack-b ở tiến trình con) và 1 boot: tổng 4 pack, 2 boot — chạm trần card (6 pack / 2 boot).
- Boot dùng workspace tối thiểu `tests/tmp/t170/workspace`, KHÔNG dùng `E:/Project/ERP`.
- Marker panel đo trên bundle đã biên dịch; phép kiểm không đọc DOM thật trong GUI, chỉ đọc byte + witness của suite t128/t10 (đều EXIT 0).
