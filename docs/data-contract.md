# 数据契约与项目评估

本项目是多维素材仓库，不设必填部件、不把同类条目强制视为冲突。词条可以是部件、整套搭配、状态、动作或表现方式；这些粒度不同，不能套用统一角色生成流程。

## 维护源与生成物

| 内容 | 维护源 | 生成物 |
| --- | --- | --- |
| 既有编辑词条 | `source/catalog/*.py` | `data/catalog.json` |
| 社区新增素材 | `source/contributions/*.json` | 同上，合并后统一验证 |
| 永久身份 | `source/id-registry.json` | 词条 id，供 URL、外观卡和跨词条引用使用 |
| 扩展类别 | `source/category-extensions.json`（显式前缀与类别定义） | 同一类别表 |
| 主目录 | `source/navigation.json` | `data/navigation.json` |
| 阅读来源 | `source/references.json`（唯一主记录） | `data/references.json` |
| 图页和裁剪 | `source/legacy-illustrations.json`、`source/extra-illustrations.json` | boards、visual、wearing_visual、fullbody_visual |
| 中国古代服饰对照与互链 | `source/chinese-costume-atlas.json` | `data/catalog.json` 中的 `costume_atlas` |
| 页面 | `tools/templates/` | `index.html` |
| Agent 查询 | 构建后从完整数据提取 | `data/agent-index.jsonl` |
| 中英日显示翻译 | `source/i18n/en.json`、`ja.json` 与原文文案清单 | `data/locales/`；在线版按内容哈希缓存的语言包 |

目前完整词条包括大量历次扩展字段。`data/field-inventory.json` 记录实际字段、类型和覆盖量；保留这些字段以维持旧功能，不在一次重构中强行删除或统一语义。`schemas/catalog.schema.json` 约束公共核心，扩展字段继续允许，但新增字段必须说明作用与消费者。

`photographic_reference: true` 标记主图采用摄影式呈现的词条，包括虚构人物的 AI 写实肖像。本地双风格版根据阅览偏好优先使用已有的写实或绘画图，所选风格缺失时显示已有图例。图页的素材来源仍以 `origin` 和素材来源记录为准。

详情页按当前图例、视角与图片版本显示一份可复用的单图提示词，优先组合原始记录中能明确定位的段落和共用画面条件。旧记录无法定位格子时，依据当前图例的说明重新整理，并标明为整理版。同一图例内部的分镜、对照和结构小图可随该图例保留。所属总图的折叠区展示对应图页保存的完整生成及修图提示词。在线版在展开折叠区时读取对应文件。

女性头部肖像册的详情显示当前头像的原始生成设定。英文使用图页提示词中对应的一段，中文和日文使用该段译文。新增图页可在共用要求之后按格子顺序另起行写 `HPA 编号:` 和各自的文字，例如 `HPA025:`。用 `python tools/portrait_prompt_cells.py source/contributions/female-head-appearance.json` 提取各段，登记到词条和语言包。构建时会核对英文原文和图页编号。

中国古代衣冠专题在常服、婚服和后妃命妇礼服对照中引用已有词条编号。每组按同一顺序列出领型、袖型、腰线、开合和衣装层次。结构、冠妆、鞋履和织物图例各自拥有可检索的词条与原图。维护源中的图例引用在构建时核对，再生成详情页的双向链接。

## 公共核心

场景重绘可沿用 `tools/prepare_scenes_v71.py register --edition 73`：计划的 `replace_existing` 更新原贡献文件，`board_ids` 保留图页身份，`image_paths` 指向新的版本文件，`prompt_header` 指定本批画风与年龄语境，`review_checks` 列出登记前必须实际完成的复核项，`entry_aliases` 补充指定词条检索入口。重绘不得改写永久编号或最初 `added_in`。当前资源的权利记录只列现用图片；被替换的来源与哈希保存在 `source/rights-history/`，旧授权证据和既有Release保留。

- `id`：永久、不复用、不随排序/分类而变化。初始 6,963 个已发布编号全部登记；旧记录即使退休仍留在登记表。
- `category`：主归属类别，一个词条只有一个主类别；主题和风格可以跨类别集合。
- `dimension`：类别内细分，不是完整的冲突判断规则。
- 类别可用 `directory_order` 列出希望优先展示的永久词条编号。网页词条卡片的「目录顺序」按此排列，其他词条按编号排列。
- `leg_shapes` 属于“身体与动作 → 体型、比例与年龄”。类别内按膝踝对位、腿长与分段比例、大腿与小腿轮廓、膝部与脚踝轮廓、足尖朝向细分。足尖朝向只描述站立时脚掌指向，与 O 型腿、X 型腿等膝踝对位分开；重心、步态等动作变化仍归“姿态”，鞋袜造型单独归档。既有全身体型参考（如 `BO019` 长腿比例）继续保留原分类与编号。
- 脚部结构沿用“身体与动作 → 手足、甲面与皮肤细节 → 足部形态与绘画”（`feet`）。常见脚型分别按“脚趾长度排列”“前掌宽度”和“足弓高度”查找；与 `leg_shapes` 中的“足尖朝向”（脚掌朝哪边）分开。`FT017`–`FT020` 及 `FT012` 保留编号和旧名检索；“足弓高度”用同一站立侧视角对照扁平足和低足弓。旧图 `FT011` 仍归“整体轮廓与局部结构”。
- `name` / `en` / `aliases`：中文主名、英文和检索别名。别名不是另一个词条。
- `description` / `design_tip`：编辑描述与设计要点；不自动灌入用户导出提示词。
- `related_reading`：references 中存在的来源 ID。相关阅读不自动等于图片来源或图片授权。
- `visual`：主图；可选 `wearing_visual` / `fullbody_visual`。每个 visual 指向有效 board，并具有完整裁剪依据。
- 臀髋后视图通过 `body_shape_key` 对应既有正侧面词条，以 `body_shape_view: rear` 标记。同一图例含正背面和斜后侧，词条卡片与详情提供互访入口。
- `casting_views`：虚拟影视演员选角的补充画面，`front`、`three-quarter`、`performance` 分别对应正面、四分之三侧面和表演近景。贡献图页的四个格子按 `main`、`front`、`three-quarter`、`performance` 标记 `casting_view`，共用一个演员词条编号。列表读取 `visual`，详情可分别查看和下载四个裁剪。
- `camera_reference` / `cinematic_reference`：通用视角或镜头语言参考，供拍摄专题与提示词类别消费；不把它们误归为人物配饰。
- `sequence_reference`：主图是同一词条的三格分镜；`sequence_labels` 为三个阶段标题，`sequence_order` 固定为 `left-to-right`。浏览卡片、详情与外观卡展示阶段顺序，提示词仍只导出词条名称。一个网格单元保存完整三格，不能把三格分配给三个词条。
- `visual_language_reference`：漫画单格或影视设计画面的参考，详情使用“画面设计要点”，AI提示词按实际类别列名。`single_panel_reference` 表示每项是一幅独立画面，不与三格顺序字段混用；`comic_panel_reference` 和 `film_design_reference` 分别供对应专题汇集。画中画只属于该单幅内部设计，不新增外部词条或切割成另一项。
- `game_design_reference`：游戏角色原稿方法案例，归属“画风与视觉表现”下四个原稿类别。构建器汇集到游戏设计专题并生成计数；提示词按实际类别列名。一个词条的对照方案、局部图和阶段图都在同一个visual裁剪内，不另设portrait/fullbody或sequence模式。图例不代表已验证的生产图、PSD或三维资产。
- `scene_reference`：环境、人物与活动同画面的场景参考，归入“画风与视觉表现 → 场景与人物活动”。浏览索引保留该标记，详情显示“场景与人物要点”，提示词按“场景与人物活动”仅导出中英文名称。每项是一个完整场景，不混用近景/全身配对或三格分镜字段。维护计划、提示词和实图复核边界按批次保存在 `source/scene-plan-v*.json`、`source/scene-prompts-v*.json` 和 `source/scene-review-v*.json`；使用 `tools/prepare_scenes_v71.py register --edition 72` 导入指定批次已检查的图页与词条，原有无参数调用仍处理第71批。分组类别增量合并，不覆盖先前批次，也不会自动批准素材权利。

visual 的网格坐标从 0 开始。若存在 crop，使用像素矩形 `x,y,width,height,sheet_width,sheet_height`；矩形不得越界，sheet 尺寸必须与图片一致。没有 crop 时用 column/row/columns/rows 均分。不要混用缩略图显示尺寸与原图坐标。

`source_key` 是内部编辑来源的稳定匹配键，默认由原类别、中文名、英文名组合；改名/迁移时显式 stable_id，编号登记随后更新匹配键。ID 的源类别前缀是历史身份，不要求与当前显示类别吻合。

## 当前评估结论

素材质量复核快照保存在`source/quality-reviews/*.json`，记录范围、检查方式、问题、当时的visual和图片哈希，供维护者核对与重新检查；不注入浏览索引，也不作为图片权利证据。`docs/material-quality.md`解释各批范围。图像或裁剪改变后，旧快照不自动代表新状态已通过复核。

可选的`export_representatives`列出本批需要做真实浏览器导出检查的词条编号，由`tools/qa/verify_material_quality.cjs`消费。检查按日期与批次读取最新逐项快照，核对批准裁剪、导出尺寸与像素；更换图片或裁剪时应同时保存新的复核记录，不能只更新测试期望。公开复核JSON与质量修订提示词随在线版发布，供文档链接访问，不进入首载索引。

1. 维护源、图片任务、主题文档分散在历次扩展模块，适合渐进收敛，不宜一次改写所有数据。
2. 此前按类别顺序分配编号，已改为登记表锁定旧身份；协作新增采用独立贡献文件，降低编辑同一个 Python 文件的冲突。
3. 来源链接、图片权利、生成任务是三个不同概念。先增加独立权利清单，未知信息不填成确定值。
4. 图像检查分为几何完整性与语义正确性；自动检查前者，人工复核后者。历史姿态/服装图页里的错位不能仅靠 schema 判断。
5. 完整角色捏造流程不作为本次数据结构前提；同类选项只提示“备选或组合”。

## 兼容原则

多语言覆盖层按永久词条ID匹配，不把译文写回中文主名、类别键、细分值或编号登记。每个译文字段单独保存原文SHA-256与草稿/复核状态，源文变化后必须复核，不能用新哈希直接放行旧译文。界面和提示词的语言分开保存，个人名称、备注、手动提示词不参与自动翻译；旧提示词历史默认中文。构建与查询不调用翻译服务，不需要密钥或模型。图片、图片内文字与历史生成原记录不因语言切换重制。

保留旧 URL、已发布 ID、外观卡导入格式；新增可选字段不提升主版本。删除/改名字段、改变单位、改变身份规则等不兼容修改需要迁移程序和变更记录。生成数据的版本与网页功能版本可独立说明，不为纯界面改动伪造新增素材数量。

参考来源现以 `source/references.json` 为唯一主记录；历史分组 references 文件只保留溯源，不再覆盖它。新增社区来源合并前检查重复编号。

内容版本与发布日期现在由 `source/content-release.json` 维护；新增类别的显式前缀在 `source/category-extensions.json` 登记，再同步主导航。

程序版本和所用图片资源标签由 `source/app-release.json` 维护，程序版本必须与 `package.json` 一致。`source/resource-packs.json`保存可复用图片/离线读取资源的版本、公开下载地址、字节数和SHA-256。界面或检索程序更新不提升内容版本，也不要求重新上传未变化的大资源包。

仅修正文案或裁剪的内容修订，也可显式登记在原资源的 `compatible_content_versions` 中；必须同时提供 `inventory_sha256`，绑定全部图页/馆藏配图的路径与来源哈希，以及离线读取文件的映射、格式与原图哈希。裁剪变化不改变资源字节；新增或替换图片、修改离线映射都会使证明失效，发布检查仍核对实际图片及ZIP哈希，不把任意内容版本自动视为兼容。

在线构建的 `build-info.json` 与 `release-manifest.json.build` 记录程序版、内容版、图片资源版、源码提交及是否有未提交修改。反馈入口仅使用这些公共版本信息和规范词条链接，不附带当前外观卡、搜索历史或本机路径。脱离Git的源码构建将提交记录为null，不借用外层其他仓库的提交。

在线首载索引仅含浏览、检索、筛选、对照和名称型提示词所需字段。完整介绍与维护扩展字段按九个领域拆为带内容哈希的JS，打开详情时加载；同一领域复用已加载数据，失败可重试。`tools/web_delivery.py`维护索引字段契约，新增页面字段时须判断应进入首载索引还是详情分包，并检查对应功能。原始 `data/catalog.json` 和离线双击版保持完整，不把精简索引当作公共编辑数据。

## 许可范围与素材证据

`source/license-policy.json`独立记录代码MIT与项目编辑内容、AI图像、品牌图形的CC BY-NC 4.0非商业许可，包含正文路径、正文校验值、许可范围及所有者决策证据。六张馆藏照片等第三方例外保留原条件。代码MIT不能代替内容授权，商业使用没有预先获准。

`source/rights-review.json`逐文件记录`sha256`、`provenance`、`evidence_ids`与发布状态。`pending-owner-license`和`needs-input-review`都不能作为已放行素材；`cleared`需要非空许可、具体证据，以及与文件哈希和许可都一致的上游依据。`source/rights-evidence.json`提供公共证据，`source/rights-provenance.json`记录当前图页与已声明输入路径。私有生成目录和联网核验缓存不写入公共绝对路径。

来源核验、针对性图像复核和最终对外授权分别记录；不能把哈希对应当成所有输入都无第三方权利问题。当前生成模型未知时保留null，文件修改时间不冒充实际生成时间。检查工具`tools/audit_materials.py`可离线查询审核状态；`tools/validate_atlas.py --release`同时检查代码范围、内容许可和逐项发布状态。

所有者对生成结果的补充说明以`owner-result-clarification`证据单列，不混同为对外许可。撤销过度标记时，在对应资产的`review_decision`保留原状态、修正后状态、理由和证据编号；查询工具显示这些字段供人工追溯，发布验证仍以当前`status`和许可证据为准。

本次所有者非商业授权以`owner-license-decision`登记；每个项目资产另有`owner-asset-license-grant`，包含`asset`路径、`local_sha256`、`license`及`authorization`决策编号。发布验证核对对应关系，不允许将所有者项目授权用于第三方素材，也不因许可已选就跳过图片哈希或逐项证据。历史`review_decision`不覆盖后来有效的许可决策。

个人外观卡的 `selected` 保留加入顺序（早到晚），新加入或移除后重新加入的编号追加到末尾。加入时间倒序显示使用该顺序反向投影；类别排序仅改变显示，不能把排序结果写回 `selected`。系统示例保留其编排顺序。

## 系统示例

维护源是 `source/system-examples.json`。每张角色卡包含稳定 `id`、人物题材 `chapter`、具体人物简介 `description`、配色 `palette`、检索标签 `tags` 和少量 `entry_ids`。所选参考围绕同一个人物与场景；人物之间的差异用于展现库的广度。统计覆盖率仅供维护观察，不作为补齐角色部件的规则。简介与配色不会自动进入AI提示词，另存后保留在个人卡备注中。

`data/combinations.json` 保留历史数字示例和已使用的字符串示例，以 `archived: true` 标记。当前人物角色卡带 `character_example: true`，主列表只展示活跃角色。`meta.combination_count` 统计活跃卡，归档数量单列。新人物分配新ID，链接与提示词历史使用同一ID；旧链接和旧历史继续有效，已另存的个人外观卡保持独立。源文件 `archived_cards` 保留过去的参考合集，不重新分配其ID。

`example_chapters` 用于人物题材筛选，`example_coverage` 及 `data/example-coverage.json` 统计实际涉及的领域、分组与类别，并列出未覆盖类别。覆盖统计由所选词条计算；新增内容后应检查空缺，不把全覆盖作为永久成立的假设。

## 社区草案与本机备份

`contribute.html`与`assets/contribution-index.js`由`tools/builders/contribution_tools.py`生成。建议编号使用与主构建器相同的类别前缀和永久登记表，包含退休编号；页面不写入登记表。`submission`是供审核的贡献文件附加记录，由维护者消费，不自动注入角色词条或当成权利放行凭据。

个人外观卡JSON格式继续使用v2，全部导出文件增加可选`exported_at`。浏览器另用`female-beauty-library-backup-v1`保存最近全部导出的时间与SHA-256摘要，摘要覆盖卡片和个人方案历史；它不重复保存卡片正文。界面标注“最近全部导出”，不能证明用户已保存下载文件。单卡导出不标记整库已备份，排序展示不改变摘要；新增、编辑、导入或方案修改后提示有新修改。
