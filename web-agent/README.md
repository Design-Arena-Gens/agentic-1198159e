## Agentic Browser Assistant

A Tailwind-powered Next.js application that fetches live web pages, distills their structure, highlights actionable elements, and manages a Supabase-backed task board aligned with the user’s goals.

### Requirements

- Node.js 18+
- Supabase project with public and service-role keys

### Environment Variables

Create a `.env.local` file in the project root:

```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### Database Schema

Run the following SQL inside your Supabase project:

```sql
create table if not exists page_snapshots (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  goal text,
  title text,
  summary text,
  excerpt text,
  headings jsonb,
  actions jsonb,
  links jsonb,
  created_at timestamptz default now()
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid references page_snapshots(id) on delete set null,
  title text not null,
  notes text,
  status text check (status in ('pending', 'in_progress', 'done')) default 'pending',
  created_at timestamptz default now(),
  completed_at timestamptz
);

alter table page_snapshots enable row level security;
alter table tasks enable row level security;

create policy "Public read page snapshots" on page_snapshots for select to public using (true);
create policy "Service writes page snapshots" on page_snapshots for insert to service_role with check (true);

create policy "Public read tasks" on tasks for select to public using (true);
create policy "Service manage tasks" on tasks for all to service_role using (true);
```

### Local Development

```bash
npm install
npm run dev
```

Navigate to [http://localhost:3000](http://localhost:3000) and start analyzing pages.

### Production Build

```bash
npm run build
npm start
```

### Deployment

Set the same environment variables on Vercel and deploy with:

```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-1198159e
```
