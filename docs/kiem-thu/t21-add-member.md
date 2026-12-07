# t21 — E2E thêm member thủ công: preflight chứng minh overlay bằng HÀNH VI

Tệp suite: `tests/t21-add-member-e2e.mjs` · helper: `tools/test/lib/dsh-cli.mjs` · task: t175 (nối tiếp t173 đã bị cancel).

## 1. Vấn đề

Preflight cũ chứng minh overlay `--patch` bằng cách đọc stdout của `dsh --profile agent-teams-test --patch caps.yml --dump-config`
rồi tìm dòng `maxMembers: 2` / `maxManualMembers: 2`. Trên host CLI mới bước đó **không còn là bằng chứng**:
cùng một lệnh, cùng một profile, đo hai lúc khác nhau cho hai kết quả khác nhau mà **exit code vẫn là 0**:

| Lúc đo | exit | stdout | stderr |
| --- | --- | --- | --- |
| profile root khoẻ | 0 | **26 953 byte** (có dòng `- id: agent-teams … maxMembers: 2 / maxManualMembers: 2`) | 76 byte: `dsh: [C:\Users\thang\.dsh\cordis.patch.yml] patch: entry "locale" not found` |
| profile root đang bị tạo lại (`C:/Users/thang/.dsh/profiles/agent-teams-test/cordis.yml` mtime 2026-12-07T12:35:34) | 0 | **0 byte** | 0 byte |

Hệ quả: phép kiểm `overlayApplied` biến thành phép kiểm **stdout**, mà stdout rỗng thì hoặc làm suite đỏ oan,
hoặc (nếu ai đó nới lỏng) trở thành PASS giả. Cả hai đều sai: overlay có tới cấu hình hay không là chuyện
**hành vi của plugin**, không phải chuyện launcher in được bao nhiêu byte.

## 2. Nguyên nhân

- Launcher compose profile từ `cordis.yml` + `cordis.patch.yml` của từng bundle. Khi tệp root chưa sẵn sàng, compose ra cấu hình rỗng
  và tiến trình vẫn thoát 0 — không có tín hiệu lỗi nào trên exit code.
- `--dump-config-schema` không thay thế được: chạy trần trụi trả exit 1 `error: --profile <name> is required`.
- `--help` mức app (headless) không có cờ in cấu hình hiệu lực.
- Giá trị mặc định của plugin là `maxManualMembers: z.natural().min(1).default(12)` (`packages/dsh-agent-teams/lib/index.js:103`),
  nên một cap **1** quan sát được trong phiên thật chỉ có thể đến từ overlay — đó là chỗ dựa của thiết kế mới.

## 3. Cách kiểm mới: chứng minh bằng HÀNH VI

Preflight boot **một phiên headless thật** trên profile `agent-teams-test` với overlay `caps-preflight.yml`
(`maxMembers: 1`, `maxManualMembers: 1`) và giao cho captain một prompt cố định:

```
create team "t21-preflight-probe"          (plan rỗng)
add_member probe-a                          (on-task)
add_member probe-b                          (on-task)
PREFLIGHT_PROBE_DONE
```

`add_member` có `activation: 'on-task'` (`lib/tools.js:1283-1287`) nên probe **không spawn child** — nó chỉ cần tới
phép kiểm cap. Cổng đạt khi và chỉ khi:

1. phiên thoát `status === 0`, và
2. trong transcript có **đúng thông điệp từ chối do plugin ship**: `team "t21-preflight-probe" is at its manual member cap (1)`
   (`lib/tools.js:3172`), và
3. con số trong thông điệp bằng **1** — giá trị của overlay, không thể là default 12.

Đối chứng âm nằm ngay trong **cùng một stream**: cùng transcript đó được hỏi thêm “có phải cap 2 không?”
(`negativeControl.expectCap = 2`). Nếu nó cũng khớp thì phép kiểm mù ⇒ suite ném
`preflight negative control is blind`. Ngoài ra có mode chạy riêng để chứng minh đối chứng âm **đỏ thật**:

```
node tests/t21-add-member-e2e.mjs --preflight-only              # chỉ probe, exit 0 khi overlay CHỨNG MINH được
node tests/t21-add-member-e2e.mjs --preflight-only --no-overlay  # boot KHÔNG kèm --patch; probe phải ĐỎ, exit 0 = đối chứng âm đúng
```

`--dump-config` **vẫn được chạy**, nhưng chỉ để chẩn đoán: `preflight()` ghi `dump-caps.txt` kèm
`{status, stdoutBytes, stderrBytes, stderrHead, row}` vào `run-meta.json` và **không** dùng nó để kết luận.
Dòng in ra nói rõ điều đó: `--dump-config printed N byte(s), row present (diagnostics only)`.

## 4. Bằng chứng đo được (2026-12-07)

### 4.1 Chạy đầy đủ — `node tests/t21-add-member-e2e.mjs` ⇒ **EXIT 0**

```
preflight: overlay PROVED by behaviour, not by stdout — Error: team "t21-preflight-probe" is at its manual member cap (1)
preflight: negative control RED as required (same stream asked for cap 2); --dump-config printed 26953 byte(s), row present (diagnostics only)
preflight: profile mounts link:E:/Project/Agent-Team/packages/dsh-agent-teams, --patch overlay applied (proved by behaviour, maxMembers=2, maxManualMembers=2)
…
PASS A5  the add beyond the cap (=2) was refused with the cap in the message and wrote no row
       evidence: tool_result: Error: team "e2e-addmember" is at its manual member cap (2) | worker-c in roster: no
verdict PASS — proved A1,A2,A3,A4,A5,A6,A7; unproved none
```

- run dir: `tests/tmp/e2e-addmember/2026-12-07T05-40-15` (log: `tests/tmp/t173/full-run.log`)
- probe: `preflight-probe.json` ⇒ `{ ok: true, sessionStatus: 0, commands: 3, elapsedMs: 16419, refusal: { found: true, cap: 1, memberName: "probe-b" } }`
- phiên chính: `exit=0 in 127985 ms`; A5 đỏ đúng cap **2** (giá trị overlay của `caps.yml`), trong khi default của plugin là 12.

### 4.2 Đối chứng âm — `--preflight-only --no-overlay` ⇒ **EXIT 0** (probe ĐỎ, đúng vai)

```
preflight-only: overlay=false, expectCap=1 ⇒ RED
observed tool result: Member "probe-b" added (starts with its first ready task, opencode-go/kimi-k2.7-code, status idle).
```

Log: `tests/tmp/t173/preflight-neg.log`. Không có overlay thì member thứ hai **được thêm thật** (cap default 12)
⇒ phép kiểm hành vi đỏ, và nó đỏ vì đúng lý do — chứ không phải vì phiên chết.

### 4.3 Hồi quy

- A1..A7 vẫn PASS như trước khi vá (A1 worker-a `bcd99d8f…`, A3 worker-b `959eb0fc…` route `opencode-go/deepseek-v4.1-flash` (high),
  A4 `t2=completed/attempt 1`, A6 trùng tên bị từ chối, A7 HTTP 200 + 409 kèm `spawnError` trung thực của host tổng hợp).
- `node --check` cả hai tệp = EXIT 0.
- `packages/dsh-agent-teams/lib/tools.js` **không đổi**: `6a09fcc05d62be4d007e6f3b4fcfb8ca6c87c88d2f74e21acb9cd13f88aeae62` / 222 721 B.

## 5. Giới hạn còn lại

1. Probe tin vào **chuỗi thông điệp** của plugin (`is at its manual member cap`). Nếu ai đó đổi câu chữ, probe đỏ
   dù overlay vẫn đúng — đây là chỗ đánh đổi có chủ ý: thà đỏ và phải đọc lại, còn hơn xanh giả.
2. Probe tốn **1 boot** (~16 s) cho mỗi lần chạy suite; `--preflight-only` là đường rẻ để kiểm lại mà không chạy A1..A7.
3. Cap 1 chỉ chứng minh overlay tới được `maxManualMembers`. Nó **không** chứng minh `maxMembers` — đường đó đã có A1/A2 lo.
4. Nếu host đổi để compose rỗng lại **thoát khác 0**, suite vẫn đúng (probe sẽ đỏ vì `status !== 0`), nhưng thông điệp lỗi
   sẽ là `the --patch overlay could not be PROVED by behaviour …` chứ không phải lỗi compose — đọc kỹ trước khi kết luận.
5. `--dump-config` giữ vai chẩn đoán, nên stdout 0 byte **không** làm suite đỏ; nó chỉ hiện trong `run-meta.json`.
   Ai muốn kiểm host CLI thì đọc `preflight.dump` ở đó.
