# 对外介绍文案

## GitHub 简介

Self-hosted AI record correction and plagiarism-risk review API for Luogu, VJudge and AtCoder.

## 首发介绍

HanCodeAi 正式开源。它是一套可以完整部署在自己服务器上的算法竞赛 AI 工作流 API，重点提供洛谷、VJudge、AtCoder 评测记录订正，并支持为学生设置日额度、周额度和临时额度。管理员还可以运行洛谷题单与 VJudge 比赛查重，获得用于人工复核的相似风险报告。

项目不依赖作者服务器，无遥测、无远程激活。账号、Cookie、AI Key、学生代码和结果全部保留在部署者自己的机器。Docker Compose 默认只监听本机 `127.0.0.1:3927`，README 同时提供人工安装和 Codex/Hermes 智能体辅助安装说明。

## 社群短文案

HanCodeAi：完全自托管的洛谷/VJudge/AtCoder 评测记录订正与学生限额 API，同时支持洛谷题单和 VJudge 比赛查重。Docker Compose 可直接安装到本机端口，数据与凭据只留在自己的服务器。
