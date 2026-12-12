import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { UserContext } from '@/context';
import { isAdmin } from '@/lib/admin';
import { listAllEntries } from '@/api/entriesService';

const ConfessionsPresentation = () => {
  const { state: { user } } = useContext(UserContext);
  const allowed = isAdmin(user?.email);
  const [i, setI] = useState(0);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['entries', 'confessions', 'all'], queryFn: () => listAllEntries('confessions'), enabled: allowed,
  });
  const n = data.length;
  const go = d => setI(x => (n ? Math.min(n - 1, Math.max(0, x + d)) : 0));

  useEffect(() => {
    const onKey = e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [n]);

  if (!allowed) return <div lang="el" className="confession-stage"><div className="confession-card"><p className="confession-sign">Μόνο για τον διαχειριστή</p></div></div>;
  const entry = data[i];

  return (
    <div lang="el" className="confession-stage">
      <Link to="/tools/confessions" aria-label="Κλείσιμο" className="confession-nav absolute right-6 top-6"><X /></Link>
      <button aria-label="Προηγούμενη" className="confession-nav" disabled={i === 0} onClick={() => go(-1)}><ChevronLeft /></button>
      <article className="confession-card">
        <span className="confession-star" aria-hidden>✦</span>
        {isLoading && <p className="confession-sign">Φόρτωση…</p>}
        {error && <p className="confession-sign">{error.message}</p>}
        {!isLoading && !error && !entry && <p className="confession-sign">Δεν υπάρχουν εξομολογήσεις</p>}
        {entry && <>
          <p className="confession-text">«{entry.content}»</p>
          <p className="confession-sign">{entry.data?.is_anonymous !== false ? 'Ανώνυμη εξομολόγηση' : entry.user_identifier?.split('@')[0]}</p>
        </>}
      </article>
      <button aria-label="Επόμενη" className="confession-nav" disabled={i >= n - 1} onClick={() => go(1)}><ChevronRight /></button>
      {n > 0 && <p className="confession-count">{i + 1} / {n}</p>}
    </div>
  );
};

export default ConfessionsPresentation;
