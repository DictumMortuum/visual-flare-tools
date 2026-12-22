import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Archive, Trophy, LockKeyhole } from 'lucide-react';
import { getArchivedResults } from '@/api/eurovisionAdminService';
import { RESULT_CATEGORIES } from '@/lib/eurovisionArchive';
import data2025 from './2025.json';
import EventPhotos from '@/components/gallery/EventPhotos';

export default function HistoricEurovisionLeaderboard() {
  const { year: yearParam } = useParams();
  const year = yearParam === undefined ? null : Number(yearParam);
  const validYear = year === null || (/^\d{4}$/.test(yearParam) && year >= 2025);
  const archive = useQuery({ queryKey: ['entries', 'eurovision_results'], queryFn: getArchivedResults, enabled: validYear && year !== 2025, staleTime: 60000 });
  // An absent year must never show another year's snapshot or live results.
  const entry = archive.data?.find(e => e.data.year === year);
  const snapshot = year === 2025 ? { scores: data2025, houses: [] } : entry?.data;
  const years = [...new Set([2025, ...(archive.data || []).map(e => e.data.year)])].sort((a, b) => b - a);
  return <main lang="el" className="min-h-screen bg-background text-foreground px-4 py-8 sm:px-8 sm:py-12">
    <div className="mx-auto max-w-7xl space-y-8">
      <Link to="/tools/eurovision-nomination" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Eurovision</Link>
      <header className="rounded-3xl border bg-card p-6 sm:p-10 space-y-4">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><Archive className="h-4 w-4" />Το αρχείο της Eurovision</p>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">{year === null ? 'Ιστορικό αποτελεσμάτων' : `Αποτελέσματα ${yearParam}`}</h1>
        <p className="max-w-2xl text-muted-foreground">Οι τελικές κατατάξεις κάθε χρονιάς, όπως αποθηκεύτηκαν στο τέλος της εκδήλωσης. Δεν αλλάζουν μαζί με τη ζωντανή ψηφοφορία.</p>
        {snapshot && <p className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm"><LockKeyhole className="h-4 w-4" />Οριστικοποιημένα{snapshot.frozen_at && ` · ${new Date(snapshot.frozen_at).toLocaleDateString('el-GR')}`}</p>}
        <nav aria-label="Χρονιές αποτελεσμάτων" className="flex flex-wrap gap-2">
          <Link to="/eurovision/results" aria-current={year === null ? 'page' : undefined} className={`rounded-full border px-4 py-2 text-sm font-semibold ${year === null ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>Όλες οι χρονιές</Link>
          {years.map(y => <Link key={y} to={`/leaderboard/${y}`} aria-current={year === y ? 'page' : undefined} className={`rounded-full border px-4 py-2 text-sm font-semibold ${year === y ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>{y}</Link>)}
        </nav>
      </header>
      {!validYear ? <p role="alert">Μη έγκυρη χρονιά.</p> : year !== 2025 && archive.isPending ? <p role="status">Φόρτωση ιστορικού…</p> : year !== 2025 && archive.isError ? <div className="rounded-2xl border p-6 space-y-3"><p role="alert">Δεν φορτώθηκε το ιστορικό αποτελεσμάτων.</p><button className="rounded-full border px-4 py-2" onClick={() => archive.refetch()}>Δοκιμή ξανά</button></div> : year === null ? <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Αποθηκευμένες χρονιές">
        {years.map(y => <Link key={y} to={`/leaderboard/${y}`} className="group rounded-2xl border bg-card p-6 space-y-5 transition-colors hover:bg-muted">
          <Trophy className="h-8 w-8 text-primary" /><h2 className="text-3xl font-bold">Eurovision {y}</h2><p className="text-sm text-muted-foreground">Τελικές κατατάξεις{y > 2025 ? ' & Fantasy Draft' : ''}</p><span className="inline-block text-sm font-semibold text-primary">Δες τα αποτελέσματα →</span>
        </Link>)}
      </section> : !snapshot ? <section className="rounded-2xl border bg-card p-10 text-center space-y-3"><LockKeyhole className="h-8 w-8 mx-auto text-muted-foreground" /><h2 className="text-xl font-semibold">Δεν έχουν οριστικοποιηθεί αποτελέσματα για το {year}</h2><p className="text-muted-foreground">Θα εμφανιστούν εδώ όταν ο διαχειριστής αποθηκεύσει το τελικό στιγμιότυπο.</p></section> : <>
        {snapshot.houses.length > 0 && <section aria-label="Τελική βαθμολογία φατριών" className="space-y-4"><h2 className="text-xl font-semibold">Fantasy Draft · Φατρίες</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{snapshot.houses.slice(0, 4).map((h, i) => <div key={h.id} className={`house-card house-${h.house} rounded-2xl border p-6 text-center space-y-3`}><p className="text-xs font-semibold uppercase tracking-widest opacity-60">{i + 1}η θέση</p><h3 className="text-xl font-semibold break-words">{h.name}</h3><p className="text-4xl font-bold tabular-nums">{h.score}<span className="block mt-1 text-xs font-normal opacity-70">βαθμοί</span></p></div>)}</div></section>}
        <div className="grid items-start gap-6 lg:grid-cols-3">{RESULT_CATEGORIES.map(([key, title]) => {
          const games = [...snapshot.scores[key]].sort((a, b) => Number(b.votes) - Number(a.votes) || b.boardgame_id - a.boardgame_id);
          return <section key={key} aria-label={title} className="rounded-2xl border bg-card overflow-hidden"><h2 className="flex items-center gap-2 border-b p-5 text-xl font-semibold"><Trophy className="h-5 w-5 text-primary" />{title}</h2><ol className="divide-y">{games.map((g, i) => <li key={g.boardgame_id} className={`flex items-center gap-3 p-4 ${i === 0 ? 'bg-primary/5' : ''}`}><span className="w-6 shrink-0 text-center font-bold text-muted-foreground">{i + 1}</span>{g.flag ? <img src={g.flag} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover bg-muted" /> : <div className="h-16 w-16 shrink-0 rounded-xl bg-muted" />}<a className="min-w-0 flex-1 font-semibold break-words hover:underline" href={`https://boardgamegeek.com/boardgame/${g.boardgame_id}`} target="_blank" rel="noreferrer">{g.name}</a><span className="shrink-0 text-right font-bold tabular-nums text-lg">{g.votes}<span className="block text-[10px] font-normal text-muted-foreground">βαθμοί</span></span></li>)}</ol>{games.length === 0 && <p className="p-6 text-muted-foreground">Χωρίς αποτελέσματα</p>}</section>;
        })}</div>
      </>}
      {validYear && year !== null && <EventPhotos year={year} compact />}
    </div>
  </main>;
}
