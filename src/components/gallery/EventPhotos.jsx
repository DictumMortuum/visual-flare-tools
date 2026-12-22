import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Upload, ImagePlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { eventPhotosProxy, getEventPhotos, uploadEventPhoto, validatePhoto } from '@/api/eventPhotosService';

function PhotoPreview({ file }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const next = URL.createObjectURL(file); setUrl(next); return () => URL.revokeObjectURL(next); }, [file]);
  return <img src={url} alt={file.name} className="h-16 w-16 rounded-xl object-cover" />;
}
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50';
export default function EventPhotos({ year, compact = false }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [selection, setSelection] = useState(null);
  const queryKey = ['event-photos', String(year)];
  const photos = useQuery({ queryKey, queryFn: () => getEventPhotos(year), enabled: Boolean(eventPhotosProxy), staleTime: 60000 });
  const list = photos.data || [];
  useEffect(() => { setItems([]); setSelection(null); setOpen(false); }, [year]);
  const upload = useMutation({
    mutationFn: async () => {
      for (const item of items.filter(i => i.status !== 'uploaded' && !validatePhoto(i.file))) {
        setItems(old => old.map(i => i === item ? { ...i, status: 'uploading' } : i));
        try {
          await uploadEventPhoto(item.file, year);
          setItems(old => old.map(i => i.file === item.file ? { ...i, status: 'uploaded', error: null } : i));
          await client.invalidateQueries({ queryKey });
        } catch (error) {
          setItems(old => old.map(i => i.file === item.file ? { ...i, status: 'failed', error: error.message } : i));
        }
      }
    },
  });
  function add(files) {
    setItems(old => [...old, ...Array.from(files).map(file => ({ file, status: 'ready', error: validatePhoto(file) }))]);
  }
  const selected = list.find(p => p.key === selection);
  function move(step) { setSelection(list[(list.findIndex(p => p.key === selection) + step + list.length) % list.length]?.key); }
  return <section aria-label="Event photos" className="rounded-3xl border bg-card p-5 sm:p-8 space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="flex items-center gap-2 text-xs uppercase tracking-widest text-primary font-semibold"><Camera className="h-4 w-4" />Memories from the event</p><h2 className="mt-2 text-2xl font-bold">Event photos · {year}</h2><p className="mt-2 text-sm text-muted-foreground">Share the games, the people and the moments between rounds.</p></div>
      <div className="flex flex-wrap gap-2"><button className={`${button} bg-primary text-primary-foreground hover:bg-primary/90`} onClick={() => setOpen(true)}><Upload className="h-4 w-4" />Upload photos</button>{compact && <Link className={button} to={`/gallery/${year}`}>View full gallery</Link>}</div>
    </header>
    {!eventPhotosProxy ? <p role="status" className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">The event gallery is ready. Secure uploads will become available when the extapi connection is configured.</p> : photos.isPending ? <p role="status">Loading event photos…</p> : photos.isError ? <div role="alert"><p>{photos.error.message}</p><button className={`${button} mt-3`} onClick={() => photos.refetch()}>Try again</button></div> : list.length === 0 ? <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground"><ImagePlus className="h-10 w-10 mx-auto mb-3" /><p>No event photos yet. Be the first to share a memory.</p></div> : <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{(compact ? list.slice(0, 8) : list).map(p => <button key={p.key} aria-label={`Open photo ${p.filename || p.key}`} className="aspect-square overflow-hidden rounded-2xl bg-muted focus-visible:ring-2 ring-primary" onClick={() => setSelection(p.key)}><img src={p.url} alt={p.filename || 'Event photo'} loading="lazy" className="h-full w-full object-cover transition-transform hover:scale-105" /></button>)}</div>}
    <Dialog open={open} onOpenChange={value => { if (!upload.isPending) setOpen(value); }}><DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto"><DialogTitle>Upload event photos · {year}</DialogTitle><DialogDescription>JPEG, PNG, WebP or GIF · up to 50 MiB per photo. Uploaded photos are public: only share photos you have permission to publish.</DialogDescription>
      <label onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!upload.isPending) add(e.dataTransfer.files); }} className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center hover:bg-muted"><ImagePlus className="h-9 w-9 text-primary" /><span className="font-semibold">Choose photos or drop them here</span><span className="text-sm text-muted-foreground">Select multiple photos from your device.</span><input aria-label="Choose event photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={upload.isPending} className="sr-only" onChange={e => { add(e.target.files); e.target.value = ''; }} /></label>
      {!eventPhotosProxy && <p role="status" className="text-sm text-muted-foreground">You can preview photos now; uploading is disabled until the secure extapi connection is ready.</p>}
      <ul className="space-y-3">{items.map((item, i) => <li key={i} className="flex gap-3 items-center rounded-xl border p-3"><PhotoPreview file={item.file} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.file.name}</p><p className="text-xs text-muted-foreground">{(item.file.size / 1024 / 1024).toFixed(1)} MiB</p><p role={item.error ? 'alert' : 'status'} className={`text-sm ${item.error ? 'text-destructive' : 'text-muted-foreground'}`}>{item.error || (item.status === 'uploaded' ? 'Uploaded' : item.status === 'uploading' ? 'Uploading…' : 'Ready to upload')}</p></div><button aria-label={`Remove ${item.file.name}`} disabled={upload.isPending} className={button} onClick={() => setItems(old => old.filter((_, index) => index !== i))}>Remove</button></li>)}</ul>
      <button className={`${button} bg-primary text-primary-foreground hover:bg-primary/90`} disabled={!eventPhotosProxy || upload.isPending || !items.some(i => i.status !== 'uploaded' && !validatePhoto(i.file))} onClick={() => upload.mutate()}>{upload.isPending ? 'Uploading photos…' : 'Upload selected photos'}</button>
    </DialogContent></Dialog>
    <Dialog open={Boolean(selected)} onOpenChange={value => { if (!value) setSelection(null); }}><DialogContent className="max-w-5xl"><DialogTitle>Event photo · {year}</DialogTitle><DialogDescription>{selected?.filename || 'Photo from the event'}</DialogDescription>{selected && <><img src={selected.url} alt={selected.filename || 'Event photo'} className="max-h-[65dvh] w-full object-contain rounded-xl" /><div className="flex flex-wrap justify-between gap-3"><button className={button} aria-label="Previous photo" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" /></button><a className={button} href={`${selected.url}${selected.url.includes('?') ? '&' : '?'}download=1`}>Download photo</a><button className={button} aria-label="Next photo" onClick={() => move(1)}><ChevronRight className="h-5 w-5" /></button></div></>}</DialogContent></Dialog>
  </section>;
}
