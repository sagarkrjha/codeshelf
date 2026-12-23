import {
  ArrowRight,
  CheckCircle2,
  Code2,
  ExternalLink,
  FolderGit2,
  History,
  Lock,
  Search,
  ShieldCheck,
  Terminal,
} from 'lucide-react';

export interface LandingPageProps {
  onGetStarted: () => void;
}

const GITHUB_URL = 'https://github.com/sagarkrjha/codeshelf';
const RELEASES_URL = 'https://github.com/sagarkrjha/codeshelf/releases';

export function LandingPage({ onGetStarted }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-bg-primary text-text-main flex flex-col">
      {/* Header */}
      <header className="border-b border-border-color bg-bg-secondary/80 backdrop-blur-xs sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Code2 size={18} className="text-accent" />
            <span>Codeshelf</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-muted hover:text-text-main inline-flex items-center gap-1"
            >
              GitHub <ExternalLink size={12} />
            </a>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white font-medium cursor-pointer transition-colors"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-6 py-20 text-center">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-text-main">
            Remember how you solved it, not just the code.
          </h1>
          <p className="mt-4 max-w-2xl mx-auto text-sm sm:text-base text-text-muted leading-relaxed">
            A local-first developer memory for VS Code, Desktop, and Web. Save code with the
            problem it solved, limitations, and source URL — stored in plain JSON on your machine.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onGetStarted}
              className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              Get Started <ArrowRight size={15} />
            </button>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-lg border border-border-color bg-bg-secondary hover:bg-bg-tertiary text-text-main text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              View on GitHub <ExternalLink size={14} />
            </a>
          </div>
        </section>

        {/* Problem */}
        <section className="max-w-5xl mx-auto px-6 py-12">
          <h2 className="text-xl font-semibold mb-6">You lose context faster than code</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              {
                title: 'Scattered fixes',
                body: 'Solutions get buried across old pull requests, browser tabs, and chat threads.',
              },
              {
                title: 'Missing reasoning',
                body: 'A snippet without its problem statement or caveats is risky to paste back into production.',
              },
              {
                title: 'Cloud lock-in',
                body: 'You should not need an account or proprietary database to store your own engineering notes.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-border-color bg-bg-secondary p-4"
              >
                <h3 className="text-sm font-semibold text-text-main mb-1.5">{item.title}</h3>
                <p className="text-xs text-text-muted leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Verified Features */}
        <section className="max-w-5xl mx-auto px-6 py-12">
          <h2 className="text-xl font-semibold mb-6">Verified Capabilities</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              {
                icon: <FolderGit2 size={16} className="text-accent" />,
                title: 'Context-rich snippets',
                body: 'Store optional problemStatement, limitations, sourceUrl, tags, and categories alongside code.',
              },
              {
                icon: <Search size={16} className="text-accent" />,
                title: 'Single-step VS Code search',
                body: 'Live QuickPick powered by rankSnippetsWithReasons() explains why each result matched. Enter inserts at cursor.',
              },
              {
                icon: <History size={16} className="text-accent" />,
                title: 'Revision history & Myers diff',
                body: 'Track changes with revision snapshots, conflict preservation, and deletion tombstones (tombstones.json).',
              },
              {
                icon: <ShieldCheck size={16} className="text-accent" />,
                title: 'Hardened local-first storage',
                body: 'Plain JSON in ~/.codeshelf/ with ownership-token .lock files, atomic rename writes, and DOMPurify sanitization.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-lg border border-border-color bg-bg-secondary p-4 flex items-start gap-3"
              >
                <div className="mt-0.5 shrink-0">{feat.icon}</div>
                <div>
                  <h3 className="text-sm font-semibold text-text-main mb-1">{feat.title}</h3>
                  <p className="text-xs text-text-muted leading-relaxed">{feat.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow */}
        <section className="max-w-5xl mx-auto px-6 py-12">
          <h2 className="text-xl font-semibold mb-6">Flagship Workflow</h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              '1. Capture Selection',
              '2. Add Problem & Limits',
              '3. Search by Problem',
              '4. Enter to Insert',
              '5. Keep Revisions',
            ].map((step) => (
              <span
                key={step}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-color bg-bg-secondary text-text-main"
              >
                <CheckCircle2 size={13} className="text-accent" />
                {step}
              </span>
            ))}
          </div>
        </section>

        {/* Platforms & Privacy */}
        <section className="max-w-5xl mx-auto px-6 py-12 grid sm:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border-color bg-bg-secondary p-5">
            <div className="flex items-center gap-2 mb-3">
              <Terminal size={16} className="text-accent" />
              <h2 className="text-base font-semibold">Platforms</h2>
            </div>
            <ul className="space-y-2 text-xs text-text-muted">
              <li><strong className="text-text-main">VS Code Extension:</strong> <code>codeshelf-0.4.1.vsix</code> (verified locally &amp; in CI)</li>
              <li><strong className="text-text-main">Desktop (Electron):</strong> Linux, Windows &amp; macOS installers built in CI</li>
              <li><strong className="text-text-main">Web App:</strong> File System Access API in Chromium; <code>localStorage</code> fallback elsewhere</li>
            </ul>
          </div>

          <div className="rounded-lg border border-border-color bg-bg-secondary p-5">
            <div className="flex items-center gap-2 mb-3">
              <Lock size={16} className="text-accent" />
              <h2 className="text-base font-semibold">Privacy &amp; Open Source</h2>
            </div>
            <ul className="space-y-2 text-xs text-text-muted">
              <li>MIT License — inspect every line on GitHub.</li>
              <li>No mandatory account; Gemini AI is strictly opt-in.</li>
              <li>91/91 tests passing; 0 critical / 0 high dependency advisories.</li>
            </ul>
          </div>
        </section>

        {/* Final CTA */}
        <section className="max-w-5xl mx-auto px-6 py-16 text-center">
          <h2 className="text-2xl font-bold mb-3">Own your engineering memory.</h2>
          <p className="text-sm text-text-muted mb-6">
            Install the v0.4.1 release or start using the web workspace right away.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2"
            >
              Download v0.4.1 <ExternalLink size={14} />
            </a>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-5 py-2.5 rounded-lg border border-border-color bg-bg-secondary hover:bg-bg-tertiary text-text-main text-sm font-medium cursor-pointer"
            >
              Open Web App
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
