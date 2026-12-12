import React, { useContext, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Pencil, Trash2, EyeOff, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { UserContext } from '@/context';
import { Link } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { isAdmin } from '@/lib/admin';
import { listEntries, createEntry, updateEntry, deleteEntry } from '@/api/entriesService';

const TOOL = 'confessions';
const MAX = 2000;

const Editor = ({ initial = '', initialAnon = true, onSubmit, onCancel, pending, submitLabel }) => {
  const [content, setContent] = useState(initial);
  const [anon, setAnon] = useState(initialAnon);
  const ok = content.trim().length > 0 && content.length <= MAX;
  return (
    <div className="space-y-3">
      <Textarea
        aria-label="Εξομολόγηση"
        rows={4}
        maxLength={MAX}
        value={content}
        onChange={e => setContent(e.target.value)}
        placeholder="Π.χ. Είπα ότι έχασα ένα νόμισμα, αλλά το είχε φάει ο σκύλος…"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Switch id={`anon-${submitLabel}`} checked={anon} onCheckedChange={setAnon} />
          <Label htmlFor={`anon-${submitLabel}`}>Ανώνυμα</Label>
          <span className="text-xs text-muted-foreground">{content.length}/{MAX}</span>
        </div>
        <div className="flex gap-2">
          {onCancel && <Button variant="ghost" size="sm" onClick={onCancel}><X className="mr-1 h-4 w-4" />Άκυρο</Button>}
          <Button size="sm" disabled={!ok || pending} onClick={() => onSubmit(content.trim(), anon, () => setContent(''))}>
            {pending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}{submitLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

const Confessions = () => {
  const { state: { user } } = useContext(UserContext);
  const email = user?.email;
  const qc = useQueryClient();
  const key = ['entries', TOOL, email];
  const [editing, setEditing] = useState(null);

  const { data: mine = [], isLoading, error } = useQuery({
    queryKey: key, queryFn: () => listEntries(TOOL, email), enabled: !!email,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const fail = e => toast.error(e.message);

  const create = useMutation({
    mutationFn: ({ content, anon }) => createEntry({ tool: TOOL, user_identifier: email, content, data: { is_anonymous: anon } }),
    onSuccess: () => { toast.success('Η εξομολόγηση καταχωρήθηκε'); refresh(); }, onError: fail,
  });
  const update = useMutation({
    mutationFn: ({ entry, content, anon }) => updateEntry(entry.id, { ...entry, content, data: { ...(entry.data || {}), is_anonymous: anon } }),
    onSuccess: () => { setEditing(null); toast.success('Αποθηκεύτηκε'); refresh(); }, onError: fail,
  });
  const remove = useMutation({
    mutationFn: id => deleteEntry(id),
    onSuccess: () => { toast.success('Διαγράφηκε'); refresh(); }, onError: fail,
  });

  return (
    <div className="space-y-8">
      {isAdmin(email) && <Button asChild variant="outline"><Link to="/confessions/present"><Presentation className="mr-1 h-4 w-4" />Παρουσίαση εξομολογήσεων</Link></Button>}
      <section className="rounded-lg border bg-muted/30 p-4 space-y-3">
        <h2 className="text-lg font-semibold">Νέα εξομολόγηση</h2>
        <Editor submitLabel="Εξομολογήσου" pending={create.isPending}
          onSubmit={(content, anon, reset) => create.mutate({ content, anon }, { onSuccess: reset })} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Οι εξομολογήσεις μου</h2>
        {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
        {error && <p className="text-sm text-destructive">{error.message}</p>}
        {!isLoading && !error && mine.length === 0 && <p className="text-sm text-muted-foreground">Δεν έχεις εξομολογηθεί τίποτα ακόμα.</p>}
        {mine.map(entry => (
          <article key={entry.id} className="rounded-lg border p-4 space-y-2">
            {editing === entry.id ? (
              <Editor submitLabel="Αποθήκευση" initial={entry.content} initialAnon={entry.data?.is_anonymous !== false}
                pending={update.isPending} onCancel={() => setEditing(null)}
                onSubmit={(content, anon) => update.mutate({ entry, content, anon })} />
            ) : (
              <>
                <p className="whitespace-pre-wrap">{entry.content}</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-2">
                    {entry.created_at && new Date(entry.created_at).toLocaleString('el-GR')}
                    {entry.data?.is_anonymous !== false && <span className="flex items-center gap-1"><EyeOff className="h-3 w-3" />Ανώνυμη</span>}
                  </span>
                  <span className="flex gap-1">
                    <Button variant="ghost" size="icon" aria-label="Επεξεργασία" onClick={() => setEditing(entry.id)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label="Διαγραφή" disabled={remove.isPending}
                      onClick={() => window.confirm('Να διαγραφεί η εξομολόγηση;') && remove.mutate(entry.id)}><Trash2 className="h-4 w-4" /></Button>
                  </span>
                </div>
              </>
            )}
          </article>
        ))}
      </section>
    </div>
  );
};

export default Confessions;
