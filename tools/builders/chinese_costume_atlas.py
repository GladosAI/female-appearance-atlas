"""Resolve the curated comparisons and reciprocal links for Chinese dress."""

from collections import defaultdict
from re import fullmatch

from project_data import read_json


def load_costume_atlas(root, entries):
    source = read_json(root / 'source/chinese-costume-atlas.json')
    by_id = {entry['id']: entry for entry in entries}
    columns = source['fields']
    tracks = source['tracks']
    track_ids = {track['id'] for track in tracks}
    comparisons = source['comparisons']
    group_ids = {group['id'] for group in comparisons}
    if len(tracks) != len(track_ids) or len(comparisons) != len(group_ids):
        raise ValueError('Duplicate dress reference track or comparison')

    for group in comparisons:
        if not fullmatch(r'[a-z][a-z-]+', group['id']):
            raise ValueError(f"Invalid dress comparison anchor: {group['id']}")
        models = group['items']
        if len(models) < 2 or len({model['id'] for model in models}) != len(models):
            raise ValueError(f"Too few or repeated examples in {group['id']}")
        for model in models:
            entry = by_id.get(model['id'])
            if not entry or not entry.get('fashion_history_reference') or entry.get('history_track') in track_ids:
                raise ValueError(f"Invalid outfit in {group['id']}: {model['id']}")
            traits = model['traits']
            if len(traits) != len(columns) or any(
                set(trait) != {'zh', 'en', 'ja'} or not all(trait.values())
                for trait in traits
            ):
                raise ValueError(f"Incomplete dress comparison values: {model['id']}")

    links = defaultdict(list)
    for plate, related in source['links'].items():
        if by_id.get(plate, {}).get('history_track') not in track_ids:
            raise ValueError(f'Unknown dress reference plate: {plate}')
        if not related or len(set(related)) != len(related):
            raise ValueError(f'Empty or repeated dress reference links: {plate}')
        for item in related:
            if item == plate or item not in by_id:
                raise ValueError(f'Invalid dress reference link: {plate} to {item}')
            if item not in links[plate]:
                links[plate].append(item)
            if plate not in links[item]:
                links[item].append(plate)

    return {
        'fields': columns, 'tracks': tracks, 'comparisons': comparisons, 'links': dict(links)
    }
