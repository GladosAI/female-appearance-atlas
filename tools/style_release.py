"""Load the versioned, integrity-checked image-style assets for a Pages build."""
import hashlib
import json
from pathlib import PurePosixPath
import re
import shutil
import zipfile


IMAGE = re.compile(r'images/photo-atlas/[a-zA-Z0-9_.-]+\.webp')
SLOTS = {'visual', 'fullbody_visual', 'wearing_visual'}
ENTRY_FIELDS = SLOTS | {'description', 'design_tip', 'photographic_reference'}
BOARD_FIELDS = {'image', 'width', 'height', 'column_boundaries', 'row_boundaries'}


def load_style_release(archive, checksums, output):
    if checksums is None:
        raise ValueError('Image style archive requires its release checksum list')
    records = json.loads(checksums.read_text(encoding='utf-8'))
    record = next(item for item in records if item['file'] == archive.name)
    digest = hashlib.sha256()
    with archive.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    if archive.stat().st_size != record['bytes'] or digest.hexdigest() != record['sha256']:
        raise ValueError('Image style archive differs from its release checksum')
    with zipfile.ZipFile(archive) as bundle:
        names = bundle.namelist()
        if len(names) != len(set(names)) or set(names) - {'style.json'} != {path for path in names if IMAGE.fullmatch(path)}:
            raise ValueError('Unexpected path in image style archive')
        style = json.loads(bundle.read('style.json'))
        if style.get('schema') != 'female-appearance-style-release/v1':
            raise ValueError('Unsupported image style archive')
        installed = set(names) - {'style.json'}
        used = {visual['image'] for entries in (style['entries'], style['alternates'])
                for fields in entries.values() for key, visual in fields.items()
                if key in SLOTS and IMAGE.fullmatch(visual['image'])}
        if installed != used:
            raise ValueError('Image style archive inventory does not match its visual records')
        (output / 'images/photo-atlas').mkdir(parents=True)
        for name in sorted(installed):
            target = output.joinpath(*PurePosixPath(name).parts)
            with bundle.open(name) as source, target.open('xb') as destination:
                shutil.copyfileobj(source, destination)
    style['installed'] = installed
    return style


def apply_style_release(data, style):
    if data['meta']['version'] != style['content_version']:
        raise ValueError('Image style archive content version mismatch')
    entries = {entry['id']: entry for entry in data['entries']}
    boards = {board['id']: board for board in data['boards']}
    if (set(style['entries']) | set(style['alternates'])) - entries.keys() or style['boards'].keys() - boards.keys():
        raise ValueError('Image style archive contains an unknown entry or board')
    for identifier, patch in style['entries'].items():
        if patch.keys() - ENTRY_FIELDS:
            raise ValueError('Unexpected image style entry patch field')
        for field, value in patch.items():
            if value is None and field == 'photographic_reference':
                entries[identifier].pop(field, None)
            else:
                entries[identifier][field] = value
    for identifier, patch in style['boards'].items():
        if patch.keys() - BOARD_FIELDS or patch['image'] not in style['installed']:
            raise ValueError('Unexpected image style board patch')
        boards[identifier].update(patch)
