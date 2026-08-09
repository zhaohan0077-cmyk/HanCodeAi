# HanCodeAi

> Self-hosted AI record correction and plagiarism-risk review API for Luogu, VJudge and AtCoder.

HanCodeAi 是一个面向算法竞赛教学与训练的完全自托管 HTTP API。账号、平台 Cookie、AI Key、学生代码、额度和任务结果全部留在你的服务器；项目**无遥测、无远程激活、无作者托管依赖**。

## 1. 评测记录订正

支持洛谷、VJudge、AtCoder。服务读取授权范围内的题目、评测信息和原代码，通过 OpenAI-compatible 模型生成尽量保留原结构的 C++ 修正版，并标注修改原因。

- `luogu-record-fix`
- `vjudge-record-fix`
- `atcoder-record-fix`

## 2. 学生限额评测记录订正

每套安装拥有自己的本地管理员和学生账号。管理员可设置学生日额度、周额度和临时额度；学生只能运行三种订正、查看自己的任务。提交时预占额度，成功结算，失败释放。

## 3. 查重风险分析

管理员可运行：

- `luogu-plagiarism-check`
- `vjudge-plagiarism-check`

报告中的相似度是辅助复核线索，不是自动认定违规的证据，必须由教师结合提交历史与现场情况人工判断。

## 三分钟安装

要求：Linux、Docker、Docker Compose、OpenSSL。

```bash
git clone https://github.com/zhaohan0077-cmyk/HanCodeAi.git
cd HanCodeAi
chmod +x scripts/*.sh
./scripts/install.sh
```

默认只监听 `127.0.0.1:3927`。首次安装会在本机生成管理员密码；随后编辑权限为 `600` 的 `.env`，填写自己的 AI 服务和平台 Cookie，再运行：

```bash
docker compose up -d
./scripts/check.sh
```

自定义本地端口：

```bash
./scripts/install.sh --port 43927
```

## 让 Codex / Hermes 等智能体协助安装

把下面文字发送给能够操作服务器的智能体：

```text
请阅读仓库根目录 AGENTS.md 和 docs/agent-install.md，使用 Docker Compose 将 HanCodeAi 安装到本机回环地址。默认使用 127.0.0.1:3927；不要开放防火墙，不要修改现有反向代理、域名或证书，不要输出 Cookie 和 AI Key。安装后运行 scripts/check.sh，并只向我报告非敏感状态。
```

## 第一个 API 请求

```bash
curl -s http://127.0.0.1:3927/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"你的本地管理员密码"}'
```

响应中的 `token` 是本实例临时登录凭证，之后请求使用：

```bash
curl -s http://127.0.0.1:3927/api/v1/workflows \
  -H "Authorization: Bearer $TOKEN"
```

完整示例见 [docs/examples.md](docs/examples.md)，接口见 [docs/api.md](docs/api.md)。

## 配置

复制 [.env.example](.env.example) 后填写本地配置。真实 `.env`、`data/` 和 `workspace/runs/` 均已被 Git 与 Docker 构建上下文排除。不要把凭据写入源码、Issue、日志或截图。

## 部署与维护

- [部署、反向代理、备份和升级](docs/deployment.md)
- [智能体安装指南](docs/agent-install.md)
- [安全策略](SECURITY.md)
- [贡献指南](CONTRIBUTING.md)
- [手动上传 GitHub](docs/github-upload-guide.md)

## 开发验证

```bash
npm ci
python3 -m pip install -r requirements.txt
npm run verify
```

## 责任边界

仅处理你有权访问的代码和记录，并遵守洛谷、VJudge、AtCoder 及 AI 服务的规则。AI 输出可能出错，上线或提交前必须人工复核。

## License

Apache License 2.0。详见 [LICENSE](LICENSE)。
