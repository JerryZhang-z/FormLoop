# Security and privacy · 安全与数据保护

Report security issues privately. Use the operator contact in the affected site's privacy notice or GitHub private vulnerability reporting if enabled. Include the affected version, impact and a minimal reproduction using fictional data. Keep credentials, cookies, personal records and private screenshots out of public issues and pull requests.

## 报告问题

请勿在公开 Issue 或合并请求中粘贴密钥、验证码、Cookie、数据库、健康记录或未经脱敏的截图。请使用部署站点「隐私与数据」中提供的运营者联系方式私下报告。若仓库已启用私密漏洞报告，也可以使用该渠道。

请提供受影响的版本、操作步骤、影响范围和使用虚构数据得到的结果。仅使用自己控制的账户。若凭据已暴露，请立即在服务商处撤销、更换，并检查使用记录。

## 部署边界

- 本机默认开放注册，线上使用 HTTPS 和注册邮箱验证。Cloudflare 版开放注册，备用 VPS 生产环境启用邀请制。普通注册不会授予管理员权限。
- 管理员可以查看用户业务记录和对话。限制授权人数，定期审查访问记录。涉及真实用户的测试应改用独立测试环境和虚构资料。
- 健康记录和对话会持久保存。保护数据库、用户导出及备份，限制访问权限。VPS 加密备份的密钥应与备份分开保管。
- 用户每次主动确认后，服务端才会向模型服务发送问题与[相关数据](README.zh-CN.md#提问前能看到什么)。服务商的存储与保留规则取决于实际配置。
- `.gitignore` 只影响未跟踪文件。发布前检查所有将公开的提交、源码包和图片，确保没有历史凭据、个人路径或测试账户资料。

## 离线记录

仅在私人设备上启用。Service Worker 缓存公共页面、脚本、样式、图标与字体。离线新增的待同步内容由浏览器使用 AES-GCM 加密，密钥不可导出，与密文同存于本机 IndexedDB。能够控制当前浏览器资料或运行同源脚本的人仍可能使用密钥。请保护设备登录和浏览器资料。

退出会解除当前浏览器的离线入口，待同步内容留给原账户再次登录后处理。服务端校验账户并在同一事务中记录提交回执，防止断线重试造成重复记录。回执保留到删除账户，以防旧请求在记录被删除后重新创建它。账户删除会清理发起删除的浏览器，其他设备上的本机数据须在相应设备清除。
