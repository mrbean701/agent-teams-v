# Bản cài desktop sau phát hành vòng 31 — khởi động lại app và kiểm chứng

- Thời điểm đo: 2026-12-07 15:50–15:55 (giờ máy), UTC+7.
- Bản cài: profile `C:/Users/thang/.dsh/profiles/desktop/node_modules/@nami/dsh-agent-teams`.

## 1. Bộ byte đang cài (đo bằng node:crypto)

| Tệp | sha256 (16 ký tự đầu) | bytes |
|---|---|---|
| `lib/tools.js` | `6a09fcc05d62be4d` | 222 721 |
| `lib/client.js` | `71bddb6ff4a56f4d` | 269 186 |
| `lib/client.js.map` | `8fa66917c47b9797` | 425 270 |
| `lib/client/ActivityPanel.js` | `a1ed0265288b4bff` | 67 818 |
| `lib/client/ActivityPanel.module.css` | `c233c9b8d9e0baa1` | 55 218 |

- `package.json` version = **0.2.0-dev.8**; khớp bảng đóng băng 13 dòng của vòng 31.
- Marker giao diện mới có trong `lib/client.js` bản cài: `data-panel-column` ×1, `contain:size` ×1, `progressGrid` ×4, `progressMembers` ×4, `gridDagLayout` ×2.
## 2. Khởi động lại app (đã chạy thật)

Cách làm: helper `tests/tmp/restart-dsh.cmd` được tạo bởi **WMI** (`Invoke-CimMethod Win32_Process Create`), nên cha là `WmiPrvSE.exe` chứ không nằm trong cây tiến trình của harness.

Lý do phải dùng WMI: helper spawn `detached:true` + `unref()` từ `run_code` **bị giết cùng lượt** (job của harness đóng), không ghi được dòng log nào.

Nhật ký `tests/tmp/restart-dsh.log`:

```
14:36:37.93 scheduled
14:36:58.05 taskkill   (SUCCESS … kết thúc bằng PID 23944 rồi 20676)
14:37:03.25 start
14:37:03.26 start-issued
```

Cây tiến trình sau restart (đo bằng `Get-CimInstance Win32_Process`):

| Vai trò | PID | Bắt đầu | Cha |
|---|---|---|---|
| app chính | 11944 | 14:37:03 | 17672 (batch WMI) |
| host DSH | 6736 | 14:37:03 | 11944 |
| renderer | 4864 | 14:37:03 | 11944 |
| GPU | 1452 | 14:37:03 | 11944 |

- **Chỉ một instance app** đang chạy; các tiến trình còn lại là con của host 6736 (phiên member).
- Phiên chat của captain sống lại sau restart ⇒ harness khôi phục session; plugin nạp lại từ profile `desktop`.
## 3. Ảnh chụp màn hình (chụp thật bằng PowerShell + System.Drawing)

- `docs/kiem-thu/desktop-vong-31-sau-restart.png` — 1920×1080, 1 212 055 B: app mở lại sau restart, cửa sổ `LEAD - DeepSeek Harness`, chat khôi phục đúng nội dung trước khi tắt máy.
- `docs/kiem-thu/desktop-vong-31-panel.png` — 1920×1080, 1 060 017 B: sau khi bấm nút **View team** (điều khiển chuột qua `mouse_event`, cửa sổ đưa lên foreground bằng `SetForegroundWindow`), danh sách 9 phiên agent-teams hiện ra với token usage từng phiên.

## 4. Đã chứng minh / chưa chứng minh

- ĐÃ chứng minh: app tắt và mở lại đúng giờ hẹn; chỉ một instance; bản cài `0.2.0-dev.8` với đúng 5 hash ở §1; bundle chứa đủ marker bố cục mới; GUI sống và phiên chat được khôi phục.
- CHƯA chứng minh bằng ảnh: bố cục panel hai cột (dependencies 5 cột, progress 3×20 chip, dải member) **trong app thật sau restart**. Lý do: `windows_mcp_doctor` báo `computer use : OFF for this session` ⇒ không có `mcp__windows__*` để UIA/ảnh; UI Automation của Chromium chỉ thấy phần tử cấp cửa sổ (`LEAD - DeepSeek Harness | Chrome_WidgetWin_1`), không thấy nút trong web content.
- Bù lại: phần DOM của chính bundle này đã được chấm bằng máy ở `tests/t132-panel-runtime.mjs` (9/9) và `tests/t165-panel-grid.mjs` (28 ca) — hai suite render bundle bằng `react-dom/server` nên chứng minh thứ tự và số cột, không chứng minh pixel.
- Việc còn lại thuộc người dùng: mở trang Agent Teams trong app để nhìn bố cục mới, hoặc bật Computer Use cho phiên này nếu muốn tôi tự chụp.
