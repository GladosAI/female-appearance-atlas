import base64
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import prepare_offline_styles as offline
from build_provenance import application_info
from release_atlas import json_payload


class OfflineStyleTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.archive = self.root / 'style-web.zip'
        self.checksums = self.root / 'CHECKSUMS.json'
        self.output = self.root / 'output'
        self.base = 'images/base.png'
        self.drawing = 'images/photo-atlas/drawing.webp'
        self.photo = 'images/photo-atlas/photo.webp'
        data = {'meta': {'version': '1'}, 'boards': [{'id': 'B'}],
                'entries': [{'id': 'A', 'visual': {'image': self.base}}],
                'image_exports': {self.base: 'images/export-data/base.js'}}
        (self.root / 'index.html').write_text(
            '<script id="atlas-data" type="application/json">' + json.dumps(data) + '</script>')
        (self.root / 'LICENSE').write_text('license')
        self.style = {
            'schema': 'female-appearance-style-release/v1', 'content_version': '1',
            'entries': {'A': {'visual': {'image': self.drawing}}},
            'boards': {'B': {'image': self.drawing}},
            'alternates': {'A': {'visual': {'image': self.base},
                                 'wearing_visual': {'image': self.photo}}},
            'locales': {}, 'prompts': {'images': {}, 'records': {}},
        }

    def build(self):
        with zipfile.ZipFile(self.archive, 'w') as bundle:
            bundle.writestr('style.json', json.dumps(self.style))
            for image in [self.drawing, self.photo]:
                bundle.writestr(image, image.encode())
        self.checksums.write_text(json.dumps([{
            'file': self.archive.name, 'bytes': self.archive.stat().st_size,
            'sha256': hashlib.sha256(self.archive.read_bytes()).hexdigest(),
        }]))
        with patch.object(offline, 'LICENSE_BUNDLE_FILES', ['LICENSE']), patch.object(
                offline, 'prepare_web_locales', side_effect=lambda root, stage, page, *args: (page, '')):
            result = offline.build_offline_styles(self.root, self.archive, self.checksums, self.output)
        return self.output / result['file']

    def test_double_click_exports_both_replacement_and_alternate_sheets(self):
        prefix = 'female-appearance-atlas/'
        with zipfile.ZipFile(self.build()) as bundle:
            self.assertNotIn(prefix + 'index.html', bundle.namelist())
            self.assertNotIn(prefix + 'data/image-export-index.json', bundle.namelist())
            html = bundle.read(prefix + 'index-styles.html').decode()
            data = json_payload(html, 'atlas-data')
            self.assertEqual(data['entries'][0]['visual']['image'], self.drawing)
            self.assertIn(self.base, data['image_exports'])
            script = next(n for n in bundle.namelist() if n.startswith(prefix + 'assets/atlas-styles-'))
            self.assertIn('src="' + script.removeprefix(prefix) + '"', html)
            overlay = json.loads(bundle.read(script).decode().split('=', 1)[1].strip().removesuffix(';'))
            self.assertIn(prefix + overlay['generationPrompts'], bundle.namelist())
            self.assertEqual(set(overlay['exports']), {self.drawing, self.photo})
            for image, path in overlay['exports'].items():
                source = bundle.read(prefix + path).decode()
                self.assertIn('[' + json.dumps(image) + ']', source)
                encoded = source.split('data:image/webp;base64,')[1].split('"')[0]
                self.assertEqual(base64.b64decode(encoded, validate=True), bundle.read(prefix + image))

    def test_unknown_base_image_fails_before_writing_an_addon(self):
        self.style['alternates']['A']['visual']['image'] = 'images/unregistered.png'
        with self.assertRaisesRegex(ValueError, 'No offline export source'):
            self.build()
        self.assertFalse(list(self.output.iterdir()))

    def test_incompatible_content_version_fails(self):
        self.style['content_version'] = '2'
        with self.assertRaisesRegex(ValueError, 'version mismatch'):
            self.build()
        self.assertFalse(list(self.output.iterdir()))

    def test_resource_manifest_accepts_base_or_both_style_packages(self):
        (self.root / 'source').mkdir()
        (self.root / 'source/app-release.json').write_text('{"version":"1","image_release":"v1.0"}')
        (self.root / 'source/content-release.json').write_text('{"version":"1.0"}')
        (self.root / 'package.json').write_text('{"version":"1"}')
        assets = []
        for kind in ('images', 'offline-copy', 'style-web', 'style-offline'):
            filename = f'female-appearance-atlas-{kind}.zip'
            assets.append({'file': filename, 'bytes': 1, 'sha256': '0' * 64, 'url':
                           'https://github.com/GladosAI/female-appearance-atlas/releases/download/v1.0/' + filename})

        def validate(records):
            registry = {'releases': {'v1.0': {'content_version': '1.0', 'assets': records}}}
            (self.root / 'source/resource-packs.json').write_text(json.dumps(registry))
            return application_info(self.root)

        self.assertEqual(validate(assets[:2]), validate(assets))
        for incomplete in (assets[:3], assets[:2] + assets[3:], assets + assets[:1], assets[1:]):
            with self.assertRaisesRegex(ValueError, 'Incomplete resource pack'):
                validate(incomplete)
