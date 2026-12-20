import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Settings2, RefreshCw, Play, Pause, RotateCcw, Shuffle, Trophy, Users, Clock, ExternalLink, ChevronLeft, ChevronRight, ListOrdered } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import FantasyDraft from '@/pages/FantasyDraft.jsx';
import { UserContext } from '@/context';
import { isAdmin } from '@/lib/admin';
import useConfig from '@/hooks/useConfig';
import { getResults, getVoters, setVoteIncluded, updateConfig, getArchivedResults, freezeResults } from '@/api/eurovisionAdminService';
import { getLatestDraft } from '@/api/fantasyDraftService';
import { getNominations } from '@/api/eurovisionService';
import { houseScores } from '@/lib/fantasyDraft';

const CURRENT_YEAR = new Date().getFullYear();
const STAGES = [['nominations', 'Υποψηφιότητες'], ['voting', 'Ψηφοφορία'], ['draft', 'Fantasy Draft'], ['results', 'Αποτελέσματα']];
const COLUMNS = [['partyGame', 'Party'], ['midWeight', 'Μεσαία'], ['heavyWeight', 'Βαριά']];
const POLL_MS = 30000;
const POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
const gameName = g => g?.boardgame?.name || g?.name || `BGG #${g?.boardgame_id}`;
const API = import.meta.env.VITE_API_ENDPOINT;
const prettyName = email => (email || '').split('@')[0].split(/[._\-+]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
const findMeta = (node, id) => {
  if (!node || typeof node !== 'object') return null;
  if (!Array.isArray(node) && Number(node.id) === Number(id) && 'mechanics' in node) return node;
  for (const v of Object.values(node)) { const f = findMeta(v, id); if (f) return f; }
  return null;
};

function GameModal({ game, onClose }) {
  const id = game.boardgame_id;
  const basic = useQuery({ queryKey: ['boardgame', id], queryFn: async () => (await fetch(`${API}/rest/boardgames/${id}`)).json() });
  const pool = useQuery({ queryKey: ['community_stats', CURRENT_YEAR], queryFn: async () => (await fetch(`${API}/rest/community_stats?year=${CURRENT_YEAR}`)).json(), staleTime: 600000 });
  const meta = useMemo(() => findMeta(pool.data, id), [pool.data, id]);
  const b = basic.data || {};
  const minP = meta?.min_players ?? b.minplayers, maxP = meta?.max_players ?? b.maxplayers;
  const img = meta?.preview || b.square200 || game.flag;
  const fact = (Icon, label, value) => value ? <div className="flex items-center gap-2"><Icon className="h-5 w-5 opacity-70" /><span className="opacity-70">{label}</span><span className="font-semibold">{value}</span></div> : null;
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={gameName(game)} onClick={onClose}>
    <div className="confession-card relative !w-full max-w-3xl !min-h-0 max-h-[90vh] overflow-y-auto !items-stretch text-left gap-5" onClick={e => e.stopPropagation()}>
      <button aria-label="Κλείσιμο παιχνιδιού" className="confession-nav absolute right-4 top-4" onClick={onClose}><X /></button>
      <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
        {img && <img src={img} alt={gameName(game)} className="w-40 h-40 rounded-xl object-cover shadow-lg" />}
        <div className="space-y-2 min-w-0">
          <h2 className="font-serif text-3xl font-semibold break-words">{b.name || gameName(game)}{(b.year || meta?.year) && <span className="opacity-60 font-normal"> ({b.year || meta?.year})</span>}</h2>
          <div className="space-y-1 text-base">
            {fact(Users, 'Παίκτες', minP && (minP === maxP ? `${minP}` : `${minP}–${maxP}`))}
            {fact(Clock, 'Διάρκεια', meta?.min_play_time && (meta.min_play_time === meta.max_play_time ? `${meta.min_play_time}′` : `${meta.min_play_time}–${meta.max_play_time}′`))}
            {fact(Trophy, 'BGG rank', b.rank && `#${b.rank}`)}
            {fact(Trophy, 'Βαθμολογία', meta?.bgg_rating && Number(meta.bgg_rating).toFixed(1))}
            {fact(Trophy, 'Βάρος', meta?.bgg_weight && `${Number(meta.bgg_weight).toFixed(1)} / 5`)}
            {(b.cooperative || meta?.cooperative) && <p className="font-semibold">Συνεργατικό</p>}
            {(b.solitaire || meta?.solitaire) && <p className="font-semibold">Παίζεται και solo</p>}
          </div>
        </div>
      </div>
      {meta?.mechanics?.length > 0 && <section className="space-y-2"><h3 className="confession-sign">Μηχανισμοί</h3><div className="flex flex-wrap gap-2">{meta.mechanics.map(m => <span key={m} className="ep-chip">{m}</span>)}</div></section>}
      {meta?.categories?.length > 0 && <section className="space-y-2"><h3 className="confession-sign">Κατηγορίες</h3><div className="flex flex-wrap gap-2">{meta.categories.map(m => <span key={m} className="ep-chip">{m}</span>)}</div></section>}
      {!meta && !pool.isPending && <p className="text-sm opacity-60">Δεν υπάρχουν ακόμη μηχανισμοί για αυτό το παιχνίδι.</p>}
      <a href={`https://boardgamegeek.com/boardgame/${id}`} target="_blank" rel="noreferrer" className="ep-chip self-start inline-flex items-center gap-1">BoardGameGeek <ExternalLink className="h-4 w-4" /></a>
    </div>
  </div>;
}

// Round cover with the category above the title for the presenter's nominations.
function Medal({ name, img, label }) {
  return <figure className="flex flex-col items-center gap-3 w-44">
    <div className="relative">
      {img ? <img src={img} alt={name} className="w-32 h-32 rounded-full object-cover ring-4 ring-[hsl(var(--card-gold))] shadow-lg" /> : <div className="w-32 h-32 rounded-full bg-muted ring-4 ring-[hsl(var(--card-gold))]" />}
    </div>
    <span className="text-xs font-semibold uppercase tracking-widest opacity-60">{label}</span>
    <figcaption className="font-serif text-lg leading-tight text-center break-words">{name}</figcaption>
  </figure>;
}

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
  const [spotlight, setSpotlight] = useState(null);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [picking, setPicking] = useState(false);
  const [openGame, setOpenGame] = useState(null);
  const [deltas, setDeltas] = useState({});
  const [counting, setCounting] = useState(false);
  const deltaTimer = useRef();
  const queryClient = useQueryClient();
  const live = { enabled: allowed, refetchInterval: polling ? POLL_MS : false };

  const config = useConfig(allowed, 'EUROVISION_SHOW_VOTES_LIST');
  const configs = Array.isArray(config.data) ? config.data : [];
  const showVotes = configs.find(c => c.config === 'EUROVISION_SHOW_VOTES_LIST');
  const participationOpen = configs.find(c => c.config === 'EUROVISION_PARTICIPATION_OPEN');
  const highlight = configs.find(c => c.config === 'EUROVISION_HIGHLIGHT');
  // Highlighting follows the presenter chosen on this page, never a value left over in the saved settings.
  const presenter = (spotlight?.email || '').toLowerCase();
  const stageIndex = STAGES.findIndex(([k]) => k === stage);

  const results = useQuery({ queryKey: ['eurovision', 'results', year], queryFn: () => getResults(year), ...live, enabled: allowed && stage === 'results' });
  const voters = useQuery({ queryKey: ['eurovision', 'voters', year], queryFn: () => getVoters(year), ...live, enabled: allowed && panel && stage === 'results' });
  const nominations = useQuery({ queryKey: ['nominations', year], queryFn: () => getNominations(year), ...live, enabled: allowed && (stage === 'nominations' || panel) });
  const participants = useMemo(() => [...new Set((nominations.data || []).map(n => n.email).filter(Boolean))].map(email => ({ email })), [nominations.data]);
  const draft = useQuery({ queryKey: ['entries', 'fantasy_draft', 'latest', year], queryFn: () => getLatestDraft(year), ...live, enabled: allowed && stage === 'results' });
  const archive = useQuery({ queryKey: ['entries', 'eurovision_results'], queryFn: getArchivedResults, enabled: allowed && stage === 'results' });
  const frozen = archive.data?.some(e => e.data.year === year);
  const freezeMutation = useMutation({
    mutationFn: () => freezeResults(year, user?.email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entries', 'eurovision_results'] }),
  });

  const configMutation = useMutation({
    mutationFn: ({ cfg, changes }) => updateConfig(cfg, changes),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['config'] }),
  });
  const includeMutation = useMutation({
    mutationFn: ({ vote, included }) => setVoteIncluded(vote, included),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['eurovision', 'voters', year] }); queryClient.invalidateQueries({ queryKey: ['eurovision', 'results', year] }); },
  });
  const refreshAll = () => ['config', 'eurovision', 'entries', 'nominations'].forEach(k => queryClient.invalidateQueries({ queryKey: [k] }));

  // Present nominations independently of whether the participant has submitted votes.
  const present = async voter => {
    const list = await queryClient.fetchQuery({ queryKey: ['nominations', year], queryFn: () => getNominations(year) });
    const mail = voter.email.toLowerCase();
    const nominated = COLUMNS.flatMap(([key, title]) => list.filter(g => g.category === key && g.email?.toLowerCase() === mail).map(g => ({ ...g, flag: g.boardgame?.square200, column: title })));
    setSpotlight({ vote: stage === 'results' ? voter : null, email: voter.email, nominated, votes: stage === 'results' ? voter.votes || {} : {} });
    setDrawer(false);
    setModal(true);
    if (highlight) configMutation.mutate({ cfg: highlight, changes: { txt: voter.email, value: true } });
  };
  const endPresentation = () => {
    setSpotlight(null); setModal(false); setDrawer(false);
    if (highlight?.value) configMutation.mutate({ cfg: highlight, changes: { value: false } });
  };
  const pickRandom = async () => {
    setPicking(true);
    try {
      const list = stage === 'results'
        ? await queryClient.fetchQuery({ queryKey: ['eurovision', 'voters', year], queryFn: () => getVoters(year) })
        : [...new Set((await queryClient.fetchQuery({ queryKey: ['nominations', year], queryFn: () => getNominations(year) })).map(n => n.email).filter(Boolean))].map(email => ({ email }));
      const pool = list.filter(v => v.email && v.email.toLowerCase() !== presenter);
      const chosen = (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length || list.length))];
      if (chosen) await present(chosen);
    } finally { setPicking(false); }
  };

  // Close the presenter modal, count their vote and let the columns animate into the new order.
  const countVotes = async () => {
    const vote = spotlight?.vote;
    endPresentation();
    if (!vote) return;
    if (stage !== 'results') setParam('stage', 'results');
    setCounting(true);
    try {
      const before = {};
      COLUMNS.forEach(([key]) => (results.data?.[key] || []).forEach(g => { before[`${key}:${g.boardgame_id}`] = Number(g.votes) || 0; }));
      if (!vote.included) await setVoteIncluded(vote, true);
      queryClient.invalidateQueries({ queryKey: ['eurovision', 'voters', year] });
      const fresh = await queryClient.fetchQuery({ queryKey: ['eurovision', 'results', year], queryFn: () => getResults(year), staleTime: 0 });
      const next = {};
      COLUMNS.forEach(([key]) => (fresh?.[key] || []).forEach(g => { const d = (Number(g.votes) || 0) - (before[`${key}:${g.boardgame_id}`] || 0); if (d > 0) next[`${key}:${g.boardgame_id}`] = d; }));
      setDeltas(next);
      clearTimeout(deltaTimer.current);
      deltaTimer.current = setTimeout(() => setDeltas({}), 6000);
    } finally { setCounting(false); }
  };

  const state = draft.data?.data?.state;
  const houses = useMemo(() => state ? houseScores(state.teams, state.picks, results.data).sort((a, b) => b.score - a.score) : [], [state, results.data]);

  if (!allowed) return <div lang="el" className="confession-stage"><div className="confession-card"><p className="confession-sign">Μόνο για τον διαχειριστή</p></div></div>;

  return (
    <div lang="el" className={`confession-stage ep-stage ${stage === 'draft' ? '!justify-start' : ''}`}>
      <Link to="/tools/eurovision-nomination" aria-label="Κλείσιμο" className="confession-nav absolute right-6 top-6"><X /></Link>
      <button aria-label="Ρυθμίσεις" aria-expanded={panel} className="confession-nav absolute left-6 top-6" onClick={() => setPanel(p => !p)}><Settings2 /></button>
      <button aria-label="Τυχαίος παρουσιαστής" title="Τυχαίος παρουσιαστής" disabled={picking} className="confession-nav absolute left-6 top-20" onClick={pickRandom}><Shuffle /></button>
      {spotlight && modal && <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Παρουσιαστής">
        <div className="confession-card relative !w-full !max-w-none !min-h-0 h-full !rounded-none overflow-y-auto gap-8 justify-start py-12">
          <button aria-label="Κλείσιμο παρουσιαστή" className="confession-nav absolute right-4 top-4" onClick={() => setModal(false)}><X /></button>
          <p className="confession-sign">Παρουσιάζει</p>
          <div className="text-center space-y-3">
            <h2 className="ep-title break-words">{prettyName(spotlight.email)}</h2>
            <p className="inline-block rounded-full border border-current/30 px-4 py-1 text-base opacity-70">{spotlight.email}</p>
          </div>
          <section className="w-full space-y-5" aria-label="Οι επιλογές του παρουσιαστή">
            <h3 className="confession-sign text-center">Οι επιλογές</h3>
            {spotlight.nominated.length > 0 ? <div className="flex flex-wrap justify-center gap-10">{spotlight.nominated.map(g => <Medal key={g.boardgame_id} name={gameName(g)} img={g.flag} label={g.column} />)}</div> : <p className="text-center text-sm opacity-60">Χωρίς προτάσεις</p>}
          </section>
          <div className="mt-auto flex flex-wrap justify-center gap-3">
            {spotlight.vote ? <>
              <button className="ep-chip !text-lg !px-6 !py-3 inline-flex items-center gap-2" onClick={() => setDrawer(true)}><ListOrdered className="h-5 w-5" />Όλες οι ψήφοι</button>
              <button className="ep-chip ep-chip-on !text-lg !px-8 !py-3" onClick={countVotes}>Καταμέτρηση ψήφων</button>
            </> : <button className="ep-chip ep-chip-on !text-lg !px-8 !py-3" onClick={endPresentation}>Τέλος παρουσίασης</button>}
          </div>
        </div>
        <Sheet open={drawer} onOpenChange={setDrawer}>
          <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
            <SheetHeader><SheetTitle>Όλες οι ψήφοι</SheetTitle><SheetDescription>{prettyName(spotlight.email)}</SheetDescription></SheetHeader>
            <div className="mt-6 space-y-6">{COLUMNS.map(([key, title]) => {
              const list = (Array.isArray(spotlight.votes[key]) ? spotlight.votes[key] : []).slice(0, POINTS.length);
              return <section key={key} className="space-y-2"><h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{title}</h3>
                <ol className="space-y-1">{list.map((g, i) => <li key={g.boardgame_id || i} className="ep-row"><span className="w-7 text-right font-bold tabular-nums">{POINTS[i]}</span>{g.boardgame?.square200 && <img src={g.boardgame.square200} alt="" className="w-12 h-12 rounded-md object-cover" />}<span className="flex-1 min-w-0 truncate">{gameName(g)}</span></li>)}</ol>
                {list.length === 0 && <p className="text-sm text-muted-foreground">Χωρίς ψήφους</p>}
              </section>;
            })}</div>
          </SheetContent>
        </Sheet>
      </div>}
      {openGame && <GameModal game={openGame} onClose={() => setOpenGame(null)} />}

      {stage === 'draft' ? <div className="w-full max-w-7xl mt-16 mb-24 overflow-hidden rounded-xl bg-background text-foreground shadow-lg">
        <FantasyDraft key={year} embedded />
      </div> : stage !== 'results' ? <div className="space-y-10">
        <h1 className="ep-title">{stage === 'nominations' ? `Υποψηφιότητες ${year}` : `Ψηφοφορία ${year}`}</h1>
        <Timer key={stage} />
        {stage === 'nominations' && <section className="max-w-4xl px-4 space-y-5 text-center" aria-label="Παρουσίαση επιλογών">
          <h2 className="confession-sign">Παρουσίαση επιλογών</h2>
          <p className="opacity-70">Επίλεξε συμμετέχοντα για να παρουσιάσει τα παιχνίδια του πριν αρχίσει η ψηφοφορία.</p>
          {nominations.isPending ? <p>Φόρτωση συμμετεχόντων…</p> : nominations.isError ? <p>Δεν φορτώθηκαν οι συμμετέχοντες</p> : <div className="flex flex-wrap justify-center gap-3">
            {participants.map(p => <button key={p.email} className="ep-chip" title={p.email} onClick={() => present(p)}>{prettyName(p.email)}</button>)}
            {participants.length === 0 && <p>Δεν υπάρχουν υποψηφιότητες για το {year}</p>}
          </div>}
        </section>}
      </div> : <div className="w-full max-w-6xl space-y-10 pt-16 pb-24">
        <h1 className="ep-title">Eurovision {year}</h1>
        <div className="flex flex-wrap justify-center gap-3">
          <Link className="ep-chip" to={`/leaderboard/${year}`}>Δημόσια αποτελέσματα {year}</Link>
          <button className="ep-chip ep-chip-on disabled:opacity-40" disabled={year < 2026 || archive.isPending || archive.isError || frozen || freezeMutation.isPending || counting || includeMutation.isPending} onClick={() => {
            if (window.confirm(`Να παγώσουν τα τρέχοντα καταμετρημένα αποτελέσματα και οι βαθμολογίες φατριών του ${year}; Θα γίνουν δημόσια και δεν θα αντικαθίστανται από αυτή τη σελίδα.`)) freezeMutation.mutate();
          }}>{frozen ? 'Τα αποτελέσματα έχουν παγώσει' : freezeMutation.isPending ? 'Αποθήκευση…' : 'Οριστικοποίηση αποτελεσμάτων'}</button>
        </div>
        {freezeMutation.isError && <p role="alert" className="text-center">{freezeMutation.error.message}</p>}
        {archive.isError && <p role="alert" className="text-center">Δεν φορτώθηκε το ιστορικό· η οριστικοποίηση είναι προσωρινά μη διαθέσιμη.</p>}
        {freezeMutation.isSuccess && <p role="status" className="text-center">Το στιγμιότυπο αποθηκεύτηκε στο δημόσιο ιστορικό.</p>}
        {spotlight && <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="confession-sign">Παρουσιάζει · {prettyName(spotlight.email)}</span>
          <button className="ep-chip" onClick={() => setModal(true)}>Προβολή</button>
          <button className="ep-chip" onClick={endPresentation}>Τέλος παρουσίασης</button>
        </div>}
        {counting && <p className="confession-sign text-center">Καταμέτρηση…</p>}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Βαθμολογία φατριών">
          {houses.map((h, i) => <motion.div layout transition={{ layout: { duration: 1.2, ease: 'easeInOut' } }} key={h.id} className={`house-card house-${h.house} rounded-lg border p-5 text-center`}>
            <p className="text-xs font-semibold uppercase tracking-widest opacity-60">{i + 1}η θέση</p>
            <p className="font-serif text-xl break-words">{h.name}</p>
            <p className="ep-score tabular-nums">{h.score}</p>
          </motion.div>)}
          {!draft.isPending && !state && <p className="confession-sign sm:col-span-2 lg:col-span-4 text-center">Δεν υπάρχει αποθηκευμένο fantasy draft για το {year}</p>}
        </section>
        {results.isPending ? <p className="confession-sign text-center">Φόρτωση…</p> : results.isError ? <p className="confession-sign text-center">Δεν φορτώθηκαν τα αποτελέσματα</p> :
          <div className="grid gap-6 md:grid-cols-3">{COLUMNS.map(([key, title]) => {
            const games = [...(results.data?.[key] || [])].sort((a, b) => b.votes - a.votes);
            return <section key={key} className="confession-card ep-column">
              <h2 className="confession-sign">{title}</h2>
              <ol className="space-y-2 w-full">{games.map((g, i) => {
                const mine = presenter && (g.email || []).some(e => e.toLowerCase() === presenter);
                const delta = deltas[`${key}:${g.boardgame_id}`];
                return <motion.li layout transition={{ layout: { duration: 1.2, ease: 'easeInOut' } }} key={g.boardgame_id} className={`ep-row cursor-pointer ${mine ? 'ep-highlight' : ''} ${delta ? 'ep-gain' : ''}`} onClick={() => setOpenGame(g)}>
                  <span className="w-5 text-right opacity-60">{i + 1}</span>
                  {g.flag && <img src={g.flag} alt="" className="w-12 h-12 rounded-md object-cover" />}
                  <span className="flex-1 min-w-0 truncate">{g.name}</span>
                  {delta && <span className="ep-delta">+{delta}</span>}
                  <span className="font-bold tabular-nums">{g.votes}</span>
                </motion.li>;
              })}</ol>
              {games.length === 0 && <p className="text-sm opacity-60">Χωρίς ψήφους ακόμη</p>}
            </section>;
          })}</div>}
      </div>}

      <nav className="fixed bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#fffdf8] px-3 py-2 shadow-lg" aria-label="Φάσεις">
        <button className="confession-nav" aria-label="Προηγούμενη φάση" disabled={stageIndex === 0} onClick={() => setParam('stage', STAGES[stageIndex - 1][0])}><ChevronLeft /></button>
        <span className="confession-sign whitespace-nowrap px-2">{stageIndex + 1} / {STAGES.length} · {STAGES[stageIndex][1]}</span>
        <button className="ep-chip ep-chip-on inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-40" disabled={stageIndex === STAGES.length - 1} onClick={() => setParam('stage', STAGES[stageIndex + 1][0])}>{stageIndex === STAGES.length - 1 ? 'Τέλος' : STAGES[stageIndex + 1][1]}<ChevronRight className="h-4 w-4" /></button>
      </nav>

      {panel && <aside className="ep-panel" aria-label="Ρυθμίσεις παρουσίασης">
        <div className="flex flex-wrap gap-1">{STAGES.map(([k, t]) => <button key={k} aria-pressed={stage === k} className={`ep-chip ${stage === k ? 'ep-chip-on' : ''}`} onClick={() => setParam('stage', k)}>{t}</button>)}</div>
        <label className="ep-line">Έτος<input type="number" className="ep-input w-20" value={year} onChange={e => setParam('year', e.target.value)} /></label>
        <label className="ep-line"><input type="checkbox" checked={!!showVotes?.value} disabled={!showVotes || configMutation.isPending} onChange={e => configMutation.mutate({ cfg: showVotes, changes: { value: e.target.checked } })} />Ανοιχτή ψηφοφορία</label>
        <label className="ep-line"><input type="checkbox" checked={!!participationOpen?.value} disabled={!participationOpen || configMutation.isPending} onChange={e => configMutation.mutate({ cfg: participationOpen, changes: { value: e.target.checked } })} />Ανοιχτές υποψηφιότητες</label>
        <label className="ep-line"><input type="checkbox" checked={polling} onChange={e => setPolling(e.target.checked)} />Αυτόματη ανανέωση (30″)</label>
        <button className="ep-chip" onClick={refreshAll}><RefreshCw className="h-4 w-4 inline mr-1" />Ανανέωση τώρα</button>
        {spotlight && <button className="ep-chip" onClick={endPresentation}>Τέλος παρουσίασης</button>}
        {configMutation.isError && <p className="text-sm text-red-700">Η ρύθμιση δεν αποθηκεύτηκε</p>}
        <div className="space-y-1 max-h-72 overflow-y-auto">
          <p className="text-xs uppercase tracking-widest opacity-60">{stage === 'results' ? 'Ψηφοφόροι · παρουσιαστής · καταμέτρηση' : 'Συμμετέχοντες · παρουσίαση επιλογών'}</p>
          {(stage === 'results' ? voters : nominations).isPending && <p className="text-sm">Φόρτωση…</p>}
          {(stage === 'results' ? voters : nominations).isError && <p className="text-sm">Δεν φορτώθηκαν</p>}
          {(stage === 'results' ? voters.data : participants)?.length === 0 && <p className="text-sm">Δεν υπάρχουν συμμετέχοντες για το {year}</p>}
          {(stage === 'results' ? voters.data : participants)?.map(v => <div key={v.email} className="ep-line justify-between">
            <button className={`text-left truncate flex-1 ${v.email.toLowerCase() === presenter ? 'font-bold underline' : ''}`} title="Ορισμός ως παρουσιαστής" onClick={() => present(v)}>{v.email}</button>
            {stage === 'results' && <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={!!v.included} disabled={includeMutation.isPending} onChange={e => includeMutation.mutate({ vote: v, included: e.target.checked })} />μετράει</label>}
          </div>)}
        </div>
      </aside>}
    </div>
  );
}
