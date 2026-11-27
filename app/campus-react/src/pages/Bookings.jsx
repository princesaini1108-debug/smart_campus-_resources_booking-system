import { useMemo, useState } from 'react';
import { api } from '../api.js';
import { Card, BookingBadge, ConfirmModal, Empty, SkeletonTable, fmtRange, isApproved } from '../components/ui.jsx';

const FILTERS = [
  ['all', 'All', () => true],
  ['pending', 'Pending', (s) => s === 'pending'],
  ['approved', 'Approved', isApproved],
  ['closed', 'Rejected / Cancelled', (s) => ['rejected', 'cancelled'].includes(s)]
];

export default function Bookings({ ctx }) {
  const { bookings, loading, isAdmin, reload, toast, pushLog, user, go } = ctx;
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);

  const test = FILTERS.find((x) => x[0] === f)[2];
  const rows = useMemo(() => bookings.filter((b) => {
    const s = String(b.status).toLowerCase();
    if (!test(s)) return false;
    if (!q.trim()) return true;
    const hay = [
      `#${b.booking_id}`,
      b.resource_name,
      b.resource_code,
      b.booked_by,
      b.user_email,
      b.purpose,
      b.approval_remarks
    ].join(' ').toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  }), [bookings, f, q, test]);

  async function act(id, fn, okMsg, title) {
    setBusyId(id);
    try {
      await fn();
      toast(okMsg);
      pushLog(title, `Booking #${id} · ${user.full_name}`);
      await reload();
    } catch (e) {
      toast(e.message, true);
      pushLog(`${title} failed`, e.message, true);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Card
        title={isAdmin ? 'All campus bookings' : 'My bookings'}
        sub={isAdmin ? 'All user reservations across campus' : 'Your booking requests, status updates, and reviewer remarks'}
        actions={FILTERS.map(([k, l, t]) => (
          <button key={k} className={`chip ${f === k ? 'on' : ''}`} onClick={() => setF(k)}>
            {l} <span className="mono">{bookings.filter((b) => t(String(b.status).toLowerCase())).length}</span>
          </button>
        ))}
        flush
      >
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap" style={{ flex: '1 1 260px', maxWidth: 420 }}>
            <input
              aria-label="Search bookings"
              placeholder="Search by #ID, resource, user, or purpose…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button type="button" className="search-clear" onClick={() => setQ('')} aria-label="Clear search">
                ×
              </button>
            )}
          </div>
          <span className="muted sm" style={{ marginLeft: 'auto' }}>
            Showing {rows.length} of {bookings.length}
          </span>
        </div>

        {loading && !bookings.length ? (
          <SkeletonTable rows={5} />
        ) : rows.length === 0 ? (
          <Empty title="No bookings match this filter">
            {bookings.length === 0 && !isAdmin ? (
              <button type="button" className="btn small" style={{ marginTop: 10 }} onClick={() => go('resources')}>
                Browse resources
              </button>
            ) : 'Adjust your search query or status filter.'}
          </Empty>
        ) : (
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Resource</th>
                  {isAdmin && <th>Requested by</th>}
                  <th>Time window</th>
                  <th>Purpose &amp; remarks</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => {
                  const s = String(b.status).toLowerCase();
                  const busy = busyId === b.booking_id;
                  return (
                    <tr key={`${b.booking_id}-${b.resource_id ?? 'x'}`}>
                      <td className="mono muted">#{b.booking_id}</td>
                      <td>
                        <b>{b.resource_name || '—'}</b>
                        {b.resource_code && <div><span className="code">{b.resource_code}</span></div>}
                      </td>
                      {isAdmin && (
                        <td>
                          {b.booked_by}
                          <div className="muted sm">{b.user_email}</div>
                        </td>
                      )}
                      <td className="sm mono">{fmtRange(b.start_time, b.end_time)}</td>
                      <td className="sm" style={{ maxWidth: 280 }}>
                        <div>{b.purpose || <span className="muted">No purpose stated</span>}</div>
                        {b.approval_remarks && (
                          <div className="remark-note">Remarks: {b.approval_remarks}</div>
                        )}
                      </td>
                      <td><BookingBadge status={s} /></td>
                      <td>
                        <div className="acts">
                          {isAdmin && s === 'pending' && (
                            <>
                              <button
                                className="btn small"
                                disabled={busy}
                                onClick={() => act(b.booking_id, () => api.decide(b.booking_id, 'approved'), `Booking #${b.booking_id} approved`, 'Approved')}
                              >
                                Approve
                              </button>
                              <button
                                className="btn ghost small"
                                disabled={busy}
                                onClick={() => act(b.booking_id, () => api.decide(b.booking_id, 'rejected'), `Booking #${b.booking_id} rejected`, 'Rejected')}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {(s === 'pending' || s === 'confirmed') && (!isAdmin || s === 'confirmed') && (
                            <button
                              className="btn danger small"
                              disabled={busy}
                              onClick={() => setConfirmCancel(b)}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmModal
        open={Boolean(confirmCancel)}
        title={`Cancel booking #${confirmCancel?.booking_id || ''}?`}
        message={
          confirmCancel
            ? `This will release the reserved time slot for ${confirmCancel.resource_name || 'this resource'} (${fmtRange(confirmCancel.start_time, confirmCancel.end_time)}).`
            : ''
        }
        confirmLabel="Cancel booking"
        busy={Boolean(confirmCancel && busyId === confirmCancel.booking_id)}
        onCancel={() => setConfirmCancel(null)}
        onConfirm={async () => {
          const target = confirmCancel;
          setConfirmCancel(null);
          await act(target.booking_id, () => api.cancelBooking(target.booking_id), `Booking #${target.booking_id} cancelled and slot released`, 'Cancelled');
        }}
      />
    </>
  );
}
