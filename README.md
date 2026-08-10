# HanCodeAi

> Self-hosted web workbench and HTTP API for AI record correction and plagiarism-risk review on Luogu, VJudge and AtCoder.

HanCodeAi 是面向算法竞赛教学与训练的完全自托管网页工作台和 HTTP API。账号、平台 Cookie、AI Key、学生代码、额度和任务结果全部留在你的服务器；项目**无遥测、无远程激活、无作者托管依赖**。

![HanCodeAi](public/app-icon.svg)

## 1. 评测记录订正

管理员与学生可以从响应式网页提交三种任务：

- `luogu-record-fix`：洛谷评测记录订正；
- `vjudge-record-fix`：VJudge 评测记录订正；
- `atcoder-record-fix`：AtCoder 评测记录订正。

服务读取用户有权访问的题目、评测信息和原代码，通过 OpenAI-compatible 模型生成尽量保留原结构的 C++ 修正版。AI 结果可能出错，提交前必须人工复核。

## 2. 学生限额评测记录订正

每套安装拥有自己的管理员和学生账号。管理员可在网页中创建学生并设置日额度、周额度和临时额度；学生只能运行三种订正、查看自己的任务和额度。提交时预占额度，成功结算，失败释放。

## 3. 查重风险分析

管理员可以运行：

- `luogu-plagiarism-check`：洛谷题单查重；
- `vjudge-plagiarism-check`：VJudge 比赛查重。

报告中的相似度只是辅助复核线索，不能自动认定违规，必须结合提交历史与现场情况人工判断。

## 三分钟安装

要求：Linux、Docker、Docker Compose、OpenSSL。

```bash
git clone https://github.com/zhaohan0077-cmyk/HanCodeAi.git
cd HanCodeAi
chmod +x scripts/*.sh
./scripts/install.sh
```

默认只监听 `127.0.0.1:3927`。脚本会显示一次性管理员密码。随后：

1. 在浏览器打开 `http://127.0.0.1:3927`；
2. 使用管理员账号登录；
3. 打开“我的”，在“模型”和“平台凭据”中亲自填写 Base URL、API Key、模型和 Cookie；
4. 回到工作台，确认需要的功能显示“配置已就绪”。

安装在远程服务器时，保持服务监听回环地址，并从自己的电脑建立 SSH 本地转发：

```bash
ssh -L 3927:127.0.0.1:3927 your-user@your-server
```

然后仍在本机浏览器打开 `http://127.0.0.1:3927`。不要为了访问后台而直接开放服务端口。

自定义服务器本地端口：

```bash
./scripts/install.sh --port 43927
```

## 设置与功能依赖

| 功能 | 必要配置 |
| --- | --- |
| 所有 AI 工作流 | AI Base URL、API Key |
| 三种评测记录订正 | 订正模型 |
| 两种查重 | 查重模型 |
| 洛谷订正、洛谷题单查重 | 洛谷 `__client_id` 与 `_uid` |
| VJudge 订正、VJudge 比赛查重 | VJudge `JSESSIONID` |
| AtCoder 订正 | AtCoder `REVEL_SESSION` |

学生使用自己的平台 Cookie，不会回退到管理员 Cookie。保存后网页只显示“已保存”，不会回显秘密。HTTP 健康仅表示网页与 API 正常，不代表业务配置已经完成。

## 让 Codex / Hermes 等智能体协助安装

把下面文字发送给能够操作目标服务器的智能体：

```text
请阅读仓库根目录 AGENTS.md 和 docs/agent-install.md，使用 Docker Compose 把 HanCodeAi 安装到服务器回环地址，默认 127.0.0.1:3927。不要开放防火墙，不要修改反向代理、域名或证书。安装并运行 scripts/check.sh 后，继续引导我在浏览器登录 HanCodeAi 的“我的”页面，由我亲自填写 AI Base URL、API Key、模型和洛谷/VJudge/AtCoder Cookie。不要在聊天、命令、日志或总结中索取、代填或复述任何秘密。请解释缺少对应 Cookie 或模型时哪些功能不可用；如果是远程服务器，只提供 SSH 本地端口转发方法。HTTP 健康不等于工作流已经就绪。
```

## HTTP API

网页使用同一套 `/api/v1`。自动化调用可登录取得本实例的临时 Bearer token：

```bash
curl -s http://127.0.0.1:3927/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"你的本地管理员密码"}'
```

完整接口见 [docs/api.md](docs/api.md)，调用示例见 [docs/examples.md](docs/examples.md)。

## 数据、安全与维护

`.env` 只保存部署参数和本地启动凭据；模型与平台秘密由网页保存到权限受限的本地 `data/settings.json`。真实 `.env`、`data/` 和 `workspace/` 均被 Git 与 Docker 构建上下文排除。

- [智能体安装指南](docs/agent-install.md)
- [部署、备份、升级和卸载](docs/deployment.md)
- [安全策略](SECURITY.md)
- [贡献指南](CONTRIBUTING.md)

## 开发验证

```bash
npm ci
python3 -m pip install -r requirements.txt
npm run verify
```

## 不包含的功能

公开版不包含班级、成员信息、网络代理、CSP 判卷、预处理包、普通教师账号、PWA、Service Worker 或 Android 派发端。

## License

Apache License 2.0。详见 [LICENSE](LICENSE)。
