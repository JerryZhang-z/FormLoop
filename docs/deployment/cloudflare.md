# FormLoop · 循练 的 Cloudflare 部署

Workers 提供同源页面和 API，SQLite Durable Object 保存账户、记录、目标、AI 对话及请求额度。首次部署使用空白数据库，不会自动导入本机数据。当前配置开放注册，注册需邮箱验证码，登录只需邮箱和密码。

## 目录与访问入口

所有命令从项目根目录执行。Worker 配置为根目录 `wrangler.jsonc`，Pages 入口配置为 `pages-entry/wrangler.jsonc`。备用服务器的 Docker/Caddy 文件集中在 `deploy/vps/`，Cloudflare 不使用这些文件。

现有 Pages 项目为 `xunlian-fitness-trial`，Worker 为 `xunlian-fitness`。入口转发到 Worker，两者共用云端数据。更新已有部署时保留原有项目名和存储标识。

自行部署时请使用自己的 Cloudflare 账户。在根目录配置中修改 Worker 的 `name`，同步修改 Pages 配置的 `services[0].service`。部署 Pages 时还需替换其 `name` 与下文命令的项目名。仅运行 Worker 时可以跳过 Pages。

## 本地核对

需要 Node.js 24 与 Wrangler。普通 Node.js 回归测试使用临时 SQLite，Cloudflare 流程测试额外在 Wrangler 本地运行时验证。两组测试都使用虚构账号。Cloudflare 测试以模拟发信和模拟模型运行。

```sh
node --test tests/*.test.mjs
WRANGLER_CLI=/path/to/wrangler/bin/wrangler.js node tests/cloudflare-smoke.mjs
```

## 部署

在 Cloudflare 完成注册和邮箱验证后，用 Wrangler 浏览器 OAuth 登录。本项目已有 Worker 与 Pages 配置，维护时使用既有项目名称；不要为更新源码另建一套存储。新建其他项目时再选择不同的项目名。

部署前将这些配置通过 Wrangler 的 `--secrets-file` 或 Cloudflare 的 Secret 字段提供给 Worker。单独创建仅含这些字段的私有配置文件，避免把完整生产配置发送给 Cloudflare。

- `wrangler.jsonc` 中的 `REGISTRATION_MODE` 设为 `open` 时不需要邀请码。仅当需要限制注册时改为 `invite` 并提供至少 16 位的 `INVITE_CODE`。旧部署缺少模式值时继续按邀请制处理。
- `SMTP_USER`、`SMTP_FROM` 和 `SMTP_PASSWORD` 为实际 163 发件配置。
- `AI_API_KEY` 为模型服务的 API 密钥。
- `OPERATOR_NAME`、`OPERATOR_CONTACT` 用于公开隐私说明。

```sh
npx wrangler deploy --secrets-file /private/path/xunlian-secrets.json
```

Worker 更新从项目根目录执行上面的命令。仅更新 Pages 转发入口时，进入 `pages-entry/` 后执行：

```sh
npx wrangler pages deploy public --project-name xunlian-fitness-trial
```

上线后用虚构运动记录和独立测试账号验证实际邮箱送达、真实 AI 响应、记录隔离和重新登录后的持久化。然后请大陆的试用者验证网页和接口访问。云端备份依赖 Cloudflare 数据库恢复能力，原有服务器加密备份脚本用于本机版。普通注册仍生成普通账号，云端后台可由有权限的 Cloudflare 维护者在 Durable Objects Data Studio 中授权已验证账号。

[Worker 密钥配置](https://developers.cloudflare.com/workers/configuration/secrets/) · [Durable Objects Data Studio](https://developers.cloudflare.com/durable-objects/observability/data-studio/)
