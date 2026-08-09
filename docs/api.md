# HTTP API

除 `GET /healthz` 和登录外，请携带 `Authorization: Bearer <token>`。

## 认证

- `POST /api/v1/auth/login`：`{"username":"admin","password":"..."}`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`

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
