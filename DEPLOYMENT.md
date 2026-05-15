# SheetAnalyst AI Deployment Guide

このMVPは、Cloudflare Pages Free + Supabase Free + ユーザー持ちGemini APIキーで、運営側のランニングコスト0円を前提に公開します。

## 0. 事前確認

ローカルでビルドできることを確認します。

```bash
npm install
npm run typecheck
npm run build
```

成功すると `dist/` が作成されます。

## 1. Supabase Freeプロジェクトを作成

1. [Supabase](https://supabase.com/) にログインします。
2. New projectを作成します。
3. Project Settings > API で以下を控えます。
   - Project URL
   - anon public key
4. SQL Editorを開き、[supabase/schema.sql](./supabase/schema.sql) を実行します。
5. 続けて [supabase/seed.sql](./supabase/seed.sql) を実行します。

### Auth設定

Supabase Dashboardで以下を設定します。

1. Authentication > Providers > Email を有効化します。
2. Authentication > URL Configuration を開きます。
3. Site URL に本番URLを設定します。
   - 例: `https://sheetanalyst-ai.pages.dev`
4. Redirect URLs にローカルと本番を追加します。
   - `http://127.0.0.1:5174`
   - `http://localhost:5173`
   - `https://sheetanalyst-ai.pages.dev`

SupabaseのMagic Linkは許可されたRedirect URLにしか戻れないため、本番URL確定後に必ず追加してください。

## 2. ローカル環境変数

`.env` を作成します。

```bash
cp .env.example .env
```

`.env` にSupabaseの値を入れます。

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

ローカル確認:

```bash
npm run dev -- --host 127.0.0.1
```

ブラウザで表示されたURLを開きます。ポートが埋まっている場合はViteが別ポートを提示します。

## 3. Cloudflare Pages Freeへデプロイ

1. [Cloudflare Dashboard](https://dash.cloudflare.com/) にログインします。
2. Workers & Pages > Create application > Pages を選びます。
3. GitHubリポジトリを接続します。
4. Framework presetは `Vite` を選びます。
5. Build commandを設定します。

```bash
npm run build
```

6. Build output directoryを設定します。

```text
dist
```

7. Environment variablesに以下を追加します。

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

8. Deployを実行します。

Cloudflare Pages Functionsは `functions/api/webhook.ts` を自動で認識します。デプロイ後、以下が動けばFunctionsも有効です。

```text
https://your-domain.pages.dev/api/health
```

期待レスポンス:

```json
{ "ok": true, "service": "sheetanalyst-ai" }
```

## 4. Gemini APIキーの扱い

このMVPでは運営側のGemini APIキーを配布しません。ユーザーが自分で無料キーを作り、アプリのSettings画面に入力します。

1. [Google AI Studio](https://aistudio.google.com/) を開きます。
2. API keyを作成します。
3. SheetAnalyst AI > Settings > Gemini API Keyに貼り付けます。

キーはSupabaseに保存されず、ブラウザのLocalStorageにだけ保存されます。運営側の課金事故を避けるため、この設計を維持してください。

## 5. Slack Webhook設定

1. [Slack Incoming Webhooks](https://api.slack.com/messaging/webhooks) の手順でSlack Appを作成します。
2. Incoming Webhooksを有効化します。
3. 投稿先チャンネルを選び、Webhook URLを発行します。
4. SheetAnalyst AI > Settings > Slack Incoming Webhook URLに貼り付けます。
5. 分析レポート画面から「Slackへ投稿」を押します。

Webhook URLもLocalStorageのみで保持します。

## 6. Teams Webhook設定

Microsoft Teamsは旧Incoming Webhook ConnectorからWorkflowsベースへの移行が進んでいます。MVPではWorkflowsのWebhook URLを前提にしています。

1. Teamsで投稿先チャンネルを選びます。
2. Workflowsから「Webhook要求を受信したときにチャンネルへ投稿する」フローを作ります。
3. 発行されたHTTPS URLをコピーします。
4. SheetAnalyst AI > Settings > Teams Workflows Webhook URLに貼り付けます。
5. 分析レポート画面から「Teamsへ投稿」を押します。

## 7. 本番公開前チェックリスト

- `npm run typecheck` が成功する
- `npm run build` が成功する
- Supabase SQLが `schema.sql`、`seed.sql` の順で実行済み
- Supabase AuthのSite URLが本番URL
- Supabase Redirect URLsに本番URLが入っている
- Cloudflare Pagesに `VITE_SUPABASE_URL` が入っている
- Cloudflare Pagesに `VITE_SUPABASE_ANON_KEY` が入っている
- `/api/health` が `{ "ok": true }` を返す
- Magic Linkでログインできる
- CSVデモ分析が表示される
- レポート保存後、Reports画面に表示される
- Gemini APIキー入力後、AI生成が成功する
- SlackまたはTeamsへのテスト投稿が成功する

## 8. 無料枠を守る運用ルール

- Gemini APIキーをサーバーやGitHubに置かない
- CSVの生データをSupabaseに保存しない
- 保存するのはレポート要約、集計値、設定状態だけにする
- 大量ユーザー向けの定期自動実行は無料MVPでは実装しない
- Cloudflare Pagesのビルド回数とSupabase DB容量を月1回確認する

## 9. 既知の制約

- Excel `.xlsx` は現時点では未対応です。CSVに変換して利用します。
- Slack / Teams連携はユーザー自身のWebhook URL入力が必要です。
- AI生成はユーザー自身のGemini APIキーが必要です。
- デモモードではレポート保存はできません。
- Supabase未設定時はログイン、保存、履歴表示は使えません。

