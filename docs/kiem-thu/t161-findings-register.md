# t161 — cổng sổ đăng ký finding (`docs/audit/findings-register.md`)

Công cụ `tools/check-findings.mjs` · suite `tests/t161-findings-register.mjs` (26 ca) · chạy trên BẢN SAO trong `tests/tmp/t161/cases` nên không bao giờ sửa sổ thật.

## Cổng kiểm gì
- Nguồn id = HỢP của `docs/audit/closure*.md` và `docs/log/AUDIT.md` (`\b(?:V\d+|VB)-F\d+\b`); sổ phải có ĐÚNG một hàng 8 cột cho mỗi id, trạng thái thuộc `CLOSED|OPEN|ACCEPTED|SUPERSEDED`.
- Hàng `CLOSED` phải có `đóng bởi` + `bằng chứng` khác rỗng.
- Nguồn thứ ba `docs/bao-cao-agent-teams.md` theo LUẬT KHOẢNG CÁCH (t164): một id chỉ được coi là có câu đóng khi cùng DÒNG có id + từ khoá đóng, dòng ngắn hơn 400 ký tự; từ khoá tính trong 80 ký tự SAU id hoặc 40 ký tự TRƯỚC id, và bị vô hiệu bởi phủ định (`KHÔNG ĐÓNG`, `chưa đóng`).
- `--strict`: còn `OPEN` ⇒ exit 1. Exit 2 = cổng hỏng (thiếu tệp / CLI sai), không phải vi phạm.

## t176 — ca `a26` bám nguồn thay vì hằng 35
Trước t176, `a26` kết bằng `assert.equal(p.closed, 35, "documented t164 total: 28 + 6 OPEN->CLOSED + 1 SUPERSEDED->CLOSED")`.
Con số 35 là ẢNH CHỤP của t164; nó đỏ khi sổ có thêm finding được đóng (hiện 37 CLOSED) dù cổng không hề sai — đúng lớp lỗi 'ghim số liệu sống' mà t176 phải bỏ.
Nay `a26`:
1. parse sổ bằng ĐÚNG cặp `isRow`/`cells` mà cổng dùng (dòng 276 cũ đã có sẵn `rows`);
2. `closedInRegister = rows.filter((c) => c[4] === 'CLOSED').length` — số CLOSED suy từ chính sổ;
3. `assert.equal(p.rows, rows.length)` — cổng thấy đúng số hàng mà test vừa parse;
4. `assert.equal(p.closed, closedInRegister)` — số CLOSED của cổng khớp sổ;
5. `assert.equal(p.closed + p.open + p.accepted + p.superseded, rows.length)` — phân hoạch đủ (như `a2`);
6. `assert.ok(p.closed >= 35, …)` — 35 còn lại như SÀN lịch sử của t164 (không thể tụt), không phải tổng cứng.
Phần vẫn ghim theo lịch sử (đúng, vì đó là NỘI DUNG t164 chứ không phải tổng): `V21-F2` và `V26-F1` phải `CLOSED` kèm trích nguyên văn dòng báo cáo (`docs/bao-cao-agent-teams.md:147` / `:104`), `V26-F2..F5` phải còn `OPEN`.

## Bằng chứng (t176)
| lệnh | kết quả |
|---|---|
| `node tests/t161-findings-register.mjs` | EXIT 0 — `# 26/26 passed, 0 failed` (sổ hiện có 37 `CLOSED`) |
| `node tools/sweep-suites.mjs --run` | EXIT 0 — `PASS=45 FAIL=0 LEGACY=21 UNCLASSIFIED=0 skipped(live)=10 skipped(pack)=13 WARN=0 WARN_FIXTURE=1 DRIFT=0` |

## Giới hạn trung thực
1. Cổng chỉ chứng minh SỔ KHỚP TÀI LIỆU (tập id, cột, trạng thái, bằng chứng khác rỗng); nó KHÔNG chứng minh nội dung từng hàng đúng hay việc đóng là xác đáng.
2. Luật khoảng cách 80/40 vẫn là heuristic văn bản: một câu đóng khuất quá xa id sẽ bị coi là `OPEN` (đúng như thiết kế, nhưng là giới hạn).
3. `a26` sau t176 không còn khẳng định tổng số CLOSED; muốn biết hôm nay có bao nhiêu thì đọc `p.closed` trong output `--json`, không đọc một hằng trong test.
4. Sàn `>= 35` chỉ bắt việc tụt số đóng; nó KHÔNG bắt việc một hàng bị đổi từ `CLOSED` sang `OPEN` nếu tổng vẫn ≥ 35.