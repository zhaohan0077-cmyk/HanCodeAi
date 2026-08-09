# 智能体安装指南

1. 阅读根目录 `AGENTS.md`。
2. 确认 Docker Compose 和 OpenSSL 可用，检查目标回环端口是否空闲。
3. 运行 `chmod +x scripts/*.sh && ./scripts/install.sh`。
4. 让用户在服务器本地编辑 `.env` 填入自己的凭据；不要要求用户在聊天中发送凭据。
5. 运行 `docker compose up -d && ./scripts/check.sh`。
6. 只报告本地地址、容器健康状态和下一步 API 文档，不报告任何秘密。

不要修改防火墙、Nginx、Caddy、DNS、证书或其他服务。Codex 可使用项目 `AGENTS.md` 读取持久约束，并可通过 `codex exec` 非交互执行明确任务；参见 OpenAI 官方 Codex 文档。
