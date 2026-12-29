# 蛋白的游戏快乐屋 · 游戏柜

[首页](https://llugaes.github.io/)　[游戏柜](https://llugaes.github.io/game-journal/)　[游历](https://llugaes.github.io/game-journal/#journey)　[相册](https://llugaes.github.io/game-journal/#album)

## 功能

摸摸页首的蛋白，游戏柜的掌机屏幕、游历本里的小鸟和相机镜头会各自回应。可以点击画里的台灯或右上角的开关。背景右下角可暂停动画。灯光和动态设置与首页共用，系统的减弱动态偏好优先。

- 在游戏详情页进入立体展示，可以沿铰链开合盒盖、转到背面、取出光盘或卡带，抽出夹页翻看截图和评测。链接加 `&inspect=open` 可以直接打开。WebGL 不可用时自动切换到纸质展示。
- 游历右侧的放映机按当前筛选结果放映，支持左右方向键和滑动切换。相册大图可以翻到背面读图说，按 F 翻面，按 Esc 返回。
- 桌面端的蛋白鼠标与首页共享动作和设置，在输入框、正文和弹窗中自动切回系统指针。可以用页脚的「蛋白鼠标」切换。
- 游戏柜可以看封面、盒脊或清单。按最近记录日期倒序摆放，能搜游戏名、评测正文、图说和随笔，按平台、年份、分类和内容筛选。随机抽取只在筛选结果中进行。
- 游历按发表日期、随笔日期和截图日期排序。同一天、同一款游戏的独立截图放在一组，文章插图留在正文。无日期的评测归入「未标日期」。
- 点开游戏盒可以看盘面、卡带、DBGN 评分和原文，支持开合。相册支持左右键、手机滑动与 Esc。筛选条件和具体图片可直接分享。陈列方式、开关灯设置保存在当前浏览器中。
- 盒型支持 Steam、PC、PS2、PS4、PS5、PS Vita、Switch 和 Switch 2。给主机记录添加一个对应的平台分类即可选择盒型；有 Steam App ID 的游戏默认用 Steam 盒，平台不明时用通用盒。
- 开盒后优先展示平台提供的完整封面。PlayStation 的缩略图保存在 `public/media/jackets/<游戏编号>.webp`，按 `data/other-covers.json` 里的原图地址匹配。收录新版本时保留官方来源、核对画面，并按实际宽高更新 `data/case-sizes.json`。补充的本地 Steam 封面可存为 `public/media/steam/cover-<AppID>.webp`。
- 盒脊顶部标记平台，底部显示 Steam 商店列出的首位开发商。有已核实的标志就用标志，缺标志时显示名称。
- 评测保留推荐结论和原有评分。仅在公开站收录的正文中搜索。已核对出处、尚未导入的个别作品在详情页提供本人 Steam 原文入口。
- 公开页没有浏览器编辑器；私密原始片段与发布决定留在 Agent 工作流中
- 不需要服务端、数据库或账号

平台图标来自 [Simple Icons](https://github.com/simple-icons/simple-icons) 和[任天堂官网](https://www.nintendo.com/jp/hardware/switch2/)。开发商名称取自 Steam 商店，厂标取自开发商官网、官方 Steam 页面或 Simple Icons。

## 入口与来源

从[客厅书架](https://llugaes.github.io/#shelf=steam-4115450)拿起游戏盒，可以直接在房间里开盒、抽夹页、翻光盘。取出光盘或卡带后点「放进主机」，客厅会换成这款游戏的录屏、预告或收藏画面。

客厅里打开的盒子跟随首页的动画开关。系统开启「减少动态」时，点首页的「开启动画」或进入[会动的《影之刃零》游戏盒](https://llugaes.github.io/?motion=on#box=steam-4115450)，就能看到开合、取盘和翻面的过程。暂停后操作仍然可用。直接打开游戏柜时保留系统偏好。

首页通过同源 iframe 打开 `?embed=loft#game=steam-4115450&inspect=open`。支持 `open`、`leaf`、`media` 三种初始状态。子窗口用 `loft:case` 通知首页就绪、关闭、插盘、看图、阅读或加载失败，首页核对来源、窗口和游戏编号。直接打开、跨站嵌入或从新标签页访问时仍显示完整游戏柜。执行 `npm run build -- --base /game-journal/` 后，可用装有 Playwright 和 Chromium 的 Python 运行 `python scripts/check-loft-case.py`，核对立体和纸质展示、触摸、键盘、异常回退和独立入口。

- 游戏盒、评测、截图大图都可以复制直达链接或保存明信片。PNG 在浏览器内绘制，二维码仅编码本站地址，生成器 uqr 按需加载。分享截图保留游戏和截图编号，省去读者的搜索条件。评测链接在兼容旧索引的同时使用文章编号定位，文章移除后回到该游戏盒。图片加载失败仍能复制链接。

- `data/editions.json` 按已确认的编号关联同作不同平台、试玩版和不同地区的游戏盒。各自的时长、评测和截图保持独立。评测底部可按发表顺序翻前后篇。文章插图尺寸记录在 `data/review-sizes.json`，加载前预留位置，避免跳段。

- `#shelf&platform=ps5`、`#journey&for=steam-1030300`、`#album&for=steam-1030300` 是同一份公开数据的不同视图。旧的 `#game=...` 链接继续有效。可加 `&read=0` 直达第一篇评测，或加 `&photo=截图编号` 直达大图。
- 入柜时长来自公开游记。游戏盒按平台编号匹配 [GitHub 近 14 天摘要](https://raw.githubusercontent.com/Llugaes/Llugaes/main/docs/now.json)，显示截至日期、已记录时长和数据是否完整。没有匹配或网络失败时仍可正常阅读。统计口径详见[完整记录](https://github.com/Llugaes/Llugaes/blob/main/docs/ACTIVITY.md)。
- `public/media/jackets/` 存放封面缩略图。`data/jackets.json` 记录 Steam 公开商店图路径，`data/other-covers.json` 记录其他缩略图的原地址和尺寸。编号或路径不匹配时不会复用旧图。PS5 盘面来源、版本说明见 `data/ps5-disc-artwork.json`。无法载入图片时使用游戏标题或标志制作的山水封套。
- 导航插画以蛋白为原型，用图像生成工具制作。字体子集的 OFL 许可放在 `public/loft/`。各游戏美术、商标与截图所含游戏内容的权利归相应权利人。

- 本地封套加载前会预留与成图相同的高度。常规 Steam 立绘按 2:3 排版，其他比例和 Switch 实体盒图的尺寸放在 `data/case-sizes.json`。图片替换时由测试核对尺寸。

## 私人编辑工作台

配套编辑器源代码位于私有仓库 `Llugaes/game-journal-studio`；公开网站只承担阅读展示。工作台保存后通过 GitHub App 提交内容并触发本仓库 Pages 发布。

`data/editorial.json` 按稳定游戏/评测/截图/留言 ID 保存人工修改、排序及移除记录，优先于 Steam 导入。原始导入继续保留，后续新增图片和留言也能合入。`personalScores` 为本人单独填写的评分；省略时使用评测自动识别，空数组表示不展示评分。

构建同时生成未经编辑层覆盖的 `public/journal-base.json` 与最终展示数据 `public/journal-data.json`。两者都只包含已纳入公开站点的内容。编辑后台、登录凭据、未发布的上传和失败输入不在这个公开仓库中。

手写评测可以设置 `review.format` 为 `markdown`，在正文中使用标题、段落和图片；省略时按纯文本显示。图片可使用 HTTPS 地址，或存入 `public/media/`、`public/covers/` 并在正文中引用对应的 `/media/`、`/covers/` 路径。本地图片会在构建时检查是否存在。

## 开发

```bash
npm ci
npm test
npm run dev
```

## 发布

```bash
npm run build -- --base /game-journal/
```

项目页使用上面的路径。部署到域名根目录时可直接使用 `npm run build`。部署产物位于 `dist/`。

可选的浏览回归使用 Python Playwright 和 Chromium。在预览服务启动后执行 `python scripts/check-browser.py http://localhost:4173/game-journal/`，检查单一页面、版本切换、相册返回和长文阅读位置。也可以指定线上地址。已有 Chromium 时可用环境变量 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 选择可执行文件。

推送到 `master` 会触发 GitHub Pages 工作流；工作流在 GitHub 上执行 `npm ci` 与 `npm run build`，再发布 `dist/`。项目页会自动使用仓库路径作为资源前缀，不需要在代码中写死仓库名。

> 公开站只展示已选内容。Steam 评测仍由本人在 Steam 内确认发布。

## Steam 内容搬运

`data/play-library.json` 保存已玩清单，包含 Steam 账号导出和本机记录中有正游玩时长的游戏，以及 PlayStation、Switch 已同步的游玩条目。相同 Steam App ID 与评测、截图合并，主机按平台游戏 ID 独立入柜。游玩时间缺失时按未标日期处理。

更新清单时可运行 `node scripts/import-play-library.mjs <Steam已玩导出.json> <三平台活动快照.json> [Steam目录]`，再运行 `npm run journal:build`。Steam 导出包含账号、采集时间及带 App ID、名称、分钟数和最后游玩时间的条目。传入 Steam 目录可补充本机有时长的记录；商店未返回的条目按 `data/steam-delisted.json` 中从 Steam 客户端或官方公告核对的名称和类型判断。采集时复用有权限的 Steam API 入口，构建仅依赖已提交的游玩清单和 `data/case-covers.json`。

页面统计以构建后的公开数据为准，包含自行撰写的长文。当前选片有 45 张独立截图，覆盖 23 款游戏，其中 27 张带原始说明，另有 1 条本人评论。包含 39 张网页采集图和 6 张本机 Steam 公开上传记录补图。

匿名公开图库显示 2,572 张，已登录客户端公开筛选显示 2,573 张（总库含非公开内容为 5,769 张）。Steam 的异常空页和 HTTP 429 尚未解决，登录客户端的部分游戏筛选也返回空页，未完成全库发现，不能宣称所有带文字截图都已收齐。当前保留固定选图，`discoverCaptions` 暂为 `false`。东京幻都的一条本人留言已从登录客户端核实原文并补入，未导入匿名页面的审核提示。

读取已选账号的评测、截图及本人文字，不需要 Steam 密码、Cookie 或 API key。网页采集限公开内容；本机补录支持下述非公开本人文字规则。首次使用先创建 `data/steam-config.json`：

```json
{
  "profiles": ["你的 SteamID64"],
  "comments": "own",
  "screenshotLimit": 100,
  "screenshotPages": 100,
  "discoverCaptions": true,
  "screenshotIds": []
}
```

- `profiles` 可填多个本人账号；同一游戏的评测按作者分别保留。
- `comments: own` 只保留截图作者本人评论；`none` 只搬截图说明。
- `nonPublicScreenshots: "own-text"` 允许本机补录有本人说明或已核实本人留言的好友可见、私密、非公开上传图；没有本人文字的非公开图不会成为普通补图。省略或设为 `"exclude"` 时不纳入。本仓库当前按选定范围使用 `"own-text"`，不更改 Steam 上的可见性。
- `npm run steam:discover` 检查完整公开图库，核对分页、总数和重复 ID；必要时 `-- --by-game` 按页面列出的游戏分组核对。结果在 `.local/steam-import/discovered.json`，任何缺页都不会当作全量成功。
- `discoverCaptions: true` 会在每次采集时完整发现：保留已发布及固定 ID，收齐所有带说明的图片，没有选图的游戏补一张。超过 `screenshotLimit` 时中止，绝不为了上限丢掉带说明的图。设为 `false` 或省略时沿用固定 ID / 最近 `screenshotPages` 页模式。
- 列表能覆盖截图说明；评论区需单独读取选中截图详情，只保留本人评论，不把其他人的留言搬过去。未逐张读取的评论区不能声称全部核实。
- 确认首批后把报告里的 `selectedScreenshotIds` 填入 `screenshotIds`，后续直接刷新这些图片。关闭全量发现时，新图需明确添加 ID；开启时自动添加有说明的图片，同时保留已发布选图。

按顺序运行：

```bash
npm ci
npm run steam:collect -- --refresh
npm run steam:plan
# 查看 .local/steam-import/report.json、plan.json、draft.json 和 assets/
npm run steam:apply
npm test
npm run build -- --base /game-journal/
```

重复同步可用 `npm run steam:sync -- --apply`，它会重新抓取、生成差异、校验并应用。省略 `--apply` 只生成草稿。`--config path` 可使用其他配置文件。缓存和草稿在 `.local/`，不会进入 Git 或公开站点。

正式数据放在 `data/steam.json`，包含原始 BBCode（来源提供时）、正文、作者、来源链接、原始日期文字。构建时只输出阅读页面需要的字段。图片压缩为 WebP，截图最大边 1600px，保留 Steam 原图链接。评测保留原话、段落、推荐结论和可得的评测时长，不补写分数或游玩状态。

### 从本机 Steam 补图

```powershell
npm run steam:local
# 核对 .local/steam-local/report.json、draft.json 和 assets/
npm run steam:local -- --apply
npm run build -- --base /game-journal/
```

默认读取 Windows 默认安装目录，也可使用 `--steam-root "D:\Steam"`；多账号配置时指定 `--profile SteamID64`。只读取所选账号的 `userdata/<AccountID>/760/screenshots.vdf` 和 `760/remote/` 原图，不读取账号登录配置、Cookie 或凭据，不修改 Steam 文件。

本机索引只能覆盖这台设备记录过的截图，不等于完整云端图库。本次核对到 199 条上传记录，其中 82 条标为公开（`Permissions=8`），117 条为非公开类别；索引内的 6 条原始说明均已在站点保留，117 条非公开记录中暂未发现额外说明。评论区不在本机索引中，因此这个数量不代表云端没有带本人留言的非公开图。

自动选择所有带说明的公开图，并为尚无截图的游戏补一张公开普通图，保留既有选图。非公开图片仅在 `nonPublicScreenshots: "own-text"` 时按本人文字入选；只有留言、没有说明的图必须先核实本人身份并记录到 `steam-comments.json`。未上传的图片不自动发布，不从画面中的游戏字幕或别人的评论生成“本人说明”。

补图写入 `data/steam-local.json`，与网页导入的 `data/steam.json` 在构建时按稳定 ID 合并，云端已核实的同 ID 内容优先。常规 `steam:apply` 不会清掉本地补图，重复本地导入不新增重复项。日期来自本地拍摄时间，来源链接仍指向上传 ID；索引不包含评论区留言，因此不能用本地导入声称评论区已经收齐。原图缺失、路径跨越或已补图不再符合选定的可见性与本人文字规则时停止应用。

匿名页无法读取、但本人客户端正常显示的评论，可在核对截图 ID、作者 SteamID64、评论 ID、原时间和完整原文后记录到 `data/steam-comments.json`。构建校验账号与截图归属、按评论 ID 去重；评论重新公开后，网页采集结果优先。当前已用客户端实际核实并补入东京幻都的 1 条评论；不读取凭据，也不发布 Steam 的审核占位文案。

### 中文名称和个人评分

评测导入会补充 Steam 简体中文商店名称，保存在 `data/steam-titles.json`。`npm run steam:titles -- --refresh` 可刷新这一批商店资料。构建时在合并游玩记录、评测和截图后统一应用名称表。`data/title-overrides.json` 以 Steam App ID 或完整游戏 ID 为键，优先记录官方中文名称，亦可采用有来源的通用中文名。试玩版等版本区别随标题保留，原名仍可搜索。

盒子统一显示高度，塑料边、盒脊厚度和平台标识参考对应实体盒。厂商标志与评分分别占一行，评分在最底部。主机开发商在 `data/console-developers.json` 按游戏 ID 维护，Steam 开发商在 `data/steam-developers.json` 按 App ID 维护。

`data/box-covers.json` 按游戏 ID 记录经核对的实体盒封及原图来源。开盒后优先显示整张盒封，保留原比例与印刷内容。Switch 游玩记录附带的方形图标只用于卡带标签；没有对应盒封时，盒面使用游戏名称和平台标识。

构建会从评测中的明确评分行提取个人分数，开盒后在盒面下方展示总评、分项和评分原话。支持小数、五分/十分/百分制、条件值（如 `6(8)/10`）、版本或体验维度、范围及“以上”。没有明确分母的“8.5分”不补成十分制，不从推荐结论或游玩时长推算评分。

总评为明确的十分制单值时，使用固定版本的`dbgn-score-badge`组件绘制猫头轮廓：0–6分为红色，超过6分且不足10分为粉色，10分为彩虹色。分项使用对应配色的横向进度条；区间、其他量表及未明确满分的评分保留原值，以进度条呈现，不强行换算成猫头上的十分制分数。区间以实色显示较低值、浅色延伸至较高值。

截图在站内对话框中查看，支持上一张、下一张、方向键、Esc 关闭和打开原图；关闭后焦点回到原截图。游戏架可一键清除关键词、分类和内容筛选。

特殊表达可写入 `data/review-score-overrides.json`，按评测 ID 指定 `label`、字符串 `value`、可选 `scale`/`qualifier` 和原文 `evidence`；它替换该篇的自动提取结果。证据不在原文中或数值超出量表时构建失败，防止更新评测后继续发布过期分数。手写 `rating` 继续使用原有五分制。

`data/journal.json` 继续存手写内容。使用 `steam-<AppID>` 可为已导入游戏补充分类、评分、随笔或手写评测；手写字段优先，Steam 评测和截图单独保留，同步不会覆盖手写文件。

导入会核对分页总数、来源作者、稳定 ID、图片和数据格式；私密页面、来源减少、缺失图片、评论分页未完整加载会中止应用，保留现有内容。网络错误有限重试；退出码非零时不要提交发布。Steam 页面结构变化后先修解析器，不能用空数据继续发布。Steam 暂时隐藏的待审核留言会在报告中注明，绝不把审核提示当成作者文字；需要取得可核实的原文才能补齐。

社区普通页面间隔至少 6 秒，截图详情间隔至少 15 秒，图片 CDN 间隔至少 1.1 秒；限流会退避重试，仍失败则保留缓存退出。补图时先使用缓存完成采集，不要反复清空缓存或刷新已核实的全文。

应用成功后审阅 `git diff`，提交 `data/` 中变动的数据和名称表、`public/media/steam/` 和生成的 `public/journal-data.json`，推送 `master`，等待现有 GitHub Pages 流水线完成。脚本本身不执行 commit/push；本仓库暂未启用定时同步。
