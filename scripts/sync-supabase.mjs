// Copies content/topics.json into Supabase. Needs SUPABASE_SECRET_KEY (a GitHub Actions secret).
// Rows for topics removed from the file are not deleted.
import fs from "node:fs";

const URL_BASE = "https://ejqgeemsqrkwrimmpzdh.supabase.co/rest/v1";
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!KEY) {
  console.log("::warning::SUPABASE_SECRET_KEY is not set, so Supabase was not updated.");
  process.exit(0);
}

const d = JSON.parse(fs.readFileSync(new URL("../content/topics.json", import.meta.url), "utf8"));

async function upsert(table, rows) {
  const headers = { apikey: KEY, "content-type": "application/json", prefer: "resolution=merge-duplicates" };
  if (!KEY.startsWith("sb_")) headers.authorization = `Bearer ${KEY}`; // legacy service_role key
  const res = await fetch(`${URL_BASE}/${table}?on_conflict=id`, { method: "POST", headers, body: JSON.stringify(rows) });
  if (!res.ok) throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
  console.log(`${table}: ${rows.length} rows copied`);
}

await upsert("categories", d.categories.map((c, position) => ({ id: c.id, position, data: c })));
await upsert("topics", d.categories.flatMap(c => c.topics).map((id, position) => ({ id, position, data: d.topics[id] })));
