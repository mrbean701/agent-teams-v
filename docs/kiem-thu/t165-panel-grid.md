# t165 — Panel mới: dependencies 5 cột · Overall progress 3×20 · dải member · collapse thật

Vòng 26 · task t165 · attempt `b28bb675-b28f-4687-8296-2cef891d8a6a` · dev-ui-goat.
Nguồn yêu cầu: m08905 (người dùng) → 4 quyết định chốt trong brief m02671.

## 1. Ba nhóm helper thuần (activity-model.js)

### 1.1 gridDagLayout — lưới 5 cột, điền trái→phải, trên→dưới
`gridDagLayout(tasks, { columns = 5, nodeWidth, nodeHeight, columnGap, rowGap })`

- Ô của task thứ `i` (0-based) trong **thứ tự mảng `tasks`**: `column = i % columns`, `row = floor(i / columns)`;
  `x = column * (nodeWidth + columnGap)`, `y = row * (nodeHeight + rowGap)`. Không có `createdAt` trong DTO — thứ tự tạo
  chính là thứ tự mảng (đã đối chiếu 123/123 task ERP).
- Trả `{ width, height, columns, nodes: [{ task, column, row, x, y, width, height }], edges: [{ from, to, path }] }`.
- `edges` CHỈ sinh cho cặp khai trong `task.dependencies` mà cả hai đầu đều có trên lưới (self-loop bị bỏ). Task độc lập
  không có cạnh nào.
- `gridEdgePath(from, to)` vẽ đường elbow:
  - đích ở **bên phải** nguồn (`to.x > from.x + 24`): ra mép phải nguồn, đi ngang 12 px, hạ/ nâng xuống làn giữa hai hàng,
    sang ngang tới `to.x - 12`, vào mép trái đích;
  - đích ở **hàng sau, cột trước hoặc cùng cột**: xuống đáy nguồn, sang `to.x + to.width / 2`, vào mép trên đích.
  - Mọi bước dùng toạ độ tuyệt đối của icon, không âm trên lưới hợp lệ (ca A2b kiểm từng số trong chuỗi path ≥ 0).

Toạ độ đo được (nodeWidth 164, nodeHeight 76, gap 36/16 → bước cột 200, bước hàng 92):

| ca | tasks | kết quả |
| --- | --- | --- |
| 6 task | 5 cột | task 6 (index 5) ⇒ **hàng 1, cột 5** = (800, 0) |
| 7 task | 5 cột | task 7 (index 6) ⇒ **hàng 2, cột 1** = (0, 92) |
| 7 task, nodeWidth 100, gap 20 | — | task 3 ⇒ (240, 0); task 6 ⇒ (0, 50) |

### 1.2 progressWindow — cửa sổ 60 task mới nhất
`progressWindow(tasks, { rows = 3, columns = 20, expanded })` ⇒ `{ total, shown, hidden, tasks }`.

- Mặc định `shown = min(total, rows * columns)`, lấy **đuôi** mảng: `tasks.slice(total - shown)` ⇒ giữ thứ tự tạo TĂNG dần
  nên task mới nhất nằm ở ô cuối hàng 3; `hidden = total - shown`.
- 61 task ⇒ `shown 60, hidden 1`, cửa sổ bắt đầu T1 và kết thúc T60 (task T0 cũ nhất bị rơi).
- `expanded === true` (nút "xem tất cả") ⇒ `shown = total, hidden = 0`.

### 1.3 sortProgressTasks — sắp xếp không đổi tập
`sortProgressTasks(tasks, mode)` với `'newest'` (mặc định, trả nguyên thứ tự tạo tăng dần) và `'status'`
(nhóm theo `PROGRESS_STATUS_WEIGHT`: in_progress 0 → claimed 1 → pending 2 → failed 3 → cancelled 4 → completed 5, sort ổn
định nên trong cùng trạng thái vẫn giữ thứ tự tạo). Cả hai trả **mảng mới** cùng phần tử, không lọc.

### 1.4 orderedMembersByRecency — dải member và danh sách member
`orderedMembersByRecency(members, recency, rosterOrder, tasks)`

- Nền: `rosterOrder` nếu cùng độ dài với `members` (giữ nguyên hành vi `orderDelegationMembers`), ngược lại chính `members`.
- Ba nhóm theo `memberActivityBucket`: **running** (đang `working` hoặc có task pending/claimed/in_progress) →
  **asleep** (đã kích hoạt: `id !== ''` hoặc status `removed`) → **never** (chưa kích hoạt, `id === ''`).
- Trong mỗi nhóm: member có mốc "vừa chạy" (`recency` Map/object: tên → số thứ tự) đứng trước, mốc mới hơn trước; member
  không có mốc giữ thứ tự nền.

## 2. ActivityPanel.js

### 2.1 DependencyMap
- Bỏ hẳn nhánh `usesParallelTaskGrid` (CSS-grid không cạnh) và `compactDagLayout`: luôn dùng `gridDagLayout` 5 cột
  (`columns: GRID_DAG_COLUMNS`), node 164×76 khi `workspace`, 92×30 khi compact.
- `svg.dagEdges` **luôn** render; `dagCanvas` mang `data-layout="grid"` và `style={{width, height}}`.
- Nhãn tiêu đề/gợi ý giữ nguyên khoá i18n: `chained = layout.edges.length > 0` ⇒ có cạnh dùng `dependency.title` +
  `dependency.hint.chain` / `workspace.dependencies`, không cạnh dùng `dependency.parallel` + `dependency.hint.parallel`.

### 2.2 ProgressOverview
- `ol.progressGrid[data-progress-grid][data-progress-window][data-expanded]` với tối đa 3×20 `li.progressChip`
  mang `data-task-chip`, `data-state`, `data-verdict-stale`, `title` = nhãn task.
- Thanh công cụ: `span.progressWindowNote` ("mới nhất {shown}/{total}") + `select.progressSort[data-progress-sort]`
  (newest/status) + `button.progressExpand[data-progress-expand]` (mở rộng/thu về).
- Dải member: `div.progressMembers[data-progress-members]` với `span.progressMemberChip[data-member-chip][data-member-state]`.
- Giữ nguyên `data-progress-summary`, legend, `span.progressSegments` (map toàn bộ task) và `span.progressSummary` —
  phần này là hợp đồng với t62 (số khoá CSS) và t128.

### 2.3 TeamSection — collapse và recency
- Recency: `useRef(new Map())` + `useRef(new Set())` + `useRef(0)`; `useEffect` theo `runningKey` (chữ ký
  "working?" của từng member) gán mốc tăng dần cho member **chuyển sang** working rồi `setWakeTick` để render lại.
  Panel tự ghi mốc, không đổi schema host; mốc sống trong bộ nhớ của lần mount.
- Danh sách: `rosterOrder = orderDelegationMembers(team.members, team.tasks)` (literal giữ cho t128) →
  `orderedMembers = orderedMembersByRecency(...)`; `visibleMembers = membersOpen ? orderedMembers : []`.
- Collapse: cổng render đổi từ `(membersOpen || visibleMembers.length > 0) &&` sang **`membersOpen &&`** ⇒ khi đóng, DOM
  không còn `div.delegationTree` lẫn `data-member-row` nào, chỉ còn nút `data-members-toggle` (kèm số lượng) và dải
  member của Overall progress. Nút đổi nhãn `members.expandAll` ("xem tất cả (N)") khi còn member bị ẩn.

## 3. CSS + i18n
- 11 khoá mới: `progressHead progressGrid progressChip progressTools progressWindowNote progressSortLabel progressSort
  progressExpand progressMembers progressMemberChip progressMemberDot` — tất cả có rule `.aYQbCq_*` (ca A7).
- Rule được chèn ngay trước `.aYQbCq_panelColumnMain{`, nên ba rule đuôi tệp mà t128 canh (panelColumnMain +
  `[data-workspace-team]>.dependencySection` + container `width>=800px`) vẫn nằm ở cuối tệp, byte không đổi.
- locales.js (zh + en): `progress.window`, `progress.windowAll`, `progress.sort`, `progress.sort.newest`,
  `progress.sort.status`, `progress.expand`, `progress.collapse`, `progress.members.aria`, `members.expandAll`.

## 4. Bộ kiểm `tests/t165-panel-grid.mjs` — 26 ca, EXIT 0

| ca | nội dung |
| --- | --- |
| A1 | 7 task/5 cột ⇒ `r1c1 r1c2 r1c3 r1c4 r1c5 r2c1 r2c2`; canvas 964×168 |
| A1n | đối chứng âm: `columns: 4` ⇒ task 6 rơi xuống `r2c1` |
| A1b | nodeWidth 100/gap 20 ⇒ toạ độ (240,0) và (0,50) |
| A2 | cạnh đúng cặp: `t1->t2 t1->t6`, không cạnh cho task độc lập |
| A2b | mọi số trong mọi path ≥ 0 và nằm trong khung canvas |
| A2n | đối chứng âm: bỏ hết `dependencies` ⇒ 0 cạnh |
| A3 | 60 task ⇒ shown 60 / hidden 0, T0…T59 |
| A3b | 61 task ⇒ hidden 1, đầu T1, cuối T60 (task cũ nhất bị rơi) |
| A3n | `expanded` ⇒ shown 61 |
| A4 | sort `status` nhóm theo trạng thái, tập phần tử không đổi |
| A4b/A4n | mặc định `newest` = thứ tự tạo; sort không làm mất/ thêm task |
| A5 | thứ tự running → asleep → never + recency đẩy member vừa chạy lên |
| A5n | không có mốc ⇒ giữ thứ tự roster |
| A5b | member idle nhưng có task đang mở vẫn bị xếp nhóm running |
| A6 | SSR: mở ⇒ danh sách đầy đủ, đã sort |
| A6b | SSR: đóng ⇒ 0 `data-member-row`, không `delegationTree`, vẫn có toggle + dải member |
| A6c | SSR: lưới 3×20 + select sort + nút expand + dải member có mặt |
| A6d | cổng nguồn: chỉ `membersOpen &&`, không còn OR-gate |
| A6n | đối chứng âm: khôi phục OR-gate trong bản copy ⇒ cùng vị từ đỏ |
| A7/A7n | 11 khoá CSS đều có rule; đổi tên một rule ⇒ khoá bị báo thiếu |
| A8/A8n | 8 neo t128 đúng 1 lần & đúng thứ tự; đổi tên call site ⇒ neo gãy |
| A9 | `node --check` xanh 3 tệp |
| T1 | ≥14 ca và mọi đối chứng cấu trúc đều "applies" |

Lệnh: `node tests/t165-panel-grid.mjs` ⇒ `SUMMARY grid_columns=5 progress=3x20 cases=26 failed=0 negative_controls=8`,
`verdict GREEN`, EXIT 0. Log: `tests/tmp/t165/last-run.txt`, HTML dựng: `tests/tmp/t165/render.html`.

## 5. Hồi quy đã chạy

| lệnh | kết quả |
| --- | --- |
| `node tests/t165-panel-grid.mjs` | 26/26, EXIT 0 |
| `node tests/t62-css-completeness.mjs` | 27/27, EXIT 0 (`:focus-visible=21/21 :hover=17/16 :disabled=12/12 :active=4/4`) |
| `node --check` activity-model.js · ActivityPanel.js · locales.js | cả ba OK |

## 6. Giới hạn (nói thẳng)

1. **Chưa build.** t165 cấm `build/build.mjs`, nên `lib/client.js` vẫn là bundle của t150. t128 ca B3
   ("build trên bản copy tái tạo đúng bundle") đỏ vì thế, và X2 sẽ đỏ ở dòng
   `lib/client/ActivityPanel.module.css` cho tới khi t166 rebuild + re-pin 13 dòng FROZEN.
2. **Hai dòng FROZEN lệch trước t165** (không do task này): `lib/tools.js` 6a09fcc0…/222 721 so với pinned
   642de17f…/221 404 và `package.json` ae7bedde…/10 498 so với pinned 92a64040…/10 498 — do task khác ghi; t166 phải re-pin.
3. **t62 M-FLOOR ghim `:focus-visible` ĐÚNG BẰNG 21** (tests/t62-css-completeness.mjs:233). Vì vậy bản vá này **không**
   thêm focus ring mới cho `progressSort`/`progressExpand`; hai điều khiển vẫn focus được bằng kiểu mặc định của trình
   duyệt. Muốn thêm focus ring phải sửa t62 trong cùng task.
4. **Mốc recency là bộ nhớ lần mount**: reload panel ⇒ quay về thứ tự roster cho tới lần member chuyển trạng thái kế tiếp.
   Đây là hệ quả của quyết định 4 (không đổi schema host, panel tự ghi mốc).
5. **Thứ tự tạo = thứ tự mảng `tasks`**; nếu host sau này trả mảng đã sort khác đi thì cửa sổ 60 và "mới nhất" đi theo
   thứ tự đó, không theo đồng hồ.

## 7. V31-F1 (t172) — cổng canh SỐ CỘT thật của panel

**Lỗ hổng audit vòng 31** (`docs/audit/closure-vong-31.md`): mọi ca của suite truyền `{ columns: 5 }` cho helper, còn
panel gọi helper bằng hằng `GRID_DAG_COLUMNS` (`lib/client/ActivityPanel.js:263-265`). Audit đổi 5 → 4 trên bản sao và
suite vẫn GREEN — cổng mù với số cột sản phẩm thật sự render.

**Bản vá** — ca mới `A1c` đọc số cột từ CHÍNH nguồn panel, không phải từ tham số của test:

1. cắt vùng `function DependencyMap(...)` → `function TeamSection(` trong `ActivityPanel.js`;
2. lấy mọi token `columns: <token>` trong vùng đó (chỉ DependencyMap — lưới progress có `columns: PROGRESS_COLUMNS`
   riêng nên bị loại bằng cách giới hạn vùng, ca này từng đỏ vì bắt nhầm token đó);
3. đòi ĐÚNG 2 call site, cả hai đều là `GRID_DAG_COLUMNS`, không có literal nào;
4. đọc `const GRID_DAG_COLUMNS = N;` từ `activity-model.js` nằm CẠNH panel đang kiểm và đòi `N === 5`.

Biến môi trường `T165_PANEL` cho phép trỏ cả suite vào một bản sao; `activity-model.js` được đọc từ thư mục của bản sao
đó, nên bản sao phải chép cả hai tệp.

**Đối chứng âm chạy thật trên đĩa** (`tests/tmp/t172/`, nguồn thật không bị chạm):

| phép đột biến | lệnh | EXIT | thông điệp |
| --- | --- | --- | --- |
| M1: `const GRID_DAG_COLUMNS = 5;` → `4` trong `tests/tmp/t172/constant4/activity-model.js` | `T165_PANEL=tests/tmp/t172/constant4/ActivityPanel.js node tests/t165-panel-grid.mjs` | **1** | `the panel grid has 4 columns, expected 5` |
| M2: `columns: GRID_DAG_COLUMNS,` → `columns: 4,` trong `tests/tmp/t172/literal4/ActivityPanel.js` | `T165_PANEL=tests/tmp/t172/literal4/ActivityPanel.js node tests/t165-panel-grid.mjs` | **1** | `DependencyMap hard-codes columns:4/4 instead of the shared constant; DependencyMap calls gridDagLayout with columns:none` |

Trong lần chạy M1, ca `A1cn` báo `applies=false` và `T1` đỏ theo: trên bản sao đã đột biến thì phép đột biến trong bộ nhớ
không còn gì để làm — đó là dấu hiệu "đang chạy trên bản sao", không phải lỗi sản phẩm.

**Số đo trên nguồn thật:** `node tests/t165-panel-grid.mjs` ⇒ **28 ca** (26 ca cũ + `A1c` + `A1cn`), **9 đối chứng âm**
(8 cũ + `A1cn`), `SUMMARY grid_columns=5 progress=3x20 cases=28 failed=0 negative_controls=9`, `verdict GREEN`, EXIT 0.

## 8. V31-F2 (t172) — re-pin dải dòng của t99

`tests/t99-render-parity.mjs` ca `a5` khẳng định entry ALLOW_LIST của `agent_teams_edit_plan.team_id` trong
`tests/t98-render-coverage.mjs` trỏ đúng dải dòng render:

- **trước:** `file: 'lib/tools.js:1142-1152'`
- **sau:** `file: 'lib/tools.js:1145-1155'`

Lý do: t169 cộng 3 dòng vào `lib/tools.js`, nên `render:` của `agent_teams_edit_plan` dời từ 1142 xuống 1145 (đo bằng
`grep -n "render:" packages/dsh-agent-teams/lib/tools.js` ⇒ 1145; t98 hiện ghi `1145-1155`). Phép kiểm giữ nguyên
(`assert.match` nguyên văn), chỉ đổi số. `node tests/t99-render-parity.mjs` ⇒ **11/11**, EXIT 0.

## 9. Giới hạn của bản vá t172

1. `A1c` canh **nguồn** panel, không canh bundle. Artifact vẫn do `tests/t10-ui-bundle-smoke.mjs` (hash+bytes đã ghim) và
   `tests/t128-panel-order.mjs` (build lại trên bản sao) canh; sửa tay bundle thì hai suite đó đỏ.
2. `A1c` đọc text, không thực thi: một refactor đổi tên vùng `function DependencyMap(` sẽ làm `regionOf` trả rỗng và ca
   này đỏ (báo `expected GRID_DAG_COLUMNS ... columns:none`) — cố ý fail-closed, phải cập nhật mốc cắt vùng cùng lúc.
3. Số cột vẫn là hằng dùng chung `GRID_DAG_COLUMNS`; muốn 4 cột thành thật thì phải đổi hằng và đổi cả kỳ vọng `5` ở đây,
   cộng `PROGRESS_*` nếu lưới progress đổi theo.
