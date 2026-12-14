// Generic extapi store shared by small tools: every record has a `tool` key and free-form `data`.
const API = `${import.meta.env.VITE_APP_ENDPOINT}/rest/entries`;

async function parse(response, label) {
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}`);
  return response.json();
}

export async function listEntries(tool, userIdentifier) {
  const filter = encodeURIComponent(JSON.stringify({ tool, user_identifier: userIdentifier }));
  const sort = encodeURIComponent(JSON.stringify(['created_at', 'DESC']));
  const body = await parse(await fetch(`${API}?filter=${filter}&sort=${sort}&range=[0,499]`), 'Φόρτωση');
  return Array.isArray(body) ? body.filter(e => e.tool === tool && e.user_identifier === userIdentifier) : [];
}

// Writes must not treat a missing endpoint or record as success; empty bodies are fine.
async function write(response, label) {
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export async function createEntry(entry) {
  return write(await fetch(API, { method: 'POST', body: JSON.stringify(entry) }), 'Αποθήκευση');
}

export async function updateEntry(id, entry) {
  return write(await fetch(`${API}/${id}`, { method: 'PUT', body: JSON.stringify(entry) }), 'Επεξεργασία');
}

export async function deleteEntry(id) {
  return write(await fetch(`${API}/${id}`, { method: 'DELETE' }), 'Διαγραφή');
}

export async function listAllEntries(tool) {
  const filter = encodeURIComponent(JSON.stringify({ tool }));
  const sort = encodeURIComponent(JSON.stringify(['created_at', 'ASC']));
  const body = await parse(await fetch(`${API}?filter=${filter}&sort=${sort}&range=[0,999]`), 'Φόρτωση');
  return Array.isArray(body) ? body.filter(e => e.tool === tool) : [];
}
