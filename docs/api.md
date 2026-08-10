# HTTP API

除 `GET /healthz` 和登录外，请携带 `Authorization: Bearer <token>`。

## 认证

- `POST /api/v1/auth/login`：`{"username":"admin","password":"..."}`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`
- `PATCH /api/v1/me/password`：修改本人密码，需要当前密码

## 网页设置

- `GET /api/v1/settings`：返回当前角色可见的遮罩状态，不返回秘密
- `PATCH /api/v1/settings`：管理员保存全局模型与平台配置；空秘密保留原值，`clearFields` 显式清除
- `PATCH /api/v1/me/credentials`：学生保存自己的平台 Cookie

模型与 Cookie 推荐由用户登录网页后台亲自设置。API 响应只包含 `apiKeySaved`、`luoguSaved`、`vjudgeSaved`、`atcoderSaved` 等布尔状态。

## 学生与额度（管理员）

- `GET /api/v1/students`
- `POST /api/v1/students`：`{"username":"s1","password":"...","daily":2,"weekly":8}`
- `PATCH /api/v1/students/:username`
- `DELETE /api/v1/students/:username`
- `GET /api/v1/students/:username/quota`
- `PATCH /api/v1/students/:username/quota`：`{"daily":3,"weekly":10,"temporary":1}`

## 任务

- `GET /api/v1/workflows`
- `POST /api/v1/jobs`：返回 `202 Accepted`
- `GET /api/v1/jobs`
- `GET /api/v1/jobs/:id`
- `GET /api/v1/jobs/:id/logs`
- `GET /api/v1/jobs/:id/artifacts`
- `GET /api/v1/jobs/:id/artifacts/:filename`
- `DELETE /api/v1/jobs/:id`

错误统一为 `{"error":{"code":"...","message":"..."}}`。

`GET /api/v1/workflows` 会返回 `ready`、`missing` 与 `readinessMessage`。即使绕过网页，后端也会用 `WORKFLOW_CONFIGURATION_REQUIRED` 拒绝缺少配置的任务。
