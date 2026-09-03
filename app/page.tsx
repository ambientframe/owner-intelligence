"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { EvidenceIndexEntry, OperatorSnapshot, RankedAction } from "@/lib/domain/types";

async function post(op: Record<string, unknown>) {
  const res = await fetch("/api/command", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(op),
  });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as OperatorSnapshot;
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(d);
}

function roman(n: number) {
  return ["I", "II", "III", "IV", "V", "VI"][n] ?? String(n + 1);
}

function EvidenceDrawer({ ids, index }: { ids: string[]; index: EvidenceIndexEntry[] }) {
  const records = ids
    .map((id) => index.find((r) => r.id === id))
    .filter((r): r is EvidenceIndexEntry => Boolean(r));
  if (!records.length) return null;
  return (
    <details className="drawer">
      <summary>Show evidence ({records.length})</summary>
      {records.map((r) => (
        <div className="record" key={r.id}>
          <div>
            <span className="id">{r.id}</span>{" "}
            <span className={r.stale ? "badge warn" : "badge ok"}>{r.stale ? "stale" : "fresh"}</span>
            <span className="badge">{r.kind}</span>
          </div>
          <strong>{r.title}</strong>
          <p>{r.summary}</p>
          <dl>
            <dt>Recorded</dt>
            <dd>{formatWhen(r.recordedAt)}</dd>
            <dt>Age (hours)</dt>
            <dd>{r.ageHours}</dd>
            {Object.entries(r.facts).map(([k, v]) => (
              <span key={k} style={{ display: "contents" }}>
                <dt>{k}</dt>
                <dd>{String(v)}</dd>
              </span>
            ))}
          </dl>
        </div>
      ))}
    </details>
  );
}

function ActionBlock({ action, n, index }: { action: RankedAction; n: number; index: EvidenceIndexEntry[] }) {
  return (
    <article className="item">
      <div className="rank">
        {roman(n)}. {action.impact} impact
        {action.requiresHuman ? " · human required" : ""}
      </div>
      <h3>{action.title}</h3>
      <p>{action.rationale}</p>
      {action.blockedReason ? <p className="lede">{action.blockedReason}</p> : null}
      <EvidenceDrawer ids={action.evidenceIds} index={index} />
    </article>
  );
}

export default function Page() {
  const [snap, setSnap] = useState<OperatorSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/state");
    setSnap(await res.json());
  }, []);

  useEffect(() => {
    refresh().catch((e) => setError(String(e)));
  }, [refresh]);

  async function run(op: Record<string, unknown>) {
    setError(null);
    try {
      setSnap(await post(op));
    } catch (e) {
      setError(String(e));
    }
  }

  const brief = snap?.brief ?? null;
  const top = brief?.rankedActions[0] ?? null;
  const next = brief?.rankedActions[1] ?? null;
  const human = brief?.humanJudgmentFlags[0] ?? null;
  const acked = useMemo(() => new Set(snap?.acknowledgments.map((a) => a.flagId) ?? []), [snap]);

  const noiseTitles = (snap?.evidenceIndex ?? [])
    .filter((r) => brief?.unusedNoiseRecordIds.includes(r.id))
    .map((r) => r.title);

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <div className="clinic">Lakeside Veterinary · specialty referral</div>
          <h1>Owner Intelligence</h1>
          <p className="lede">
            A morning brief for the owner-operator. It recommends and explains. It does not move money,
            change the board, or message clients.
          </p>
        </div>
        <div>
          <div className="date-line">{snap ? formatWhen(snap.now) : "—"}</div>
          <div className="date-line">Provider: {snap?.providerMode ?? "fixture"}</div>
          <div className="actions" style={{ marginTop: 10 }}>
            <button onClick={() => run({ op: "seed" })}>Load canonical morning</button>
            <button className="secondary" onClick={() => run({ op: "reset" })}>
              Reset
            </button>
          </div>
        </div>
      </header>

      {error ? <p className="error">{error}</p> : null}

      {!brief ? (
        <div className="empty">
          {snap?.briefError && snap.briefError !== "no_brief" ? (
            <p className="error">
              Brief failed validation and is not shown as authoritative. {snap.briefError}
            </p>
          ) : (
            <p>No brief yet. Load the canonical morning.</p>
          )}
        </div>
      ) : (
        <>
          <h2 className="headline">{brief.whatChanged.headline}</h2>

          <div className="rails">
            <section>
              <h3>What happened</h3>
              <p>{brief.whatChanged.bullets[0]?.text}</p>
            </section>
            <section>
              <h3>Why</h3>
              <p>{brief.whyItMatters[0]?.text}</p>
            </section>
            <section>
              <h3>Now</h3>
              <p>{top ? top.title : "No ranked action."}</p>
            </section>
            <section>
              <h3>Needs a human</h3>
              <p>{human ? human.question : "Nothing flagged."}</p>
            </section>
            <section>
              <h3>Next</h3>
              <p>{next ? next.title : "No further ranked action."}</p>
            </section>
          </div>

          <div className="edition">
            <div className="kicker">What changed</div>
            <h2>The operating picture</h2>
            {brief.whatChanged.bullets.map((b) => (
              <article className="item" key={b.text}>
                <p>{b.text}</p>
                <EvidenceDrawer ids={b.evidenceIds} index={snap!.evidenceIndex} />
              </article>
            ))}

            <div className="kicker" style={{ marginTop: 18 }}>
              Why it matters
            </div>
            {brief.whyItMatters.map((b) => (
              <article className="item" key={b.text}>
                <p>{b.text}</p>
                <EvidenceDrawer ids={b.evidenceIds} index={snap!.evidenceIndex} />
              </article>
            ))}

            <div className="kicker" style={{ marginTop: 18 }}>
              Ranked actions
            </div>
            {brief.rankedActions.map((action, i) => (
              <ActionBlock key={action.id} action={action} n={i} index={snap!.evidenceIndex} />
            ))}

            <div className="kicker" style={{ marginTop: 18 }}>
              Needs a human — stale, conflict, or insufficient
            </div>
            {brief.humanJudgmentFlags.map((flag) => (
              <div className={`flag ${flag.conflictOrStale} ${acked.has(flag.id) ? "acked" : ""}`} key={flag.id}>
                <div className="plain">
                  {flag.conflictOrStale === "conflict"
                    ? "Conflicting records"
                    : flag.conflictOrStale === "stale"
                      ? "Older than the freshness window"
                      : "Not enough to decide"}
                </div>
                <p>{flag.question}</p>
                <EvidenceDrawer ids={flag.evidenceIds} index={snap!.evidenceIndex} />
                {acked.has(flag.id) ? (
                  <p className="lede">Acknowledged by the owner. No automatic change was made.</p>
                ) : (
                  <div className="actions">
                    <button
                      onClick={() =>
                        run({
                          op: "acknowledge",
                          flagId: flag.id,
                          note: "Owner saw this flag and will decide off the records.",
                        })
                      }
                    >
                      Acknowledge
                    </button>
                  </div>
                )}
              </div>
            ))}

            <div className="actions" style={{ margin: "16px 0" }}>
              <button className="secondary" onClick={() => run({ op: "regenerate" })}>
                Regenerate brief
              </button>
              <button className="secondary" onClick={() => run({ op: "markStale", recordId: "census_icu_current" })}>
                Mark ICU census stale
              </button>
              <button className="secondary" onClick={() => run({ op: "injectConflict", recordId: "cap_or_wed" })}>
                Inject OR conflict
              </button>
            </div>

            <p className="held">
              Held out of ranking: {noiseTitles.length ? noiseTitles.join(" · ") : "no unused noise records."} Marketing
              newsletters and vendor pitches do not outrank a capacity crunch or a high-value no-show pattern.
            </p>
          </div>
        </>
      )}
    </main>
  );
}
