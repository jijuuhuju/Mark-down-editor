# Full-featured MD Editor

このプロジェクトは、ローカルで動く多機能な Markdown エディタです。主な機能:

- GitHub Flavored Markdown の多くの拡張（表、タスクリスト、脚注、abbr、定義リスト 等）
- 数式（KaTeX）レンダリング（インライン/ブロック）
- Mermaid 図対応（```mermaid``` ブロック）
- シンタックスハイライト（highlight.js）
- 画像のドラッグ＆ドロップ、クリップボード貼り付けで data: URL として埋め込み
- 出力: HTML ダウンロード、PDF（ブラウザ印刷）、HTML をクリップボードへコピー
- ローカルストレージ自動保存、ショートカット多数

使い方:
1. index.html をブラウザで開く（ローカルサーバを推奨: `python -m http.server`）。
2. エディタで編集 → 右側にライブプレビュー。
3. Export HTML / Export PDF / Copy HTML を利用して出力。

拡張アイデア:
- 画像をローカルファイルとしてまとめて ZIP にしてダウンロード（埋め込みでなく外部ファイルにする）
- GitHub 連携（Gist、リポジトリへの保存、Pull Request 作成）
- MarkdownLint 等の静的解析（品質チェック）
- 複数ドキュメント管理、プロジェクト化（サイドバー）

問題や追加したい機能があれば教えてください。
