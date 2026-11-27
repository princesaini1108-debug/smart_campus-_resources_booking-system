import { Card, Kpi, BookingBadge, Empty, SkeletonTable, fmtRange, isAvail, isApproved } from '../components/ui.jsx';

export default function Overview({ ctx }) {
  const { user, isAdmin, resources, bookings, loading, logs, go } = ctx;
  const total = resources.length;
  const avail = resources.filter((r) => isAvail(r.status)).length;
  const maint = resources.filter((r) => String(r.status).toLowerCase().includes('maint')).length;
  const pending = bookings.filter((b) => String(b.status).toLowerCase() === 'pending');
  const approved = bookings.filter((b) => isApproved(b.status));
  const pct = total ? Math.round((avail / total) * 100) : 0;
  const recent = bookings.slice(0, 6);

  return (
    <>
      <div className="hero">
        <div className="hero-l">
          <span className="hero-eyebrow">{isAdmin ? 'Administrator overview' : 'Student workspace'}</span>
          <h2>
            {isAdmin
              ? pending.length
                ? `${pending.length} booking request${pending.length > 1 ? 's' : ''} awaiting your review.`
                : 'All pending booking requests are cleared.'
              : `Welcome back, ${user.first_name}. Ready to reserve a lab or resource?`}
          </h2>
          <p>
            {isAdmin
              ? 'Approvals run inside ACID transactions with automatic overlap and maintenance conflict detection.'
              : 'Browse live campus availability, inspect busy time slots, and submit booking requests.'}
          </p>
          <div className="hero-actions">
            <button className="btn primary" onClick={() => go(isAdmin ? 'approvals' : 'resources')}>
              {isAdmin ? 'Open approval queue' : 'Browse resources'}
            </button>
            <button className="btn sec" onClick={() => go('book')}>
              New booking
            </button>
          </div>
        </div>

        <div className="hero-r">
          <div>
            <div className="meter-label">
              <span>Resources available right now</span>
              <b className="mono">{avail} / {total} ({pct}%)</b>
            </div>
            <div className="meter"><span style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="meter-label">
            <span>Under maintenance</span>
            <b className="mono">{maint}</b>
          </div>
          <div className="meter-label">
            <span>{isAdmin ? 'Total campus bookings' : 'My total bookings'}</span>
            <b className="mono">{bookings.length}</b>
          </div>
        </div>
      </div>

      <div className="grid g4">
        <Kpi label="Total resources" value={loading && !total ? '—' : total} note="Registered campus assets" />
        <Kpi label="Available now" value={loading && !total ? '—' : avail} note="Ready for booking" />
        {isAdmin ? (
          <Kpi label="Pending approvals" value={pending.length} note="Awaiting admin review" alert={pending.length > 0} />
        ) : (
          <Kpi label="My pending" value={pending.length} note="Awaiting approval" />
        )}
        <Kpi
          label={isAdmin ? 'Confirmed bookings' : 'My confirmed'}
          value={approved.length}
          note={isAdmin ? 'Active across campus' : 'Approved reservations'}
        />
      </div>

      <div className="grid g2">
        <Card
          title={isAdmin ? 'Latest requests' : 'My latest bookings'}
          sub="Most recent reservation activity"
          actions={<button className="btn ghost small" onClick={() => go('bookings')}>View all</button>}
          flush
        >
          {loading && !bookings.length ? (
            <SkeletonTable rows={4} />
          ) : recent.length === 0 ? (
            <Empty title="No bookings yet">
              {isAdmin ? 'New student requests will appear here.' : 'Browse resources to place your first booking.'}
            </Empty>
          ) : (
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Resource</th>
                    {isAdmin && <th>Requested by</th>}
                    <th>Time window</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((b) => (
                    <tr
                      key={`${b.booking_id}-${b.resource_id ?? 'x'}`}
                      className="row-click"
                      onClick={() => go(b.status === 'pending' && isAdmin ? 'approvals' : 'bookings')}
                    >
                      <td>
                        <b>{b.resource_name || '—'}</b>
                        <div className="sm muted mono">#{b.booking_id}</div>
                      </td>
                      {isAdmin && <td>{b.booked_by}</td>}
                      <td className="sm mono">{fmtRange(b.start_time, b.end_time)}</td>
                      <td><BookingBadge status={b.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Session activity" sub="Actions performed in this session">
          {logs.length === 0 ? (
            <Empty title="No activity yet">Create, approve, or cancel a booking to see live audit notes here.</Empty>
          ) : (
            <div className="feed">
              {logs.slice(0, 10).map((l, i) => (
                <div key={i} className={l.bad ? 'bad' : ''}>
                  <b>{l.title}</b>
                  <div className="muted sm">{l.detail} · {l.time}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
