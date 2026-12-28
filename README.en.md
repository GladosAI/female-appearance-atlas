# Beauty of Women

**Female Character Appearance Atlas**

[中文](README.md) · **English** · [日本語](README.ja.md)

A searchable visual reference library for game, anime and character design. Content edition 81.2 contains **7,763 illustrated entries, 972 reference sheets and 221 categories**. Browse figure-drawing guides alongside hair, faces, poses, clothing, fantasy forms and other visual references. Choose illustrated or photorealistic references as your preferred style and switch anytime from the top menu.

[Browse in English](https://gladosai.github.io/female-appearance-atlas/?lang=en) · [Source](https://github.com/GladosAI/female-appearance-atlas) · [Downloads](https://github.com/GladosAI/female-appearance-atlas/releases/latest) · [Report an issue](https://github.com/GladosAI/female-appearance-atlas/issues)

Select Chinese, English or Japanese in the language menu. Search accepts names in all three languages. Appearance cards let you collect references into multiple independent cards and export editable, name-only AI prompts. Prompt language can differ from interface language. Cards, notes and prompt history stay in your browser; there is no image-generation API or cloud account requirement.

This is a reference library, with freely selectable alternatives. It does not prescribe mandatory character parts or automatically combine references into an image.

English names reuse the original catalog's English fields. English and Japanese descriptions, and Japanese names, include machine-assisted drafts with recorded review status. Interface and terminology receive additional review; this is not a claim of professional translation. Historical Markdown documents, original generation records and text inside images remain in their original language. Missing translations fall back to an available original field.

For the base offline edition, merge the **source**, **images** and **offline-copy** ZIPs into one `female-appearance-atlas` folder and open `index.html`. For both styles, merge the [v81.2 offline style add-on](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/female-appearance-atlas-style-offline.zip) into that folder and open `index-styles.html`. The add-on includes the WebP previews and offline export data. You can skip the web package and Python.

If your local web build displays both styles but cannot download images, run `python -m http.server 8000 --bind 127.0.0.1` in the folder containing that build’s `index.html`. Keep it running and visit <http://127.0.0.1:8000/>. The web build reads images over HTTP.

To contribute, see [English contribution guide](CONTRIBUTING.en.md) and [translation maintenance](docs/localization.md). Python 3.10+ builds the static site; Node 22+ is used for browser checks and image preparation. No paid service is required to build or browse the project.

**Licenses:** code is [MIT](LICENSE). Project-owned editorial content, data, prompts, AI-generated images and branding are [CC BY-NC 4.0](CONTENT-LICENSE), for noncommercial use. Third-party exceptions retain their own terms. The MIT code license does not license the content for commercial use. See [license scope](LICENSE-SCOPE.md).
