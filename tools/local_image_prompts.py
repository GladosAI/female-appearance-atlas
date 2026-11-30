"""Resolve recorded prompts for the reviewed local images, including repacked tiles."""
import json
import re
from functools import lru_cache
from pathlib import Path

POINTER = re.compile(r'[\w.-]+(?:/[\w.-]+)+\.(?:txt|json)(?:#/[\w./~-]+)?', re.ASCII)
IDENTIFIERS = re.compile(r'\b[A-Z][A-Z0-9_]*\d{3,}\b')
RECORD_KEYS = ('asset', 'candidate', 'file', 'key', 'output', 'sheet')
ARCHIVE_NAMES = ('baseline.json', 'approval-baseline.json', 'approved-before.json')


@lru_cache(maxsize=128)
def read_record(path):
    if not path.is_file():
        return None
    source = path.read_text(encoding='utf-8-sig')
    return json.loads(source) if path.suffix == '.json' else source


def source_key(value):
    return Path(value).stem.lower().removesuffix('-generated')


def listed_ids(record):
    values = record.get('entries', [])
    ids = {item['id'] if isinstance(item, dict) else item for item in values}
    ids.update(record[key] for key in ('id', 'entry', 'entry_id') if record.get(key))
    return ids


class LocalPromptRecords:
    def __init__(self, local, approvals):
        self.local = local.resolve()
        self.by_asset = {item['asset']: item for item in approvals}
        for path in self.local.rglob('*.json'):
            if path.name not in ARCHIVE_NAMES and not path.name.endswith('-before.json'):
                continue
            content = read_record(path)
            if isinstance(content, dict) and isinstance(content.get('boards'), list):
                for item in content['boards']:
                    if {'board', 'asset', 'prompt'} <= item.keys():
                        self.by_asset.setdefault(item['asset'], item)

    def reference(self, reference):
        file, _, fragment = reference.partition('#')
        path = (self.local / file).resolve()
        if not path.is_relative_to(self.local):
            return None, None
        value = read_record(path)
        for piece in fragment.split('/')[1:]:
            part = piece.replace('~1', '/').replace('~0', '~')
            if isinstance(value, list) and part.isdecimal() and int(part) < len(value):
                value = value[int(part)]
            elif isinstance(value, dict):
                value = value.get(part)
            else:
                value = None
                break
        return path, value

    def selected_source(self, path, entry):
        for filename in ('reviewed-cells.json', 'reviewed.json'):
            review = read_record(path.parent / filename)
            if not isinstance(review, dict):
                continue
            item = review.get(entry)
            if isinstance(item, str):
                return source_key(item)
            if isinstance(item, dict) and isinstance(item.get('asset'), str):
                return source_key(item['asset'])
        return ''

    def from_reference(self, reference, entry, variant_id, sources):
        path, saved = self.reference(reference)
        if isinstance(saved, str):
            # An explicit pointer and a single prompt file already identify the recipe.
            if path.name != 'prompts.txt':
                selected = self.selected_source(path, entry)
                if path.stem in {'prompt-faces', 'prompt-outfits'}:
                    return saved if selected.startswith(path.stem.removeprefix('prompt-')) else ''
                if (path.parent.name == 'dh-hand-proportion-repair' and entry == 'DH004'
                        and path.name == 'prompt.txt'):
                    return read_record(path.parent / 'prompt-DH004.txt') or ''
                if path.parent.name == 'dh-hand-proportion-repair' and not selected:
                    return ''
                return saved
            sections = re.split(r'\n\s*\n(?=Use case:|fresh-\d+\s)', saved.strip())
            matches = [part for part in sections if entry in IDENTIFIERS.findall(part)]
            return matches[0] if len(matches) == 1 else ''
        if isinstance(saved, dict) and isinstance(saved.get('prompt'), str):
            targets = listed_ids(saved)
            return saved['prompt'] if not targets or {entry, variant_id} & targets else ''
        if not isinstance(saved, list):
            return ''
        sheets = [(record, {source_key(record[key]) for key in RECORD_KEYS
                            if isinstance(record.get(key), str)})
                  for record in saved
                  if isinstance(record, dict) and isinstance(record.get('prompt'), str)]
        selected = self.selected_source(path, entry)
        if selected and not any(selected in tags for _, tags in sheets):
            selected = re.sub(r'-(clean|matched)$', '', selected)
        matches = []
        ids = {entry, variant_id}
        for record, tags in sheets:
            if selected:
                if selected not in tags:
                    continue
            elif sources and not sources.intersection(tags):
                continue
            targets = listed_ids(record)
            if not selected and not targets:
                targets = set(IDENTIFIERS.findall(record['prompt']))
            if targets and not ids & targets or not targets and not selected:
                continue
            if ids.intersection(record.get('excluded', [])):
                continue
            matches.append(record['prompt'])
        matches = list(dict.fromkeys(matches))
        return matches[0] if len(matches) == 1 else ''

    def resolve(self, review, entry, variant_id, items, visited=frozenset()):
        asset = review['asset']
        if asset in visited or entry in review.get('excluded_entries', []):
            return []
        visited = visited | {asset}

        tile = review.get('tile_revisions', {}).get(entry)
        if tile:
            _, record = self.reference(tile.get('prompt', ''))
            return [('single', record['prompt'])] if record and record.get('prompt') else []

        previous = self.by_asset.get(review.get('previous_asset'))
        sources = {source_key(value) for value in review.get('source_sheets', [])
                   if not value.startswith('previous/')}
        source_entries = {name.upper() for name in sources} & items
        prompt = review.get('prompt', '')
        refs = POINTER.findall(prompt) if len(prompt) < 260 else []
        records = []
        if refs:
            texts = [self.from_reference(ref, entry, variant_id, sources) for ref in refs]
            records.extend(('sheet', text) for text in dict.fromkeys(texts) if text)
        elif len(prompt.strip()) >= 150 and (not source_entries or entry in source_entries):
            records.append(('single' if (source_entries or len(items) == 1) else 'sheet', prompt))

        batch = review.get('batch', '')
        is_edit = (batch in {'history-expression-refresh', 'natural-pale-complexion',
                            'natural-hand-proportions', 'wardrobe-two-tile-touchup',
                            'af004-natural-face', 'cg014-fit', 'mx015-mx016-reaction-repair',
                            'po245-eye-repair', 'cinematic-crop-repair'})
        if records and is_edit:
            earlier = self.resolve(previous, entry, variant_id, items, visited) if previous else []
            records = earlier + [('edit', text) for _, text in records]
        elif not records and previous:
            records = self.resolve(previous, entry, variant_id, items, visited)

        if review.get('refinement_prompt'):
            _, record = self.reference(review['refinement_prompt'])
            if record and record.get('entry') == entry and record.get('prompt'):
                records.append(('edit', record['prompt']))
        return list(dict.fromkeys(records))


def write_generation_prompts(local, root, catalog, manifest, illustrations, local_images):
    approvals = [*manifest['boards'], *illustrations['boards']]
    resolver = LocalPromptRecords(local, approvals)
    boards = {board['id']: board for board in catalog['boards']}
    records, images = {}, {}
    covered = 0
    for review in approvals:
        photo = review.get('resolution_upgrade')
        variants = [review['asset']]
        if photo:
            variants.append(photo['asset'])
        paths = [(local/'assets'/image).relative_to(root).as_posix() for image in variants]
        available = set().union(*(local_images.get(path, ()) for path in paths))
        if not available:
            continue
        board = boards[review['board']]
        items = {item['entry_id'] for item in board['items']}
        # The paired style batches label full-body cells F and portrait cells P.
        suffix = 'F' if board.get('role') == 'fullbody_reference' else 'P'
        mapped = {}
        for entry in sorted(items & available):
            prompts = resolver.resolve(review, entry, entry + suffix, items)
            if prompts:
                mapped[entry] = [records.setdefault(prompt, len(records)) for prompt in prompts]
        for source in paths:
            for entry in local_images.get(source, ()):
                if entry in mapped:
                    images.setdefault(source, {})[entry] = mapped[entry]
                    covered += 1

    path = local/'generation-prompts.js'
    value = {'images': images, 'records': list(records)}
    path.write_text('globalThis.__atlasLocalImagePrompts=' +
                    json.dumps(value, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
    return path.relative_to(root).as_posix(), covered
