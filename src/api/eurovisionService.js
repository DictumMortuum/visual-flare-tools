export async function getNominations(year) {
  const response = await fetch(`${import.meta.env.VITE_API_ENDPOINT}/rest/eurovisionparticipations?range=[0,500]&filter=${encodeURIComponent(JSON.stringify({ year }))}`);
  if (!response.ok) throw new Error('Δεν ήταν δυνατή η φόρτωση των υποψηφιοτήτων.');
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Μη έγκυρη λίστα υποψηφιοτήτων.');
  return data;
}