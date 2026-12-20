import { listAllEntries, createEntry } from './entriesService';
import { getLatestDraft } from './fantasyDraftService';
import { createResultsSnapshot, isResultsSnapshot } from '@/lib/eurovisionArchive';
import { isAdmin } from '@/lib/admin';

const API = import.meta.env.VITE_API_ENDPOINT;
const RESULTS_TOOL = 'eurovision_results';

export async function getArchivedResults() {
  return (await listAllEntries(RESULTS_TOOL)).filter(e => isResultsSnapshot(e.data)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

export async function freezeResults(year, email) {
  if (!isAdmin(email)) throw new Error('Μόνο ο διαχειριστής μπορεί να οριστικοποιήσει αποτελέσματα.');
  if ((await getArchivedResults()).some(e => e.data.year === year)) throw new Error(`Τα αποτελέσματα του ${year} έχουν ήδη παγώσει.`);
  const [results, draft] = await Promise.all([getResults(year), getLatestDraft(year)]);
  const snapshot = createResultsSnapshot(year, results, draft?.data?.state);
  await createEntry({ tool: RESULTS_TOOL, user_identifier: email, content: `Eurovision ${year}`, data: snapshot });
  const saved = (await getArchivedResults()).find(e => e.data.year === year && e.data.frozen_at === snapshot.frozen_at);
  if (!saved) throw new Error('Δεν επιβεβαιώθηκε η αποθήκευση. Έλεγξε το ιστορικό πριν ξαναπροσπαθήσεις.');
  return saved;
}

async function json(response, label) {
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}`);
  return response.json();
}

export const getResults = async year => json(await fetch(`${API}/rest/eurovisionvotes/all?year=${year}`), 'Αποτελέσματα');

export async function getVoters(year) {
  const filter = encodeURIComponent(JSON.stringify({ year }));
  const body = await json(await fetch(`${API}/rest/eurovisionvotes?filter=${filter}&range=[0,999]`), 'Ψηφοφόροι');
  return Array.isArray(body) ? body.filter(v => Number(v.year) === Number(year)) : [];
}

export const setVoteIncluded = async (vote, included) =>
  json(await fetch(`${API}/rest/eurovisionvotes/${vote.id}`, { method: 'PUT', body: JSON.stringify({ ...vote, included }) }), 'Καταμέτρηση');

export const updateConfig = async (config, changes) =>
  json(await fetch(`${API}/rest/configurations/${config.id}`, { method: 'PUT', body: JSON.stringify({ ...config, ...changes }) }), 'Ρύθμιση');
