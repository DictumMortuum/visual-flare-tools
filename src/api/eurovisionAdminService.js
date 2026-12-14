const API = import.meta.env.VITE_API_ENDPOINT;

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
