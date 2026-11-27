import { useMemo, useState } from 'react';
import { api } from '../api.js';
import { Alert, Card, Empty, SkeletonTable, fmtRange, parseValidDate } from '../components/ui.jsx';

const QUICK_REMARKS = ['Verified & approved', 'Approved for academic use', 'Slot conflict detected', 'Scheduled maintenance'];

export default function Approvals({ ctx }) {
  const { bookings, loading, reload, toast, pushLog, user } = ctx;
  const pending = useMemo(
    () => bookings.filter((b) => String(b.status).toLowerCase() === 'pending'),
    [bookings]
  );
  const confirmed = useMemo(
    () => bookings.filter((b) => String(b.status).toLowerCase() === 'confirmed'),
    [bookings]
  );

  const [remarks, setRemarks] = useState({});
  const [cardErr, setCardErr] = useState({});
  const [busy, setBusy] = useState(null);

  const conflictMap = useMemo(() => {
    const map = {};
    for (const p of pending) {
      const ps = parseValidDate(p.start_time);
      const pe = parseValidDate(p.end_time);
      if (!ps || !pe || !p.resource_id) continue;
      const hit = confirmed.find((c) => {
        if (Number(c.resource_id) !== Number(p.resource_id)) return false;
        const cs = parseValidDate(c.start_time);
        const ce = parseValidDate(c.end_time);
        return cs && ce && ps < ce && pe > cs;
      });
      if (hit) map[p.booking_id] = hit;
    }
    return map;
  }, [pending, confirmed]);

  async function decide(b, decision) {
    setBusy(b.booking_id);
    setCardErr((prev) => ({ ...prev, [b.booking_id]: '' }));
    try {
      await api.decide(b.booking_id, decision, (remarks[b.booking_id] || '').trim() || null);
      toast(decision === 'approved' ? `Booking #${b.booking_id} approved` : `Booking #${b.booking_id} rejected`);
      pushLog(decision === 'approved' ? 'Approved' : 'Rejected', `#${b.booking_id} · ${b.resource_name} · by ${user.full_name}`);
      await reload();
    } catch (e) {
      setCardErr((prev) => ({ ...prev, [b.booking_id]: e.message }));
      toast(e.message, true);
      pushLog('Decision failed', `#${b.booking_id} · ${e.message}`, true);
    } finally {
      setBusy(null);
    }
  }

  if (loading && !bookings.length) return <Card flush><SkeletonTable rows={4} /></Card>;
  if (!pending.length) {
    return (
      <Card>
        <Empty title="Approval queue is clear">
          No pending booking requests right now. New student requests will appear here automatically.
        </Empty>
      </Card>
    );
  }

  return (
    <div className="grid g3">
      {pending.map((b) => {
        const conflict = conflictMap[b.booking_id];
        const err = cardErr[b.booking_id];
        return (
          <article key={`${b.booking_id}-${b.resource_id ?? 'x'}`} className={`card res ${conflict ? 'warn-card' : ''}`}>
            <div className="res-top">
              <div>
                <h3>{b.resource_name || 'Resource'}</h3>
                {b.resource_code && <span className="code">{b.resource_code}</span>}
              </div>
              <span className="mono muted">#{b.booking_id}</span>
            </div>

            <div>
              <b>{b.booked_by}</b>
              <div className="muted sm">{b.user_email}</div>
            </div>

            <div className="mono sm">{fmtRange(b.start_time, b.end_time)}</div>
            <p>{b.purpose || 'No purpose provided.'}</p>

            {conflict && (
              <div className="warn-box">
                Overlaps confirmed booking #{conflict.booking_id} ({fmtRange(conflict.start_time, conflict.end_time)})
              </div>
            )}

            <Alert type="bad">{err}</Alert>

            <div className="chips">
              {QUICK_REMARKS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className="chip"
                  style={{ fontSize: 11.5, padding: '3px 9px' }}
                  onClick={() => setRemarks({ ...remarks, [b.booking_id]: r })}
                >
                  {r}
                </button>
              ))}
            </div>

            <input
              aria-label={`Remarks for booking #${b.booking_id}`}
              placeholder="Optional remarks for requester…"
              value={remarks[b.booking_id] || ''}
              onChange={(e) => setRemarks({ ...remarks, [b.booking_id]: e.target.value })}
            />

            <div className="row2">
              <button
                className="btn"
                disabled={busy === b.booking_id}
                onClick={() => decide(b, 'approved')}
              >
                {busy === b.booking_id ? 'Processing…' : 'Approve'}
              </button>
              <button
                className="btn ghost"
                disabled={busy === b.booking_id}
                onClick={() => decide(b, 'rejected')}
              >
                Reject
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
