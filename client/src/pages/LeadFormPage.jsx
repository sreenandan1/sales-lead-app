import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { defaultSlot, toLocalInput } from '../lib.js';

export default function LeadFormPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({
    customer_name: '', phone: '', email_or_company: '', address: '', requirement: '', remarks: '',
    scheduled_at: toLocalInput(sp.get('at') || defaultSlot()),
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api(`/leads/${id}`).then((l) => setF({ ...l, scheduled_at: toLocalInput(l.scheduled_at) })).catch((e) => setErr(e.message));
  }, [id]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const body = { ...f, scheduled_at: new Date(f.scheduled_at).toISOString() };
    try {
      const r = await api(id ? `/leads/${id}` : '/leads', { method: id ? 'PUT' : 'POST', body });
      if (r.conflict) window.alert('Saved. Note: you already have another lead at this exact time.');
      nav(`/leads/${r.lead.id}`);
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{id ? 'Edit lead' : 'Add lead'}</h2>
      {err && <div className="error">{err}</div>}
      <div className="grid2">
        <label>Customer name<input value={f.customer_name} onChange={set('customer_name')} required /></label>
        <label>Phone number<input type="tel" value={f.phone} onChange={set('phone')} required /></label>
        <label>Email or company<input value={f.email_or_company} onChange={set('email_or_company')} required /></label>
        <label>Visit / call date and time<input type="datetime-local" value={f.scheduled_at} onChange={set('scheduled_at')} required /></label>
      </div>
      <label>Address / location<input value={f.address} onChange={set('address')} required /></label>
      <label>Requirement / product interest<input value={f.requirement} onChange={set('requirement')} required /></label>
      <label>Remarks<textarea rows="3" value={f.remarks || ''} onChange={set('remarks')} /></label>
      <div className="row gap wrap">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save lead'}</button>
        <button type="button" className="btn" onClick={() => nav(-1)}>Cancel</button>
      </div>
      {!id && <p className="hint">New leads start with the status “Created”.</p>}
    </form>
  );
}
