import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getDraftEntry, saveDraftEntry, removeDraftEntry } from '@/api/fantasyDraftService';
import { ArrowLeft, ArrowUp, ArrowDown, Plus, X, Shield, Crown, Feather, Flame, Leaf, Search, WandSparkles, Check, Loader2, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UserContext } from '@/context';
import { getNominations } from '@/api/eurovisionService';
import { HOUSES, DEFAULT_GAMES_PER_TEAM, snakeTeam, nominatedGames, draftGame, normalizeDraftRounds, sortDraftGames, restoreDraftState, nextSlot, removePick } from '@/lib/fantasyDraft';

const HOUSE_ICONS = [Flame, Leaf, Feather, Shield];
const CATEGORY_NAMES = { partyGame: 'Party', midWeight: 'Μεσαίου βάρους', heavyWeight: 'Βαριά' };
const CURRENT_YEAR = new Date().getFullYear();
const initialTeams = () => HOUSES.map((name, house) => ({ id: house, name, house }));
const restoreEntry = entry => entry?.data?.state ? restoreDraftState(JSON.stringify(entry.data.state)) : null;

export default function FantasyDraft({ embedded = false }) {
  const [params] = useSearchParams();
  const requestedYear = Number(params.get('year'));
  const [year, setYear] = useState(requestedYear >= 2025 && requestedYear <= CURRENT_YEAR ? requestedYear : CURRENT_YEAR);
  const { state: { user } } = useContext(UserContext);
  const email = user?.email;
  const queryClient = useQueryClient();
  const [teams, setTeams] = useState(initialTeams);
  const [rounds, setRounds] = useState(DEFAULT_GAMES_PER_TEAM);
  const [started, setStarted] = useState(false);
  const [picks, setPicks] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [storageError, setStorageError] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadedKey = useRef(null);
  const entryId = useRef(null);
  const draftKey = `${email}:${year}`;
  const draftQueryKey = ['entries', 'fantasy_draft', email, year];
  // Re-read the server copy when the tab regains focus, so a clear or edit made elsewhere shows up here.
  const draftQuery = useQuery({
    queryKey: draftQueryKey, queryFn: () => getDraftEntry(email, year), enabled: !!email, staleTime: 0, refetchOnWindowFocus: true,
  });
  const dirty = useRef(false);
  const update = setter => value => { dirty.current = true; setter(value); };
  const applySaved = snapshot => {
    setTeams(snapshot?.teams || initialTeams());
    setRounds(snapshot?.rounds || DEFAULT_GAMES_PER_TEAM);
    setStarted(snapshot?.started || false);
    setPicks(snapshot?.picks || []);
  };
  // Load the server copy once per user/year before any save is allowed.
  useEffect(() => {
    if (!draftQuery.isSuccess || loadedKey.current === draftKey) return;
    entryId.current = draftQuery.data?.id || null;
    applySaved(restoreEntry(draftQuery.data));
    loadedKey.current = draftKey;
  }, [draftQuery.isSuccess, draftQuery.data, draftKey]);
  // A newer server copy (or its deletion) replaces local state when this tab has no unsaved edits.
  useEffect(() => {
    if (!draftQuery.isSuccess || loadedKey.current !== draftKey || dirty.current) return;
    const server = restoreEntry(draftQuery.data);
    const local = { teams, rounds, started, picks };
    if (JSON.stringify(server || null) === JSON.stringify(draftQuery.data ? local : null) && entryId.current === (draftQuery.data?.id || null)) return;
    entryId.current = draftQuery.data?.id || null;
    applySaved(server);
  }, [draftQuery.dataUpdatedAt]);
  useEffect(() => {
    if (!email || loadedKey.current !== draftKey || !dirty.current) return;
    const timer = setTimeout(async () => {
      setSaving(true);
      try {
        const saved = await saveDraftEntry(entryId.current, email, year, { teams, rounds, started, picks });
        if (saved?.id) entryId.current = saved.id;
        dirty.current = false;
        queryClient.setQueryData(draftQueryKey, saved?.id ? saved : { id: entryId.current, data: { year, state: { teams, rounds, started, picks } } });
        setStorageError(false);
        queryClient.invalidateQueries({ queryKey: ['entries', 'fantasy_draft', 'latest', year] });
      } catch { setStorageError(true); } finally { setSaving(false); }
    }, 800);
    return () => clearTimeout(timer);
  }, [email, year, draftKey, teams, rounds, started, picks]);
  const clearDraft = async () => {
    if (!window.confirm('Να διαγραφεί η αποθηκευμένη πρόοδος και να ξεκινήσει νέο draft;')) return;
    try {
      if (entryId.current) await removeDraftEntry(entryId.current);
      entryId.current = null;
      setStorageError(false);
      dirty.current = false;
      applySaved(null);
      queryClient.setQueryData(draftQueryKey, null);
      queryClient.invalidateQueries({ queryKey: ['entries', 'fantasy_draft', 'latest', year] });
    } catch { setStorageError(true); }
  };
  const { data = [], isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ['nominations', year], queryFn: () => getNominations(year), enabled: !!user?.user_id,
  });
  const draftReady = loadedKey.current === draftKey;
  const games = useMemo(() => nominatedGames(data), [data]);
  const selectedIds = new Set(picks.map(p => p.id));
  const available = games.filter(g => !selectedIds.has(g.id));
  const totalPicks = teams.length * rounds;
  const slot = nextSlot(picks, teams.length, rounds);
  const complete = started && slot === null;
  const currentTeam = slot === null ? 0 : snakeTeam(slot, teams.length);
  const removeGame = game => { if (window.confirm(`Να αφαιρεθεί το «${game?.name || 'παιχνίδι'}» από την ομάδα;`)) { dirty.current = true; setPicks(prev => removePick(prev, game.id)); } };
  const active = teams[currentTeam];
  const visibleGames = sortDraftGames(available.filter(g => g.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()) && (category === 'all' || g.category === category)), 'year');
  const reorder = (index, direction) => {
    const next = [...teams];
    const target = index + direction;
    if (target < 0 || target >= teams.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    dirty.current = true; setTeams(next);
  };

  if (!user?.user_id) return <div className="container py-16 text-center space-y-4"><h1 className="text-3xl font-serif">Fantasy Draft</h1><Button asChild><Link to="/login">Σύνδεση</Link></Button></div>;

  return (
    <div className={`fantasy-draft ${embedded ? '' : 'min-h-screen'}`}>
      <div className="container py-6 md:py-10 space-y-8">
        {!embedded && <Button asChild variant="ghost" size="sm"><Link to="/tools/eurovision-nomination"><ArrowLeft />Eurovision</Link></Button>}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between border-b pb-8">
          <div><div className="flex items-center gap-2 text-sm text-muted-foreground mb-3"><WandSparkles className="h-4 w-4" />EUROVISION · {year}</div><h1 className="font-serif text-4xl md:text-5xl">Fantasy Draft</h1><p className="text-muted-foreground mt-3">Το κύπελλο των τεσσάρων φατριών</p></div>
          <div className="flex flex-wrap items-center gap-3"><span className="text-xs text-muted-foreground">{!draftReady ? 'Φόρτωση αποθηκευμένου draft…' : storageError ? 'Η πρόοδος δεν αποθηκεύτηκε' : saving ? 'Αποθήκευση…' : 'Αποθηκεύτηκε στον server'}</span><select aria-label="Έτος Eurovision" value={year} disabled={started} onChange={e => setYear(Number(e.target.value))} className="h-10 rounded-md border bg-background px-3">{Array.from({ length: CURRENT_YEAR - 2024 }, (_, i) => CURRENT_YEAR - i).map(y => <option key={y}>{y}</option>)}</select><Button variant="outline" size="sm" onClick={clearDraft}><Trash2 />Καθαρισμός</Button></div>
        </header>

        {!started && <section className="space-y-5">
          <div className="flex flex-wrap gap-4 items-center justify-between"><h2 className="font-serif text-2xl">Οι φατρίες</h2><Button variant="outline" onClick={() => update(setTeams)([...teams, { id: Date.now(), name: `Ομάδα ${teams.length + 1}`, house: teams.length % 4 }])}><Plus />Ομάδα</Button></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{teams.map((team, index) => {
            const Icon = HOUSE_ICONS[team.house];
            return <div key={team.id} className={`house-card house-${team.house} rounded-lg border p-5 space-y-4`}>
              <div className="flex items-center justify-between"><span className="house-crest"><Icon className="h-7 w-7" /></span><span className="text-sm text-muted-foreground">#{index + 1}</span></div>
              <Input aria-label={`Όνομα ομάδας ${index + 1}`} value={team.name} maxLength={40} onChange={e => update(setTeams)(teams.map(t => t.id === team.id ? { ...t, name: e.target.value } : t))} className="font-semibold" />
              <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label={`Μετακίνηση ${team.name} πάνω`} disabled={index === 0} onClick={() => reorder(index, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon" aria-label={`Μετακίνηση ${team.name} κάτω`} disabled={index === teams.length - 1} onClick={() => reorder(index, 1)}><ArrowDown /></Button><Button variant="ghost" size="icon" className="ml-auto" aria-label={`Αφαίρεση ${team.name}`} disabled={teams.length <= 2} onClick={() => update(setTeams)(teams.filter(t => t.id !== team.id))}><X /></Button></div>
            </div>;
          })}</div>
          <div className="flex flex-wrap gap-4 items-end border-b pb-6"><label className="space-y-2 text-sm"><span className="block text-muted-foreground">Παιχνίδια ανά ομάδα</span><Input type="number" aria-label="Παιχνίδια ανά ομάδα" min={1} value={rounds} className="w-24" onChange={e => update(setRounds)(normalizeDraftRounds(e.target.value))} /></label><Button onClick={() => update(setStarted)(true)} disabled={!draftReady || isPending || isError || games.length === 0 || teams.some(t => !t.name.trim())}><WandSparkles />Έναρξη draft</Button><span className="text-sm text-muted-foreground pb-2">{games.length} υποψήφια · {totalPicks} επιλογές</span>{!isPending && !isError && games.length < totalPicks && <span className="text-sm text-muted-foreground w-full">Οι υποψηφιότητες δεν επαρκούν για όλες τις επιλογές· ο αριθμός ανά ομάδα δεν μειώνεται.</span>}</div>
        </section>}

        {started && <>
          <section className={`draft-turn house-${active.house} flex flex-col gap-5 md:flex-row md:items-center md:justify-between p-6 border-y`} aria-live="polite">
            <div className="flex items-center gap-4"><span className="house-crest"><Crown className="h-7 w-7" /></span><div><p className="text-sm text-muted-foreground">{complete ? 'Το draft ολοκληρώθηκε' : `Γύρος ${Math.floor(slot / teams.length) + 1} · Επιλογή ${picks.length + 1} / ${totalPicks}`}</p><h2 className="font-serif text-3xl mt-1 break-words">{complete ? 'Οι ομάδες είναι έτοιμες' : active.name}</h2></div></div>
            {picks.length > 0 && <Button variant="outline" size="sm" onClick={() => removeGame(games.find(g => g.id === picks[picks.length - 1].id) || { id: picks[picks.length - 1].id })}><Undo2 />Αναίρεση τελευταίας</Button>}
            {!complete && <div className="flex flex-wrap gap-2" aria-label="Επόμενες ομάδες">{Array.from({ length: Math.min(teams.length, totalPicks - picks.length) }, (_, i) => { const t = teams[snakeTeam(slot + i, teams.length)]; return <span key={i} className={`text-xs px-3 py-2 border rounded-md ${i === 0 ? 'font-bold bg-secondary' : 'text-muted-foreground'}`}>{i + 1}. {t.name}</span>; })}</div>}
          </section>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{teams.map((team, index) => {
            const Icon = HOUSE_ICONS[team.house];
            const teamPicks = picks.filter(p => p.team === index);
            return <div key={team.id} className={`house-card house-${team.house} border rounded-lg p-5 ${!complete && index === currentTeam ? 'ring-2 ring-ring' : ''}`}><div className="flex items-center gap-3 mb-4"><Icon className="h-5 w-5 shrink-0" /><h3 className="font-semibold break-words min-w-0">{team.name}</h3><span className="ml-auto text-xs text-muted-foreground shrink-0">{teamPicks.length}/{rounds}</span></div><ol className="space-y-3">{teamPicks.map((p, i) => { const game = games.find(g => g.id === p.id); return <li key={p.id} className="flex items-center gap-3 text-sm"><span className="text-muted-foreground">{i + 1}</span>{game?.square200 || game?.image ? <img src={game.square200 || game.image} alt="" className="w-10 h-10 object-cover rounded" /> : <Shield className="w-10 h-10 p-2 bg-muted rounded shrink-0" />}<span className="flex-1 min-w-0 break-words">{game?.name}</span><Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Αφαίρεση ${game?.name || p.id}`} onClick={() => removeGame(game || { id: p.id })}><X className="h-4 w-4" /></Button></li>; })}</ol>{teamPicks.length === 0 && <p className="text-sm text-muted-foreground">Χωρίς επιλογές ακόμη</p>}</div>;
          })}</section>
        </>}

        {!complete && <section className="space-y-5">
          <div className="flex flex-wrap gap-4 justify-between items-center"><h2 className="font-serif text-2xl">Διαθέσιμα παιχνίδια <span className="text-sm font-sans text-muted-foreground">({available.length})</span></h2><div className="relative w-full sm:w-64"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Αναζήτηση υποψηφίων" placeholder="Αναζήτηση παιχνιδιού…" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div></div>
          <div className="flex flex-wrap gap-2">{Object.entries({ all: 'Όλα', ...CATEGORY_NAMES }).map(([key, title]) => <Button key={key} variant={category === key ? 'secondary' : 'ghost'} size="sm" aria-pressed={category === key} onClick={() => setCategory(key)}>{title}</Button>)}</div>
          {isPending ? <div className="py-12 flex justify-center gap-2 text-muted-foreground"><Loader2 className="animate-spin h-5 w-5" />Φόρτωση υποψηφιοτήτων…</div> : isError ? <div className="py-8 space-y-3"><p>Δεν φορτώθηκαν οι υποψηφιότητες.</p><Button variant="outline" disabled={isFetching} onClick={() => refetch()}>Δοκιμή ξανά</Button></div> : visibleGames.length === 0 ? <p className="py-10 text-muted-foreground">{games.length ? 'Δεν βρέθηκαν διαθέσιμα παιχνίδια.' : `Δεν υπάρχουν υποψηφιότητες για το ${year}.`}</p> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">{visibleGames.map(game => <article key={game.id} className="border rounded-lg overflow-hidden bg-card flex flex-col"><div className="aspect-square bg-muted flex items-center justify-center p-3">{game.square200 || game.image || game.thumbnail ? <img src={game.square200 || game.image || game.thumbnail} alt={game.name} loading="lazy" className="w-full h-full object-contain" onError={e => { e.currentTarget.hidden = true; }} /> : <Shield className="h-16 w-16 text-muted-foreground" />}</div><div className="p-3 flex flex-col flex-1 gap-2"><span className="text-xs text-muted-foreground">{CATEGORY_NAMES[game.category] || 'Eurovision'}</span><h3 className="text-sm font-semibold break-words flex-1">{game.name}</h3><Button size="sm" className="w-full" disabled={!started} aria-label={`Draft ${game.name}`} onClick={() => { dirty.current = true; setPicks(previous => draftGame(previous, games, game.id, teams.length, rounds)); }}><Plus />Επιλογή</Button></div></article>)}</div>}
        </section>}
        {complete && <div className="flex items-center gap-3 border-t py-6 text-muted-foreground"><Check className="h-5 w-5" />{picks.length} παιχνίδια μοιράστηκαν σε {teams.length} ομάδες.</div>}
      </div>
    </div>
  );
}