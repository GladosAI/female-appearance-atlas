# 女性之美

[中文](README.md) · [English](README.en.md) · [日本語](README.ja.md)

**女性角色外观图鉴**

面向游戏、动漫和角色创作的可检索素材仓库。内容版 81.2：7,763 个配图词条、972 张图页、221 个类别、9 个领域。支持检索、筛选、外观卡收藏、同类参考排列与 AI 提示词导出；不规定角色必填部件或自动生成流程。

> **代码采用[MIT](LICENSE)；项目有权授权的图鉴文字、数据、提示词、AI配图与Logo采用[CC BY-NC 4.0](CONTENT-LICENSE)，仅非商业使用。** 六张Met馆藏照片等第三方例外保留原许可。范围见[LICENSE-SCOPE.md](LICENSE-SCOPE.md)，详见[素材说明](NOTICE.md)与[当前许可决策](docs/licensing-proposal.md)。当前未授予商用或广告盈利镜像例外。

[在线阅览](https://gladosai.github.io/female-appearance-atlas/) · [源码仓库](https://github.com/GladosAI/female-appearance-atlas) · [版本与资源包](https://github.com/GladosAI/female-appearance-atlas/releases) · [问题反馈](https://github.com/GladosAI/female-appearance-atlas/issues)

无需下载即可[在线浏览图鉴](https://gladosai.github.io/female-appearance-atlas/)；当前程序版 **0.6.3**，内容版 **81.2**。需要原图或离线使用时，从[Releases](https://github.com/GladosAI/female-appearance-atlas/releases/latest)获取以下资源包。程序更新复用明确标记版本的图片资源，不必重复下载未变化的图片。

| 下载 | 内容与用途 |
| --- | --- |
| [源码与页面](https://github.com/GladosAI/female-appearance-atlas/releases/latest/download/female-appearance-atlas-source.zip) | 必需，含index.html、程序、词条数据、文档与许可 |
| [图片资源](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/female-appearance-atlas-images.zip) | 必需，含图鉴原图；资源版v81.2 |
| [离线图片读取数据](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/female-appearance-atlas-offline-copy.zip) | 双击打开时用于下载和复制基础图页，不含补充风格图页 |
| **[双风格离线补充包](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/female-appearance-atlas-style-offline.zip)** | 双击切换写实与绘画、下载和复制图片。已有同版三个基础包只需补这一个 |
| [SHA-256校验清单](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/CHECKSUMS.json) | 核对同版资源包的大小与完整性 |

## 浏览与使用

**双风格离线版**下载上表四个 ZIP，解压到同一个位置，合并同名的 `female-appearance-atlas` 文件夹。双击 **`index-styles.html`** 即可切换风格、下载和复制图例，无需安装 Python。补充图页使用与网页版相同的 WebP 预览图，导出的 PNG 由对应图页裁剪生成。

**已有基础版**只需补下第四个 ZIP，合并后确认 `index-styles.html` 和原来的 `index.html` 在同一层。原入口仍可浏览基础版。若新入口没有显示原收藏，请在原入口导出外观卡，再到新入口导入。

**已用 [style-web 网页资源](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/female-appearance-atlas-style-web.zip) 构建网页版**，能切换风格但提示“缺少离线图片数据”时，可在构建后的 `index.html` 所在目录运行 `python -m http.server 8000 --bind 127.0.0.1`，保持窗口开启，访问 <http://127.0.0.1:8000/>。也可[用已有资源制作离线补充包](docs/development.md#offline-styles)。普通离线用户无需下载 `style-web`。

[打开总目录](index.html?view=directory) · [完整分类表](docs/directory.md) · [检索说明](docs/find-and-browse.md) · [视角与拍摄图鉴](index.html?section=branch_camera_viewpoints) · [游戏角色原稿方法](index.html?section=branch_game_character_design) · [场景与人物活动](index.html?section=branch_scene_character_design)

目录按“领域 → 分组 → 类别 → 细分”组织，风格作为筛选条件，画风独立归类。外观卡可保存多张；图鉴连续排列，个人卡默认最新加入在前，可切换按类别排序，不显示独立分类区块。提示词方案在当前浏览器留存，可恢复勾选与手动修改，不上传用户数据。

界面、目录、词条名称与介绍支持中文、English、日本語，右上角可切换，链接可用`lang=zh|en|ja`分享。检索同时匹配三语名称；导出提示词可独立选择语言。英文沿用既有名称，英日介绍与日文名称是带复核状态的辅助翻译，历史文档、生成记录和图片内文字保留原样；缺译可回退原文。维护方法见[多语言与翻译贡献](docs/localization.md)。

[系统角色卡](docs/combinations.md) 围绕具体人物与场景搭配，可按题材、精选角色或关键词查找，并另存编辑。整组通过不同年龄、身份、时代、气质、形态与画风展现多样性。维护源为 `source/system-examples.json`；旧链接与已另存的个人卡继续保留。

| 领域 | 类别 | 词条 |
| --- | ---: | ---: |
| [头发与发型](index.html?section=topic_hair_design) | 8 | 531 |
| [脸部与表情](index.html?section=topic_face_design) | 22 | 945 |
| [身体与动作](index.html?section=topic_body_design) | 14 | 812 |
| [服装单件与日常穿搭](index.html?section=topic_everyday) | 29 | 2095 |
| [职业、主题与历史服装](index.html?section=topic_role_costumes) | 58 | 1617 |
| [配饰与随身物品](index.html?section=topic_accessory_design) | 25 | 646 |
| [幻想形态与Cosplay](index.html?section=topic_fantasy_design) | 21 | 522 |
| [材质、纹样与配色](index.html?section=topic_surface_design) | 4 | 183 |
| [画风与视觉表现](index.html?section=topic_art_styles) | 40 | 412 |

## 开发与贡献

无需编程即可使用[在线贡献表单](https://gladosai.github.io/female-appearance-atlas/contribute.html)：查找近似词条、预览本机图片、填写来源后，导出贡献JSON与命名后的原图。建议编号不预留名额，素材和授权由维护者审核。也可离线打开[contribute.html](contribute.html)。

Python 3.10+ 构建器只用标准库；Node 22+ / npm 用于浏览器检查和图片优化。源码包不携带大图片资源包，无图片时可先进行文字、数据和页面协作。

```sh
git clone https://github.com/GladosAI/female-appearance-atlas.git
cd female-appearance-atlas
npm ci
python tools/validate_atlas.py --metadata-only
python -m unittest discover -s tests -v
```

获取并解压图片包后：

```sh
python tools/build_atlas.py --skip-package
python tools/validate_atlas.py
npx playwright install chromium
npm run test:browser
```

[贡献指南](CONTRIBUTING.md) · [素材质量记录](docs/material-quality.md) · [维护与镜像](GOVERNANCE.md) · [社区协作](CODE_OF_CONDUCT.md) · [独立构建](docs/development.md) · [数据契约与评估](docs/data-contract.md) · [Agent 查询](docs/agent-query.md) · [隐私与安全](SECURITY.md) · [变更记录](CHANGELOG.md)

## 发布与在线阅览

```sh
python tools/release_atlas.py web --image-mode webp --output dist/web-preview
python tools/release_atlas.py packages --output dist/release-review
```

在线站点使用免费 GitHub Pages，数据独立缓存，配图使用 WebP 预览版；原图保留在 Release。`.github/workflows/pages.yml` 在发布正式 Release 后校验图片包、构建和检查在线版，再部署；也可在 Actions 中手动运行。上述本地命令不执行部署或购买服务。完整说明见 [部署与成本](docs/deployment.md)，公开前执行 `python tools/validate_atlas.py --release`。

## 数据与文件

`source/catalog/` 保存历史编辑源，新增贡献在 `source/contributions/`，`source/id-registry.json` 锁定已发布编号。`source/navigation.json` 保存主目录；`tools/templates/` 保存页面；`data/` 和大部分专题文档由构建器生成。`source/rights-review.json` 记录素材审核状态。

`.work/`、`dist/`、`node_modules/`、图片原图和离线图片读取数据不提交到源码仓库。不要只改生成的 index.html，也不要以新排序重排旧编号。
