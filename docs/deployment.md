# 部署与维护

Docker Compose 默认把网页与 API 发布到宿主机回环地址。不要把原始端口直接暴露公网。

远程管理优先使用 SSH 本地端口转发：

```bash
ssh -L 3927:127.0.0.1:3927 your-user@your-server
```

需要正式对外服务时，请自行使用 HTTPS 反向代理、身份访问控制和限流；安装脚本不会修改这些宿主机设施。

## 备份

停止服务后备份 `.env`、`data/` 和 `workspace/`。网页填写的模型配置和 Cookie 位于 `data/settings.json`，这些文件包含本实例私密信息，不要上传 GitHub。

## 升级

```bash
git pull --ff-only
./scripts/upgrade.sh
```

## 卸载

`./scripts/uninstall.sh` 只停止服务并保留数据。只有明确执行 `./scripts/uninstall.sh --delete-data` 并输入确认词才删除本地数据。
