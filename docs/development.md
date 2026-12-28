# 独立开发与验证

Python 3.10+ 可构建和查询；页面浏览不需要 Python/Node。Node 22+ 及 npm 仅用于浏览器检查、WebP 预览和离线图片读取数据优化。

1. 获取源码并把对应版本的图片资源包解压到同一目录，确保 `images/` 中有原图。普通代码/文字贡献可暂不获取图片包。
2. 执行 `npm ci`；浏览器测试前执行 `npx playwright install chromium`（Linux CI 使用 `--with-deps`）。默认用 Playwright 管理的 Chromium；需要已有浏览器时设置 `ATLAS_BROWSER_EXECUTABLE`。
3. `python tools/build_atlas.py --skip-package` 生成本地页面与数据。构建器只使用 Python 标准库；Node 缺席时离线图片读取源可用原始 PNG 生成，体积可能更大。
4. `python tools/validate_atlas.py` 检查全目录；`python -m unittest discover -s tests -v` 运行数据规则测试；`npm run test:browser` 检查页面工作流。
5. `python -m http.server 8000` 后浏览 `http://127.0.0.1:8000/`；也保留直接双击 index.html 的方式。

无图片包时：`python tools/validate_atlas.py --metadata-only` 可检查提交的数据关系。不能据此声称本地图片存在或裁剪已人工验收。完整构建要求原图存在，失败时不要把缺图断言关闭。

## 真人写实本地版

现有词条可以挂接单独的写实图页。审核后的 PNG 放在 `.work/local-photoreal/assets/`，每个图页在 `.work/local-photoreal/approved.json` 登记图页编号、原图与写实图的 SHA-256、实图行列边界和需要暂缓的词条。新批次应复核格序、内容和裁剪，再追加到现有清单。

写实版以词条要表现的特征为准。动漫脸型的夸张比例、漫画符号、像素或笔触、设定稿的图解，以及离开原画形式后难以辨认的幻想形态，可以沿用原图。整张图页仅显示原图时，把图页编号和理由记入本地 `.work/local-photoreal/original-only-boards.json`（JSON 对象），写实构建会跳过该图页，已生成的图和审核记录仍可保留。原图本身是摄影风格范例时，可沿用其中的光线、取景和成像效果。

「长眠与安息剧情表演」统一使用插画，新增这一细分的素材也沿用插画。

「眼色光效与机械面部」只有 CY016 提供写实图。单张写实图在审核清单里用 `standalone_entry` 指定词条，图像直接使用独立 PNG，同页其余编号记入 `excluded_entries`。

本地版也可在 `.work/local-photoreal/illustrations.json` 登记整张替换插画，沿用写实清单的图页、原稿校验、素材文件及裁切格式。`descriptions` 可为这些词条提供中英日说明。替换后，本地「原图」和图片导出使用新插画。

写实清单也可按词条 ID 设置 `descriptions` 和 `design_tips`，提供适用于各版本图例的中英日说明和设计要点。

先运行 `python tools/build_atlas.py --skip-package`，再运行 `python tools/build_local_photoreal.py`。双击根目录中的 `index-photoreal.html`，首次选择写实或绘画，之后可在右上角切换。卡片、分类图页和详情会优先显示所选风格，缺少时显示已有图例。详情也可单独切换，下载和复制跟随当前图片。

<a id="offline-styles"></a>

### 从 GitHub 资源制作双风格离线补充包

1. 将同版的 `source`、`images`、`offline-copy` 三个 ZIP 合并解压。把同一图片资源版的 `female-appearance-atlas-style-web.zip` 和 `CHECKSUMS.json` 原样放在 `index.html` 旁边。无需解压网页资源。
2. 在该目录运行 `python tools/prepare_offline_styles.py`。若使用较早的 81.2 源码包，先将仓库中的 [prepare_offline_styles.py](../tools/prepare_offline_styles.py) 保存到其 `tools` 文件夹。也可用 `--style-archive`、`--checksums` 指定已有文件，用 `--output` 指定新的输出目录。
3. 将生成的 `dist/offline-styles/female-appearance-atlas-style-offline.zip` 解压到基础包的相同位置，合并 `female-appearance-atlas` 目录。双击新入口 `index-styles.html`，可切换风格、下载和复制图例。已有这个补充包的人只需执行本步。

补充图沿用公开 WebP 的画质，导出的 PNG 由当前图页裁剪生成。基础版入口 `index.html` 和基础图页保持不变。若浏览器为不同入口分别保存外观卡，可从原入口导出再导入。

### 运行双风格网页版

线上版从 Release 读取同版的 `female-appearance-atlas-style-web.zip` 和 `CHECKSUMS.json`。运行 `python tools/release_atlas.py web --image-mode webp --output dist/site --style-archive female-appearance-atlas-style-web.zip --checksums CHECKSUMS.json` 可复现包含双风格的部署。网页版通过 HTTP 读取图页，直接双击时可能只能看图。已构建该目录时，在项目根目录运行 `python -m http.server 8000 --bind 127.0.0.1 --directory dist/site`，访问 <http://127.0.0.1:8000/> 即可在本机下载，结束后按 Ctrl+C。

`tools/qa/` 中较早的版本专项脚本保留作回归资料，部分断言对应旧数量；默认 CI 运行当前工作流测试，不把全部历史专项混成一条命令。

根目录、用户名和浏览器安装目录不得写死。工作文件和验证结果放在本项目 `.work/` 和 `dist/`。`--skip-package` 避免每次编辑都压缩几 GB 文件。所有本地验证结果保存在 `.work/`，不纳入 Git。

无图片包也可以运行 `python tools/build_atlas.py --check-generated`，从维护源在内存中重建并核对已生成的数据与页面；此检查不读取原图。`source/character-research*.json` 是可选的外部工作区协作快照，不参与构建，也不进入独立源码包。

`.gitattributes`将普通程序和文档统一为LF；`data/`、`assets/brand/`、图片和两份许可正文按原始字节保存。这些文件参与数据清单或来源哈希核验，不能由Git自动转换换行；修改生成数据后应重新构建对应清单。测试会在临时Git仓库中模拟两种换行设置的检出，确认哈希不变。
