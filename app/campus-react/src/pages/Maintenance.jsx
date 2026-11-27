import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { Card, Alert, Empty, Kpi, Modal, SkeletonTable } from '../components/ui.jsx';

const SEV = ['Low', 'Medium', 'High', 'Critical'];
const sevBadge = { Low: 'b-ok', Medium: 'b-warn', High: 'b-warn', Critical: 'b-bad' };
const statusBadge = (s) => {
  const v = String(s || '').toLowerCase();
  if (v === 'completed') return 'b-ok';
  if (v === 'in progress' || v === 'in_progress') return 'b-info';
  return 'b-warn';
};

const summarizeReport = (r) =>
  r.issue_summary
  || (Array.isArray(r.checklist) && r.checklist[0]?.check_item)
  || r.category
  || 'Equipment inspection log';

export default function Maintenance({ ctx }) {
  const { resources, isAdmin, toast, pushLog } = ctx;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [down, setDown] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sevFilter, setSevFilter] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [f, setF] = useState({ resource_id: '', issue_summary: '', severity: 'Low', technician: '', total_cost_usd: '', downtime_hours: '' });

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.reports());
      setDown(false);
    } catch {
      setDown(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const r = resources.find((x) => String(x.resource_id) === f.resource_id);
    if (!r) return setErr('Please select a resource.');
    if (!f.issue_summary.trim()) return setErr('Please enter an issue summary.');
    if (!f.technician.trim()) return setErr('Please enter the assigned technician name.');

    setBusy(true);
    try {
      await api.addReport({
        resource_id: r.resource_id,
        resource_code: r.resource_code,
        resource_name: r.resource_name,
        category: r.resource_type,
        issue_summary: f.issue_summary.trim(),
        severity: f.severity,
        technician: f.technician.trim(),
        total_cost_usd: f.total_cost_usd || 0,
        downtime_hours: f.downtime_hours || 0
      });
      toast('Maintenance report saved to MongoDB');
      pushLog('Maintenance report', `${r.resource_name} · ${f.severity}`);
      setF({ ...f, issue_summary: '', technician: '', total_cost_usd: '', downtime_hours: '' });
      await load();
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(report, nextStatus) {
    const id = report.report_id || report._id;
    setUpdatingId(id);
    try {
      await api.updateReportStatus(id, nextStatus);
      toast(`Report ${report.report_id} marked ${nextStatus}`);
      pushLog('Report status updated', `${report.report_id} → ${nextStatus}`);
      await load();
      if (selected && (selected.report_id === report.report_id || selected._id === report._id)) {
        setSelected({ ...selected, status: nextStatus });
      }
    } catch (x) {
      toast(x.message, true);
    } finally {
      setUpdatingId(null);
    }
  }

  const reports = data?.reports || [];
  const filteredReports = useMemo(() => reports.filter((r) => {
    if (sevFilter && r.severity !== sevFilter) return false;
    if (!q.trim()) return true;
    const hay = [
      r.report_id,
      r.equipment_name,
      r.resource_name,
      r.resource_code,
      summarizeReport(r),
      r.technician?.name
    ].join(' ').toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  }), [reports, sevFilter, q]);

  const bySev = data?.breakdown?.by_severity || [];
  const max = Math.max(1, ...bySev.map((s) => s.count));
  const cost = reports.reduce((a, r) => a + (Number(r.total_cost_usd) || 0), 0);
  const downtime = reports.reduce((a, r) => a + (Number(r.downtime_hours) || 0), 0);
  const open = reports.filter((r) => String(r.status).toLowerCase() !== 'completed').length;

  return (
    <>
      {down && (
        <Alert type="bad">
          MongoDB is currently unreachable. Start the MongoDB service and click Refresh.
        </Alert>
      )}

      <div className="grid g4">
        <Kpi label="Total reports" value={loading && !data ? '—' : reports.length} note="Stored in MongoDB" />
        <Kpi label="Open issues" value={loading && !data ? '—' : open} note="Pending completion" alert={open > 0} />
        <Kpi label="Total cost" value={`$${cost.toFixed(0)}`} note="Cumulative maintenance" />
        <Kpi label="Downtime" value={`${downtime.toFixed(1)} h`} note="Combined equipment hours" />
      </div>

      <div className="grid g2">
        <Card
          title="Maintenance reports"
          sub="Click any row to inspect sensor telemetry, checklist, and parts replaced"
          actions={
            <button className="btn ghost small" onClick={load} disabled={loading}>
              {loading ? 'Loading…' : 'Refresh'}
            </button>
          }
          flush
        >
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)', display: 'grid', gap: 10 }}>
            <div className="search-wrap">
              <input
                aria-label="Search maintenance reports"
                placeholder="Search by report ID, equipment, issue, or technician…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              {q && (
                <button type="button" className="search-clear" onClick={() => setQ('')} aria-label="Clear search">
                  ×
                </button>
              )}
            </div>
            <div className="chips">
              {['', ...SEV].map((sv) => (
                <button key={sv || 'all'} type="button" className={`chip ${sevFilter === sv ? 'on' : ''}`} onClick={() => setSevFilter(sv)}>
                  {sv || 'All severities'}
                </button>
              ))}
            </div>
          </div>

          {loading && !data ? (
            <SkeletonTable rows={5} />
          ) : filteredReports.length === 0 ? (
            <Empty title="No maintenance reports found">
              {reports.length === 0 ? 'Use the form on the right to log your first issue.' : 'Try clearing the search or severity filter.'}
            </Empty>
          ) : (
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Equipment</th>
                    <th>Summary</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Technician</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.map((r) => (
                    <tr
                      key={r._id || r.report_id}
                      className="row-click"
                      onClick={() => setSelected(r)}
                    >
                      <td>
                        <b>{r.equipment_name || r.resource_name}</b>
                        <div className="muted sm mono">{r.report_id}</div>
                      </td>
                      <td className="sm">{summarizeReport(r)}</td>
                      <td><span className={`badge ${sevBadge[r.severity] || 'b-gray'}`}>{r.severity}</span></td>
                      <td><span className={`badge ${statusBadge(r.status)}`}>{r.status}</span></td>
                      <td className="sm">{r.technician?.name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="grid">
          <Card title="Breakdown by severity" sub="Live MongoDB aggregation ($facet)">
            {bySev.length === 0 ? (
              <p className="muted">No severity data available.</p>
            ) : (
              bySev.map((s) => (
                <div className="bar-row" key={s.severity}>
                  <span>{s.severity}</span>
                  <div className="bar"><span className={`sev-${s.severity}`} style={{ width: `${(s.count / max) * 100}%` }} /></div>
                  <b className="mono">{s.count}</b>
                </div>
              ))
            )}
          </Card>

          <Card title="Log new issue" sub="Save a new maintenance record to MongoDB">
            <form onSubmit={submit} noValidate>
              <Alert type="bad">{err}</Alert>
              <div className="field">
                <label htmlFor="mr">Resource</label>
                <select id="mr" value={f.resource_id} onChange={set('resource_id')}>
                  <option value="">Select resource…</option>
                  {resources.map((r) => <option key={r.resource_id} value={r.resource_id}>{r.resource_name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="is">Issue summary</label>
                <input id="is" value={f.issue_summary} onChange={set('issue_summary')} placeholder="e.g. Coolant pump vibration or thermal spike" />
              </div>
              <div className="row2">
                <div className="field">
                  <label htmlFor="sv">Severity</label>
                  <select id="sv" value={f.severity} onChange={set('severity')}>
                    {SEV.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="tc">Technician</label>
                  <input id="tc" value={f.technician} onChange={set('technician')} placeholder="e.g. Ramesh Yadav" />
                </div>
                <div className="field">
                  <label htmlFor="co">Cost (USD)</label>
                  <input id="co" type="number" min="0" step="0.01" value={f.total_cost_usd} onChange={set('total_cost_usd')} placeholder="0" />
                </div>
                <div className="field">
                  <label htmlFor="dt">Downtime (hrs)</label>
                  <input id="dt" type="number" min="0" step="0.5" value={f.downtime_hours} onChange={set('downtime_hours')} placeholder="0" />
                </div>
              </div>
              <button className="btn block" disabled={busy}>
                {busy ? 'Saving…' : 'Save maintenance report'}
              </button>
            </form>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.equipment_name || selected.resource_name} · ${selected.report_id}` : ''}
        footer={
          selected && isAdmin ? (
            <>
              {['Open', 'In Progress', 'Completed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`btn small ${selected.status === st ? '' : 'ghost'}`}
                  disabled={updatingId === (selected.report_id || selected._id) || selected.status === st}
                  onClick={() => changeStatus(selected, st)}
                >
                  Mark {st}
                </button>
              ))}
            </>
          ) : null
        }
      >
        {selected && (
          <>
            <div className="kv-grid">
              <div className="kv"><small>Severity</small><b>{selected.severity}</b></div>
              <div className="kv"><small>Status</small><b>{selected.status}</b></div>
              <div className="kv"><small>Technician</small><b>{selected.technician?.name || '—'}</b></div>
              <div className="kv"><small>Cost / Downtime</small><b className="mono">${Number(selected.total_cost_usd || 0).toFixed(2)} · {selected.downtime_hours || 0}h</b></div>
            </div>

            {selected.issue_summary && (
              <div>
                <h4 style={{ fontSize: 13, marginBottom: 4 }}>Issue summary</h4>
                <p className="sm">{selected.issue_summary}</p>
              </div>
            )}

            {(selected.sensor_telemetry || selected.telemetry) && Object.keys(selected.sensor_telemetry || selected.telemetry).length > 0 && (
              <div>
                <h4 style={{ fontSize: 13, marginBottom: 6 }}>Sensor telemetry</h4>
                <div className="kv-grid">
                  {Object.entries(selected.sensor_telemetry || selected.telemetry).map(([k, v]) => (
                    <div className="kv" key={k}>
                      <small>{k.replace(/_/g, ' ')}</small>
                      <b className="mono">{String(v)}</b>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(selected.checklist) && selected.checklist.length > 0 && (
              <div>
                <h4 style={{ fontSize: 13, marginBottom: 6 }}>Inspection checklist</h4>
                <div style={{ display: 'grid', gap: 6 }}>
                  {selected.checklist.map((item, idx) => (
                    <div key={idx} className={`check-item ${item.passed ? 'pass' : 'fail'}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <b>{item.check_item}</b>
                        <span className={`badge ${item.passed ? 'b-ok' : 'b-bad'}`}>{item.passed ? 'Passed' : 'Failed'}</span>
                      </div>
                      {item.notes && <div className="muted sm" style={{ marginTop: 3 }}>{item.notes}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(selected.parts_replaced) && selected.parts_replaced.length > 0 && (
              <div>
                <h4 style={{ fontSize: 13, marginBottom: 6 }}>Parts replaced</h4>
                <div style={{ display: 'grid', gap: 6 }}>
                  {selected.parts_replaced.map((p, idx) => (
                    <div key={idx} className="slot-item">
                      <span><b>{p.part_name}</b> <span className="code">{p.part_code}</span></span>
                      <span className="mono">{p.quantity} × ${p.unit_cost}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  );
}
