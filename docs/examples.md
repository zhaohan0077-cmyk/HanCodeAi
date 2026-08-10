# API 示例

普通使用建议直接打开网页。以下接口用于自动化或与其他系统集成；不要把 token、API Key 或 Cookie 写入脚本仓库。

先登录并从响应中安全取得 `token`，保存为当前终端变量 `TOKEN`。

```bash
curl -s http://127.0.0.1:3927/api/v1/jobs -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"workflow":"luogu-record-fix","target":"12345678","options":{"advancedModel":false,"prompt":"尽量保留原结构"}}'
curl -s http://127.0.0.1:3927/api/v1/jobs/JOB_ID -H "Authorization: Bearer $TOKEN"
curl -OJ http://127.0.0.1:3927/api/v1/jobs/JOB_ID/artifacts/FILE_NAME -H "Authorization: Bearer $TOKEN"
```

AtCoder 订正的 `target` 使用完整 submissions URL。查重的 `target` 使用完整题单/比赛链接或数字 ID。
