# 开发日志

> 记录做了什么、为什么这么做、踩过什么坑。倒序排列，最新在上。
> 当前的代码事实以 `README.md` 与 `docs/` 为准；本文件保留决策过程与教训。

## 现状速览（2026-11-22）

| 项 | 值 |
| --- | --- |
| 版本 | `0.2.0`，**npm 已发布**（`latest`），git tag `v0.2.0` |
| 设置节 | **1 个**（`model-capability-sync`，order 16） |
| 表头列 | 勾选 / 模型 ID / **名称** / 匹配 / 上下文 / 输出 / 图片 / 当前生效 / 推理档位 |
| 可编辑列 | 上下文、输出（数字输入）、图片（三态下拉）；手填值标蓝、优先于目录 |
| 按钮 | 分析能力、重新下载目录、覆盖已有值、**重定向**、**重排**、应用 |
| 排序 | `prefix`（按 ID 前缀分组）/ `redirected`（按 `【供应商】` 分组），均供应商优先 |
| 匹配阶梯 | 精确 → 大小写 → 版本分隔符 → 剥变体标记 → 前缀 → 逐段剥前缀 → 去经销商命名空间 → 空格转横线 → 别名 |
| 名称重定向 | 自动、全量、前缀在**最前**、无前缀归 `【other】`、幂等、只写 `name` |
| 布局 | 固定列宽 + 比例分配，正常窗口不横向滚动 |
| 测试 | **61 条**（match 29 / rename 11 / sort 6 / write-merge 6 / locale 3 / fields 6），`verify:package` 26 项 |
| 目录实测 | 324 个供应商 / 10022 个模型，100% 带 `modalities` |
| 界面文案 | 73 键，zh / en 逐键镜像，有测试守卫 |

---

## 2026-12-28

### DSH 0.4.0-rc.1 不兼容：engines.dsh 仍停在 0.3.0-rc.4 + `remote.settings` 旧键名

**现象**：DSH 升级到 0.4.0-rc.1 后启动日志
`dsh: skipping profile bundle "dsh-model-capability-sync": ... incompatible with dsh 0.4.0-rc.1: requirements {"engines.dsh":"^0.3.0-rc.4"}`，
插件被整包跳过。

**按 dsh-upgrade-plugin 技能走**：运行版本 0.4.0-rc.1，读了 0.3.0-rc.4 → 0.4.0-rc.1 的
upgrade-guide 全部条目（v0.3.0-rc.4、v0.4.0-alpha.1/2/3）：

- **v0.4.0-alpha.1「Cordis associated service keys use `:` instead of `.`」** 命中：
  客户端 `inject` 里的 `remote.settings` 应写成 `remote:settings`（属性访问
  `ctx.remote.settings.*` 保持点号不变；运行时还留着 `.`→`:` 的兼容层，但要迁）。
- 其余 0.4.0 条目对不上本插件：无 `ctx.on` 布尔第三参、无 timer/std:timer、无
  workspace / forge / agent-loop / session-search 面、无 LLM map 声明；
  `settings.section`、`connection.rpc.call`、`llm.resolveModelInfo`、host
  `connection.register` 都还在。
- 0.4.0 的 React 运行时同 0.3（React 19），peer 不动。

**修复**：

- `engines.dsh`: `^0.3.0-rc.4` → `^0.4.0-rc.1`。
- `src/client/apply.ts`: `inject` 里的 `'remote.settings'` → `'remote:settings'`。
- 文档：README / docs/publishing.md / docs/tech-stack.md 的版本要求；CHANGELOG 0.2.5；
  版本 0.2.5。
- 构建 + typecheck + 75 条测试 + 26 项 verify 全过。

**验证**：装进 profile 后 `list_plugins` 里 `include:model-capability-sync`
→ `enabled: true, fiberPhase: "active"`；经 connection RPC 发 client-request 信封的
`preview` → 200 且 `ok: true`（contextWindow 1000000 / maxTokens 384000）。

**发布**：commit + tag v0.2.5 已推 GitHub；**npm 需要用户手动 `npm publish`（2FA）**。

## 2026-12-22

### DSH 0.3.0-rc.4 不兼容：engines.dsh 停在 0.2.x + React 19 客户端

**现象**：DSH 升级到 0.3.0-rc.4 后启动日志
`dsh: skipping profile bundle "dsh-model-capability-sync": ... incompatible with dsh 0.3.0-rc.4: requirements {"engines.dsh":"^0.2.1-rc.2"}`，
插件整包被跳过。

**按 dsh-upgrade-plugin 技能走**：读运行版本（cordis_inspect Runtime.getVersion = 0.3.0-rc.4），
再读 upgrade-guide 0.2.1-rc.2→0.3.0-rc.4 的条目：

- **v0.2.3-alpha.2「Client plugins run on React 19」** 命中 —— 客户端 React 18→19，
  DSH 不再支持 18；我们 peer 还是 `react ^18.2.0`、@types/react 18。
- v0.2.2-rc.2「client module metadata」可选：无 stylesheet metadata 的 bundle 可省略，
  我们的 client bundle 无 meta，无需改。
- v0.2.2-rc.3「settings-section-plugins-page」：`settings.section` 仍在（只删
  `settings.plugins.tab`，我们没用）。
- webserver-index-peer：只把 webServer 列在 inject 没调用，无影响。
- connection / llm / settings remote 无变化（对过 0.3.0 类型：`connection.rpc.call`、
  `llm.resolveModelInfo`、host connection register 都在）。

**修复**：

- `engines.dsh`: `^0.2.1-rc.2` → `^0.3.0-rc.4`（以运行版本为下界，含 prerelease 后缀）。
- `peerDependencies.react` → `^19.3.1`；`devDependencies['@types/react']` → `~19.3`。
  React 19 类型 typecheck 0 错；客户端只用 hooks 与 ReactNode，无 React 19 移除的 API。
- 文档：README / docs/publishing.md / docs/tech-stack.md 的版本要求；CHANGELOG 0.2.4。

**验证**：装进 profile 后 `list_plugins` 里 `include:model-capability-sync`
→ `enabled: true, fiberPhase: "active"`（之前被跳过）；经 connection RPC 发
client-request 信封的 `preview` → 200 且 `ok: true`（contextWindow 1000000 /
maxTokens 384000，`auto/deepseek-v4.1-flash-1017`）。75 条测试 + 26 项 verify 通过。

**发布受阻**：GitHub push 失败（ssh publickey denied；GITHUB_TOKEN 401 —— secrets.env
注释也写着已失效）；npm publish 要求浏览器认证。本地已提交 `66e01bf`、tag `v0.2.4`，
已用 0.2.4 tarball 装进 profile，本机生效。

## 2026-12-03

### 续：经销商短名挡住房厂商条目（0.2.3）

用户又贴了 `nemotron-3.5-super-vl` 显示 1M/1M。

**先查清事实**：配置里存的确实是 `1048576 / 1048576`（旧版残留）。而 0.2.2 新版对它算出
`1000000 / 500000`（来自 cortecs），也不对。

**根因（比 0.2.2 更深）**：网关用模型家族短名，目录里用这个**精确 id** 的只有经销商
（concentrate 262144/8192、cortecs 1000000/500000 等），精确命中后就不再往下找；而厂商
nvidia 的条目是 `nvidia/nemotron-3.5-super-vl-120b-a12b`（1048576/8192，才正确），
因为多了尺寸后缀和 provider 路径前缀，永远够不到。

**修复（0.2.3）**：

- `firstPartyContaining`：精确组里**没有第一方**时，去目录里找"basename 含该键、且是第一方"
  的条目。键长 < 12 不启用，避免 `gpt-4` 被救成 `gpt-4o`。
- `mostCommon` 并列时改为**取较小值**（少报只是少用容量，多报会让请求失败）。

**结果**：该模型 → nvidia 的 **1048576 / 8192**；deepseek-1017 仍 1000000/384000；
全量 76 个匹配模型 `output>=context` 为 0，3 个输出留空（目录里只有不可能值）。

**验证**：test-pick 扩到 9 条（rescue 成功 / 短键不 rescue / 并列取小）；
负控：去掉 rescue 后对应测试立刻失败。全套 75 条绿，verify 26 项。

**发布**：版本 0.2.3、提交 `50d9dad`、tag `v0.2.3` 已推 GitHub。
**npm 仍发不出去**：`npm whoami` 能返回 `zyiii`，但 `npm publish` 要求浏览器交互认证；
`secrets.env` 的 `NPM_TOKEN` 已失效（401）。需有效 automation token 或手动 `npm login`。
本机已用 0.2.3 tarball 装入 profile，修复即时生效。

### 输出上限写成 1048576：多供应商选优取到了离群值

**现象**：用户反馈 `auto/deepseek-v4.1-flash-1017` 的上下文和输出都写成 1048576
（截图里两者相同）。

**排查**：目录是新的（缓存 12-01），不是"没拉最新清单"。这个 id 在目录里有 **27 个
供应商**，数值差异极大：

- context：1048576（13 次）、1000000（11 次）、1050000、256000
- output：**384000（15 次）**、1048576（4 次）、65536（2 次）、262144（2 次）…

复现确认插件选中了 `abliteratedllm`（1048576/1048576）。两个缺陷叠加：

1. **没有任何合理性校验**：`output == context` 意味着一次回复吃掉整个窗口、没有输入
   空间，物理上不成立。这类条目（abliteratedllm / digitalocean / cheapest-token /
   hopper / llmgateway）本该直接排除。
2. **同分时按供应商名字母序取**：所有经销商评分相同（限值+2、模态+2、推理+1、名称+1
   =6），`abliteratedllm` 以 a 开头排第一，于是这个离群值被选中。

**修复**：

- `src/match.ts`：新增 `isPlausible`（`output >= context` 视为不可能，剔除）与
  `mostCommon`（取众数），`pickBest` 改为「先筛掉不可能→按众数加分（output +2、
  context +1）→ 第一方仍 +5 占优→最后才用字母序兜底」。
- `src/mapping.ts`：`capabilitiesOf` 增加守卫——`maxTokens >= contextWindow` 时不写
  `maxTokens`（留空由适配器默认，表格显示为可编辑空单元格），避免把错值当事实写进去。
  这一条覆盖"只有一个供应商且它给的就是不可能值"的情况（如 `deepseek-3.2` 只有
  digitalocean 163840/163840）。

**验证**：

- 该模型现在算出 `context 1000000 / output 384000`（output 取到众数 384000）。
- 全量扫描用户配置里 74 个匹配模型：`output >= context` 的从数个降为 **0**。
- 新增 `scripts/test-pick.mjs`（6 条）与 `scripts/test-mapping.mjs`（5 条）；
  **负控**：把 `pickBest` 换回旧实现，针对性 3 条测试立刻失败，恢复后全绿。
- 全套 72 条测试、typecheck 0 错误、verify 26 项通过。

**发布**：版本 0.2.2，提交 `b9bb94b`、tag `v0.2.2` 已推 GitHub。
**npm 发布被挡**：`/root/.dsh/secrets.env` 里的 `NPM_TOKEN` 已失效（`npm whoami`
与 registry `/-/whoami` 均返回 401），需换新 token 才能 `npm publish`。
本机已改用 tarball 装入 0.2.2（`file:/root/deliver/plugin/...0.2.2.tgz`），修复即时生效。

### 安装说明补全，本机改用 npm 正式依赖

**背景**：用户问「别人想装这个插件怎么操作」。核对发现 README 的安装段是站在作者
视角写的——没提 `web` 是 profile 名要替换、没说 tarball 自带预构建 `lib/` 所以
不需要构建授权、没有"装完怎么确认"。

**实测**（不是照文档写，是真的装了一遍）：

- `npm install dsh-model-capability-sync` 在干净目录装成功，1 秒，0 漏洞。
- 包内 `lib/`（client.js + index.js）已预构建，`cordis.patch.yml` 在位，
  `dsh.bundle` 已声明 → 安装时不需要联网构建，也不需要 `allowBuilds` 授权。
- 包体积 407 KB 解包 / 32 文件。
- `engines.dsh: ^0.2.1-rc.2`；本机 `dsh --version` = `0.2.2-rc.5`，满足。
- `npm view` 确认 `latest` = 0.2.1（此前文档里固定版本示例还写 0.2.0）。

**README 安装段重写**：版本门槛前置、profile 名替换说明、五种安装方式分开
（npm / 固定版本 / 离线 tarball / 源码 / 桌面版）、末尾给三条"装完怎么确认"。

**本机 profile 切换**：原先是 `link:/root/dev/dsh-model-capability-sync`（符号链接，
改代码即生效但目录不能动）。既然 0.2.1 已发布，改为正式依赖
`dsh-model-capability-sync@0.2.1`，`node_modules` 现在是真实目录而非符号链接，
功能核对齐全（`doRename` / `EditableNumber` / `notListed` 均在）。
备份：`/root/.profile-package-backup-20261123.json`。

**顺带清理**：仓库根目录有一份投稿 YAML 草稿（`zyi07__dsh-model-capability-sync.yml`），
是早期版本、与 `/root/deliver/dshmarket/` 下的最终版内容不同。已删除仓库内副本，
以交付目录的版本为准。

提交 `bc510bb`，已推送。

### 提交到 dshmarket：条目已备好，PR 待 token

**关键发现**：dshmarket 的插件列表**不在市场仓库里**。市场 README 第 167 行写明：
列表来自精选仓库 `awesome-dsh-plugin/awesome-dsh-plugin`，投稿去那边提 PR。
而该仓库的贡献指南规定：**投稿就是一个 YAML 文件**，
`data/plugins/<owner>__<repo>.yml`，两个 README 由脚本生成，不得手改。

**已完成（本地）**：

- 克隆该仓库（12,519 个已有条目），确认无同名条目、无同名插件。
- 写 `data/plugins/zyi07__dsh-model-capability-sync.yml`，`category: model`。
- 跑 `npm ci` + `node scripts/generate-readme.mjs`：12,520 条目，两个 README 都收录。
- diff 范围干净：1 个新文件 + 2 个生成的 README，未动他人条目。
- 分支 `add-dsh-model-capability-sync`，commit `3ad26f5`。

**逐条核对投稿要求**：`dsh.bundle` 已声明（最常见拒绝原因，可排除）、
`cordis.patch.yml` 存在、真实代码（48 提交 / 61 测试 / npm 0.2.0）、
仓库 2026-10-21 创建（满 1 天）、描述中每项声明都对过源码
（四类字段来自 `src/mapping.ts`、写入走 `remote.settings.mutate`、
只写 `name`、`src/index.ts` 未注册 provider 路由）。

**发现潜在重复**：`11zld22/dsh-model-info-fill` 与 `PerseusNana7mi/dsh-model-kit`
都从 models.dev 补参数。两者**都没有** `【供应商】` 名称重定向和按供应商重排，
已在描述与 PR 正文里写明差异，避免按"已被覆盖"驳回。

**阻塞**：本机只有 SSH key，只能推代码；**fork 与开 PR 需要 GitHub token**
（`POST /repos/.../forks` 返回 401）。另外投稿要求给仓库加 `dsh-plugin` topic，
实测当前为空，同样需要 token 或网页操作。

材料放在 `/root/deliver/dshmarket/`：条目 YAML、`SUBMIT.md`（两种提交方式）、
`PR-BODY.md`。

### README 与里程碑全面对齐 0.2.0

用户反馈「首页里程碑还是旧的」。核对后确认两处不同的旧内容：

1. **GitHub 上的 README**：里程碑里 P5 仍写「🔄 仓库已就绪，待发布」，
   而 0.2.0 早已是 npm 的 `latest`。
2. **npm 页面上的 README**：`npm view ... readme` 实测仍是 0.2.0 打包时的版本，
   同样写着"待发布"。npm 在发布时冻结 README，且**不允许修改已发布版本**。

**GitHub 侧（已推送 `eb12b44`）**，README 与代码不一致的地方逐项修正：

- 匹配阶梯「八级」→ 九级；第 3 条从"版本点折叠"改为"版本分隔符双向折叠"
- 新增「手改能力参数」整节：可编辑列、`1M`/`128K`/`1,000,000` 输入、三态图片下拉、
  标蓝、优先于目录、不受「覆盖已有值」限制、重新分析不丢失、清空即清除
- 补充「目录未收录的模型也有表格行」
- 新增「表格布局」节
- 开发命令补 `test:fields`；数字改为 61 条测试 / 26 项检查
- 目录实测 230/8888 → **324/10022**
- 里程碑加 P2.9（表格与手改），P5 改为「✅ 0.2.0 已发布到 npm」，
  并注明"社区目录"一项仍未办

**其他文档**：`requirements.md` 加 F15.1–F15.5；`development-plan.md` 加 P2.9 小节、
P5 标题改「已发布」、verify 项数 25→26；`tech-stack.md` 目录规模改 324/10022；
`publishing.md` 版本表与状态改「已发布」；`devlog.md` 的现状速览表从 0.1.0 全面更新。

**顺带修了自己的一个失误**：替换现状速览表时 `str.replace` 只换了表头，
留下一段旧表残片（`--- | --- |` 后跟 0.1.0 的旧行）。已按行定位删除。

**npm 侧**：因已发布版本不可改，准备 **0.2.1**（纯文档）——版本号已改、
CHANGELOG 已写、typecheck/build/verify 26 项/打包 32 文件全部通过，
提交 `6e00340`、tag `v0.2.1` 已推送。**`npm publish` 需维护者凭据，待用户执行。**

### 0.2.0 发布准备：GitHub 已完成，npm 待凭据

**做了什么**：

- `package.json` / `package-lock.json` 版本 0.1.0 → **0.2.0**（`npm version --no-git-tag-version`）。
- 新增 `CHANGELOG.md`，写入 `files` 字段（让 tarball 自带历史），记录 0.2.0 全部变更：
  名称重定向、两种排序 + 一键重排、参数可手改、匹配规则扩展（版本分隔符双向 /
  变体标记 / 经销商命名空间 / 空格转横线），以及三个实战暴露的修复
  （写入后重排丢名称、大小写选到经销商、表头渲染成 `colName`）。
- 文档同步：README 的 tarball 文件名与 verify 项数（25 → 26，因为 `files` 多一项，
  verify 脚本按 `manifest.files` 逐项检查）；`docs/publishing.md` 的版本表与发布状态。
- **发布前验证**：typecheck 0 错误、build 通过、verify 26 项、61 条单测全绿。
  另外 `npm pack` 后在干净目录 `npm install <tarball>` 实测：版本 0.2.0，
  `doRename`/`doReorder`/`EditableNumber`/`typeField`/`notListed`/`spellGapsAsDashes`
  全部在位，`CHANGELOG.md` 随包。
- **GitHub 侧完成**：提交 `2039a77`、附注 tag `v0.2.0`，均已推送
  （`git ls-remote` 确认 tag 指向该提交）。
- 产物留在 `/root/deliver/plugin/dsh-model-capability-sync-0.2.0.tgz`
  （117 KB，sha256 `8388494f…9e772`）。

**未完成（需维护者凭据）**：`npm login` + `npm publish`。
本机 `npm whoami` 返回 `need auth`，且 `.npmrc` 被安全策略禁止读取，
确认无可用 token；`gh` CLI 未安装。这两步必须由你执行。

### 表格适配面板宽度 + 能力参数可直接手改

用户两点要求：① 尽量一屏放下，不要横向滚动；② 上下文/输出/图片可在页面上直接改，
包括目录查不到的模型。

**布局**（`apply.ts` CSS）：表格原本 `table-layout: auto`，列宽随内容膨胀——长网关 id、
长显示名、长 `provider/model` 组合把表撑出面板。改为 `table-layout: fixed` + `colgroup`
按比例分配列宽（id 17%、名称 17%、匹配 19%、上下文/输出各 9%、图片 8%、当前生效 7%、
推理 14%、勾选 28px），id 与名称允许折行，单元格内控件 `width:100%` 收缩。
窄窗口下仍可横向滚动，但不再是常态。

**手改参数**：

- `shared.ts` 新增 `parseTokenCount`（`1M` / `128K` / `1,000,000` → 数字；空串与非法值
  → `undefined`，即"清除手填值"而不是写 0）与 `mergeFields`（手填值覆盖目录值）。
- `SyncSection` 新增 `typed` 状态（`Map<id, CapabilityFields>`）与 `typeField`；
  新增 `EditableNumber` 单元格组件，上下文/输出为数字输入，图片为三态下拉
  （沿用目录值 / 支持 / 纯文本）。
- **手填值即使不开「覆盖已有值」也生效**：该开关管的是"目录值是否覆盖已存值"，
  不是"人能不能决定这条配置写什么"。
- 手填值独立于 `models` 保存，重新分析不会丢失。
- **目录查不到的行并入表格**：原先它们只出现在下方一个纯文本列表里，恰恰是这类模型
  最需要手填参数。现在每个已配置模型都有行，匹配列显示「目录未收录」徽标。
  下方列表改为一行计数提示。

**修正**：`unmatchedHint` 起初写成 `{{count}}`，但本项目所有占位符都是单花括号
`{count}`（由 `ctx.locale.bind` 处理），会原样显示。已改回。

**验证**：新增 `scripts/test-fields.mjs`（6 条：短写解析、千分位、非法输入、覆盖规则、
无目录条目、无手填值）。全套 61 条全绿（rename 11 / match 29 / sort 6 / write-merge 6 /
locale 3 / fields 6），typecheck 0 错误，verify 25 项通过。
提交 `831c963`，已推送；插件已禁用→启用重载。

### 重命名/排序在 DSH 里"消失"：profile 被装回了 npm 0.1.0

**现象**：设置页「模型能力同步」只剩能力补全，没有「重定向」「重排」和排序下拉。

**根因**：profile 的依赖声明是 `dsh-model-capability-sync: ^0.1.0`，npm 上最新就是
0.1.0——而重命名、排序、匹配规则扩展全都只在本地仓库里，**从未发布**。某次 profile
重装（目录时间戳 11-13 15:59、目录 mtime 11-20）按依赖解析回 registry，把本地构建产物
整个换成了旧版：`node_modules/.../src/client/` 里只剩 4 个文件，`rename.ts`、`shared.ts`
都没了。

**处置**（宿主侧插件管理器，不重启服务）：

1. `remove_bundle dsh-model-capability-sync`（pnpm 移除 0.1.0）
2. `install_bundle link:/root/dev/dsh-model-capability-sync`（装本地仓库，created symlink）

现在 `node_modules/dsh-model-capability-sync -> /root/dev/dsh-model-capability-sync`，
经 profile 路径核对：`doRename`/`doReorder`/`sortByPrefix`/`redirectApply`/`colName`
（客户端）与 `spellGapsAsDashes`（宿主）全部在位。

**注意**：

- `link:` 方式下，以后改代码只需 `npm run build` + 重载插件，不用再复制文件；
  但**移动或删除 `/root/dev/dsh-model-capability-sync` 插件会失效**。
- 若再用 `dsh plugin add dsh-model-capability-sync` 从 npm 装，会退回 0.1.0（旧版）。
  根治办法是发布 0.2.0 到 npm（需维护者 npm 凭据）。
- pnpm 对 link 依赖报了 peerDependencies 警告，核对后无影响：宿主产物只 import
  `node:*`，客户端只外部化 `react`（由 shell 提供）。

### 千问系列匹配不上 + 表头显示 `colName`

**现象**（用户截图）：`auto/Qwen3.8 Flash`、`auto/Qwen3.8 Max`、`auto/Qwen4` 三个未匹配；
表头一列直接显示 `colName` 而不是「名称」。

**根因一：空格跨不过去**
显示名称是 `Qwen3.8 Flash`（空格），目录里是 `qwen3.8-flash`（横线）。大小写、版本点、
变体标记、前缀、经销商剥离——所有规则都在处理"同一形态的不同拼法"，没有一条能处理
"空格 vs 分隔符"。改 `src/match.ts`：新增 `spellGapsAsDashes`，只改写**候选**，
仍要求精确命中，所以 `Dots Studio: …` 这类带真实空格的名称不会被硬掰。
`Qwen4` 是目录里确实没有，保持未匹配。

**根因二：大小写命中窄化了候选集**
修好空格后能命中了，但选中的是 `scnet-token-plan`（经销商）而不是第一方 `alibaba`。
原因：`lookup` 精确命中后只返回该大小写的条目——`scnet` 恰好把 id 写成
`Qwen3.8-Flash`（与标签同大小写），`alibaba` 是 `qwen3.8-flash`。于是一个评分 6 的
经销商挤掉了评分 11 的第一方。修：精确命中时把同组（忽略大小写）的条目一起交给
`pickBest` 打分，`via` 仍报 `exact`。

**根因三：`colName` 从未写进字典**
`SyncSection.tsx:633` 引用 `t('colName')`，但 `locale.ts` 里没有这个键，`t()` 回退成
键名本身，于是表头显示 `colName`。追溯：这个键是早前一次 `str.replace` 加进去的，
锚点没命中（字典里写的是「模型 ID」而不是「模型」），脚本没有断言，静默失败。
修：补上 zh/en 两处，并新增 `scripts/test-locale.mjs`——UI 引用的键只要有一边字典缺
就报错，两本字典键集不一致也报错。已实测：删掉 `colName` 后 3 条测试立刻失败。

**验证**：
- 用真实目录复现：修复前三个全 miss；修复后 `Qwen3.8 Flash/Max` 命中且选中第一方
  `alibaba`（4 项能力），`Qwen4` 仍 miss（目录确实无此模型）。
- 测试：match 25 → 29，新增 locale 3 条；全套 55 条全绿
  （rename 11 / match 29 / sort 6 / write-merge 6 / locale 3）。
- typecheck 0 错误，verify 25 项通过，bundle 已部署。
- 提交 `692cd9a`，已推送 GitHub。

### 修复：写入名称后重排，名称丢失

**现象**（用户报告）：先点「重定向」写入名称，再点「重排」，刚写入的名称消失；
单独点「重排」也有概率丢失。

**根因**（两处，都是状态管理问题）：

1. **descriptor 陈旧**：三个写函数成功后只更新了 `descriptor.revision`，
   没有更新 `descriptor.value.providers[key].models`。而
   `setSortModeAndApply` / `showProvider` / `reloadConfig` 三处都会**从 descriptor
   重建 `models`**，于是把写入前的旧名称拿了回来。这是必现路径。
2. **异步状态竞争**：`setModels` 是异步的。连续点两次（重定向→重排），
   第二次处理函数读到的 `models` 可能仍是写入前的值，于是用旧列表排序后写回。
   这是「有概率丢失」的原因。

**修复**：

- `shared.ts` 新增纯函数 `withWrittenModels(descriptor, providerKey, models, revision)`：
  只替换 `providers[key].models`，其余供应商、其余字段原样保留；不修改入参。
- `SyncSection` 新增 `commitWrite(ordered, view)`：写成功后同时更新 `models` 与
  descriptor，三个写函数（重定向 / 重排 / 应用）统一走它。
- 新增 `modelsRef`（`useRef`）+ `putModels()`：所有设置 `models` 的地方都同步 ref，
  写函数改为读 `modelsRef.current`，消除连续点击的竞态。

**验证**：

- 新增 `scripts/test-write-merge.mjs`（6 条），其中最后一条正是「重定向后再重排
  名称不丢」。另用脚本复现修复前行为：从陈旧 descriptor 重建确实拿回旧名称。
- 全套 48 条测试全绿（rename 11 / match 25 / sort 6 / write-merge 6），
  typecheck 0 错误，verify 25 项通过，bundle 已部署。
- 提交 `94cb7c5`，已推送 GitHub。

**待做什么**：

- 用户刷新页面验证：重定向 → 重排，名称应保留。
- 发 0.2.0 到 npm（需维护者账号）。

### 经销商命名空间识别（`sn-glm-5-3` → `glm-5-3`）

- 用户截图：`raccoon/sn-glm-5-3` 等一批 id 未匹配，而目录里明明有 `glm-5.3`。
- 归因：经销商在自己池子前加 2–4 字母标签。**`sn` 不是目录里的供应商 id**
  （查过：`sn` 只匹配到 `snowflake-cortex`，纯属巧合），所以不能靠"短前缀 = 供应商"推断。
- 另一类问题：版本分隔符写法不一致——目录里是 `sensenova-6.8-flash-lite`（点），
  经销商给的是 `sn-sensenova-6-8-flash-lite`（横线），单向下划线转横线永远对不上。
- 改动 `src/match.ts`：
  - `VENDOR_PREFIX` + `peelVendorNamespace`：剥 2–4 字母标签，**但只有剥后能精确命中
    目录才接受**。这条护栏是必须的——无条件剥离会把 `raccoon-chat-ml-5-5` 拆成
    无意义的 `chat-ml-5-5`。
  - `foldVersionDots` → `versionSpellings`：`./-/ _` 双向互换，返回三种拼写依次试。
  - `resolveId` 重构为 `lookupExact`（精确 + 大小写 + 版本拼写）+ 剥标记 + 前缀 + 剥经销商。
  - `MatchVia` 加 `vendor`，界面显示「去供应商前缀」。
- 实测（真实目录 8929 个模型）：
  - 命中 5 个：`sn-glm-5-3`、`sn-glm-5-3-flash`、`sn-kimi-k3`、`sn-deepseek-v4-1-flash`、
    `sn-deepseek-v4-1-flash-1017`、`sn-sensenova-6-8-flash-lite`
  - **对照组全部正确**：`kimi/kimi-k3` 仍精确命中自己，没被误剥成 `k3`；
    `DeepSeek-Flash` 正确选中第一方 `deepseek/deepseek-flash` 而非聚合站 `302ai`
  - 仍 miss 的是目录里确实没有的：`sn-sensenova-6-8-flash`（只有 `-lite`）、
    `raccoon-19b265`/`405a1c`/`8c4485`/`chat-ml-5-5`、`GLM3.5-Flash`（目录无 3.5 代 GLM）
- 测试 match 18 → **25 条**（新增 7 条：剥离成功、剥后仍剥构建号、分隔符双向、
  剥不成不瞎猜、本身像前缀的模型不被剥、精确优先于剥离、第一方优先）。
- 全套 42 条全绿，typecheck/build/verify 通过，bundle 已部署。

### 全部文档对齐代码

用户要求"所有文档全部按照代码现状编写修改"。逐份核对后发现：

- `README.md` 有**两个重复的「名称重定向」小节**，且都描述旧设计（前缀在末尾、
  无前缀不动）；目录结构表被一个空行切成两半；安装命令还写着 Windows 路径。
- `docs/requirements.md` 需求编号乱序（F10 在 F11/F12 之后），内容同样是旧设计。
- `docs/design-guide.md` 布局图没有「名称」列、排序下拉、重定向/重排按钮。
- `docs/development-plan.md` 写着"不写 `name`"和"不放宽匹配规则"——两条都已被推翻。
- `docs/tech-stack.md` 引用 9165 个模型（旧缓存），未记录新增的实现选择。
- `docs/publishing.md` 写"22 项自检"，实际 25 项；未记录 0.2.0 未发布。

全部重写。期间自查发现自己在三份文档里把后缀表写成"24 个词"，脚本数出来是 **27 个**，
已改正。所有数字（测试条数、verify 项数、目录规模）都是跑命令得到的，不是凭记忆。

提交 `d4a61be`、`6f11355`。

**顺带清掉代码里的死文案**：核对时发现 `locale.ts` 有 22 个键无人引用——
全部来自已删除的 `RenameSection`（`navRedirect`、`colPrefix`、`colNameBefore`、
`colNameAfter`、`redirectIntro`、`redirectRule` 等）和已取消的「同时重排」开关
（`redirectRearrange`、`redirectRearranged`、`redirectSortHint`）。
文案键从 79 个降到 68 个，现在**零未引用**，zh/en 仍逐键镜像（typecheck 通过）。

### 匹配规则扩到变体后缀 / 前缀 / 构建号

- 用户反馈（截图）：未匹配列表里很多只是加了后缀，模型能力其实一样。
- 归因（37 个 id 逐条分析）：五类差异——
  - 销售点后缀（`-tiered`/`-disabled`/`-trial`/`-official`/`-free`/`-it`/`-reasoning`）
  - 路由标签（`:free`）
  - 尾部被截断（`nemotron-3.5-lightning` vs `...-30b-a3b`）
  - 构建号（`kimi-k3-1`）
  - 多级命名空间（`cline/dots-studio/...`）
- 改动 `src/match.ts`：`stripMarkers`（路由标签 + 27 词后缀表 + 构建号，循环剥）、
  `foldVersionDots`（`4.5`→`4-5`）、`prefixesOf`（惰性前缀索引）、
  `matchModel` 逐段剥前缀；`MatchVia` 加 `prefix`，界面显示「前缀匹配」。
- 实测：37 个 id 从 0 → **34 匹配**（剩 3 个是 id 里根本没有模型名、
  或目录里确实没有的）。
- 测试 test-match 9 → 18 条，全套 35 条全绿；提交 `520bec8`。

### 排序算法两次返工

**第一次**（`74b0cd2`）：用户反馈重排后顺序仍乱。原因：配置里名称混着
`【】`/`()`/`[]` 三种标注（不同时期写入），`redirectedLabel` 只剥匹配 ID 前缀的
` (prefix)`，其余留在排序键里污染比较。改为递归剥除所有尾部括号对。

**第二次**（`2dd5746`）：用户反馈"按照框【】里面的供应商去排序"——不是按名称字母序。
推翻 `redirectedLabel(id, name): string` 的单键设计，改为
`redirectedSortKey(id, name): [prefix, name]` 二元组：第一级供应商、第二级模型名。
`compareRedirected` 相应改两级比较。

**教训**：排序键必须是"用户读到的那个维度"。我先按名称排，用户要的是按来源分组——
两个都合理，但需求说的是后者。多问一句比返工两次便宜。

## 2026-10-24

### 自动重定向 + `【other】` 分组

- 用户要求："所有模型都自动重定向名称，有前缀的把前缀当供应商，没前缀的放到 `【other】` 组内"。
- 改动：`redirectName` 改为**必定**返回 `changed=true`（无前缀用 `other`）；
  `【】` 放在名称**最前面**（此前在末尾）；`doRename()` 改为全量应用，不再逐行勾选。
- 提交 `fdc7fa5`、`93004e4`、`5a24811`。

### 合并成一个设置节

- 用户反馈"两个功能太割裂"，要求名称重定向作为能力补全节下的子操作。
- 删除 `src/client/RenameSection.tsx`；`apply.ts` 只注册一个 section；
  `SyncSection` 新增 `doRename()` 与 `doReorder()`，各自一键执行。
- 提交 `69b83f7`、`143fb4c`。

## 2026-10-23

### 名称降级匹配 + 两种排序

- 用户要求：匹配不上的模型，用右侧「真实名称」再试一次。
- `PreviewRequest` 加 `names`，客户端把 `id → name` 一起发给宿主；`matchModel` 新增
  `name` 参数；`cleanDisplayName` 剥掉名称里的来源标注，**因此重定向与否解析结果一致**。
- 新增 `MatchVia: 'name' | 'nameSuffix'` 与 `matchedName` / `nameSource`，
  界面显示「按名称 / 名称去变体」。
- 别名挪到阶梯最后：它会被每一行通过名称继承，放前面等于失效。
- 提交 `9894538`。

### 名称重定向成型（三次调整）

1. 首版：独立设置节，前缀追加到**末尾**（`Qwen3.8-Flash (qoder)`）。
2. 用户要求括号改全角：`Qwen3.8-Flash【qoder】`；旧半角形式自动迁移。提交 `2b44141`、`52e0c17`。
3. 用户要求清洗已有前缀：先剥开头的 `prefix/`（网关常把 ID 原样当 label，profile 实测
   53 个）、旧半角 ` (prefix)`、重复的 `【prefix】`，再统一贴一个。提交 `2a4111e`。

## 2026-10-21

### 立项

把「维护一个完整 LLM 适配器」改为「只做能力补全的旁路插件」。调用交给官方
`@deepseek-ai/dsh-llm-pi-ai`，本插件只负责查目录、算字段、写配置。

### P0 骨架

- `package.json`（`dsh.bundle.patch` + `dsh.client` 双端声明，零运行时依赖）
- `cordis.patch.yml`（插入插件行，不注册 LLM 路由）
- `tsconfig.json`（宿主）/ `tsconfig.client.json`（浏览器）
- `scripts/build-host.mjs`（esbuild → 单文件 ESM）
- `scripts/build-client.mjs`（esbuild → `window.__ModuleLoader__.load` 模块工厂）

### P1 宿主核心

- `catalog.ts`：models.dev 下载 + 6 小时内存缓存 + 精确/折叠双索引；代理走可选
  `undici` 动态导入
- `match.ts`：五级匹配 + 第一方厂商优先
- `mapping.ts`：`modalities.input → input`、`limit.context → contextWindow`、
  `limit.output → maxTokens`、`reasoning_options[effort] → reasoningEfforts`
- `index.ts`：RPC 通道 `/model-capability-sync` 的 `preview` 端点

### P2 浏览器半

设置页（写入位置 / 供应商 / 模型表 / 勾选 / 覆盖开关 / 应用），
写入走 `remote.settings.mutate` 的 `set ['providers', key, 'models']`。

### 装进 profile 后的四个缺陷（均已修）

**1. `list.filter is not a function`**
`remote.settings.describe()` 返回的是**信封** `{ok:true, value:{writable, namespaces:[…]}}`，
不是命名空间数组。修：`refusalOf` / `unwrap` / `namespacesOf` 统一拆信封，
数组和信封两种形状都接受；`mutate` 的拒绝原因显示到页面。

**2. `input: []` 被当成「已填过」**
配置 schema 给没声明的字段补默认值，`input` 的默认是 `[]`。原来的"只填空白"
只把 `undefined` 当空白，于是 74 个模型里 73 个的 `input` 被跳过。
修：`isBlank()` —— `undefined` / `''` / `[]` / `{}` 都算空白；`false` 和 `0` 是明确决定。

**3. `fetch failed`**
目录下载只有一次机会，models.dev 一失败整页不可用。修：重试 3 次（间隔 600ms），
仍失败回落本机缓存 `~/.dsh/model-capability-sync/catalog.json`，响应带 `stale: true`，
页面标注「正在使用本机缓存」；新增 `scripts/warm-cache.mjs` 预热。

**4. 路由被抢占（诊断列）**
配置文件写对了，聊天仍报"不支持图片"——因为同一 provider 路由被另一个插件抢先注册
（`dsh-llm` 对同一路由第二次注册抛 `DUPLICATE_ADAPTER`，只有先注册的生效）。
修：宿主新增 `live` 端点，用 `ctx.llm.resolveModelInfo()` 读**真正接管该路由**的适配器
此刻上报的值；页面新增「当前生效」列。两列不一致 = 路由被别的插件占着。

### P2.5 体验完善

- 差异预览：每个单元格 `旧值 → 新值`，顶部汇总"将修改 N 行 · M 个字段"
- 搜索 +「只看有变化的」；未变化的行不可勾选
- 写入后自动刷新「当前生效」列
- 粘性表头 + 滚动容器（`max-height: 460px`）
- 未匹配行显示 `reason`
- 自动排序（新文件 `src/sort.ts`）
- **写入位置不暴露插件 id**：显示「原生配置 · pi-ai 适配器」，来源来自内置映射表
  `TARGET_DIRECTORY`，不靠 id 前缀猜；只有一个可写目标时不渲染下拉
- 修 bug：切换写入位置时残留上一个目标的模型列表 → 统一走 `showProvider(ns, key)`
- 修 bug：`settings/conflict` 改为重读最新配置并提示重试，**故意不自动重试**
  （盲目重试会覆盖别人刚保存的内容）

### 一条被推翻的规则（教训）

批次一最初加了「`name === id` 视为占位符、用目录名覆盖」这条规则，用户明确反对
（"让你排序没让你改模型名称"）。已回退，并把整条改名路径封掉。

后来用户**主动要求**改名（名称重定向），于是改名成为独立动作、只写 `name`、
与能力补全分离——这样两个决定都成立：能力补全永远不改名，重定向只做改名。

### P5 发版

- `LICENSE`（MIT）
- `package.json`：`engines.dsh: ^0.2.1-rc.2`、`publishConfig.access: public`、
  `peerDependenciesMeta` 把 `@deepseek-ai/cordis` 和 `react` 标成 optional、
  `prepublishOnly`（typecheck + build + verify）；删掉指向不存在文件的 `types` 字段
- `scripts/verify-package.mjs`（当时 22 项，后加到 25 项）
- `npm pack` 产物在干净目录 `npm install` 后验证通过
- **2026-10-21 发布 `dsh-model-capability-sync@0.1.0` 到 npm**

### 分发机制调研（写进 `docs/publishing.md`）

- `dsh plugin add` 接受四类 spec：npm 包名、git URL/简写、tarball、`link:`
- 官方发现页的 `indexes` **默认是空数组**——不发索引源就没有任何市场请求
- 社区目录走 `awesome-dsh-plugin` 的 PR，**一个插件一个 YAML**，README 由脚本生成
- 市场索引是"格式 1" JSON：`format: 1`、`title` 必须有 `en` 键、
  `publishTimestamp` 是 Unix 秒、`source.type` 为 `npm` 或 `git`
- 兼容性由 `engines.dsh` 单独决定，声明了就忽略 `peerDependencies` 里的 `@deepseek-ai/dsh*`
- 投稿门槛：仓库创建满 1 天（CI 查）+ 仓库加 `dsh-plugin` topic

## 待办

- [ ] 发 `0.2.0`（含名称重定向、排序、匹配扩展）
- [ ] 向 `awesome-dsh-plugin` 提 PR 收录
- [ ] P3：别名表（救回 `1fmodel` 这类纯代号）+ 单模型手动编辑
- [ ] P4：停用 `dsh-llm-newapi`，让 `llm-pi-ai` 独占路由（图片能力才会真正进请求链路）
