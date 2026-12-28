"""Turn a checked style-web release into an additive, double-clickable offline ZIP."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import zipfile

from builders.image_exports import prepare_image_exports
from localization_delivery import prepare_web_locales
from release_atlas import LICENSE_BUNDLE_FILES, ROOT, json_payload, sha256_file
from style_release import SLOTS, apply_style_release, load_style_release
from web_delivery import compact_json, write_hashed


def prepare_page(root, stage, style):
    html = (root / 'index.html').read_text(encoding='utf-8')
    data = json_payload(html, 'atlas-data')
    apply_style_release(data, style)
    # Include both kinds of WebP: alternate photos AND replacements of the default
    # sheet. Original PNGs that became alternates still use the base offline pack.
    used = {fields[key]['image'] for fields in [*data['entries'], *style['alternates'].values()]
            for key in SLOTS if fields.get(key)}
    missing = used - style['installed'] - data['image_exports'].keys()
    if missing:
        raise ValueError('No offline export source for ' + min(missing))
    (stage / 'data').mkdir()
    (stage / 'assets').mkdir()
    exports = prepare_image_exports(stage, {
        'entries': [{'visual': {'image': image}} for image in style['installed']]
    })
    html, _ = prepare_web_locales(root, stage, html, '', style['locales'])
    prompts = write_hashed(stage, 'style-prompts',
                           'globalThis.__atlasLocalImagePrompts=' + compact_json(style['prompts']) + ';\n')
    overlay = {'entries': style['alternates'], 'exports': exports, 'generationPrompts': prompts}
    script = write_hashed(stage, 'atlas-styles', 'window.ATLAS_LOCAL_PHOTOREAL=' + compact_json(overlay) + ';\n')
    marker = '<script id="atlas-data" type="application/json">'
    start = html.index(marker)
    end = html.index('</script>', start)
    payload = compact_json(data).replace('<', '\\u003c')
    html = html[:start] + f'<script src="{script}"></script>\n' + marker + payload + html[end:]
    html = html.replace('href="index.html?', 'href="index-styles.html?')
    (stage / 'index-styles.html').write_text(html, encoding='utf-8')


def build_offline_styles(root, archive, checksums, output):
    output.mkdir(parents=True, exist_ok=True)
    target = output / 'female-appearance-atlas-style-offline.zip'
    if target.exists():
        raise FileExistsError(f'Choose a fresh output folder: {target} already exists')
    with TemporaryDirectory(dir=output) as temp:
        stage = Path(temp)
        style = load_style_release(archive, checksums, stage)
        prepare_page(root, stage, style)
        version = style['content_version']
        instructions = (
            f'女性之美 · GitHub {version} 双风格离线补充包\n\n'
            f'需要同版 {version} 的 source、images、offline-copy 三个基础包。已安装好这三个包可以直接补充。\n'
            '把本包解压到相同位置，合并 female-appearance-atlas 文件夹。无需另装 style-web 或启动服务。\n'
            '双击 index-styles.html 选择风格。它应和原来的 index.html、images、assets、data 在同一层。\n'
            '原入口仍可使用。若新入口未显示原收藏，请从原入口导出外观卡，再在新入口导入。\n'
            '补充图页采用公开的 WebP 预览图，下载的 PNG 由这些图页裁剪生成。素材仅限非商业使用，详见许可文件。\n'
        )
        with zipfile.ZipFile(stage / target.name, 'x', zipfile.ZIP_DEFLATED, compresslevel=3) as bundle:
            prefix = 'female-appearance-atlas/'
            bundle.writestr(prefix + 'OFFLINE-STYLES.txt', instructions.encode('utf-8-sig'))
            for name in LICENSE_BUNDLE_FILES:
                bundle.write(root / name, prefix + name)
            # Leave the base catalog, export index and locale manifest untouched.
            bundle.write(stage / 'index-styles.html', prefix + 'index-styles.html')
            for folder in ('assets', 'images'):
                for path in sorted((stage / folder).rglob('*')):
                    if path.is_file():
                        bundle.write(path, prefix + path.relative_to(stage).as_posix())
        (stage / target.name).rename(target)
    result = {'file': target.name, 'bytes': target.stat().st_size, 'sha256': sha256_file(target)}
    target.with_suffix('.zip.sha256').write_text(f"{result['sha256']}  {target.name}\n", encoding='ascii')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--style-archive', type=Path, default=Path('female-appearance-atlas-style-web.zip'))
    parser.add_argument('--checksums', type=Path, default=Path('CHECKSUMS.json'))
    parser.add_argument('--output', type=Path, default=Path('dist/offline-styles'))
    args = parser.parse_args()
    print(json.dumps(build_offline_styles(ROOT, args.style_archive, args.checksums, args.output), indent=2))
