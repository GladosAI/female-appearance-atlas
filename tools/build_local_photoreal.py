"""Build the opt-in local atlas from reviewed alternates without touching the release catalog."""
import base64
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import struct

from local_image_prompts import write_generation_prompts


ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / '.work/local-photoreal'
VISUALS = ('visual', 'wearing_visual', 'fullbody_visual')
TEXT_FIELDS = {'descriptions': 'description', 'design_tips': 'design_tip'}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def png_size(data):
    if len(data) < 33 or not data.startswith(b'\x89PNG\r\n\x1a\n') or data[12:16] != b'IHDR':
        raise ValueError('Expected a PNG contact sheet')
    return struct.unpack_from('>2I', data, 16)


def lossless_webp_size(data):
    if (len(data) < 25 or data[:4] != b'RIFF' or data[8:16] != b'WEBPVP8L'
            or struct.unpack_from('<I', data, 4)[0] + 8 != len(data)
            or data[20] != 0x2f):
        raise ValueError('Expected a simple lossless WebP contact sheet')
    dimensions = struct.unpack_from('<I', data, 21)[0]
    if dimensions >> 29:
        raise ValueError('Unsupported WebP lossless version')
    return (dimensions & 0x3fff) + 1, ((dimensions >> 14) & 0x3fff) + 1


def export_image(directory, path, image_key, data, digest, media_type):
    export = directory / f'{path.stem}-{digest}.js'
    if not export.exists():
        value = f'data:image/{media_type};base64,' + base64.b64encode(data).decode('ascii')
        export.write_text('(globalThis.__atlasImageData ||= Object.create(null))['
                          + json.dumps(image_key) + ']=' + json.dumps(value) + ';\n', encoding='utf8')
    return export.relative_to(ROOT).as_posix()


def validate_edges(edges, count, size, label):
    if (not isinstance(edges, list) or len(edges) != count + 1
            or any(type(edge) is not int for edge in edges) or edges[0] < 0 or edges[-1] > size
            or any(a >= b for a, b in zip(edges, edges[1:]))):
        raise ValueError(f'{label}: invalid grid boundaries')


def tile_crop(override, cell, label):
    if (not isinstance(override, list) or len(override) != 4
            or any(type(value) is not int for value in override)):
        raise ValueError(f'{label}: expected four pixel coordinates')
    left, top, right, bottom = override
    cell_left, cell_top, cell_right, cell_bottom = cell
    if not (cell_left <= left < right <= cell_right and cell_top <= top < bottom <= cell_bottom):
        raise ValueError(f'{label}: photo crop exceeds its grid cell')
    return override


def build(catalog, manifest, original_only_boards=frozenset()):
    version = catalog['meta']['version']
    if manifest.get('catalog_version') != version:
        raise ValueError(f'Alternate manifest was prepared for a different catalog (current {version})')

    boards = {board['id']: board for board in catalog['boards']}
    active = defaultdict(list)
    for entry in catalog['entries']:
        for slot in VISUALS:
            if visual := entry.get(slot):
                active[visual['board']].append((entry['id'], slot, visual))
    unknown = set(original_only_boards) - active.keys()
    if unknown:
        raise ValueError(f'Original-only policy references unknown boards: {", ".join(sorted(unknown))}')
    comparison_ids = {entry['id'] for entry in catalog['entries']
                      if entry.get('dimension_figure') or entry.get('comparison_figure')}
    alternates = defaultdict(dict)
    exports = {}
    used_boards = set()
    assets = (LOCAL / 'assets').resolve()
    export_dir = LOCAL / 'export-data'
    export_dir.mkdir(exist_ok=True)
    for reviewed in manifest['boards']:
        key = reviewed['board']
        if key in used_boards or key not in boards or not active[key]:
            raise ValueError(f'{key}: expected a unique active board')
        used_boards.add(key)
        if key in original_only_boards:
            continue
        board = boards[key]
        if sha256((ROOT / board['image']).read_bytes()) != reviewed['original_sha256']:
            raise ValueError(f'{key}: source image changed since review')
        image = (assets / reviewed['asset']).resolve()
        if image.parent != assets or image.suffix.lower() != '.png':
            raise ValueError(f'{key}: alternate must be a PNG in {assets}')
        data = image.read_bytes()
        digest = sha256(data)
        if digest != reviewed['alternate_sha256']:
            raise ValueError(f'{key}: alternate image changed since review')
        width, height = png_size(data)
        allowed = {item['entry_id'] for item in board['items']}
        excluded = set(reviewed.get('excluded_entries', []))
        if not excluded <= allowed:
            raise ValueError(f'{key}: excluded IDs must belong to the board')
        retained = allowed - excluded
        reviewed_visuals = [(entry_id, slot, visual) for entry_id, slot, visual in active[key]
                            if entry_id in retained]
        image_key = image.relative_to(ROOT).as_posix()
        upgraded = reviewed.get('resolution_upgrade')
        upgraded_ids = set()
        if upgraded is not None:
            upgraded_ids = set(upgraded.get('entry_ids', retained))
            scale = upgraded['scale']
            if (type(scale) is not int or scale < 2 or not upgraded_ids or not upgraded_ids <= retained
                    or not upgraded_ids <= {entry_id for entry_id, _, _ in reviewed_visuals}):
                raise ValueError(f'{key}: invalid resolution upgrade scope')
            enlarged = (assets / upgraded['asset']).resolve()
            if enlarged.parent != assets or enlarged.suffix.lower() != '.webp':
                raise ValueError(f'{key}: resolution upgrade must be a WebP in {assets}')
            enlarged_data = enlarged.read_bytes()
            enlarged_digest = sha256(enlarged_data)
            if (enlarged_digest != upgraded['sha256']
                    or lossless_webp_size(enlarged_data) != (width * scale, height * scale)):
                raise ValueError(f'{key}: resolution upgrade differs from its review')
            upgraded_key = enlarged.relative_to(ROOT).as_posix()
            exports[upgraded_key] = export_image(export_dir, enlarged, upgraded_key, enlarged_data,
                                                 enlarged_digest, 'webp')
        tile_crops = reviewed.get('tile_crops', {})
        if not isinstance(tile_crops, dict):
            raise ValueError(f'{key}: expected tile crops keyed by grid coordinates')
        comparison_crops = reviewed.get('comparison_crops', {})
        if not isinstance(comparison_crops, dict):
            raise ValueError(f'{key}: expected comparison crops keyed by entry ID')
        standalone = reviewed.get('standalone_entry')
        if standalone is None:
            xs, ys = reviewed['column_boundaries'], reviewed['row_boundaries']
            validate_edges(xs, board['columns'], width, key)
            validate_edges(ys, board['rows'], height, key)
        elif (not isinstance(standalone, str) or retained != {standalone} or
              len(reviewed_visuals) != 1 or tile_crops or width < 1 or height < 1):
            raise ValueError(f'{key}: standalone photo must cover exactly one reviewed visual')
        used_crops = set()
        used_comparison_crops = set()
        for entry_id, slot, visual in reviewed_visuals:
            cell = (0, 0, width, height)
            if standalone is None:
                col, row = visual['column'], visual['row']
                cell = (xs[col], ys[row], xs[col + 1], ys[row + 1])
                position = f'{col},{row}'
                if position in tile_crops:
                    cell = tile_crop(tile_crops[position], cell, f'{key}/{entry_id}')
                    used_crops.add(position)
            x, y, right, bottom = cell
            w, h = right - x, bottom - y
            factor, source = (scale, upgraded_key) if entry_id in upgraded_ids else (1, image_key)
            alternate = {
                **visual, 'image': source, 'aspect': w / h,
                'crop': {'x': x * factor, 'y': y * factor, 'width': w * factor, 'height': h * factor,
                         'sheet_width': width * factor, 'sheet_height': height * factor},
            }
            if slot == 'visual' and entry_id in comparison_crops:
                review = comparison_crops[entry_id]
                if (entry_id not in comparison_ids or not isinstance(review, dict)
                        or type(review.get('flip_x', False)) is not bool):
                    raise ValueError(f'{key}/{entry_id}: invalid comparison figure')
                left, top, right, bottom = tile_crop(review.get('bounds'), cell, f'{key}/{entry_id} comparison')
                corner = review.get('top_left_cut')
                if corner is not None and (not isinstance(corner, list) or len(corner) != 2
                        or any(type(value) is not int or not 0 < value < span
                               for value, span in zip(corner, (right - left, bottom - top)))):
                    raise ValueError(f'{key}/{entry_id}: comparison cut exceeds the figure crop')
                alternate['comparison_crop'] = {
                    'x': left * factor, 'y': top * factor, 'width': (right - left) * factor,
                    'height': (bottom - top) * factor, 'sheet_width': width * factor,
                    'sheet_height': height * factor, 'flip_x': review.get('flip_x', False),
                }
                if corner is not None:
                    alternate['comparison_crop']['top_left_cut'] = [value * factor for value in corner]
                used_comparison_crops.add(entry_id)
            alternates[entry_id][slot] = alternate
        if used_crops != tile_crops.keys():
            raise ValueError(f'{key}: crop override references a cell without a reviewed photo')
        if used_comparison_crops != comparison_crops.keys():
            raise ValueError(f'{key}: comparison crop references an entry without a reviewed photo')
        if any(entry_id not in upgraded_ids for entry_id, _, _ in reviewed_visuals):
            exports[image_key] = export_image(export_dir, image, image_key, data, digest, 'png')
    return {'entries': dict(alternates), 'exports': exports}


def apply_local_content(html, catalog, illustrations, photos, photo_manifest):
    replacements = build(catalog, illustrations)
    revised = {board['board']: board for board in illustrations['boards']}
    opening = '<script id="atlas-data" type="application/json">'
    start = html.index(opening) + len(opening)
    end = html.index('</script>', start)
    data = json.loads(html[start:end])
    sample_by_board = {}
    for entry in data['entries']:
        variants = replacements['entries'].get(entry['id'], {})
        for slot in VISUALS:
            previous = entry.get(slot)
            if not previous or previous['board'] not in revised:
                continue
            variant = variants.get(slot)
            if not variant:
                raise ValueError(f'{entry["id"]}: local illustration board must cover all its visuals')
            if slot == 'visual' and entry.pop('photographic_reference', False):
                # Preserve a photographic source when its local primary image is illustrated.
                photos['entries'].setdefault(entry['id'], {}).setdefault(slot, previous)
            presentation = revised[previous['board']].get('presentation')
            if presentation:
                variant = {**variant, 'presentation': presentation}
            entry[slot] = variant
            sample_by_board[variant['board']] = variant
    for board in data['boards']:
        if board['id'] not in revised:
            continue
        review = revised[board['id']]
        sample = sample_by_board.get(board['id'])
        if not sample or review.get('standalone_entry'):
            raise ValueError(f'{board["id"]}: expected a complete local illustration sheet')
        crop = sample['crop']
        board.update(image=sample['image'], width=crop['sheet_width'], height=crop['sheet_height'],
                     column_boundaries=review['column_boundaries'], row_boundaries=review['row_boundaries'])
    data['image_exports'].update(replacements['exports'])

    text_overrides = defaultdict(dict)
    for manifest, reviewed_entries in (
        (illustrations, replacements['entries']),
        (photo_manifest, photos['entries']),
    ):
        for key, field in TEXT_FIELDS.items():
            for entry_id, values in manifest.get(key, {}).items():
                if (entry_id not in reviewed_entries or not isinstance(values, dict)
                        or set(values) != {'zh', 'en', 'ja'}
                        or any(not isinstance(value, str) or not value.strip() for value in values.values())):
                    raise ValueError(f'{entry_id}: expected three translations of {field} for a reviewed visual')
                text_overrides[entry_id][field] = values
    entries = {entry['id']: entry for entry in data['entries']}
    for entry_id, fields in text_overrides.items():
        entries[entry_id].update({field: values['zh'] for field, values in fields.items()})
    locale_paths = {}
    if text_overrides:
        for locale in ('en', 'ja'):
            assignment = f'globalThis.ATLAS_LOCALES["{locale}"]='
            text = (ROOT / f'data/locales/{locale}.js').read_text(encoding='utf8').strip()
            header, separator, body = text.partition(assignment)
            if not separator:
                raise ValueError(f'Unexpected locale asset format for {locale}')
            pack = json.loads(body.removesuffix(';'))
            for entry_id, fields in text_overrides.items():
                pack['entries'].setdefault(entry_id, {}).update(
                    {field: values[locale] for field, values in fields.items()})
            path = LOCAL / f'descriptions-{locale}.js'
            path.write_text(header + assignment + json.dumps(pack, ensure_ascii=False,
                            separators=(',', ':')) + ';\n', encoding='utf8')
            locale_paths[locale] = path.relative_to(ROOT).as_posix()
    inline = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return html[:start] + inline + html[end:], locale_paths, replacements['entries']


def main():
    catalog = json.loads((ROOT / 'data/catalog.json').read_text(encoding='utf8'))
    manifest = json.loads((LOCAL / 'approved.json').read_text(encoding='utf8'))
    policy_file = LOCAL / 'original-only-boards.json'
    original_only_boards = json.loads(policy_file.read_text(encoding='utf8')) if policy_file.exists() else {}
    if not isinstance(original_only_boards, dict) or any(
            not isinstance(reason, str) or not reason.strip() for reason in original_only_boards.values()):
        raise ValueError('Original-only policy must map board IDs to reasons')
    overlay = build(catalog, manifest, original_only_boards)
    source = (ROOT / 'index.html').read_text(encoding='utf8')
    marker = '<script id="atlas-data"'
    if source.count(marker) != 1 or 'switchDetailImageVersion' not in source:
        raise SystemExit('Build the standard atlas with tools/build_atlas.py --skip-package first')
    illustration_manifest = LOCAL / 'illustrations.json'
    local_scripts = '<script src=".work/local-photoreal/data.js"></script>\n'
    illustrations = {'catalog_version': catalog['meta']['version'], 'boards': []}
    illustrated_entries = {}
    if illustration_manifest.exists() or any(manifest.get(key) for key in TEXT_FIELDS):
        illustrations = (json.loads(illustration_manifest.read_text(encoding='utf8'))
                         if illustration_manifest.exists() else
                         {'catalog_version': catalog['meta']['version'], 'boards': []})
        source, locale_paths, illustrated_entries = apply_local_content(
            source, catalog, illustrations, overlay, manifest)
        if locale_paths:
            assignment = 'globalThis.ATLAS_LOCALE_PATHS='
            start = source.index(assignment) + len(assignment)
            end = source.index(';', start)
            source = source[:start] + json.dumps(locale_paths) + source[end:]
        print(f"{len(illustrated_entries)} local illustrations")
    local_images = defaultdict(set)
    for entries in (overlay['entries'], illustrated_entries):
        for entry_id, variants in entries.items():
            for visual in variants.values():
                local_images[visual['image']].add(entry_id)
    overlay['generationPrompts'], prompt_count = write_generation_prompts(
        LOCAL, ROOT, catalog, manifest, illustrations, local_images)
    print(f"{prompt_count} entry and image pairs have local prompt records")
    (LOCAL / 'data.js').write_text('window.ATLAS_LOCAL_PHOTOREAL=' + json.dumps(
        overlay, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
    html = source.replace(marker, local_scripts + marker)
    (ROOT / 'index-photoreal.html').write_text(html, encoding='utf8')
    count = len({visual['board'] for entry in overlay['entries'].values() for visual in entry.values()})
    print(f"{count} alternate sheets, {len(overlay['entries'])} entries")


if __name__ == '__main__':
    main()
