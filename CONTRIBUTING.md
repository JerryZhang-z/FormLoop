# Contributing to FormLoop · 参与开发

Start with the [quick start](README.md#quick-start). Reproduce issues with synthetic data and include the browser or Node.js version. Keep interface changes bilingual. Add regression tests and run `npm run check` and `npm test` before submitting. For UI changes, check both themes, mobile widths and reduced motion. Follow the [security policy](SECURITY.md) for private reports.

从 [README](README.md) 启动本机服务。请使用虚构的运动记录和测试账户。报告问题时附上复现步骤、期望结果、实际结果和浏览器或 Node.js 版本。涉及隐私或安全问题时请先阅读[安全说明](SECURITY.md)。

## 修改代码

- 界面放在 `public/`。把可独立测试的逻辑拆成模块，例如 [AI 上下文筛选](public/ai-context.js)。浏览器代码和静态资源都可公开读取。
- 公共业务逻辑放在 `lib/`。修改接口时同时考虑 `server.mjs` 与 `worker.mjs`，服务端始终检查资源归属。
- 用 `node:test` 为行为变化增加回归测试，包含失败路径。测试需要虚构数据，不能依赖维护者的本机配置。
- 逐步拆分旧模板，每次改动聚焦一个用户场景。保持免构建运行，说明新增依赖的必要性。

## 提交前

1. 分别运行 `npm run check` 与 `npm test`。涉及 Worker 运行环境时，补跑 [Wrangler 本地流程测试](docs/deployment/cloudflare.md#本地核对)。
2. 界面变更检查手机和桌面布局、键盘操作、空白状态和请求失败后的恢复。截图使用未登录的示例空间，界面明显改变时更新 `docs/images/`。
3. 新增发布文件时更新 [打包清单](scripts/package-release.mjs)。同步修改[验收项](docs/requirements.md)、配置示例和文档。用 `git diff --cached --stat` 检查文件范围，核对暂存内容中没有个人数据、密钥或部署缓存。
4. 在合并请求中说明问题、解决方式、验证结果及未验证事项。涉及数据结构时说明升级和恢复步骤。
