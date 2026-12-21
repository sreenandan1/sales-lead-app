import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { defaultSlot, fmtDayName, nowLocalInput, toLocalInput } from '../lib.js';

export default function LeadFormPage() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({
    company_name: '',
    customer_name: '',
    designation: '',
    phone: '',
    address: '',
    requirement: '',
    remarks: '',
    created_at: nowLocalInput(),
    scheduled_at: toLocalInput(sp.get('at') || defaultSlot()),
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api(`/leads/${id}`)
      .then((l) =>
        setF({
          ...l,
          company_name: l.company_name || l.email_or_company || '',
          designation: l.designation || '',
          created_at: toLocalInput(l.created_at) || nowLocalInput(),
          scheduled_at: toLocalInput(l.scheduled_at),
        })
      )
      .catch((e) => setErr(e.message));
  }, [id]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    const body = {
      company_name: f.company_name,
      customer_name: f.customer_name,
      designation: f.designation,
      phone: f.phone,
      address: f.address,
      requirement: f.requirement,
      remarks: f.remarks || '',
      created_at: f.created_at ? new Date(f.created_at).toISOString() : new Date().toISOString(),
      scheduled_at: new Date(f.scheduled_at).toISOString(),
    };
    try {
      const r = await api(id ? `/leads/${id}` : '/leads', { method: id ? 'PUT' : 'POST', body });
      if (r.conflict) window.alert('Saved. Note: you already have another lead at this exact time.');
      nav(`/leads/${r.lead.id}`);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const createdDay = fmtDayName(f.created_at);
  const scheduledDay = fmtDayName(f.scheduled_at);

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{id ? 'Edit lead' : 'Add lead'}</h2>
      {err && <div className="error">{err}</div>}
      <div className="grid2">
        <label>
          Company name
          <input value={f.company_name} onChange={set('company_name')} placeholder="e.g. Acme Technologies" required />
        </label>
        <label>
          Name
          <input value={f.customer_name} onChange={set('customer_name')} placeholder="Contact person name" required />
        </label>
        <label>
          Designation
          <input value={f.designation} onChange={set('designation')} placeholder="e.g. Managing Director, Manager" required />
        </label>
        <label>
          Phone number
          <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" required />
        </label>
        <label>
          <span>
            Created date & time {createdDay && <span className="day-pill">{createdDay}</span>}
          </span>
          <input type="datetime-local" value={f.created_at} onChange={set('created_at')} required />
        </label>
        <label>
          <span>
            Follow Up date & time {scheduledDay && <span className="day-pill">{scheduledDay}</span>}
          </span>
          <input type="datetime-local" value={f.scheduled_at} onChange={set('scheduled_at')} required />
        </label>
      </div>
      <label>
        Address / location
        <input value={f.address} onChange={set('address')} required />
      </label>
      <label>
        Requirement / product interest
        <input value={f.requirement} onChange={set('requirement')} required />
      </label>
      <label>
        Remarks
        <textarea rows="3" value={f.remarks || ''} onChange={set('remarks')} placeholder="Initial notes or discussion summary" />
      </label>
      <div className="row gap wrap">
        <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save lead'}</button>
        <button type="button" className="btn" onClick={() => nav(-1)}>Cancel</button>
      </div>
      {!id && <p className="hint">New leads start with the status “Created”.</p>}
    </form>
  );
}
