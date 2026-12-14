// Fantasy Draft state lives in the generic extapi entries store (tool = "fantasy_draft"), one entry per user and year.
import { listEntries, listAllEntries, createEntry, updateEntry, deleteEntry } from '@/api/entriesService';

export const DRAFT_TOOL = 'fantasy_draft';

export async function getDraftEntry(email, year) {
  const entries = await listEntries(DRAFT_TOOL, email);
  return entries.find(e => Number(e.data?.year) === Number(year)) || null;
}

export async function saveDraftEntry(id, email, year, state) {
  const entry = { tool: DRAFT_TOOL, user_identifier: email, content: `Fantasy Draft ${year}`, data: { year, state } };
  return id ? updateEntry(id, entry) : createEntry(entry);
}

export const removeDraftEntry = id => deleteEntry(id);

// Latest saved draft of the year, from any user (the presentation reads the draft the admin ran).
export async function getLatestDraft(year) {
  const entries = (await listAllEntries(DRAFT_TOOL)).filter(e => Number(e.data?.year) === Number(year) && e.data?.state);
  entries.sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  return entries[0] || null;
}
