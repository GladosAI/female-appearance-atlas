# 女性之美

**女性キャラクター外見図鑑**

[中文](README.md) · [English](README.en.md) · **日本語**

ゲーム・アニメ・キャラクターデザインに使える、検索可能なビジュアル資料集です。コンテンツ版81.2には **7,763件の図解付き項目、972枚の一覧画像、221カテゴリ** を収録しています。髪型、顔、ポーズ、衣装、幻想的な外見に加え、人物画の描き方を調べられます。イラスト風と写実風の優先表示は画面上部で切り替えられます。

[日本語で閲覧](https://gladosai.github.io/female-appearance-atlas/?lang=ja) · [ソースコード](https://github.com/GladosAI/female-appearance-atlas) · [ダウンロード](https://github.com/GladosAI/female-appearance-atlas/releases/latest) · [不具合報告](https://github.com/GladosAI/female-appearance-atlas/issues)

言語メニューから中国語・英語・日本語を選べます。検索は3言語の項目名に対応しています。外見カードに資料を集め、複数のカードを管理できます。選んだ項目名だけを整理したAI用プロンプトを編集・コピーでき、プロンプトの言語は画面の言語と別に選択できます。カード、メモ、プロンプト履歴はブラウザ内だけに保存されます。画像生成APIやクラウドアカウントは必要ありません。

このプロジェクトは、自由に資料を選ぶためのライブラリです。必須パーツを定めたキャラクター作成手順や、自動画像生成機能はありません。

英語の項目名には、従来のカタログにある英語名を使用しています。英語・日本語の説明と日本語名には、確認状態を記録した機械翻訳の草稿が含まれます。操作画面と用語は追加確認の対象ですが、専門家による翻訳を保証するものではありません。過去のMarkdown文書、画像生成時の原記録、画像内の文字は原文のままです。未翻訳部分は利用可能な原文で表示します。

オフライン基本版は **source・images・offline-copy** の3つのZIPを同じ `female-appearance-atlas` フォルダにまとめて展開し、`index.html` を開きます。両方の画風を使う場合は、[81.2のオフライン追加パック](https://github.com/GladosAI/female-appearance-atlas/releases/download/v81.2/female-appearance-atlas-style-offline.zip) を同じ場所に展開し、`index-styles.html` を開きます。追加パックにはWebPプレビューと画像保存用データが含まれます。Web版の素材やPythonは不要です。

手元でビルドしたWeb版で画風を切り替えられても画像を保存できない場合は、その `index.html` があるフォルダで `python -m http.server 8000 --bind 127.0.0.1` を実行し、ウィンドウを開いたまま <http://127.0.0.1:8000/> にアクセスしてください。

協力方法は [日本語の貢献ガイド](CONTRIBUTING.ja.md) と [翻訳の保守手順](docs/localization.md) を参照してください。Python 3.10以上で静的サイトを構築し、Node 22以上でブラウザ検証や画像処理を行います。構築・閲覧に有料サービスは不要です。

**ライセンス：** コードは [MIT](LICENSE) です。プロジェクトが権利を持つ文章、データ、プロンプト、AI生成画像、ブランド画像は [CC BY-NC 4.0](CONTENT-LICENSE) の非営利利用に限ります。第三者素材の例外は元の条件に従います。コードのMITライセンスは素材の商用利用を許諾しません。[適用範囲](LICENSE-SCOPE.md) を確認してください。
