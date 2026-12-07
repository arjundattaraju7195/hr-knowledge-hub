// Builds supabase/setup.sql (tables, read-only access, current content) from content/topics.json.
// Run: node scripts/make-sql.mjs   Safe to run the resulting SQL more than once.
import fs from "node:fs";

const d = JSON.parse(fs.readFileSync(new URL("../content/topics.json", import.meta.url), "utf8"));

const text = s => {
  if (s.includes("$j$")) throw new Error("content contains the quoting tag $j$");
  return `$j$${s}$j$`;
};
const json = v => `${text(JSON.stringify(v))}::jsonb`;
const topicIds = d.categories.flatMap(c => c.topics);

const table = name => `create table if not exists public.${name} (
  id text primary key,
  position int not null,
  data jsonb not null
);
alter table public.${name} enable row level security;
drop policy if exists "public read" on public.${name};
create policy "public read" on public.${name} for select to anon, authenticated using (true);
revoke all on public.${name} from anon, authenticated;
grant select on public.${name} to anon, authenticated;
grant all on public.${name} to service_role;
`;

const upsert = (name, rows) => `insert into public.${name} (id, position, data) values
${rows.join(",\n")}
on conflict (id) do update set position = excluded.position, data = excluded.data;
`;

const sql = [
  "begin;",
  table("categories"),
  table("topics"),
  upsert("categories", d.categories.map((c, i) => `(${text(c.id)}, ${i}, ${json(c)})`)),
  upsert("topics", topicIds.map((id, i) => `(${text(id)}, ${i}, ${json(d.topics[id])})`)),
  "commit;",
  "select (select count(*) from public.categories) as categories, (select count(*) from public.topics) as topics;",
  ""
].join("\n");

fs.mkdirSync(new URL("../supabase/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../supabase/setup.sql", import.meta.url), sql);
console.log(`supabase/setup.sql written: ${d.categories.length} category, ${topicIds.length} topics`);
