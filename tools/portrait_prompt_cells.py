"""Extract original per-portrait text from a portrait sheet's generation prompt."""

import argparse
import json
from pathlib import Path
import re


PORTRAIT_CATEGORY = 'female_head_appearance'
CASTING_CATEGORY = 'screen_casting'
CASTING_VIEWS = ('main', 'front', 'three-quarter', 'performance')
LEGACY_POSITIONS = ('TOP LEFT', 'TOP CENTER', 'TOP RIGHT',
                    'BOTTOM LEFT', 'BOTTOM CENTER', 'BOTTOM RIGHT')
LEGACY_MARKER = re.compile(r'\b(' + '|'.join(LEGACY_POSITIONS) + r'):[ \t]*')
ID_MARKER = re.compile(r'(?m)^(HPA\d{3,})[ \t]*:[ \t]*')


def portrait_prompt_cells(boards):
    cells = {}
    for board in boards:
        if board.get('category') != PORTRAIT_CATEGORY:
            continue
        prompt = board.get('original_generation_prompt') or board.get('prompt', '')
        ids = tuple(item['entry_id'] for item in board['items'])
        markers = list(ID_MARKER.finditer(prompt))
        expected = ids
        if not markers and (board['columns'], board['rows']) == (3, 2):
            markers = list(LEGACY_MARKER.finditer(prompt))
            expected = LEGACY_POSITIONS
        if not markers or len(markers) != len(ids) or tuple(m[1] for m in markers) != expected:
            raise ValueError(f"{board['id']}: portrait prompt sections must match the sheet items in order")
        ends = [m.start() for m in markers[1:]] + [len(prompt)]
        for identifier, marker, end in zip(ids, markers, ends):
            text = prompt[marker.end():end].strip()
            if not text or identifier in cells:
                raise ValueError(f"{board['id']}: missing or repeated portrait prompt for {identifier}")
            cells[identifier] = text
    return cells


def casting_prompt_descriptions(boards):
    descriptions = {}
    for board in boards:
        if board.get('category') != CASTING_CATEGORY:
            continue
        items = board['items']
        if ((board['columns'], board['rows']) != (2, 2)
                or tuple(item.get('casting_view') for item in items) != CASTING_VIEWS
                or len({item['entry_id'] for item in items}) != 1):
            raise ValueError(f"{board['id']}: expected four casting views of the same actor in order")
        identifier = items[0]['entry_id']
        prompt = board.get('original_generation_prompt') or board.get('prompt', '')
        excerpts = re.findall(r'(?m)^(ACTOR|PERFORMANCE):[ \t]*(\S[^\r\n]*)$', prompt)
        if [field for field, _ in excerpts] != ['ACTOR', 'PERFORMANCE'] or identifier in descriptions:
            raise ValueError(f"{board['id']}: expected the actor and performance generation text exactly once")
        descriptions[identifier] = '\n\n'.join(text for _, text in excerpts)
    return descriptions


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('contribution', type=Path)
    args = parser.parse_args()
    data = json.loads(args.contribution.read_text(encoding='utf-8'))
    print(json.dumps(portrait_prompt_cells(data['boards']), ensure_ascii=False, indent=2))
