# ABYSSWARD v4.8.1 ゲームデータ集

協力型ターン制ローグライクRPG「ABYSSWARD」の現行v4.8.1データリファレンス。GitHub上で各Markdownを閲覧できる。

## 目次

| 資料 | 内容 |
| --- | --- |
| [職業一覧](classes/README.md) | 全24職の比較・パッシブ・初期ステータス・職別ページ |
| [共通スキル](skills/README.md) | 全6種の共通技 |
| [装備一覧](equipment/README.md) | 全144種、部位別・レアリティ・接辞・精錬・分解 |
| [遺物一覧](relics.md) | 全85種、レアリティ別・抽選確率・R1〜R3の効果 |
| [成長・計算・用語](mechanics.md) | ランク強化、回復、盾、崩し、状態異常、才能、ステータスの意味 |
| [戦闘仕様](combat-v46.md) | 複数行動・OVERBREAK・行動制限・ホストの待機スキップ |
| [v4.8.1 挑発・イベント・精鋭報酬](balance-v481.md) | 挑発の戦術効果化、階層別イベント報酬、精鋭の報酬保証と選択肢 |
| [v4.8.0 新職業・全職レビュー](balance-v480.md) | HP代償・選択治癒・血契吸収・魂片・編成相性の詳細 |
| [v4.7.1 バランス](balance-v471.md) | 敵の威力曲線とスキルの差別化 |
| [敵・味方の行動優先度一覧](enemy-priorities.md) | 敵の最速・最遅技、味方の最遅技一覧 |

## 職業別ページ

| 職業 | 役割 | 初期 | 追加習得 | 奥義 |
| --- | --- | --- | --- | --- |
| [守護騎士](classes/sentinel.md) | 防御 / かばう | 4 | 8 | [天蓋の城塞](classes/sentinel.md#skill-u_sentinel) |
| [影刃士](classes/duelist.md) | 単体火力 / 崩し | 4 | 8 | [無影極刃](classes/duelist.md#skill-u_duelist) |
| [星紡術師](classes/arcanist.md) | 範囲火力 / 妨害 | 4 | 8 | [天墜星葬](classes/arcanist.md#skill-u_arcanist) |
| [灯守の司祭](classes/warden.md) | 回復 / 浄化 | 4 | 7 | [黎明の聖歌](classes/warden.md#skill-u_warden) |
| [赫斧の狂戦士](classes/berserker.md) | 高火力 / 背水 | 4 | 8 | [赤月・戦禍の轟斧](classes/berserker.md#skill-u_berserker) |
| [蒼風の狩人](classes/ranger.md) | 単体火力 / 会心 | 4 | 9 | [蒼天流星射](classes/ranger.md#skill-u_ranger) |
| [霜炎の魔剣士](classes/spellblade.md) | 範囲火力 / 炎印 | 4 | 9 | [氷炎双極陣](classes/spellblade.md#skill-u_spellblade) |
| [月詠の導師](classes/oracle.md) | 支援 / エネルギー | 4 | 8 | [満月の神託](classes/oracle.md#skill-u_oracle) |
| [翠薬の錬金術師](classes/alchemist.md) | 回復 / 弱体 | 4 | 7 | [賢者の霊薬](classes/alchemist.md#skill-u_alchemist) |
| [鉄掌の修羅](classes/monk.md) | 攻撃型タンク / 崩し | 4 | 9 | [金剛破界掌](classes/monk.md#skill-u_monk) |
| [冥契の魂術師](classes/soulweaver.md) | 吸収 / 呪縛 | 4 | 8 | [冥界連環](classes/soulweaver.md#skill-u_soulweaver) |
| [刻律の時術師](classes/chrono.md) | 支援 / 再使用 | 4 | 9 | [刻環・時の再創](classes/chrono.md#skill-u_chrono) |
| [鏡鎧の反閃騎士](classes/prismguard.md) | タンク / 挑発・反撃 | 4 | 8 | [鏡界・反照の城](classes/prismguard.md#skill-u_prismguard) |
| [星譜の楽匠](classes/scoreweaver.md) | 支援 / 共鳴譜・連携 | 4 | 8 | [星譜・暁天の大楽章](classes/scoreweaver.md#skill-u_scoreweaver) |
| [硝炎の砲撃士](classes/gunner.md) | 火力 / 装弾・砲撃 | 4 | 9 | [硝炎・星落とし](classes/gunner.md#skill-u_gunner) |
| [縛界の封術師](classes/binder.md) | 妨害 / 術式封印・特性抑制 | 4 | 9 | [縛界・無響の封印陣](classes/binder.md#skill-u_binder) |
| [災焔の爆術師](classes/pyroclast.md) | 範囲DPS / 爆熱・爆発 | 4 | 8 | [災焔・終界熾星](classes/pyroclast.md#skill-u_pyroclast) |
| [裂光の連弩士](classes/volleyer.md) | 単体DPS / 連射・拡散・収束 | 4 | 8 | [裂光・六連収束閃](classes/volleyer.md#skill-u_volleyer) |
| [晶環の結界師](classes/wardweaver.md) | 支援 / 持続盾・補強 | 4 | 8 | [晶環・万界透天蓋](classes/wardweaver.md#skill-u_wardweaver) |
| [蝕命の呪詛師](classes/hexplague.md) | 妨害 / 治癒阻害・呪蝕 | 4 | 8 | [蝕命・万象枯滅陣](classes/hexplague.md#skill-u_hexplague) |
| [禁理の魔導士](classes/voidmage.md) | 魔法DPS / HP代償・虚蝕 | 4 | 8 | [禁理・終極虚星](classes/voidmage.md#skill-u_voidmage) |
| [白環の導療師](classes/lifebinder.md) | 回復 / 選択集中・精密治癒 | 4 | 8 | [白環・三命の誓祷](classes/lifebinder.md#skill-u_lifebinder) |
| [血契の守護者](classes/bloodguard.md) | 特殊タンク / 味方HP→盾・肩代わり | 4 | 8 | [血契・万血の赤城](classes/bloodguard.md#skill-u_bloodguard) |
| [幽刈の死鎌士](classes/soulreaper.md) | 妨害 / 魂刈り・崩し | 4 | 8 | [幽刈・黄泉葬魂陣](classes/soulreaper.md#skill-u_soulreaper) |

## 収録データ数

- 職業：24
- スキル：322（共通6、初期固有96、追加習得196、奥義24）
- 装備：144（武器・防具・アクセサリー各48）
- 遺物：85（一般36、希少39、伝説10）

## 数値の読み方

- スキルページに記載する基礎値は最終ルール定義由来。実値例は実装済みの戦闘プレビュー関数から出力。
- 装備はランダムに性能が変わるため、テンプレートの基礎値を掲載。実際の数値はTier・品質・接辞・精錬に依存。
- ゲーム内説明と実計算が食い違う場合、効果表・計算ルールを優先。
- この資料はゲームソースから作成した参照用スナップショット。サーバーやゲーム本体を変更するものではない。

## GitHubに載せる方法

このフォルダ `docs/` を既存リポジトリのルートにコピーし、コミットする。既存のルートREADMEに `[ゲームデータ集](docs/README.md)` を追加すると、このページへ誘導できる。

参照元：ABYSSWARD v4.8.1 の最終統合ルール、`engine.js`、`progression.js`（詳細は[計算ルール](mechanics.md)）。
