# 部署与维护

Docker Compose 默认把容器端口发布到宿主机回环地址。不要把原始 API 端口直接暴露公网；如需远程调用，请自行在 HTTPS 反向代理上配置访问控制和限流。

## 备份

停止服务后备份 `.env`、`data/` 和 `workspace/`。这些文件包含本实例私密信息，不要上传 GitHub。

## 升级

```bash
git pull --ff-only
./scripts/upgrade.sh
```

## 卸载

`./scripts/uninstall.sh` 只停止服务并保留数据。只有明确执行 `./scripts/uninstall.sh --delete-data` 并输入确认词才删除本地数据。
