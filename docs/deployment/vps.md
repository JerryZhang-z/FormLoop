# 备用方案：Linux VPS 部署

本说明仅用于日后选择 Linux 云服务器时参考；当前 Cloudflare 方案见 [Cloudflare 部署说明](cloudflare.md)，无需执行本页。以下命令均从 `cloudflare/` 项目根目录执行。先保留小范围免费试用，不做支付。

## 选择服务器与域名

第一轮可从支持 Docker Engine + Compose 的 Linux VPS、2GB 内存、公网 IPv4 和持久磁盘开始。网站和 SQLite 放在同一台服务器，不使用会清空磁盘的临时容器或纯静态托管。初期只运行一个 app 实例，避免多实例 SQLite 不共享和内存限流分裂。

请合并评估服务器、域名与 AI 的月度费用，服务器包年可能需要一次付款。核对购买资格、地域、流量、续费价。中国大陆服务器的网站需按接入商要求办理备案后开放域名访问；参考 [腾讯云域名说明](https://cloud.tencent.com.cn/document/faq/242/18621)。选定地区后再核对适用流程，不能把香港或海外节点的可访问性当作已验证。

建议先决定希望长期使用的域名，再在服务商控制台完成购买、实名和解析。DNS 的 A 记录指向服务器公网 IP；没有可用 IPv6 时不添加 AAAA。只向公网开放 80、443 和受限的 SSH 管理入口；4173 保持本机监听。服务器不要已经运行冲突的 80/443/4173 服务。

## 本机准备私有配置

```sh
node scripts/prepare-production.mjs
```

仅在首次创建 `.env.production`，不覆盖已有配置；随机生成邀请码及备份加密密钥，复制本机 AI 设置和运营者信息。此文件权限为 600，已被 Git 和 Docker 构建上下文排除。不得发到聊天、截图或代码仓库。默认发信邮箱取运营者的 163 联系邮箱，可改成另一个专用的 163 邮箱。

可执行 `node --env-file=.env.production scripts/check-production.mjs` 检查缺项（只显示配置名称，不显示密钥）。

若不便编辑配置，可在本目录执行 `node scripts/configure-mail.mjs`。它在终端隐藏输入授权码，只更新 `.env.production` 的 `SMTP_PASSWORD`，不显示授权码、不发送邮件、不改其他配置；输入完成按回车保存，Control+C 可取消。

在本机私下打开 `.env.production` 补齐：

| 配置 | 填写方法 |
| --- | --- |
| DEPLOY_DOMAIN | 最终域名，例如 `fitness.example.com`，不带协议 |
| APP_ORIGIN | 对应的 `https://fitness.example.com`，不带末尾 `/` |
| STORAGE_LOCATION | 实际云服务商及地区，不填写假定位置 |
| SMTP_USER、SMTP_FROM | 发信的完整 163 邮箱地址 |
| SMTP_PASSWORD | 163 客户端授权码，不能使用邮箱登录密码 |
| OPERATOR_NAME、OPERATOR_CONTACT | 试用页面公开的称呼和联系邮箱 |
| AI_PROVIDER_NAME、AI_PRIVACY_URL | 实际 API 服务商和官方隐私链接 |

163 设置：在 [163 邮箱](https://mail.163.com/) 登录，查找设置中的 POP3/SMTP/IMAP 或客户端授权管理，开启 SMTP 并生成客户端授权码。该步骤由邮箱主人完成，不要把授权码发给助手。使用 `smtp.163.com`、465、隐式 TLS；[阿里云常用邮箱配置](https://help.aliyun.com/document_detail/2928061.html)列出服务地址。实际菜单、授权条件和发信频率以邮箱当前界面为准。

生产环境强制 HTTPS 来源、安全 Cookie、邀请注册、邮箱验证、运营者及服务商信息和备份密钥。缺失时服务会拒绝启动，错误仅显示配置名称，不显示密钥。

## 部署

本仓库的 `deploy/vps/Dockerfile` 只复制服务端、前端和必要脚本，不复制 `.env`、本机数据库、备份或 Git。服务器需从 [Docker 官方说明](https://docs.docker.com/engine/install/) 安装 Docker Engine 和 Compose 插件，本机开发无需安装。`deploy/vps/compose.yaml` 使用 Linux host networking；不用于 Docker Desktop 的默认网络模式。

先在本机执行 `node scripts/package-release.mjs`，它只打包允许的源文件，并检查没有包含当前配置中的密钥；输出为 `release/formloop-0.1.0.tar.gz`。通过 SSH/SFTP 将发布包送至服务器专用目录并解压，再通过私密 SSH 通道单独上传 `.env.production`，设置权限 600。不要把服务器登录密码、私钥或整个本机 `data/` 上传到公开工具。发布包不含生产配置及用户数据。

```sh
chmod 600 .env.production
docker compose --env-file .env.production -f deploy/vps/compose.yaml up -d --build
docker compose --env-file .env.production -f deploy/vps/compose.yaml ps
docker compose --env-file .env.production -f deploy/vps/compose.yaml logs --tail=50 app proxy backup
```

不要把完整日志或配置输出粘贴到聊天；不要执行 `docker compose config` 后分享输出，它可能包含密钥。若本地测试占用了 4173，需要在目标服务器换端口并同步 Caddy 配置；不要随意停止其他人的服务。

Caddy 在域名解析、80/443 可访问且证书申请成功后，自动办理/续期 HTTPS 并跳转 HTTP；见 [Caddy 自动 HTTPS](https://caddyserver.com/docs/automatic-https)。证书保存在持久卷。没有真实域名和服务器网络实测前，不能宣称 HTTPS 已生效。

容器重新创建和 `docker compose down` 不应删除命名数据卷。**不要执行 `down -v` 或删除 `app_data`，否则会删除线上数据。** 第一次上线使用全新空白数据库，本机开发数据仍留在本机，不自动迁移。

注册需邀请码和一次性邮件验证码。邀请码仅存于私有配置，不通过 `/api/config` 返回；可以直接私下告诉几位受邀朋友。更换邀请码后重新创建 app 服务生效，现有账户保留。普通注册不会成为管理员。

管理员先在网站注册并验证邮箱，再由服务器本机执行（示例地址替换为自己的注册邮箱）：

```sh
docker compose --env-file .env.production -f deploy/vps/compose.yaml exec app node scripts/admin.mjs promote your@example.com
```

## 加密备份与恢复

backup 服务在健康应用启动约 1 分钟后进行首次备份，之后每天一次；失败写明失败并在一小时后重试。使用 SQLite 在线备份 API 获取一致快照，AES-256-GCM 加密，保留最近 7 天；不会复制活跃 WAL 文件冒充备份。快照与恢复都清除会话、验证码和重置令牌。详见 [Node SQLite backup](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html#sqlitebackupsourceDb-path-options)。

手动备份：

```sh
docker compose --env-file .env.production -f deploy/vps/compose.yaml exec backup node scripts/backup.mjs
docker compose --env-file .env.production -f deploy/vps/compose.yaml logs --tail=20 backup
```

备份位于 `app_backups` 命名卷，和数据同机，不能防整台服务器丢失。上线前至少安全下载一份加密 `.enc` 文件到私有离线位置，另行保存 BACKUP_KEY；密钥丢失无法恢复。不要将密钥与备份一起上传到同一个公开位置。离线副本也应由运营者按 7 天期限删除，不因下载而无限保留。

恢复先在离线私有目录演练，密钥只放 `.env.production` 或进程环境，不作命令行参数。以下在装有 Node 24 的私有环境运行，目标目录必须不存在：

```sh
node --env-file=.env.production scripts/backup.mjs restore /private/path/backup.enc /private/path/new-restored-data
```

脚本验证加密完整性及 SQLite 完整性，不覆盖当前数据库。核对待恢复快照之后用户已删除的记录/账户，清除不应复活的数据，再停 app 和 backup，用审查后的数据库替换持久卷中的数据库；移除旧 WAL/SHM 后恢复运行。此过程需要明确维护窗口及操作记录，不自动对线上数据执行。重新恢复后所有人需再次登录。

服务器管理访问审计保留 30 天，过期验证码定期清除；备份中删除的数据最多随受控 7 天备份到期清理。隐私说明展示该行为。应用只记录必要错误类别，邮件不包含健康资料；外部 AI 数据按所选平台政策处理，不承诺平台不保留。

## 发出邀请前完成的验证

1. 在另一台设备用域名访问，证书有效，HTTP 自动跳转 HTTPS，4173 不可从公网直连。
2. 用自己的邮箱测试注册验证码、重发间隔、注册、退出、登录、邮件重置密码；旧会话应失效。本地 TLS 模拟测试无法验证真实邮件送达。
3. 两个虚构账户互相不能访问记录，管理员查看产生审计，普通用户没有管理员权限。
4. 新增虚构记录，重建 app 后仍存在；下载一份加密备份并在新目录成功恢复。
5. 用户能看到 实际运营者、联系邮箱、存储地区、模型及邮件服务商；邀请与 AI 发送均明确告知。
6. 由中国大陆实际使用设备验证访问及真实 AI 请求，并在平台核对用量。免费额度不是人民币费用硬上限。

本地测试通过并不等于云端部署成功。DNS、证书、真实邮箱送达、异地网络及备份下载演练需在资源配置后实际完成。
