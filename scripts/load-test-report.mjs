// Turns one run of scripts/load-test-all.sh into a single readable Markdown report: CPU and memory per container and
// for the whole host per phase, the bots' response times and errors, and a conclusion about whether the VPS holds.
//
//   node scripts/load-test-report.mjs --dir <run folder> --out docs/load-test/<date>.md
//
// The run folder holds docker-stats.csv, host.csv, phases.csv, nw.json and cp.json (any of them may be missing).

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dir = arg("--dir");
const outPath = arg("--out");
if (!dir || !outPath) {
  process.stderr.write("Usage: node scripts/load-test-report.mjs --dir <run folder> --out <file.md>\n");
  process.exit(1);
}

const read = (name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name), "utf8") : "");
const json = (name) => {
  const text = read(name);
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
};
const rows = (name) =>
  read(name)
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => line.split(","));

// "1.5GiB" / "512MiB" / "800kB" → MiB
const toMiB = (text) => {
  const m = /([\d.]+)\s*([KMG]i?B|kB|B)/i.exec(text ?? "");
  if (!m) return 0;
  const value = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit.startsWith("g")) return value * 1024;
  if (unit.startsWith("m")) return value;
  if (unit.startsWith("k")) return value / 1024;
  return value / 1024 / 1024;
};

const meta = json("meta.json") ?? {};
const cores = Number(meta.cores) || 2;
const memTotalMiB = Number(meta.memTotalMiB) || 7900;

// docker-stats.csv: epoch,name,cpu%,memUsage,mem%
// Container names are replaced by their role, so the public report shows no internal names.
const ROLES = [
  [/^nplc-web/, "web (production)"],
  [/^nplc-contest/, "web CP (test)"],
  [/^nplc-test-full/, "web Rally (test)"],
  [/^test-supabase-(?:db|postgres)/, "database (test)"],
  [/^test-supabase-auth/, "auth (test)"],
  [/^test-supabase-realtime|^realtime.*test/, "realtime (test)"],
  [/^test-supabase-(?:rest|postgrest)/, "api (test)"],
  [/^test-supabase-(?:envoy|kong)/, "gateway (test)"],
  [/^test-supabase-/, "supabase other (test)"],
  [/^supabase-db/, "database (production)"],
  [/^supabase-auth/, "auth (production)"],
  [/^realtime|^supabase-realtime/, "realtime (production)"],
  [/^supabase-(?:rest|postgrest)/, "api (production)"],
  [/^supabase-(?:envoy|kong)/, "gateway (production)"],
  [/^supabase-/, "supabase other (production)"],
  [/^judge0-(?:worker|workers)/, "judge worker"],
  [/^judge0-server/, "judge server"],
  [/^judge0-/, "judge other"],
];
const others = new Map();
const role = (name) => {
  for (const [pattern, label] of ROLES) if (pattern.test(name)) return label;
  if (!others.has(name)) others.set(name, `other container ${others.size + 1}`);
  return others.get(name);
};
const stats = rows("docker-stats.csv").map(([t, name, cpu, mem]) => ({ t: Number(t), name: role(name), cpu: Number(String(cpu).replace("%", "")) || 0, mem: toMiB(String(mem).split("/")[0]) }));
// host.csv: epoch,load1,cpuBusy%,memUsedMiB,memTotalMiB
const host = rows("host.csv").map(([t, load1, busy, used, total, bots, iowait, steal]) => ({
  t: Number(t), load1: Number(load1), busy: Number(busy), used: Number(used), total: Number(total),
  bots: Number(bots) || 0, iowait: Number(iowait) || 0, steal: Number(steal) || 0,
}));
// phases.csv: name,startEpoch,endEpoch
const phases = rows("phases.csv").map(([name, start, end]) => ({ name, start: Number(start), end: Number(end) || Infinity }));
// Bots run on another machine (--monitor-only): take each phase from the bots' own start and end times.
if (!phases.length) {
  const epoch = (iso) => Math.round(Date.parse(iso) / 1000);
  for (const [file, name] of [["cp.json", "Competitive Programming"], ["nw.json", "Rally / Nusantara War"]]) {
    const run = json(file);
    if (run?.startedAt && run?.finishedAt) phases.push({ name, start: epoch(run.startedAt), end: epoch(run.finishedAt) });
  }
  phases.sort((a, b) => a.start - b.start);
  if (phases.length && host.length) {
    phases.unshift({ name: "before the bots (baseline)", start: host[0].t, end: phases[0].start - 1 });
    phases.push({ name: "after the bots", start: phases.at(-1).end + 1, end: host.at(-1).t });
  }
}
if (!phases.length && host.length) phases.push({ name: "whole run", start: host[0].t, end: host.at(-1).t });

const round = (n, d = 0) => (Number.isFinite(n) ? Number(n.toFixed(d)) : 0);
const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const max = (list) => (list.length ? Math.max(...list) : 0);

const lines = [];
const push = (...l) => lines.push(...l);
const verdicts = [];

push(`# Load test VPS NPLC, ${meta.date ?? new Date().toISOString().slice(0, 10)}`, "");
// The repository is public: no IP address, host name, path or credential goes into the report.
push(
  `- **Server:** ${cores} vCPU, ${round(memTotalMiB / 1024, 1)} GiB RAM`,
  "- **Target:** the test containers and the test database on the same server, never production",
  `- **Bots:** Rally / Nusantara War ${meta.rallyBots ?? "?"} phones (${meta.rallyTeams ?? "?"} teams × ${meta.phones ?? "?"}), ${meta.stations ?? "?"} booths; CP ${meta.cpBots ?? "?"} teams in stages ${meta.cpStages ?? "?"}`,
  `- **Sampling:** every ${meta.interval ?? 2} s with \`docker stats\` and \`/proc\`. Container CPU is per core, so ${cores * 100}% = every core busy.`,
  "",
);

// ----- Host per phase -----
push(
  "## Server (host) per phase",
  "",
  meta.botsElsewhere
    ? "CPU is the whole server (100% = every core busy). The bots ran on another machine, so all of it is the sites, databases and judge."
    : "CPU is the whole server (100% = every core busy). The bots run on the same server, so their own share is listed separately; the sites and databases had the rest.",
  "",
  "iowait = CPU waiting for the disk; steal = CPU taken by other virtual machines on the same physical server. Either one high means the slowness is not our containers.",
  "",
  "| Phase | Duration | CPU avg | CPU peak | Bots' CPU avg | iowait avg | steal avg | Load avg peak | RAM peak | RAM peak % |",
  "|---|---|---|---|---|---|---|---|---|---|",
);
const phaseSummary = [];
for (const phase of phases) {
  const h = host.filter((s) => s.t >= phase.start && s.t <= phase.end);
  if (!h.length) continue;
  const cpuPeak = max(h.map((s) => s.busy));
  const ramPeak = max(h.map((s) => s.used));
  const loadPeak = max(h.map((s) => s.load1));
  // Bots' %CPU is summed over cores (200% = 2 cores); as a share of the whole server it is divided by the core count.
  const botsAvg = avg(h.map((s) => s.bots)) / cores;
  const cpuAvg = avg(h.map((s) => s.busy));
  phaseSummary.push({ phase, cpuPeak, cpuAvg, cpuAvgWithoutBots: Math.max(0, cpuAvg - botsAvg), ramPeak, loadPeak });
  const seconds = Number.isFinite(phase.end) ? round(phase.end - phase.start) : "?";
  push(`| ${phase.name} | ${seconds} s | ${round(cpuAvg)}% | ${round(cpuPeak)}% | ${round(botsAvg)}% | ${round(avg(h.map((s) => s.iowait)))}% | ${round(avg(h.map((s) => s.steal)))}% | ${round(loadPeak, 2)} | ${round(ramPeak)} MiB | ${round((ramPeak / memTotalMiB) * 100)}% |`);
}
push("");

// ----- Containers per phase -----
push("## Container per phase (top 8 by CPU)", "");
const bottlenecks = {};
for (const phase of phases) {
  const s = stats.filter((x) => x.t >= phase.start && x.t <= phase.end);
  if (!s.length) continue;
  const byName = {};
  for (const x of s) (byName[x.name] ??= []).push(x);
  const table = Object.entries(byName)
    .map(([name, list]) => ({ name, cpuAvg: avg(list.map((x) => x.cpu)), cpuPeak: max(list.map((x) => x.cpu)), memPeak: max(list.map((x) => x.mem)) }))
    .sort((a, b) => b.cpuAvg - a.cpuAvg);
  bottlenecks[phase.name] = table[0];
  push(`### ${phase.name}`, "", "| Container | CPU avg | CPU peak | Memory peak |", "|---|---|---|---|");
  for (const c of table.slice(0, 8)) push(`| \`${c.name}\` | ${round(c.cpuAvg)}% | ${round(c.cpuPeak)}% | ${round(c.memPeak)} MiB |`);
  push("");
}

// ----- Rally / Nusantara War results -----
const nw = json("nw.json");
push("## Rally / Nusantara War (bots)", "");
if (nw?.result) {
  push("| What | Count | p50 | p95 | Max |", "|---|---|---|---|---|");
  for (const [kind, r] of Object.entries(nw.result)) push(`| ${kind} | ${r.count} | ${r.p50} ms | ${r.p95} ms | ${r.max} ms |`);
  const phones = (nw.teamCount ?? 0) * (nw.phonesPerTeam ?? 0);
  push("", `The event reached **${nw.heard ?? 0} of ${phones}** phones.`);
  const errs = Object.entries(nw.errors ?? {});
  push(errs.length ? `\nErrors:\n${errs.map(([text, n]) => `- ${n}× ${text}`).join("\n")}` : "\nNo errors.", "");
  // Page loads participants wait for: first open, refresh after an event, and the Rally leaderboard.
  for (const [kind, label] of [["phone first load", "Opening the team page"], ["phone refresh", "Phone refreshes"], ["rally leaderboard", "The Rally leaderboard"]]) {
    const r = nw.result[kind];
    if (r && r.p95 > 3000) verdicts.push(`⚠ ${label} is slow under load (p50 ${round(r.p50 / 1000, 1)} s, p95 ${round(r.p95 / 1000, 1)} s).`);
  }
  const ioPeak = max(host.map((s) => s.iowait));
  const stealAvg = avg(host.map((s) => s.steal));
  if (stealAvg >= 10) verdicts.push(`⚠ Steal averaged ${round(stealAvg)}%: other virtual machines on the provider's server took CPU from this VPS.`);
  if (ioPeak >= 30) verdicts.push(`⚠ iowait peaked at ${round(ioPeak)}%: the disk was a bottleneck at times.`);
  if ((nw.heard ?? 0) < phones) verdicts.push(`❌ Only ${nw.heard} of ${phones} phones heard the event: Realtime dropped connections.`);
  if (errs.length) verdicts.push(`❌ Rally/NW had ${errs.reduce((a, [, n]) => a + n, 0)} errors (see table).`);
} else push("No result (the Rally/NW stage did not run or failed; see the console log).", "");

// ----- CP results -----
const cp = json("cp.json");
push("## Competitive Programming (bots)", "");
if (cp?.stages?.length) {
  push("| Stage | Teams | Requests | Judged | Refused / failed | p50 verdict | p95 verdict | Max | Stage time |", "|---|---|---|---|---|---|---|---|---|");
  for (const [i, st] of cp.stages.entries()) {
    const judged = Object.entries(st.outcomes).filter(([k]) => k.startsWith("judged")).reduce((a, [, n]) => a + n, 0);
    push(`| ${i + 1} | ${st.teams} | ${st.requests} | ${judged} | ${st.requests - judged} | ${st.judgedMs?.p50 ?? "-"} ms | ${st.judgedMs?.p95 ?? "-"} ms | ${st.judgedMs?.max ?? "-"} ms | ${round(st.wallMs / 1000, 1)} s |`);
  }
  push("");
  for (const [i, st] of cp.stages.entries()) push(`- Stage ${i + 1} outcomes: ${Object.entries(st.outcomes).map(([k, n]) => `${k} ×${n}`).join(", ")}`);
  push("");
  const last = cp.stages.at(-1);
  const failed = Object.entries(last.outcomes).filter(([k]) => k.startsWith("network") || k.startsWith("http 5")).reduce((a, [, n]) => a + n, 0);
  if (failed) verdicts.push(`❌ CP: ${failed} submissions in the last stage failed at the network/HTTP level.`);
  if ((last.judgedMs?.p95 ?? 0) > 120_000) verdicts.push(`⚠ CP: p95 time to a verdict is ${round(last.judgedMs.p95 / 1000)} s with ${last.teams} teams. The queue holds, but teams wait long; Judge0 (2 workers) is the limit.`);
} else push("No result (the CP stage did not run or failed; see the console log).", "");

// ----- Conclusion -----
push("## Kesimpulan", "");
const worst = phaseSummary.reduce((a, b) => (b.cpuPeak > (a?.cpuPeak ?? -1) ? b : a), null);
if (worst) {
  const sustained = phaseSummary.reduce((a, b) => (b.cpuAvg > (a?.cpuAvg ?? -1) ? b : a), null);
  if (sustained.cpuAvg >= 85) verdicts.unshift(`❌ CPU is saturated: average ${round(sustained.cpuAvg)}% during "${sustained.phase.name}". 2 vCPU is not enough for this load without changes.`);
  else if (worst.cpuPeak >= 95) verdicts.unshift(`⚠ CPU hits ${round(worst.cpuPeak)}% in short peaks ("${worst.phase.name}") but averages ${round(sustained.cpuAvg)}%. It holds, with little headroom.`);
  else verdicts.unshift(`✅ CPU holds: peak ${round(worst.cpuPeak)}%, highest average ${round(sustained.cpuAvg)}% ("${sustained.phase.name}").`);
  if (!meta.botsElsewhere) verdicts.push(`Without the bots' own CPU, the highest phase average is about ${round(sustained.cpuAvgWithoutBots)}%. On contest day the bots are real phones, so this is closer to the real load.`);
  const ramWorst = max(phaseSummary.map((p) => p.ramPeak));
  verdicts.push(ramWorst / memTotalMiB >= 0.9 ? `❌ RAM nearly full: ${round(ramWorst)} MiB of ${round(memTotalMiB)} MiB.` : `✅ RAM holds: peak ${round(ramWorst)} MiB of ${round(memTotalMiB)} MiB (${round((ramWorst / memTotalMiB) * 100)}%).`);
}
for (const [name, c] of Object.entries(bottlenecks)) if (c) verdicts.push(`Busiest container in "${name}": \`${c.name}\` (avg ${round(c.cpuAvg)}%, peak ${round(c.cpuPeak)}% of ${cores * 100}%).`);
push(...(verdicts.length ? verdicts.map((v) => `- ${v}`) : ["- Not enough data to conclude."]), "");
push("Raw data (CSV/JSON) stays in the run folder on the server and is not committed.", "");

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${lines.join("\n")}\n`);
process.stdout.write(`Report written to ${outPath}\n`);
