# 手动上传 HanCodeAi 到 GitHub

正式仓库：`https://github.com/zhaohan0077-cmyk/HanCodeAi`

## 1. 在已有本地仓库中替换文件

如果 GitHub 上已经有旧的 HanCodeAi，保留本地仓库里的 `.git` 文件夹，只把新交付包中的其他文件复制进去并覆盖旧文件。不要把交付包解压到 `.git` 里面。

在仓库目录运行：

```bash
npm ci
npm run verify
git status --short
git add -A
git diff --cached --check
npm run scan:secrets
git status --short
```

确认列表中没有 `.env`、`data/*.json`、`workspace/runs`、压缩包、密钥或任何真实数据，然后提交网页版本：

```bash
git commit -m "feat: publish HanCodeAi 0.2.0 web edition"
git push origin main
```

## 2. 新建仓库时的流程

仅在本地目录还没有 `.git` 时执行：

```bash
git init -b main
git add .
git diff --cached --check
npm run scan:secrets
git commit -m "feat: publish HanCodeAi 0.2.0 web edition"
git remote add origin https://github.com/zhaohan0077-cmyk/HanCodeAi.git
git push -u origin main
```

GitHub 仓库必须选择 Public；不要让 GitHub 自动创建 README、LICENSE 或 `.gitignore`，这些文件已经包含在交付包中。

## 3. 发布 v0.2.0

旧的 `v0.1.0` 是 API-only 预览候选，不要覆盖或复用旧标签。为网页版本创建新标签：

```bash
git tag -a v0.2.0 -m "HanCodeAi v0.2.0 web edition"
git push origin v0.2.0
```

在 GitHub 的 Releases 页面选择 **Draft a new release**，选择 `v0.2.0`，标题填写 `HanCodeAi v0.2.0`，粘贴 `docs/launch-copy.md` 中的首发说明后发布。

## 4. 仓库设置

在 Settings → Branches 为 `main` 添加保护规则，要求 Pull Request 和 CI 通过；在 Security 中启用依赖安全更新。绝不要在 GitHub Secrets 中放平台 Cookie、AI Key 或生产数据。
