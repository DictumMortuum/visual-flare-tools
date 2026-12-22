import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import EventPhotos from '@/components/gallery/EventPhotos';
export default function EventGallery() {
  const { year } = useParams();
  const valid = /^\d{4}$/.test(year || '') && Number(year) >= 2025;
  return <main className="min-h-screen bg-background px-4 py-8 sm:px-8 sm:py-12 text-foreground"><div className="mx-auto max-w-7xl space-y-6"><Link to={valid ? `/leaderboard/${year}` : '/eurovision/results'} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Back to results</Link>{valid ? <EventPhotos year={year} /> : <p role="alert">Invalid event year.</p>}</div></main>;
}
