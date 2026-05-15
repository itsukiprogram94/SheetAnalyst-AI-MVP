import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { signInWithEmail, signOut } from './lib/auth';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { createDemoDataset, parseCsvFile } from './lib/csv';
import { analyzeDataset } from './lib/stats';
import { buildRuleBasedReport, createAiPrompt } from './lib/report';
import { generateGeminiInsight } from './lib/gemini';
import { getLocalSecret, setLocalSecret } from './lib/storage';
import { createReport, listReports, markReportPosted } from './lib/reports';
import { createProject, listProjects, markProjectAnalyzed } from './lib/projects';
import { sendReportToWebhook, type WebhookTarget } from './lib/webhook';
import type { DatasetAnalysis, ParsedDataset } from './types/dataset';
import type { AnalysisReport, NewAnalysisReport } from './types/report';
import type { Project } from './types/profile';

type Page = 'dashboard' | 'analyze' | 'reports' | 'settings';

type Toast = {
  kind: 'info' | 'success' | 'error';
  message: string;
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [page, setPage] = useState<Page>('dashboard');
  const [toast, setToast] = useState<Toast | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [reports, setReports] = useState<AnalysisReport[]>([]);
  const [dataset, setDataset] = useState<ParsedDataset | null>(null);
  const [analysis, setAnalysis] = useState<DatasetAnalysis | null>(null);
  const [draftReport, setDraftReport] = useState<NewAnalysisReport | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    refreshWorkspace().catch((error) => showToast('error', error.message));
  }, [user]);

  const activeProject = projects[0] ?? null;

  async function refreshWorkspace() {
    const [nextProjects, nextReports] = await Promise.all([listProjects(), listReports()]);
    setProjects(nextProjects);
    setReports(nextReports);
  }

  function showToast(kind: Toast['kind'], message: string) {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4200);
  }

  async function handleDataset(nextDataset: ParsedDataset) {
    const nextAnalysis = analyzeDataset(nextDataset);
    setDataset(nextDataset);
    setAnalysis(nextAnalysis);

    const report = buildRuleBasedReport({
      userId: user?.id ?? '00000000-0000-0000-0000-000000000000',
      projectId: activeProject?.id ?? null,
      dataset: nextDataset,
      analysis: nextAnalysis
    });

      setDraftReport(report);
      setPage('analyze');
  }

  async function handleUpload(file: File) {
    try {
      const parsed = await parseCsvFile(file);
      await handleDataset(parsed);
      showToast('success', 'CSVを解析しました。');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'CSV解析に失敗しました。');
    }
  }

  async function handleDemo() {
    setDemoMode(true);
    await handleDataset(createDemoDataset());
    showToast('success', 'デモデータを読み込みました。');
  }

  async function handleGenerateAiInsight() {
    if (!dataset || !analysis || !draftReport) return;
    const apiKey = getLocalSecret('gemini');
    if (!apiKey) {
      showToast('error', '設定画面でGemini APIキーを保存してください。');
      setPage('settings');
      return;
    }

    try {
      showToast('info', 'AIインサイトを生成しています。');
      const aiSummary = await generateGeminiInsight(apiKey, createAiPrompt(dataset, analysis));
      setDraftReport({ ...draftReport, summary: aiSummary });
      showToast('success', 'AIインサイトを生成しました。');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'AI生成に失敗しました。');
    }
  }

  async function handleSaveReport() {
    if (!draftReport || !user) {
      showToast('error', 'ログイン後にレポートを保存できます。');
      return;
    }

    try {
      let projectId = activeProject?.id ?? null;
      if (!projectId) {
        const project = await createProject({
          userId: user.id,
          name: 'CSV分析プロジェクト',
          description: 'アップロードCSVから作成された分析プロジェクト'
        });
        projectId = project.id;
      }

      const saved = await createReport({ ...draftReport, user_id: user.id, project_id: projectId });
      await markProjectAnalyzed(projectId);
      await refreshWorkspace();
      setDraftReport(saved);
      showToast('success', 'レポートを保存しました。');
      setPage('reports');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : '保存に失敗しました。');
    }
  }

  async function handleSendWebhook(target: WebhookTarget, report: NewAnalysisReport | AnalysisReport) {
    const webhookUrl = getLocalSecret(target);
    if (!webhookUrl) {
      showToast('error', `${target === 'slack' ? 'Slack' : 'Teams'}のWebhook URLを設定してください。`);
      setPage('settings');
      return;
    }

    try {
      await sendReportToWebhook({
        target,
        webhookUrl,
        title: report.title,
        summary: report.summary,
        insights: report.insights,
        actions: report.recommended_actions
      });
      if ('id' in report) {
        await markReportPosted(report.id, target);
        await refreshWorkspace();
      }
      showToast('success', `${target === 'slack' ? 'Slack' : 'Teams'}へ投稿しました。`);
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : 'Webhook投稿に失敗しました。');
    }
  }

  if (!authReady) {
    return <LoadingScreen />;
  }

  if (!user && !demoMode) {
    return <LoginScreen onSignIn={signInWithEmail} onToast={showToast} onDemo={handleDemo} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">SA</div>
          <div>
            <strong>SheetAnalyst</strong>
            <span>AI data analyst</span>
          </div>
        </div>
        <nav className="nav-list" aria-label="main navigation">
          <NavButton active={page === 'dashboard'} onClick={() => setPage('dashboard')} label="Dashboard" />
          <NavButton active={page === 'analyze'} onClick={() => setPage('analyze')} label="Analyze" />
          <NavButton active={page === 'reports'} onClick={() => setPage('reports')} label="Reports" />
          <NavButton active={page === 'settings'} onClick={() => setPage('settings')} label="Settings" />
        </nav>
        <button
          className="ghost-button full"
          onClick={() => {
            if (demoMode && !user) {
              setDemoMode(false);
              setPage('dashboard');
              return;
            }
            signOut().catch((e) => showToast('error', e.message));
          }}
        >
          {demoMode && !user ? 'Exit demo' : 'Sign out'}
        </button>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div>
            <p className="eyebrow">Zero-cost MVP</p>
            <h1>{pageTitle(page)}</h1>
          </div>
          <div className="user-pill">{user?.email ?? 'Demo mode'}</div>
        </header>

        {!isSupabaseConfigured && (
          <section className="setup-warning">
            <strong>Supabase環境変数が未設定です。</strong>
            <span>
              CSVデモと画面確認はできます。ログイン、保存、履歴表示を使うには
              `.env` に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定してください。
            </span>
          </section>
        )}

        {page === 'dashboard' && (
          <Dashboard
            projects={projects}
            reports={reports}
            onUpload={handleUpload}
            onDemo={handleDemo}
            onNavigate={setPage}
          />
        )}
        {page === 'analyze' && (
          <Analyze
            dataset={dataset}
            analysis={analysis}
            report={draftReport}
            onUpload={handleUpload}
            onDemo={handleDemo}
            onGenerateAi={handleGenerateAiInsight}
            onSave={handleSaveReport}
            onSend={handleSendWebhook}
          />
        )}
        {page === 'reports' && <Reports reports={reports} onSend={handleSendWebhook} />}
        {page === 'settings' && <Settings onToast={showToast} />}
      </main>

      {toast && <div className={`toast ${toast.kind}`}>{toast.message}</div>}
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="center-screen">
      <div className="loading-card">Loading SheetAnalyst AI</div>
    </div>
  );
}

function LoginScreen(props: {
  onSignIn: (email: string) => Promise<void>;
  onToast: (kind: Toast['kind'], message: string) => void;
  onDemo: () => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!isSupabaseConfigured) {
      props.onToast('error', 'Supabase環境変数を設定するとログインできます。');
      return;
    }
    try {
      await props.onSignIn(email);
      setSent(true);
      props.onToast('success', 'ログインリンクを送信しました。');
    } catch (error) {
      props.onToast('error', error instanceof Error ? error.message : 'ログインに失敗しました。');
    }
  }

  return (
    <div className="login-layout">
      <section className="login-visual">
        <div>
          <p className="eyebrow">AI data analyst for CSV teams</p>
          <h1>CSVから、Slackに送れる分析レポートまで。</h1>
          <p>
            売上、広告、問い合わせログをアップロードし、ブラウザ内集計とユーザー自身のGemini APIキーで
            日本語インサイトを生成します。
          </p>
        </div>
      </section>
      <section className="login-panel">
        <div className="auth-card">
          <div className="brand compact">
            <div className="brand-mark">SA</div>
            <div>
              <strong>SheetAnalyst AI</strong>
              <span>完全無料枠で動くMVP</span>
            </div>
          </div>
          <form onSubmit={submit} className="stack">
            <label>
              メールアドレス
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <button className="primary-button" type="submit">
              ログインリンクを送る
            </button>
          </form>
          {sent && <p className="notice">メール内のリンクを開くとログインできます。</p>}
          <button className="ghost-button full" onClick={props.onDemo}>
            デモデータで先に試す
          </button>
        </div>
      </section>
    </div>
  );
}

function Dashboard(props: {
  projects: Project[];
  reports: AnalysisReport[];
  onUpload: (file: File) => void;
  onDemo: () => void;
  onNavigate: (page: Page) => void;
}) {
  return (
    <div className="content-grid">
      <section className="panel wide">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Start</p>
            <h2>CSVをアップロード</h2>
          </div>
          <button className="ghost-button" onClick={props.onDemo}>
            デモCSV
          </button>
        </div>
        <FileDrop onUpload={props.onUpload} />
      </section>
      <section className="metric-grid wide">
        <MetricCard label="Projects" value={props.projects.length} />
        <MetricCard label="Reports" value={props.reports.length} />
        <MetricCard label="AI mode" value={getLocalSecret('gemini') ? 'Ready' : 'BYOK'} />
      </section>
      <section className="panel">
        <h2>最近のプロジェクト</h2>
        <ListEmpty items={props.projects} empty="まだプロジェクトがありません。" render={(project) => (
          <div className="list-row" key={project.id}>
            <strong>{project.name}</strong>
            <span>{project.last_analyzed_at ? '分析済み' : '未分析'}</span>
          </div>
        )} />
      </section>
      <section className="panel">
        <h2>最近のレポート</h2>
        <ListEmpty items={props.reports.slice(0, 5)} empty="保存済みレポートはまだありません。" render={(report) => (
          <button className="list-row interactive" key={report.id} onClick={() => props.onNavigate('reports')}>
            <strong>{report.title}</strong>
            <span>{new Date(report.created_at).toLocaleDateString('ja-JP')}</span>
          </button>
        )} />
      </section>
    </div>
  );
}

function Analyze(props: {
  dataset: ParsedDataset | null;
  analysis: DatasetAnalysis | null;
  report: NewAnalysisReport | null;
  onUpload: (file: File) => void;
  onDemo: () => void;
  onGenerateAi: () => void;
  onSave: () => void;
  onSend: (target: WebhookTarget, report: NewAnalysisReport | AnalysisReport) => void;
}) {
  if (!props.dataset || !props.analysis || !props.report) {
    return (
      <section className="panel">
        <h2>分析するCSVを選択</h2>
        <FileDrop onUpload={props.onUpload} />
        <button className="ghost-button" onClick={props.onDemo}>
          デモデータを使う
        </button>
      </section>
    );
  }

  return (
    <div className="content-grid">
      <section className="metric-grid wide">
        <MetricCard label="Rows" value={props.analysis.rowCount} />
        <MetricCard label="Columns" value={props.analysis.columnCount} />
        <MetricCard label="Metric" value={props.analysis.primaryMetricColumn ?? '未検出'} />
        <MetricCard label="Date" value={props.analysis.dateColumn ?? '未検出'} />
      </section>

      <section className="panel wide">
        <div className="panel-header">
          <div>
            <p className="eyebrow">{props.dataset.name}</p>
            <h2>AIレポート</h2>
          </div>
          <div className="button-row">
            <button className="secondary-button" onClick={props.onGenerateAi}>
              AI生成
            </button>
            <button className="primary-button" onClick={props.onSave}>
              保存
            </button>
          </div>
        </div>
        <ReportPreview report={props.report} />
        <div className="button-row">
          <button className="ghost-button" onClick={() => props.onSend('slack', props.report!)}>
            Slackへ投稿
          </button>
          <button className="ghost-button" onClick={() => props.onSend('teams', props.report!)}>
            Teamsへ投稿
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>列プロファイル</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>列</th>
                <th>型</th>
                <th>入力</th>
              </tr>
            </thead>
            <tbody>
              {props.dataset.profiles.map((profile) => (
                <tr key={profile.name}>
                  <td>{profile.name}</td>
                  <td>{profile.type}</td>
                  <td>{profile.filledCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>カテゴリ上位</h2>
        {props.analysis.categorySummaries.map((summary) => (
          <div className="mini-chart" key={summary.column}>
            <strong>{summary.column}</strong>
            {summary.values.slice(0, 5).map((item) => (
              <div className="bar-row" key={item.label}>
                <span>{item.label}</span>
                <div><i style={{ width: `${Math.min(100, (item.count / props.analysis!.rowCount) * 100)}%` }} /></div>
                <b>{item.total ?? item.count}</b>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

function Reports(props: {
  reports: AnalysisReport[];
  onSend: (target: WebhookTarget, report: NewAnalysisReport | AnalysisReport) => void;
}) {
  return (
    <div className="content-grid">
      {props.reports.length === 0 ? (
        <section className="panel wide">
          <h2>保存済みレポートはありません</h2>
          <p className="muted">分析画面でCSVを解析して保存すると、ここに履歴が表示されます。</p>
        </section>
      ) : (
        props.reports.map((report) => (
          <section className="panel wide" key={report.id}>
            <div className="panel-header">
              <div>
                <p className="eyebrow">{new Date(report.created_at).toLocaleString('ja-JP')}</p>
                <h2>{report.title}</h2>
              </div>
              <div className="button-row">
                <button className="ghost-button" onClick={() => props.onSend('slack', report)}>
                  Slack
                </button>
                <button className="ghost-button" onClick={() => props.onSend('teams', report)}>
                  Teams
                </button>
              </div>
            </div>
            <ReportPreview report={report} />
          </section>
        ))
      )}
    </div>
  );
}

function Settings(props: { onToast: (kind: Toast['kind'], message: string) => void }) {
  const [gemini, setGemini] = useState(getLocalSecret('gemini'));
  const [slack, setSlack] = useState(getLocalSecret('slack'));
  const [teams, setTeams] = useState(getLocalSecret('teams'));

  function save() {
    setLocalSecret('gemini', gemini);
    setLocalSecret('slack', slack);
    setLocalSecret('teams', teams);
    props.onToast('success', '設定をブラウザに保存しました。');
  }

  return (
    <div className="content-grid">
      <section className="panel wide">
        <h2>API / Webhook設定</h2>
        <p className="muted">
          完全無料運用のため、AIキーとWebhook URLはSupabaseに保存せず、このブラウザのLocalStorageにのみ保存します。
        </p>
        <div className="settings-form">
          <label>
            Gemini API Key
            <input value={gemini} onChange={(event) => setGemini(event.target.value)} placeholder="AIza..." />
          </label>
          <label>
            Slack Incoming Webhook URL
            <input value={slack} onChange={(event) => setSlack(event.target.value)} placeholder="https://hooks.slack.com/services/..." />
          </label>
          <label>
            Teams Workflows Webhook URL
            <input value={teams} onChange={(event) => setTeams(event.target.value)} placeholder="https://...logic.azure.com/..." />
          </label>
          <button className="primary-button" onClick={save}>
            設定を保存
          </button>
        </div>
      </section>
    </div>
  );
}

function FileDrop(props: { onUpload: (file: File) => void }) {
  return (
    <label className="file-drop">
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) props.onUpload(file);
        }}
      />
      <strong>CSVファイルを選択</strong>
      <span>売上、広告、問い合わせ、在庫などのCSVに対応</span>
    </label>
  );
}

function ReportPreview(props: { report: NewAnalysisReport | AnalysisReport }) {
  return (
    <div className="report-preview">
      <p className="report-summary">{props.report.summary}</p>
      <div className="metric-grid compact-grid">
        {props.report.metrics.map((metric) => (
          <MetricCard key={metric.label} label={metric.label} value={metric.value} />
        ))}
      </div>
      <div className="two-column">
        <div>
          <h3>主なインサイト</h3>
          <ul>
            {props.report.insights.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div>
          <h3>次のアクション</h3>
          <ul>
            {props.report.recommended_actions.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </div>
      {props.report.anomalies.length > 0 && (
        <div>
          <h3>異常値候補</h3>
          <div className="anomaly-list">
            {props.report.anomalies.map((item) => (
              <div className="anomaly" key={`${item.label}-${item.value}`}>
                <strong>{item.label}</strong>
                <span>{item.value}</span>
                <small>{item.reason}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard(props: { label: string; value: string | number }) {
  return (
    <div className="metric-card">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
    </div>
  );
}

function NavButton(props: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button className={props.active ? 'nav-button active' : 'nav-button'} onClick={props.onClick}>
      {props.label}
    </button>
  );
}

function ListEmpty<T>(props: { items: T[]; empty: string; render: (item: T) => React.ReactNode }) {
  if (props.items.length === 0) return <p className="muted">{props.empty}</p>;
  return <div className="list">{props.items.map(props.render)}</div>;
}

function pageTitle(page: Page) {
  if (page === 'dashboard') return 'Dashboard';
  if (page === 'analyze') return 'Analyze CSV';
  if (page === 'reports') return 'Reports';
  return 'Settings';
}
