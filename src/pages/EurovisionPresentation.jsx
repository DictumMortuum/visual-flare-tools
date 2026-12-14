import { useContext, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Settings2, RefreshCw, Play, Pause, RotateCcw } from 'lucide-react';
import { UserContext } from '@/context';
import { isAdmin } from '@/lib/admin';
import useConfig from '@/hooks/useConfig';
import { getResults, getVoters, setVoteIncluded, updateConfig } from '@/api/eurovisionAdminService';
import { getLatestDraft } from '@/api/fantasyDraftService';
import { houseScores } from '@/lib/fantasyDraft';

const CURRENT_YEAR = new Date().getFullYear();
const STAGES = [['nominations', 'Υποψηφιότητες'], ['voting', 'Ψηφοφορία'], ['results', 'Αποτελέσματα']];
const COLUMNS = [['partyGame', 'Party'], ['midWeight', 'Μεσαία'], ['heavyWeight', 'Βαριά']];
const POLL_MS = 30000;
const pad = n => String(n).padStart(2, '0');
const formatTime = s => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;

function Timer() {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  return <div className="text-center space-y-6">
    <p className="ep-timer" aria-label="Χρόνος που πέρασε">{formatTime(seconds)}</p>
    <div className="flex justify-center gap-2">
      <button className="confession-nav" aria-label={running ? 'Παύση' : 'Συνέχεια'} onClick={() => setRunning(r => !r)}>{running ? <Pause /> : <Play />}</button>
      <button className="confession-nav" aria-label="Μηδενισμός" onClick={() => setSeconds(0)}><RotateCcw /></button>
    </div>
  </div>;
}

export default function EurovisionPresentation() {
  const { state: { user } } = useContext(UserContext);
  const allowed = isAdmin(user?.email);
  const [params, setParams] = useSearchParams();
  const stage = STAGES.some(([k]) => k === params.get('stage')) ? params.get('stage') : 'nominations';
  const year = Number(params.get('year')) || CURRENT_YEAR;
  const setParam = (key, value) => setParams(prev => { const p = new URLSearchParams(prev); p.set(key, value); return p; });
  const [polling, setPolling] = useState(false);
  const [panel, setPanel] = useState(false);
  const queryClient = useQueryClient();
  const live = { enabled: allowed, refetchInterval: polling ? POLL_MS : false };

  const config = useConfig(allowed, 'EUROVISION_SHOW_VOTES_LIST');
  const configs = Array.isArray(config.data) ? config.data : [];
  const showVotes = configs.find(c => c.config === 'EUROVISION_SHOW_VOTES_LIST');
  const highlight = configs.find(c => c.config === 'EUROVISION_HIGHLIGHT');
  const presenter = (highlight?.txt || '').toLowerCase();

  const results = useQuery({ queryKey: ['eurovision', 'results', year], queryFn: () => getResults(year), ...live, enabled: allowed && stage === 'results' });
  const voters = useQuery({ queryKey: ['eurovision', 'voters', year], queryFn: () => getVoters(year), ...live, enabled: allowed && panel });
  const draft = useQuery({ queryKey: ['entries', 'fantasy_draft', 'latest', year], queryFn: () => getLatestDraft(year), ...live, enabled: allowed && stage === 'results' });

  const configMutation = useMutation({
    mutationFn: ({ cfg, changes }) => updateConfig(cfg, changes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['config'] }),
  });
  const includeMutation = useMutation({
    mutationFn: ({ vote, included }) => setVoteIncluded(vote, included),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['eurovision', 'voters', year] }); queryClient.invalidateQueries({ queryKey: ['eurovision', 'results', year] }); },
  });
  const refreshAll = () => ['config', 'eurovision', 'entries'].forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));

  const state = draft.data?.data?.state;
  const houses = useMemo(() => state ? houseScores(state.teams, state.picks, results.data).sort((a, b) => b.score - a.score) : [], [state, results.data]);

  if (!allowed) return <div lang="el" className="confession-stage"><div className="confession-card"><p className="confession-sign">Μόνο για τον διαχειριστή</p></div></div>;

  return (
    <div lang="el" className="confession-stage ep-stage">
      <Link to="/tools/eurovision-nomination" aria-label="Κλείσιμο" className="confession-nav absolute right-6 top-6"><X /></Link>
      <button aria-label="Ρυθμίσεις" aria-expanded={panel} className="confession-nav absolute left-6 top-6" onClick={() => setPanel(p => !p)}><Settings2 /></button>

      {stage !== 'results' ? <div className="space-y-10">
        <h1 className="ep-title">{stage === 'nominations' ? `Υποψηφιότητες ${year}` : `Ψηφοφορία ${year}`}</h1>
        <Timer key={stage} />
      </div> : <div className="w-full max-w-6xl space-y-10 py-16">
        <h1 className="ep-title">Eurovision {year}</h1>
        {results.isPending ? <p className="confession-sign text-center">Φόρτωση…</p> : results.isError ? <p className="confession-sign text-center">Δεν φορτώθηκαν τα αποτελέσματα</p> :
          <div className="grid gap-6 md:grid-cols-3">{COLUMNS.map(([key, title]) => {
            const games = [...(results.data?.[key] || [])].sort((a, b) => b.votes - a.votes);
            return <section key={key} className="confession-card ep-column">
              <h2 className="confession-sign">{title}</h2>
              <ol className="space-y-2 w-full">{games.map((g, i) => {
                const mine = presenter && (g.email || []).some(e => e.toLowerCase() === presenter);
                return <li key={g.boardgame_id} className={`ep-row ${mine ? 'ep-highlight' : ''}`}>
                  <span className="w-5 text-right opacity-60">{i + 1}</span>
                  {g.flag && <img src={g.flag} alt="" className="w-8 h-8 rounded object-cover" />}
                  <span className="flex-1 min-w-0 truncate">{g.name}</span>
                  <span className="font-bold tabular-nums">{g.votes}</span>
                </li>;
              })}</ol>
              {games.length === 0 && <p className="text-sm opacity-60">Χωρίς ψήφους ακόμη</p>}
            </section>;
          })}</div>}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {houses.map(h => <div key={h.id} className={`house-card house-${h.house} rounded-lg border p-5 text-center`}>
            <p className="font-serif text-xl break-words">{h.name}</p>
            <p className="ep-score tabular-nums">{h.score}</p>
          </div>)}
          {!draft.isPending && !state && <p className="confession-sign sm:col-span-2 lg:col-span-4 text-center">Δεν υπάρχει αποθηκευμένο fantasy draft για το {year}</p>}
        </section>
      </div>}

      {panel && <aside className="ep-panel" aria-label="Ρυθμίσεις παρουσίασης">
        <div className="flex gap-1">{STAGES.map(([k, t]) => <button key={k} aria-pressed={stage === k} className={`ep-chip ${stage === k ? 'ep-chip-on' : ''}`} onClick={() => setParam('stage', k)}>{t}</button>)}</div>
        <label className="ep-line">Έτος<input type="number" className="ep-input w-20" value={year} onChange={e => setParam('year', e.target.value)} /></label>
        <label className="ep-line"><input type="checkbox" checked={!!showVotes?.value} disabled={!showVotes || configMutation.isPending} onChange={e => configMutation.mutate({ cfg: showVotes, changes: { value: e.target.checked } })} />Ανοιχτή ψηφοφορία</label>
        <label className="ep-line"><input type="checkbox" checked={polling} onChange={e => setPolling(e.target.checked)} />Αυτόματη ανανέωση (30″)</label>
        <button className="ep-chip" onClick={refreshAll}><RefreshCw className="h-4 w-4 inline mr-1" />Ανανέωση τώρα</button>
        {configMutation.isError && <p className="text-sm text-red-700">Η ρύθμιση δεν αποθηκεύτηκε</p>}
        <div className="space-y-1 max-h-72 overflow-y-auto">
          <p className="text-xs uppercase tracking-widest opacity-60">Ψηφοφόροι · παρουσιαστής · καταμέτρηση</p>
          {voters.isPending && <p className="text-sm">Φόρτωση…</p>}
          {voters.isError && <p className="text-sm">Δεν φορτώθηκαν</p>}
          {voters.data?.length === 0 && <p className="text-sm">Δεν υπάρχουν ψήφοι για το {year}</p>}
          {voters.data?.map(v => <div key={v.id} className="ep-line justify-between">
            <button className={`text-left truncate flex-1 ${v.email.toLowerCase() === presenter ? 'font-bold underline' : ''}`} title="Ορισμός ως παρουσιαστής" disabled={!highlight} onClick={() => configMutation.mutate({ cfg: highlight, changes: { txt: v.email, value: true } })}>{v.email}</button>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={!!v.included} disabled={includeMutation.isPending} onChange={e => includeMutation.mutate({ vote: v, included: e.target.checked })} />μετράει</label>
          </div>)}
        </div>
      </aside>}
    </div>
  );
}
