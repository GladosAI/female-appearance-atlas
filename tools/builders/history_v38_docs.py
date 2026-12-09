"""Publish chronological routes and clearly separated regional selections."""
from collections import Counter
from urllib.parse import quote

def write_history_v38_docs(root,data):
    es=[e for e in data['entries'] if e.get('fashion_history_reference')]
    tracks=data['meta']['fashion_history_tracks']
    text=f'''# 女装历史与演变

[打开配图词条](../index.html?section=fashion_history) · [传统、国风与年代](../index.html?section=branch_history_culture) · [第38版提示词](../prompts/image-prompts-v38.json) · [第39版提示词](../prompts/image-prompts-v39.json)

本专题现有 {len(es)} 项、{len(tracks)} 个分组。[中国古代衣冠与定妆](../index.html?section=fashion_history&dimension={quote('中国古代衣冠与定妆')})包含常服、婚服与后妃命妇礼服的并排对照。服装结构、冠妆、鞋履和织物可分别浏览，图例详情可往返查看相关服饰和细节。

中国和欧美组按各自时间线观察。日韩组包含两条并行路线，详情中的相邻参照只显示日本或朝鲜半岛各自的服装。地域选编按区域提供并列参照，年代用于定位，不表示国家、族群或文化之间存在先后替代关系。搜索和名称排序会改变展示顺序。

这些是以史料与服装研究为基础的原创轮廓示意，人物、配色及部分细节为创作推演，不是某件文物的精确复原。部分内层为保持完整覆盖而作调整。年代为参考区间，不一定是起源年代；地域、族群、阶层、礼服与日装存在差异，服装会并行、延续和复兴。这里只选取部分样式，不代表全球女装全史。

观察顺序建议：先看整套衣物的体积与腰线，再看衣领、袖型、开合和裙裤；比较宽度时区分裙撑方向、布料垂坠与姿态差异。

'''
    boards = {board['id']: board for board in data['boards']}
    board_ids = {e['visual']['board'] for e in es if e.get('visual')}
    for t in tracks:
        group=[e for e in es if e['history_track']==t['id']]
        if not group:
            continue
        group_boards = Counter(e['visual']['board'] for e in group if e.get('visual'))
        overview = next((bid for bid, count in group_boards.most_common() if count > 1), None)
        if not overview:
            group.sort(key=lambda e: e['history_order'])
        dimension = quote(t['name'])
        label = '只看这条时间线' if overview else '浏览本组图例'
        text += f"## {t['name']}\n\n{t['scope']}。 [{label}](../index.html?section=fashion_history&dimension={dimension})\n\n"
        if overview:
            b = boards[overview]
            text += f"![{b['title']}](../{b['image']})\n\n"
        text += "| 编号 | 年代与地域 | 名称 | 形制与演变观察 |\n| --- | --- | --- | --- |\n"
        for e in group:
            eid = e['id']
            cell = eid if overview else f"[{eid}](../index.html?section=fashion_history&dimension={dimension}&entry={eid})"
            separator = '；' if overview else '。'
            line = f"参照范围：{e['history_line_name']}。" if e.get('history_line_name') else ''
            text += f"| {cell} | {e['history_period']} · {e['history_region']} | {e['name']} | {e['history_silhouette']}{separator}{e['history_change']}。{line} |\n"
        text+='\n'
    text+=f"## 资料与图像来源\n\n{len(board_ids)} 张图页通过内置 ImageGen 生成。词条详情保留原始生成提示词和相关史料。部分细节和配色为根据资料创作的示意。\n\n"
    used={r for e in es for r in e['related_reading']}
    for r in data['references']:
        if r['id'] in used:text+=f"- [{r['publisher']} · {r['title']}]({r['url']})：{r['summary']}\n"
    (root/'docs/womens-fashion-history.md').write_text(text,encoding='utf-8')
