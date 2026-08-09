# 手动上传 HanCodeAi 到 GitHub

## 1. 最终本地检查

在 `开源版` 目录运行：

```bash
npm ci
npm run verify
git init -b main
git add .
git status --short
git diff --cached --check
npm run scan:secrets
```

确认列表中没有 `.env`、`data/*.json`、`workspace/runs`、压缩包、密钥或任何真实数据。

## 2. 创建空 GitHub 仓库

登录 GitHub，点击 **New repository**，Repository name 填 `HanCodeAi`，选择 Public。不要勾选自动创建 README、LICENSE 或 `.gitignore`，因为本地已经具备这些文件。

## 3. 首次提交

```bash
git commit -m "feat: publish HanCodeAi 0.1.0"
git remote add origin https://github.com/你的用户名/HanCodeAi.git
git push -u origin main
```

如果使用 SSH，把远程地址换成 `git@github.com:你的用户名/HanCodeAi.git`。

## 4. 发布 v0.1.0

```bash
git tag v0.1.0
git push origin v0.1.0
```

在 GitHub 的 Releases 页面选择 **Draft a new release**，选择 `v0.1.0`，标题填写 `HanCodeAi v0.1.0`，粘贴 `docs/launch-copy.md` 中的首发说明后发布。

## 5. 仓库设置

在 Settings → Branches 为 `main` 添加保护规则，要求 Pull Request 和 CI 通过；在 Security 中启用依赖安全更新。绝不要在 GitHub Secrets 中放平台 Cookie，除非以后确实建立隔离且可信的私有部署流程。
