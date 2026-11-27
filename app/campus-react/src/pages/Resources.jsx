import { useMemo, useState } from 'react';
import { api } from '../api.js';
import { Card, ResourceBadge, Empty, SkeletonTable, isAvail } from '../components/ui.jsx';

export default function Resources({ ctx }) {
  const { resources, loading, isAdmin, go, setPick, reload, toast, pushLog } = ctx;
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState(isAdmin ? 'table' : 'cards');
  const [busyId, setBusyId] = useState(null);

  const types = useMemo(
    () => [...new Set(resources.map((r) => r.resource_type).filter(Boolean))].sort(),
    [resources]
  );

  const list = useMemo(() => resources.filter((r) => {
    const hay = [r.resource_name, r.resource_code, r.resource_type, r.building_name, r.room_number, r.description]
      .join(' ')
      .toLowerCase();
    if (q && !hay.includes(q.toLowerCase())) return false;
    if (type && r.resource_type !== type) return false;
    if (status === 'available' && !isAvail(r.status)) return false;
    if (status === 'maintenance' && isAvail(r.status)) return false;
    return true;
  }), [resources, q, type, status]);

  const where = (r) =>
    [r.building_name, r.floor_number != null ? `Floor ${r.floor_number}` : '', r.room_number && `Room ${r.room_number}`]
      .filter(Boolean)
      .join(', ') || 'Campus';

  async function toggleStatus(r, nextStatus) {
    setBusyId(r.resource_id);
    try {
      await api.setResourceStatus(r.resource_id, nextStatus);
      toast(`${r.resource_name} marked as ${nextStatus.replace(/_/g, ' ')}.`);
      pushLog('Resource status updated', `${r.resource_code} → ${nextStatus}`);
      await reload();
    } catch (e) {
      toast(e.message, true);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <Card>
        <div className="row2" style={{ gridTemplateColumns: '2fr 1fr' }}>
          <div className="search-wrap">
            <input
              aria-label="Search resources"
              placeholder="Search by name, code, building, or room…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button type="button" className="search-clear" onClick={() => setQ('')} aria-label="Clear search">
                ×
              </button>
            )}
          </div>
          <select aria-label="Filter by category" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All categories</option>
            {types.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>

        <div className="chips" style={{ marginTop: 12 }}>
          {[['', 'All'], ['available', 'Available'], ['maintenance', 'Unavailable / Maintenance']].map(([v, l]) => (
            <button key={v} className={`chip ${status === v ? 'on' : ''}`} onClick={() => setStatus(v)}>{l}</button>
          ))}
          <div className="chips" style={{ marginLeft: 'auto' }}>
            <span className="muted sm">{list.length} resource{list.length === 1 ? '' : 's'}</span>
            <button type="button" className={`chip ${view === 'cards' ? 'on' : ''}`} onClick={() => setView('cards')}>Cards</button>
            <button type="button" className={`chip ${view === 'table' ? 'on' : ''}`} onClick={() => setView('table')}>Table</button>
          </div>
        </div>
      </Card>

      {loading && !resources.length ? (
        <Card flush><SkeletonTable rows={5} /></Card>
      ) : list.length === 0 ? (
        <Card>
          <Empty title="No matching resources">
            Try clearing your search or switching category and status filters.
          </Empty>
        </Card>
      ) : view === 'table' ? (
        <Card flush>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Resource</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Capacity</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.resource_id}>
                    <td className="mono muted">#{r.resource_id}</td>
                    <td>
                      <b>{r.resource_name}</b>
                      <div><span className="code">{r.resource_code}</span></div>
                    </td>
                    <td>{r.resource_type}</td>
                    <td className="sm">{where(r)}</td>
                    <td className="mono">{r.capacity ?? '—'}</td>
                    <td><ResourceBadge status={r.status} /></td>
                    <td>
                      <div className="acts">
                        {isAdmin && (
                          <select
                            aria-label={`Change status for ${r.resource_name}`}
                            value={r.status}
                            disabled={busyId === r.resource_id}
                            onChange={(e) => toggleStatus(r, e.target.value)}
                            style={{ width: 'auto', padding: '4px 8px', fontSize: 12.5 }}
                          >
                            <option value="available">Available</option>
                            <option value="under_maintenance">Under maintenance</option>
                            <option value="occupied">Occupied</option>
                            <option value="retired">Retired</option>
                          </select>
                        )}
                        <button
                          className="btn small"
                          disabled={!isAvail(r.status)}
                          onClick={() => { setPick(r.resource_id); go('book'); }}
                        >
                          Book
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid g3">
          {list.map((r) => (
            <article key={r.resource_id} className="card res">
              <div className="res-top">
                <div>
                  <h3>{r.resource_name}</h3>
                  <span className="code">{r.resource_code}</span>
                </div>
                <ResourceBadge status={r.status} />
              </div>
              <div className="facts">
                <span>{r.resource_type}</span>
                <span>{where(r)}</span>
                <span>Capacity {r.capacity ?? '—'}</span>
              </div>
              <p>{r.description || 'No description provided.'}</p>
              <div className="acts" style={{ justifyContent: 'space-between', marginTop: 4 }}>
                {isAdmin && (
                  <button
                    type="button"
                    className="btn ghost small"
                    disabled={busyId === r.resource_id}
                    onClick={() => toggleStatus(r, isAvail(r.status) ? 'under_maintenance' : 'available')}
                  >
                    {isAvail(r.status) ? 'Set maintenance' : 'Mark available'}
                  </button>
                )}
                <button
                  className="btn"
                  style={{ flex: 1 }}
                  disabled={!isAvail(r.status)}
                  onClick={() => { setPick(r.resource_id); go('book'); }}
                >
                  {isAvail(r.status) ? 'Book this resource' : 'Unavailable right now'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
