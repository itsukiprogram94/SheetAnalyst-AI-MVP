insert into public.analysis_templates (slug, title, description, target_columns, prompt)
values
  (
    'sales-weekly',
    '週次売上分析',
    '日付、売上、商品カテゴリを含むCSVから週次の変化、伸びているカテゴリ、注意すべき異常値を抽出します。',
    '["date", "revenue", "category"]'::jsonb,
    'あなたは日本の中小企業向けのデータアナリストです。与えられた集計結果から、売上変化、主要要因、異常値、次に取るべきアクションを簡潔な日本語で出力してください。'
  ),
  (
    'ads-performance',
    '広告効果分析',
    '広告費、クリック、CV、売上を含むCSVからCPA、ROAS、改善余地を要約します。',
    '["date", "cost", "clicks", "conversions", "revenue"]'::jsonb,
    'あなたは広告運用コンサルタントです。広告指標の集計結果から、CPA、ROAS、CVRの変化と改善アクションを日本語で提案してください。'
  ),
  (
    'support-voice',
    '問い合わせ傾向分析',
    '問い合わせログからカテゴリ別件数、頻出課題、改善すべきFAQを抽出します。',
    '["date", "category", "message"]'::jsonb,
    'あなたはカスタマーサポート責任者です。問い合わせ集計から、頻出課題、優先対応カテゴリ、FAQやプロダクト改善案を日本語で提案してください。'
  )
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  target_columns = excluded.target_columns,
  prompt = excluded.prompt;
