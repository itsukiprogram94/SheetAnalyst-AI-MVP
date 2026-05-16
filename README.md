# SheetAnalyst AI

CSVをアップロードして、ブラウザ内で集計し、AIで日本語レポートを生成するゼロコストMVPです。

## 実装済み機能

- Supabase Auth用のクライアント設定
- Supabase Postgresスキーマ
- Row Level Security
- プロジェクト/レポート保存用クライアント関数
- Cloudflare Pages FunctionsのWebhookリレー
- CSVアップロード/デモCSV分析
- 列型推定、KPI集計、カテゴリ集計、異常値候補検出
- Gemini API BYOK方式のAIインサイト生成
- Slack / Teams Webhook投稿
- レスポンシブUI

## 無料運用の前提

- Hosting: Cloudflare Pages Free
- Auth/DB: Supabase Free
- AI: ユーザー自身のGemini APIキーをブラウザに保存するBYOK方式
- Slack/Teams: ユーザー自身のWebhook URLを利用

Webhook URLとGemini APIキーは、MVPではSupabaseに保存しません。秘密値はユーザーのブラウザ内だけで扱います。

## ローカル開発

```bash
npm install
cp .env.example .env
npm run dev -- --host 127.0.0.1
```

`.env` にはSupabaseの値を設定します。

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Supabase未設定でもデモCSVによる画面確認はできます。ログイン、保存、履歴表示にはSupabase設定が必要です。

## 検証

```bash
npm run typecheck
npm run build
```

## デプロイ

詳細は [DEPLOYMENT.md](./DEPLOYMENT.md) を参照してください。

## 機能要件

画面ごとの操作、保存データ、エラー時の挙動、MVP範囲は [FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md) にまとめています。
