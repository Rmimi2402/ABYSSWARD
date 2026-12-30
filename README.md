# ABYSSWARD — 終淵の灯 v4.8.1

2〜6人オンライン協力・高難易度ターン制ローグライクRPG。1人練習モード対応。
仲間と行動を相談し、職業固有の能力・装備・遺物・才能でビルドを組み、深淵を攻略します。

## ゲームデータ・Wiki

- **[ゲームデータ集（Wiki）](docs/README.md)** — 全職業、スキル、装備、遺物、成長の詳細
- [職業一覧](docs/classes/README.md) · [共通スキル](docs/skills/README.md) · [装備](docs/equipment/README.md) · [遺物](docs/relics.md)
- [戦闘・成長ルール](docs/mechanics.md) · [v4.6.0 戦闘仕様](docs/combat-v46.md)
- [v4.8.1 挑発・イベント・精鋭報酬](docs/balance-v481.md)
- [v4.8.0 新職業・全職バランス・編成相性](docs/balance-v480.md)
- **[リリースノート・パッチノート](CHANGELOG.md)** — 歴代バージョンの変更履歴

## コンテンツ

| 項目 | 内容 |
| --- | --- |
| 人数 | 2〜6人（1人練習あり） |
| 職業 | 24種 |
| スキル | 322種（初期、共通、追加習得、固有奥義） |
| 装備 | 144種（武器・防具・アクセサリー各48） |
| 遺物 | 85種、重複強化R1〜R3 |
| 才能 | 10系統、各12段階 |
| ランダムイベント | 56種（167選択肢） |
| 敵・遭遇 | 敵52種、通常30、精鋭16、ボス18 |
| モード | 短編12層、長編36層、無窮遠征 |
| 成長 | Lv80、スキルR15、装備精錬+10 |

## 起動・オンライン版更新

Node.js 20以上。ZIPを解凍し、package.jsonのあるフォルダで実行。

```bash
npm install
npm start
```

ブラウザで http://localhost:3000 を開く。ホストがルームを作成し、共有された6桁IDで仲間が参加する。
既存Render版は、専用GitHubリポジトリのファイルを本版に置き換え、コミット・プッシュして再デプロイする。

- Runtime: Node
- Root Directory: 空欄（package.jsonがルートにある場合）
- Build Command: `npm install`
- Start Command: `npm start`

PORT環境変数対応、外部API・追加npm依存なし。ルーム情報はメモリ上にのみ保存されるため、再起動やデプロイの前に遠征を終了してください。

## 開発者向け

- `npm test` — 自動テスト
- `node scripts/generate-docs.cjs` — ゲームの最終ルールからWikiを再生成
