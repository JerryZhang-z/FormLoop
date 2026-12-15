<p align="center">
  <img src="public/favicon.svg" width="64" height="64" alt="">
</p>

<h1 align="center">循练 · Xunlian</h1>

<p align="center">
  把今天的训练、饮食与睡眠，变成下一次训练前可以问的问题。<br>
  <em>A bilingual fitness journal and AI coach grounded in your own records.</em>
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#训练进步与个人纪录">个人纪录</a> ·
  <a href="#外观与交互">界面交互</a> ·
  <a href="#手机体验">手机体验</a> ·
  <a href="#训练日历">训练日历</a> ·
  <a href="#常用动作">常用动作</a> ·
  <a href="#ai-训练计划">训练计划</a> ·
  <a href="#近七天报告">每周报告</a> ·
  <a href="#提问前能看到什么">AI 与隐私</a> ·
  <a href="#运行架构">运行架构</a> ·
  <a href="docs/deployment/cloudflare.md">Cloudflare 部署</a> ·
  <a href="CONTRIBUTING.md">参与开发</a> ·
  <a href="LICENSE">MIT License</a>
</p>

![循练今日概览，展示近七天的体重趋势、今日记录和训练后的提问入口](docs/images/overview.png)

<details>
<summary>English preview · Switch languages without leaving your page</summary>

![English overview with a daily quote, weight chart and workout suggestions](docs/images/overview-en.png)

Run `npm start` with Node.js 24 or newer. Open <http://127.0.0.1:4173> and select **EN** beside your avatar. Explore sample data without signing in. A server-side API key is required for AI replies.

</details>

**今天练了腿，明天能不能再练？** 在循练里，记下训练时长和主观强度，再补充睡眠、疲劳和酸痛感受。首页会根据当天记录推荐一个问题。你可以修改它，查看预计会用到哪些数据，再决定是否发送给 AI。

- **轻量记录**　支持健身、跑步和篮球。饮食可以只写“一碗饭、两个鸡蛋”，热量和蛋白质允许留空。
- **长期变化**　按 7、30 或 90 天查看身体指标、睡眠、营养与运动趋势。缺失日期留空，保留目标修改历史。
- **个人空间**　新账户从空白开始，支持补记、修改、导出和删除。示例记录仅用于预览。
- **双语切换**　点击头像旁的 **EN / 中** 即可切换。浏览器记住选择，个人记录和历史回答保留原文。新发起的 AI 请求按当前语言指定回复语言。
- **每日寄语**　40 条英文斜体寄语按用户轮换，北京时间每日更新。同一天切换语言、刷新或换设备仍是同一句，不消耗 AI 额度。

## 快速开始

需要 **Node.js 24 或更新版本**。在项目根目录运行以下命令，无需安装应用依赖或构建前端。

```sh
node --version
npm start
```

打开 <http://127.0.0.1:4173>。按 `Control+C` 停止服务。

1. **直接预览**　无需注册或密钥。在「今日概览」切换图表范围，点击「带着问题去聊聊」查看提问草稿。
2. **试用记录**　默认开发环境允许本机注册。使用虚构资料创建账户，添加一条运动记录，刷新页面确认保存。数据库位于 `data/xunlian.db`，与云端独立。
3. **按需接入 AI**　首次配置时将 [配置模板](.env.example) 复制为 `.env`，保留已有配置。填写 `AI_API_KEY`，核对 `AI_BASE_URL`、`AI_MODEL`、`AI_PROVIDER_NAME` 和 `AI_PRIVACY_URL` 后重启服务。未启用时仍可记录和查看趋势，也不会生成模拟回答。

> 默认本机配置仅用于开发。邀请他人使用前，请按部署文档配置 HTTPS、邀请码、邮件验证、运营者信息和服务额度。真实模型请求可能产生费用。

## 训练进步与个人纪录

打开「训练进步」，选择一个动作，在重量和时长之间切换。图表按训练顺序展示最近 12 次有效值。金色圆点标出刷新个人纪录（PR）的训练，点击下方明细可回到训练日历查看当天记录。

![循练示例账户的深蹲历史最佳、最近重量和训练明细](docs/images/progress.png)

- 运动类型与动作名共同决定分组。名称忽略首尾空格、连续空白、大小写和全半角差异。建议不同器械使用不同名称，例如「杠铃卧推」和「哑铃卧推」。
- 首次有效记录建立基准，以后严格超过此前最高值才算 PR。重量只比较正数，未填写重量也可比较时长。历史最高重量仅指记录的负重，不估算单次最大力量。时长不衡量速度和训练质量。
- 进步页根据当前账户的运动记录即时计算。补记、修改或删除后重新计算，无需额外的 PR 数据表。收藏和休息标记不参与统计。

## 手机体验

窄屏底部提供概览、日历、记一笔、进步和 AI 五个入口。到「个人设置 → 添加到主屏幕」查看安装方式。浏览器支持安装提示时，可从设置中直接发起安装。

<p align="center">
  <img src="docs/images/mobile.png" width="310" alt="手机深色模式下的个人纪录、金色趋势点和底部导航">
</p>

- 在手机上使用可访问的 HTTPS 站点。电脑本地的 `127.0.0.1` 只用于本机开发。[PWA 安装条件](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
- 在 iPhone 或 iPad 上通过 Safari 分享菜单添加到主屏幕。Android 用户可使用浏览器菜单中的安装选项。具体入口取决于设备和浏览器。
### 离线新增与同步

1. 联网登录，在「个人设置 → 离线记录」选择开启。此功能默认关闭，请仅在私人设备上使用。首次离线启动前需联网完成 [Service Worker](public/sw.js) 安装。
2. 暂时断网时，可新增运动、饮食、睡眠、恢复和身体指标。离线重开首页只提供新增入口和待同步数量。查看历史、修改、删除与 AI 仍需联网。
3. 恢复网络后保持循练打开，或下次使用同一账户登录。应用会提交暂存记录，也可点击「立即同步」。等到待同步数量归零后再清理设备。

待同步内容保存在当前浏览器。关闭页面时不保证后台上传，清除浏览器数据会导致丢失。关闭离线功能时如有未同步条目，需额外确认删除。详见[本机存储边界](SECURITY.md#离线记录)。

<details>
<summary>离线启动界面 · Offline capture</summary>

<img src="docs/images/offline.png" width="310" alt="离线新增五种记录与本机待同步数量">

</details>

## 训练日历

从侧栏打开「训练日历」，点选年度热力图或月历中的一天，即可查看当天所有类型的记录。登录后可以补记、修改和删除。手机上可横向滑动热力图，也可用键盘方向键定位，按回车选择日期。

![示例账户的年度运动热力图、月历和当日记录](docs/images/calendar.png)

- 按北京时间统计，每周从周一开始。一天跑步两次算一个训练日、两次训练，时长相加。四档绿色分别表示不足 30 分钟、30 至不足 60 分钟、60 至不足 90 分钟、90 分钟及以上。颜色只表示时长。
- 蓝色表示主动标记的休息日。没有运动记录的日期保留空白。休息日可以记录饮食和睡眠，补记或移入运动会自动清除该日休息标记。删除训练不会自动推断为休息。
- 休息标记随个人记录导出及账户删除，不参与训练统计、AI 问答和周报。升级时服务自动创建独立的 `rest_days` 表，保留已有记录。

## 常用动作

在「每日记录」中点击运动记录旁的星标，或在运动表单中勾选「同时收藏此动作」。点选收藏可直接带入运动类型、名称、部位、重量、时长和强度。日期与开始时间使用本次填写的值，确认保存后才会增加训练记录。

![每日记录中展示的三项常用动作与收藏星标](docs/images/favorites.png)

每个账户拥有独立的收藏。同类同名动作再次收藏时会更新模板。取消收藏不会删除历史训练，删除训练也不会清除收藏。收藏随个人数据导出和账户删除，未实际记录的模板不参与图表、问答或周报。

## 外观与交互

侧栏每个入口都附有一句用途说明。打开示例空间，点击右上角的铃铛即可试用顶部通知。点通知标题展开或收起，鼠标悬停和键盘聚焦会暂停计时。展开后可前往对应页面，也可以关闭通知。

![示例账户点击铃铛后展开的身体指标提醒与两行侧栏](docs/images/island.png)

- 保存记录、收藏动作和刷新个人纪录会在同一个位置反馈。新提示打断等待状态时，关闭提示可回到尚未完成的任务。
- AI 问答、周报、训练计划跟随实际请求显示加载和完成状态。隐藏通知不会取消请求。错误会保留到处理或关闭，返回核对不会自动重发数据。
- 表单和授权仍在原生弹窗中完成。弹窗打开时通知暂时隐藏，关闭弹窗后恢复。

<details>
<summary>个人纪录通知、密码提示与手机侧栏 · Interaction gallery</summary>

![虚构训练数据触发的重量纪录提示，可以打开对应动作](docs/images/pr-notice.png)

![注册弹窗中的密码规则和切换密码可见性的玻璃气泡](docs/images/tooltip.png)

<img src="docs/images/menu.png" width="310" alt="手机侧栏中的功能说明和试用额度">

</details>

将鼠标移到图标按钮上，或用 Tab 键聚焦，即可查看简短提示。按 Esc 先收起提示，当前弹窗保持打开。密码规则等必读信息直接显示在表单里。

顶栏的月亮或太阳按钮可以切换深浅模式。「个人设置 → 外观」还可以切回跟随系统。偏好保存在当前浏览器，切换外观不会刷新页面。悬停、轻触或用键盘聚焦图表上的测量点即可查看数值。网站和系统任一处开启「减少动态效果」都会关闭过渡动画。

<details>
<summary>查看深色模式 · Dark mode</summary>

![深色模式下的每日寄语、训练统计和体重折线图](docs/images/dark.png)

</details>

## AI 训练计划

下拉菜单支持触摸、方向键、Enter 确认和 Esc 取消。首次打开跟随系统外观，手动选择会保存在浏览器中。不支持弹出层的浏览器保留原生选择菜单。

<details>
<summary>玻璃下拉菜单 · Dark mode</summary>

![计划目标的圆角选项面板和选中标记](docs/images/picker.png)

</details>

![选择可训练日期、目标、运动偏好和时长，右侧核对最近七天的运动与恢复摘要](docs/images/plan.png)

1. 打开「训练计划」，选择从今天起七天内可训练的日期、目标、运动、经验、器械和单次时长上限。可选健身、跑步、篮球或混合训练。本次选择不会修改账户目标。
2. 点击「预览发送数据」，核对训练偏好和近七天的运动、睡眠与恢复摘要。疼痛描述仅标记是否填写。备注、疼痛原文、身体测量和聊天内容均不发送。预览免费，示例空间也能体验。
3. 登录且启用 AI 后，勾选本次发送许可并生成草稿。成功使用 1 次 AI 额度，失败不扣。核对每日内容，可修改主题、时长和说明，设为 0 分钟表示休息。
4. 点击「确认保存计划」后，首页显示今日安排。已有计划会保留到确认替换为止。计划和实际训练分开保存，完成训练后仍需手动记录。

生成时，如果今天填写了疼痛描述且疲劳为 4 或 5，今天和明天选中的日期会保留为休息。此规则用于提示先核实情况，无法判断描述是否表示当前疼痛。页面也会提示部分可以明确计算的中文时间冲突，仍需自行核对动作、休息及转换时间。

## 近七天报告

打开「数据趋势」，点击「预览周报数据」。无论图表选中了哪个区间，周报都覆盖北京时间今天和前六天。预览不消耗额度，示例空间也能查看。

![近七天报告预览，列出每日运动分钟、饮食条数、睡眠时长、体重与疲劳评分](docs/images/weekly.png)

- 登录且启用 AI 后，勾选本次发送许可，再点击「生成周报」。成功使用一次 AI 额度，失败不扣。报告保存在 AI 对话中，不会定时生成。
- [汇总逻辑](public/week.js) 只选取预览中的数值、日期和目标方向。模型不会收到个人备注、原始记录或历史对话。饮食条数无法推算营养摄入，未记录的天数保留空白。
- 如果预览后数据发生变化，服务器会要求重新预览。没有可用记录时，先记录一项再试。

## 流式回答

AI 问答与周报在收到正文时逐段展示，支持小标题、列表、重点和许可来源链接。仅在模型完整返回后写入对话并计次。模型流被截断时不保存半条回答。如果浏览器断网但服务端已完成，请先核对历史再决定是否重新发送。训练计划需要完整校验日期与时长，仍以整份草稿呈现。

<details>
<summary>虚构账户的问答示例 · Formatted response</summary>

![回答中的小标题、列表和加粗字段](docs/images/answer.png)

</details>

## 提问前能看到什么

![AI 健身助手的示例界面，右侧列出目标、各类记录条数与对话范围](docs/images/ai.png)

首页推荐问题在浏览器本地生成。普通问答需要登录并逐次确认。界面预览与服务端共用[记录筛选规则](public/ai-context.js)，服务端按登录账户读取数据。展开「查看发送明细」可核对目标、记录和近期对话。浏览器根据预览生成摘要，服务端在预留额度前独立核对。若数据、日期或服务商名称变化，本次请求不会发给模型，问题保留在输入框中，需重新确认。

| 内容 | 单次请求的范围 |
| --- | --- |
| 问题与目标 | 当前问题、已保存的目标 |
| 运动、饮食、睡眠、恢复 | 含今天在内的近 30 天，最多 120 条，按日期从近到远选取，并限制文本总量 |
| 身体测量 | 最近 6 次，可早于 30 天 |
| 历史对话 | 最近 8 条消息，每条最多 2,000 个字符 |

系统不附加账户邮箱和密码。问题与记录备注可能含有个人信息，填写时请留意。管理员可按权限查看业务记录及对话，查看操作会留下审计记录。详见[安全说明](SECURITY.md)。

AI 可能误读份量、遗漏事实或引用不准确。请对照原始记录和来源核查建议。循练面向成年人的日常运动管理，无法诊断伤病或确定精确的恢复时间。

## 字体与语言

[界面翻译](public/en.js) 与[每日寄语](public/daily-message.js) 分开维护。表单选项保留稳定的存储值。仅翻译界面标签、枚举名称和示例数据，请勿对用户输入直接套用翻译表。

寄语在本地加载 [Cormorant Garamond Italic](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) 的 WOFF 字形子集。该字体采用 SIL OFL 1.1，详见 [Cormorant 声明](public/fonts/Cormorant-OFL.txt)。该声明只适用于字体。扩展寄语时需检查新字形是否包含在子集中。

## 运行架构

前端由原生 HTML、CSS 和 JavaScript 组成，两个运行环境共用 [API](lib/api.mjs) 和[数据表定义](lib/storage.mjs)。

| 环境 | 请求路径 | 数据存储 |
| --- | --- | --- |
| 本机 | 浏览器 → [Node.js HTTP 服务](server.mjs) | 本机 SQLite |
| Cloudflare | 浏览器 → 可选 [Pages 入口](pages-entry/public/_worker.js) → [Worker](worker.mjs) | SQLite Durable Object |

云端试用版使用单个 Durable Object。数据按用户隔离，尚未验证大规模并发。备份和恢复方式随部署环境变化。参见 [Cloudflare 部署](docs/deployment/cloudflare.md) 或 [VPS 部署](docs/deployment/vps.md)。

### 界面实现

[通知模块](public/island.js) 维护单一展示位置和独立任务标识。[动效模块](public/motion.js) 用阻尼弹簧驱动尺寸和圆角，稳定后停止逐帧计算，使用 Web Animations API 处理原生弹窗的进出。系统或站内启用减少动态效果时直接显示最终状态。

[玻璃样式](public/surfaces.css) 按层级区分卡片、导航与弹窗。在满足条件的 Chromium 环境中，[静态边缘位移图](public/lens.js) 只作用于背景，文字与图标保持清晰。其他环境保留磨砂效果。浏览器不支持背景模糊或要求降低透明度时使用实色表面。

交互研究参考了 [Islandcn](https://github.com/opencoredev/islandcn) 的紧凑与展开状态、[Physics Toast](https://github.com/vorojar/Physics-Toast) 的任务衔接和 [LiquidGlass UI](https://github.com/hwyuanzi/LiquidGlass-UI) 的边缘高光与降级设计。循练以原生模块独立实现，未引入这些项目的代码、资源或运行时依赖。

## 开发与验证

```sh
npm run dev
npm run check
npm test
```

`npm run dev` 启动文件监听，可另开终端运行检查和测试。集成测试需要本机回环端口和 OpenSSL，使用临时数据库、虚构账户及模拟邮件和模型服务。默认测试不调用付费模型。[CI 配置](.github/workflows/ci.yml) 在 Node.js 24 和 26 上执行检查与测试。

可选的真实计划复测会消耗模型余额。配置独立的本机测试环境后，运行 `node --env-file=.env scripts/check-ai.mjs --live --plans`。脚本以临时数据库和三个虚构账户验证训练日、时长上限、草稿、额度及高疲劳场景。请再人工核对组间休息、器械与动作是否匹配。输出文件 `docs/ai-live-verification-plans.md` 仅保留在本机。

- [产品需求与验收](docs/requirements.md) · [贡献指南](CONTRIBUTING.md) · [安全说明](SECURITY.md)
- 在仓库根目录运行 `node scripts/package-release.mjs` 生成 `release/xunlian-trial.tar.gz`。该命令只创建本地源码包。发布前仍需核对文件清单及提交历史。


## 许可证

项目代码采用 [MIT License](LICENSE)。Copyright © 2026 Jerry Zhang.

随附的 Cormorant Garamond 字体保留其独立的 [SIL Open Font License 1.1](public/fonts/Cormorant-OFL.txt)。
