#!/usr/bin/env node
// Generates js/env.js during Vercel build from environment variables (SUPABASE_URL, SUPABASE_ANON_KEY).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

const outPath = path.join(__dirname, "..", "js", "env.js");
const content = `// Auto-generated at build time from Vercel environment variables
window.__ENV__ = {
  SUPABASE_URL: ${JSON.stringify(url)},
  SUPABASE_ANON_KEY: ${JSON.stringify(key)}
};
`;

fs.writeFileSync(outPath, content, "utf8");
console.log("Generated js/env.js (SUPABASE_URL set:", Boolean(url), ")");