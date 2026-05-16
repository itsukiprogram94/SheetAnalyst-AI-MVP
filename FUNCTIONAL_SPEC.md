# SheetAnalyst AI Functional Specification

## 1. プロダクト概要

SheetAnalyst AIは、CSVデータをアップロードすると、ブラウザ内で自動集計し、日本語の分析レポートを作成できるWebアプリです。

主な利用者は、ExcelやGoogle Sheetsで売上、広告、問い合わせ、在庫などを管理している小規模事業者、EC運営者、広告代理店、営業チームです。

このMVPでは、運営側のランニングコストを0円にするため、CSV解析はブラウザ内で行い、AI生成はユーザー自身のGemini APIキーを使います。Slack / Teams投稿も、ユーザー自身のWebhook URLを使います。

## 2. 提供する主要機能

### 2.1 CSV分析

ユーザーがCSVファイルをアップロードすると、アプリは以下を実行します。

1. CSVファイルをブラウザ内で読み込む
2. 1行目を列名として認識する
3. 各列の型を推定する
4. 数値列を集計する
5. テキスト列をカテゴリとして集計する
6. 異常値候補を検出する
7. 分析レポートの下書きを生成する

サーバーにはCSVの生データを送信しません。

対応ファイル:

- `.csv`

現時点で未対応:

- `.xlsx`
- Google Sheets直接連携
- 定期自動取得

### 2.2 デモCSV分析

ログイン前でも「デモデータで先に試す」を押すと、サンプルのEC売上CSVを読み込みます。

この操作で起きること:

1. デモモードに入る
2. サンプルCSVをブラウザ内で解析する
3. Analyze画面に遷移する
4. KPI、列プロファイル、カテゴリ集計、異常値候補を表示する

デモモードでできること:

- 分析画面の確認
- デモCSVの集計確認
- AI生成ボタンの導線確認
- Slack / Teams投稿ボタンの導線確認

デモモードでできないこと:

- レポート保存
- Reports画面への保存履歴表示
- Supabase Authによるログイン状態の利用

### 2.3 列型推定

CSVの各列について、以下の型を推定します。

- `number`: 数値列
- `date`: 日付列
- `text`: テキスト列
- `empty`: 空列

判定例:

- `revenue`, `cost`, `orders` のような数値は `number`
- `2026-05-01` のような値は `date`
- `channel`, `category` のような文字列は `text`

画面上では「列プロファイル」として、列名、型、入力数を表示します。

### 2.4 KPI集計

数値列に対して、以下を計算します。

- 件数
- 合計
- 平均
- 最小値
- 最大値

レポート画面では、主要な数値列をKPIカードとして表示します。

例:

- `revenue`: `1,401,000`
- `cost`: `402,000`
- `orders`: `472`

### 2.5 カテゴリ集計

テキスト列に対して、カテゴリ別の件数または主要数値の合計を計算します。

例:

CSVに以下の列がある場合:

- `channel`
- `category`
- `revenue`

画面では以下のように表示します。

- channel別売上合計
- category別売上合計

主要数値列が見つからない場合は、カテゴリ別件数を表示します。

### 2.6 異常値候補検出

数値列の平均と比較して、大きく外れた値を異常値候補として表示します。

現在のMVPの判定:

- 平均の1.8倍を超える値
- 平均の0.2倍未満の値

表示内容:

- 対象列
- 行番号
- 値
- 検出理由

例:

```text
cost / 10行目
101000
平均 40,200 を大きく上回っています。
```

この機能は、あくまで確認候補を出すためのもので、業務上の異常を断定するものではありません。

### 2.7 ルールベース分析レポート

CSVを解析すると、AIを使わなくても日本語レポートの下書きを作成します。

生成される内容:

- データの行数、列数
- 主要数値列の合計と平均
- 最も大きいカテゴリ
- 次に取るべきアクション
- 異常値候補

Gemini APIキーが未設定でも、このルールベースレポートは利用できます。

### 2.8 AIインサイト生成

Settings画面にGemini APIキーを保存した状態で「AI生成」を押すと、Gemini APIに集計済みデータを送り、日本語の分析コメントを生成します。

この操作で起きること:

1. ブラウザのLocalStorageからGemini APIキーを読み込む
2. CSVの生データではなく、集計結果をプロンプト化する
3. Gemini APIにリクエストする
4. 返ってきた日本語テキストでレポート本文を更新する

Gemini APIキーが未設定の場合:

- Settings画面へ遷移する
- 「設定画面でGemini APIキーを保存してください。」と表示する

Gemini APIでエラーが出た場合:

- 画面右下のトーストにエラー内容を表示する
- 既存のルールベースレポートは保持する

### 2.9 レポート保存

ログイン済みユーザーが「保存」を押すと、分析レポートをSupabaseに保存します。

保存される内容:

- レポートタイトル
- データセット名
- 行数
- 列数
- サマリー
- インサイト
- KPI
- 異常値候補
- 推奨アクション
- 作成日時

保存されない内容:

- CSVの生データ
- Gemini APIキー
- Slack Webhook URL
- Teams Webhook URL

未ログインの場合:

- 保存は実行されない
- 「ログイン後にレポートを保存できます。」と表示する

### 2.10 レポート履歴

ログイン済みユーザーはReports画面で保存済みレポートを確認できます。

表示される内容:

- レポートタイトル
- 作成日時
- サマリー
- KPI
- インサイト
- 推奨アクション
- 異常値候補
- Slack / Teams投稿ボタン

SupabaseのRow Level Securityにより、ユーザーは自分のレポートだけを閲覧できます。

### 2.11 Slack投稿

Settings画面でSlack Incoming Webhook URLを保存した状態で「Slackへ投稿」を押すと、レポートをSlackに投稿します。

この操作で起きること:

1. ブラウザのLocalStorageからSlack Webhook URLを読み込む
2. Cloudflare Pages Function `/api/webhook` にレポート内容を送る
3. Function側でWebhook URLの形式を検証する
4. Slack Incoming Webhookへ投稿する
5. 投稿成功時にトーストを表示する

Slack Webhook URLが未設定の場合:

- Settings画面へ遷移する
- 「SlackのWebhook URLを設定してください。」と表示する

セキュリティ上の制約:

- SlackのWebhook URLは `https://hooks.slack.com` のみ許可します。

### 2.12 Teams投稿

Settings画面でTeams Workflows Webhook URLを保存した状態で「Teamsへ投稿」を押すと、レポートをTeamsに投稿します。

この操作で起きること:

1. ブラウザのLocalStorageからTeams Webhook URLを読み込む
2. Cloudflare Pages Function `/api/webhook` にレポート内容を送る
3. Function側でWebhook URLの形式を検証する
4. Teams Workflows WebhookへAdaptive Card形式で投稿する
5. 投稿成功時にトーストを表示する

Teams Webhook URLが未設定の場合:

- Settings画面へ遷移する
- 「TeamsのWebhook URLを設定してください。」と表示する

セキュリティ上の制約:

- Microsoft Workflows / Logic Apps系のWebhook URLのみ許可します。

### 2.13 Settings

Settings画面では以下を保存できます。

- Gemini API Key
- Slack Incoming Webhook URL
- Teams Workflows Webhook URL

保存先:

- ブラウザのLocalStorage

Supabaseやサーバーには保存しません。

この設計の理由:

- 運営側のAPIコストを0円にする
- APIキー漏洩時の責任範囲を限定する
- Webhook URLをDBに保持しない
- 無料枠だけで運用する

## 3. 画面別機能要件

### 3.1 Login画面

表示要素:

- サービス説明
- メールアドレス入力
- ログインリンク送信ボタン
- デモデータで先に試すボタン

ユーザー操作:

| 操作 | 結果 |
|---|---|
| メールを入力して送信 | Supabase AuthのMagic Linkを送信 |
| Supabase未設定でログイン | エラー表示 |
| デモデータで先に試す | デモモードでAnalyze画面へ遷移 |

### 3.2 Dashboard画面

表示要素:

- CSVアップロード
- デモCSVボタン
- プロジェクト数
- レポート数
- AI設定状態
- 最近のプロジェクト
- 最近のレポート

ユーザー操作:

| 操作 | 結果 |
|---|---|
| CSVを選択 | CSVを解析しAnalyze画面へ遷移 |
| デモCSVを押す | デモCSVを解析しAnalyze画面へ遷移 |
| 最近のレポートを押す | Reports画面へ遷移 |

### 3.3 Analyze画面

表示要素:

- 行数
- 列数
- 主要指標
- 日付列
- AIレポート
- KPIカード
- 主なインサイト
- 次のアクション
- 異常値候補
- 列プロファイル
- カテゴリ上位

ユーザー操作:

| 操作 | 結果 |
|---|---|
| AI生成 | Gemini APIでレポート本文を更新 |
| 保存 | Supabaseにレポート保存 |
| Slackへ投稿 | Slackへレポート送信 |
| Teamsへ投稿 | Teamsへレポート送信 |

### 3.4 Reports画面

表示要素:

- 保存済みレポート一覧
- 各レポートのサマリー
- KPI
- インサイト
- 次のアクション
- 異常値候補
- Slack / Teams投稿ボタン

ユーザー操作:

| 操作 | 結果 |
|---|---|
| Slackボタン | 該当レポートをSlackへ投稿 |
| Teamsボタン | 該当レポートをTeamsへ投稿 |

### 3.5 Settings画面

表示要素:

- Gemini API Key入力欄
- Slack Incoming Webhook URL入力欄
- Teams Workflows Webhook URL入力欄
- 設定保存ボタン

ユーザー操作:

| 操作 | 結果 |
|---|---|
| 設定保存 | 各値をLocalStorageに保存 |
| 空欄で保存 | 該当設定をLocalStorageから削除 |

## 4. データ要件

### 4.1 Supabaseに保存するデータ

`profiles`

- ユーザーID
- メールアドレス
- 表示名
- 会社名
- レポート言語

`projects`

- プロジェクト名
- 説明
- データソース種別
- 最終分析日時

`analysis_reports`

- タイトル
- データセット名
- 行数
- 列数
- サマリー
- インサイト
- KPI
- 異常値候補
- 推奨アクション
- Slack投稿日時
- Teams投稿日時

`analysis_templates`

- テンプレート名
- 説明
- 対象列
- AIプロンプト

### 4.2 Supabaseに保存しないデータ

- CSVの生データ
- Gemini APIキー
- Slack Webhook URL
- Teams Webhook URL
- ユーザーがアップロードした元ファイル

## 5. 状態別の挙動

### 5.1 Supabase未設定

できること:

- 画面表示
- デモCSV分析
- ルールベースレポート確認
- Settings画面確認

できないこと:

- ログイン
- レポート保存
- レポート履歴表示

画面にはSupabase環境変数が未設定である旨を表示します。

### 5.2 未ログイン

できること:

- ログイン画面表示
- デモモード利用

できないこと:

- レポート保存
- 自分の履歴表示

### 5.3 ログイン済み

できること:

- Dashboard利用
- CSV分析
- レポート保存
- 保存履歴表示
- Slack / Teams投稿
- Settings保存

### 5.4 Gemini APIキー未設定

できること:

- CSV分析
- ルールベースレポート確認
- レポート保存

できないこと:

- AI生成

AI生成を押すとSettings画面へ誘導します。

### 5.5 Webhook未設定

できること:

- CSV分析
- AI生成
- レポート保存

できないこと:

- Slack / Teams投稿

投稿ボタンを押すとSettings画面へ誘導します。

## 6. 非機能要件

### 6.1 コスト

ランニングコスト0円を必須条件とします。

採用方針:

- Hosting: Cloudflare Pages Free
- DB/Auth: Supabase Free
- AI: ユーザー自身のGemini APIキー
- Slack/Teams: ユーザー自身のWebhook URL
- CSV処理: ブラウザ内処理

### 6.2 セキュリティ

- CSVの生データはサーバーに保存しない
- APIキーとWebhook URLはLocalStorageに保存する
- SupabaseはRow Level Securityを有効化する
- ユーザーは自分のデータだけ読める
- Webhook URLは許可ホストを検証する

### 6.3 パフォーマンス

MVPでは小〜中規模CSVを対象にします。

想定:

- 数百〜数千行程度のCSV
- ブラウザで処理可能なファイルサイズ

大規模CSV、複数ファイル、定期処理は将来拡張です。

### 6.4 レスポンシブ対応

スマートフォン、タブレット、デスクトップで利用できるようにします。

対応内容:

- サイドバーはモバイルで上部ナビに変形
- KPIカードは画面幅に応じて1列化
- テーブルは横スクロール可能
- ボタンや入力欄はタップしやすい高さを確保

## 7. 現在のMVP範囲外

以下は現時点では実装対象外です。

- Excelファイル直接アップロード
- Google Sheets API連携
- Slack OAuth連携
- Teams OAuth連携
- 定期自動レポート配信
- 複数メンバー管理
- 組織・ワークスペース管理
- 課金機能
- 複数CSVの時系列比較
- 高度な統計分析
- LLMによるSQL生成
- BIダッシュボード作成

## 8. 将来拡張候補

優先度が高い拡張:

1. `.xlsx` 対応
2. Google Sheets URL取り込み
3. 前回CSVとの比較
4. Slackへの週次手動テンプレート投稿
5. 業種別分析テンプレート
6. EC向け売上分析テンプレート
7. 広告代理店向け広告効果テンプレート
8. 問い合わせログ向けVOC分析テンプレート

有料化する場合の候補:

- 運営側AIキーによるワンクリックAI生成
- 定期自動実行
- チーム共有
- 複数データソース連携
- 高度なグラフ
- PDF / PowerPoint出力

