# Shikinami Portfolio

https://shikinaml.github.io/

1 ページ構成のポートフォリオサイトです。

## ページの構成

| セクション | 内容 |
| --- | --- |
| Hero | 名前と一言、作品数などの数字 |
| Works | 作品一覧。絞り込み、詳細のモーダル、GitHub Pages の作品はその場で遊べる |
| Skills | 使ってきた技術。数字はその技術を使った作品の数で、押すとその作品だけを表示する |
| Contact | 連絡フォーム（GAS 経由でメール送信）とメール・GitHub へのリンク |

## ファイル構成

```text
.
├─ index.html          … ページ本体
├─ assets/
│  ├─ css/style.css    … 見た目とアニメーション
│  ├─ js/works.js      … 作品の読み込み・カード・絞り込み・モーダル・ブラウザで遊ぶ
│  ├─ js/main.js       … ヘッダー、スクロールの演出、使ってきた技術、連絡フォーム
│  └─ favicon.svg
├─ home/ about/ works/ contact/
│                      … 旧ページの URL。新しいページの該当位置へ転送する
├─ gas/                … Google Apps Script（作品データの配信と連絡フォーム）
└─ .nojekyll
```

## 作品データの更新

作品はスプレッドシートの `works` シートで管理し、GAS が JSON で返します（列の説明は [gas/README.md](gas/README.md)）。
シートを書き換えると、サイトを開き直すだけで反映されます。

- `links` に `https://〜.github.io/〜/` があれば「ブラウザで遊べる」作品になる
- `imageUrl` は Google Drive のファイル ID
- `date` に `2026/12` のように年月だけを書くとシートが日付と解釈するので、`'2026/12` のように先頭に `'` を付ける

## 使ってきた技術の更新

`assets/js/main.js` の `SKILL_GROUPS` を書き換えます。作品の「使用技術」「タグ」と名前が一致すると、その作品数が数えられます。
