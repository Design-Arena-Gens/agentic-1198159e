'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Heading = {
  level: string;
  text: string;
};

type LinkInfo = {
  label: string;
  href: string;
};

type Analysis = {
  title: string;
  summary: string;
  headings: Heading[];
  actions: string[];
  links: LinkInfo[];
  excerpt: string;
};

type AnalysisResponse = {
  snapshotId: string | null;
  analysis: Analysis;
};

type Task = {
  id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'done';
  notes?: string | null;
  snapshot_id?: string | null;
  created_at?: string;
};

const statusLabels: Record<Task['status'], string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  done: 'Completed',
};

const statusStyles: Record<Task['status'], string> = {
  pending: 'bg-amber-100 text-amber-900 border border-amber-200',
  in_progress: 'bg-sky-100 text-sky-900 border border-sky-200',
  done: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
};

export default function AgentDashboard() {
  const [url, setUrl] = useState('');
  const [goal, setGoal] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [snapshotId, setSnapshotId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [usingFallback, setUsingFallback] = useState(false);

  const hasSupabase = useMemo(() => !usingFallback, [usingFallback]);

  const fetchTasks = useCallback(async (providedSnapshotId?: string | null) => {
    try {
      const params = new URLSearchParams();
      const id = providedSnapshotId ?? snapshotId;
      if (id) {
        params.set('snapshotId', id);
      }
      const res = await fetch(`/api/tasks${params.toString() ? `?${params}` : ''}`);
      if (!res.ok) {
        throw new Error('Unable to fetch tasks.');
      }
      const body = await res.json();
      setTasks(body.tasks ?? []);
      setUsingFallback(false);
    } catch (fetchError) {
      console.warn(fetchError);
      setUsingFallback(true);
    }
  }, [snapshotId]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleAnalyze = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!url) return;

    setLoading(true);
    setError(null);
    setAnalysis(null);
    setSnapshotId(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url, goal }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Unable to analyze page.');
      }

      const data: AnalysisResponse = await res.json();
      setAnalysis(data.analysis);
      setSnapshotId(data.snapshotId);
      void fetchTasks(data.snapshotId);
    } catch (requestError) {
      if (requestError instanceof Error) {
        setError(requestError.message);
      } else {
        setError('Unknown error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }, [fetchTasks, goal, url]);

  const createTask = useCallback(
    async (title: string) => {
      if (!title) return;
      try {
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title,
            snapshotId,
            status: 'pending',
          }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to create task.');
        }

        const body = await res.json();
        setTasks((prev) => [body.task, ...prev]);
        setUsingFallback(false);
      } catch (requestError) {
        console.warn(requestError);
        setUsingFallback(true);
        setTasks((prev) => [
          {
            id: crypto.randomUUID(),
            title,
            status: 'pending',
            snapshot_id: snapshotId ?? undefined,
          },
          ...prev,
        ]);
      }
    },
    [snapshotId],
  );

  const updateTaskStatus = useCallback(
    async (id: string, status: Task['status']) => {
      try {
        const res = await fetch(`/api/tasks/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status }),
        });

        if (!res.ok) {
          throw new Error('Failed to update task.');
        }

        const body = await res.json();
        setTasks((prev) => prev.map((task) => (task.id === id ? body.task : task)));
      } catch (requestError) {
        console.warn(requestError);
        setTasks((prev) =>
          prev.map((task) => (task.id === id ? { ...task, status } : task)),
        );
      }
    },
    [],
  );

  const handleTaskSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!taskTitle.trim()) return;
      await createTask(taskTitle.trim());
      setTaskTitle('');
    },
    [taskTitle, createTask],
  );

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 bg-slate-950 p-8 text-slate-50">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Agentic Browser Assistant
        </h1>
        <p className="max-w-3xl text-base text-slate-300">
          Capture the essence of any web page, surface call-to-actions, and plan your next
          steps directly in a Supabase-backed task list.
        </p>
      </header>

      <section className="grid gap-4 rounded-2xl bg-slate-900/70 p-6 shadow-lg shadow-slate-950/30 ring-1 ring-white/10">
        <form onSubmit={handleAnalyze} className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-2">
            <label htmlFor="url" className="text-sm font-medium uppercase tracking-wide text-slate-400">
              Target URL
            </label>
            <input
              id="url"
              type="url"
              placeholder="https://example.com"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              required
              className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/60"
            />
          </div>
          <div className="flex-1 space-y-2">
            <label htmlFor="goal" className="text-sm font-medium uppercase tracking-wide text-slate-400">
              Goal (optional)
            </label>
            <input
              id="goal"
              type="text"
              placeholder="What do you want to achieve on this page?"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-base text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/60"
            />
          </div>
          <button
            type="submit"
            className="h-12 w-full rounded-xl bg-sky-500 px-6 text-sm font-semibold uppercase tracking-wide text-black transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-700 lg:w-40"
            disabled={loading}
          >
            {loading ? 'Analyzing…' : 'Analyze'}
          </button>
        </form>
        {error && (
          <p className="rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        )}
      </section>

      {analysis ? (
        <section className="grid gap-6 rounded-2xl bg-slate-900/70 p-6 shadow-lg shadow-slate-950/30 ring-1 ring-white/10 lg:grid-cols-[2fr,1fr]">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Snapshot</p>
              <h2 className="text-2xl font-semibold leading-tight text-white">{analysis.title}</h2>
              <p className="text-sm text-slate-300">{analysis.summary || 'No summary available.'}</p>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
                Key Sections
              </h3>
              <ul className="grid gap-2 text-sm text-slate-200">
                {analysis.headings.map((heading) => (
                  <li key={`${heading.level}-${heading.text.slice(0, 40)}`} className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-300">
                      {heading.level}
                    </span>
                    <span className="leading-snug">{heading.text}</span>
                  </li>
                ))}
                {analysis.headings.length === 0 && (
                  <li className="text-slate-400">No major sections detected.</li>
                )}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
                Content Excerpt
              </h3>
              <div className="max-h-48 overflow-y-auto rounded-xl border border-white/5 bg-slate-950/50 p-4 text-sm leading-relaxed text-slate-200">
                {analysis.excerpt ? (
                  analysis.excerpt.split('\n\n').map((paragraph, index) => (
                    <p key={`excerpt-${index}`} className="mb-4 last:mb-0">
                      {paragraph}
                    </p>
                  ))
                ) : (
                  <p className="text-slate-400">No extractable content detected.</p>
                )}
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-6 rounded-xl border border-white/5 bg-slate-950/40 p-4">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
                Suggested Actions
              </h3>
              <div className="flex flex-wrap gap-2">
                {analysis.actions.length > 0 ? (
                  analysis.actions.map((action) => (
                    <button
                      key={action}
                      onClick={() => createTask(action)}
                      className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-medium uppercase tracking-widest text-sky-200 transition hover:border-sky-400 hover:bg-sky-500/20"
                    >
                      {action}
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-slate-400">No actionable elements detected.</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">
                Useful Links
              </h3>
              <ul className="space-y-2 text-sm text-slate-200">
                {analysis.links.length > 0 ? (
                  analysis.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        target="_blank"
                        className="flex items-center gap-2 text-sky-300 underline-offset-4 hover:text-sky-200 hover:underline"
                        rel="noreferrer"
                      >
                        <span className="truncate">{link.label}</span>
                      </a>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-400">No outbound links found.</li>
                )}
              </ul>
            </div>

            {!hasSupabase && (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Tasks are stored locally because Supabase credentials are missing.
              </p>
            )}
          </aside>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 p-10 text-center text-sm text-slate-400">
          Provide a URL to generate a snapshot of the page&apos;s content and actionable items.
        </section>
      )}

      <section className="space-y-4 rounded-2xl bg-slate-900/70 p-6 shadow-lg shadow-slate-950/30 ring-1 ring-white/10">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Task Board</h2>
            <p className="text-sm text-slate-400">
              Track the steps you need to take to accomplish your goal on the current page.
            </p>
          </div>
        </header>

        <form onSubmit={handleTaskSubmit} className="flex flex-col gap-3 rounded-xl border border-white/5 bg-slate-950/40 p-4 sm:flex-row sm:items-center">
          <input
            type="text"
            placeholder="Add a task to your plan…"
            value={taskTitle}
            onChange={(event) => setTaskTitle(event.target.value)}
            className="flex-1 rounded-lg border border-white/10 bg-transparent px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-500/60"
          />
          <button
            type="submit"
            className="rounded-lg bg-sky-500 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-black transition hover:bg-sky-400 disabled:bg-slate-700 sm:w-40"
            disabled={!taskTitle.trim()}
          >
            Add Task
          </button>
        </form>

        <ul className="space-y-3">
          {tasks.length > 0 ? (
            tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-col gap-3 rounded-xl border border-white/5 bg-slate-950/50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-100">{task.title}</p>
                  {task.notes && (
                    <p className="text-xs text-slate-400">
                      {task.notes}
                    </p>
                  )}
                  {task.snapshot_id && (
                    <p className="text-xs uppercase tracking-widest text-slate-500">
                      Snapshot: {task.snapshot_id.slice(0, 8)}…
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[task.status]}`}>
                    {statusLabels[task.status]}
                  </span>
                  <div className="flex gap-1">
                    {Object.keys(statusLabels).map((status) => (
                      <button
                        key={status}
                        onClick={() => updateTaskStatus(task.id, status as Task['status'])}
                        className="rounded-lg border border-white/10 px-2 py-1 text-[11px] uppercase tracking-wide text-slate-300 transition hover:border-sky-400 hover:text-sky-200"
                      >
                        {statusLabels[status as Task['status']]}
                      </button>
                    ))}
                  </div>
                </div>
              </li>
            ))
          ) : (
            <li className="rounded-xl border border-white/5 bg-slate-950/40 p-6 text-center text-sm text-slate-400">
              No tasks yet. Use the suggestions above or add your own plan.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
