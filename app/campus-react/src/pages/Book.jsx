import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { Card, Alert, ResourceBadge, BookingBadge, isAvail, toSql, toLocalInput, parseValidDate, fmtRange } from '../components/ui.jsx';

function makeDefaultStart() {
  const tomorrow = new Date(Date.now() + 864e5);
  tomorrow.setHours(10, 0, 0, 0);
  return tomorrow;
}

export default function Book({ ctx }) {
  const { resources, pick, setPick, reload, toast, pushLog, user, go } = ctx;
  const open = useMemo(() => resources.filter((r) => isAvail(r.status)), [resources]);
  const initialStart = useMemo(() => makeDefaultStart(), []);

  const [rid, setRid] = useState(pick ? String(pick) : '');
  const [start, setStart] = useState(toLocalInput(initialStart));
  const [end, setEnd] = useState(toLocalInput(new Date(initialStart.getTime() + 36e5)));
  const [purpose, setPurpose] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [schedule, setSchedule] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    if (pick) {
      setRid(String(pick));
    } else if (!rid && open.length) {
      setRid(String(open[0].resource_id));
    }
  }, [pick, open, rid]);

  useEffect(() => {
    if (!rid) {
      setSchedule([]);
      return undefined;
    }
    let active = true;
    setLoadingSlots(true);
    api.resourceSchedule(rid)
      .then((res) => { if (active) setSchedule(res.slots || []); })
      .catch(() => { if (active) setSchedule([]); })
      .finally(() => { if (active) setLoadingSlots(false); });
    return () => { active = false; };
  }, [rid]);

  const res = resources.find((r) => String(r.resource_id) === String(rid));
  const startDate = parseValidDate(start);
  const endDate = parseValidDate(end);
  const hours = startDate && endDate ? (endDate - startDate) / 36e5 : 0;

  const conflictingSlots = useMemo(() => {
    if (!startDate || !endDate || endDate <= startDate) return [];
    return schedule.filter((slot) => {
      const s = parseValidDate(slot.start_time);
      const e = parseValidDate(slot.end_time);
      return s && e && startDate < e && endDate > s;
    });
  }, [schedule, startDate, endDate]);

  function applyDuration(h) {
    const base = parseValidDate(start) || makeDefaultStart();
    if (!parseValidDate(start)) setStart(toLocalInput(base));
    const nextEnd = toLocalInput(new Date(base.getTime() + h * 36e5));
    if (nextEnd) setEnd(nextEnd);
  }

  function applyPreset(dayOffset, hour) {
    const d = new Date(Date.now() + dayOffset * 864e5);
    d.setHours(hour, 0, 0, 0);
    if (dayOffset === 0 && d <= new Date()) {
      d.setTime(Date.now() + 36e5);
      d.setMinutes(0, 0, 0);
    }
    const lenMs = hours > 0 ? hours * 36e5 : 36e5;
    setStart(toLocalInput(d));
    setEnd(toLocalInput(new Date(d.getTime() + lenMs)));
    setErr('');
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (!rid) return setErr('Please select an available resource.');
    if (!startDate || !endDate) return setErr('Please select valid start and end dates.');
    if (endDate <= startDate) return setErr('End time must be strictly after start time.');
    if (conflictingSlots.length > 0) {
      return setErr(`Time window overlaps with an existing ${conflictingSlots[0].status} booking (#${conflictingSlots[0].booking_id}). Choose another slot.`);
    }

    setBusy(true);
    try {
      const s = toSql(start);
      const en = toSql(end);
      const r = await api.createBooking({
        resource_id: Number(rid),
        booking_date: s.slice(0, 10),
        start_time: s,
        end_time: en,
        purpose: purpose.trim() || null
      });
      toast(`Booking #${r.booking_id} submitted — pending admin approval.`);
      pushLog('Booking created', `#${r.booking_id} · ${res?.resource_name} · ${user.full_name}`);
      setPick(null);
      await reload();
      go('bookings');
    } catch (x) {
      setErr(x.status === 409 ? `Slot unavailable: ${x.message}` : x.message);
      pushLog(x.status === 409 ? '409 Conflict' : 'Booking failed', x.message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid g2">
      <Card title="New booking" sub="Choose a resource and non-overlapping time window">
        <form onSubmit={submit} noValidate>
          <Alert type="bad">{err}</Alert>

          <div className="field">
            <label htmlFor="r">Resource</label>
            <select
              id="r"
              value={rid}
              onChange={(e) => { setRid(e.target.value); setPick(e.target.value ? Number(e.target.value) : null); setErr(''); }}
            >
              {open.length === 0 && <option value="">No resources currently available</option>}
              {open.map((r) => (
                <option key={r.resource_id} value={r.resource_id}>
                  {r.resource_name} ({r.resource_code})
                </option>
              ))}
            </select>
          </div>

          <div className="chips" style={{ marginBottom: 12 }}>
            <span className="muted sm">Quick start:</span>
            <button type="button" className="chip" onClick={() => applyPreset(0, new Date().getHours() + 1)}>Today +1h</button>
            <button type="button" className="chip" onClick={() => applyPreset(1, 10)}>Tomorrow 10:00</button>
            <button type="button" className="chip" onClick={() => applyPreset(1, 14)}>Tomorrow 14:00</button>
          </div>

          <div className="row2">
            <div className="field">
              <label htmlFor="s">Start</label>
              <input
                id="s"
                type="datetime-local"
                value={start}
                onChange={(e) => { setStart(e.target.value); setErr(''); }}
              />
            </div>
            <div className="field">
              <label htmlFor="e">End</label>
              <input
                id="e"
                type="datetime-local"
                value={end}
                onChange={(e) => { setEnd(e.target.value); setErr(''); }}
              />
            </div>
          </div>

          <div className="chips" style={{ marginBottom: 14 }}>
            <span className="muted sm">Duration:</span>
            {[1, 2, 3, 4].map((h) => (
              <button
                type="button"
                key={h}
                className={`chip ${Math.abs(hours - h) < 0.05 ? 'on' : ''}`}
                onClick={() => applyDuration(h)}
              >
                {h} hr
              </button>
            ))}
          </div>

          {conflictingSlots.length > 0 && (
            <div className="warn-box" style={{ marginBottom: 14 }}>
              Heads up: Your selected window overlaps {conflictingSlots.length} existing reservation
              {conflictingSlots.length > 1 ? 's' : ''} ({fmtRange(conflictingSlots[0].start_time, conflictingSlots[0].end_time)}).
            </div>
          )}

          <div className="field">
            <label htmlFor="p">
              <span>Purpose</span>
              <span className="muted">{purpose.length}/255</span>
            </label>
            <textarea
              id="p"
              rows="3"
              maxLength={255}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. ML model training, robotics calibration, capstone demo"
            />
          </div>

          <button className="btn block" disabled={busy || !rid}>
            {busy ? 'Submitting…' : 'Submit booking request'}
          </button>
        </form>
      </Card>

      <div className="grid">
        <Card title="Booking summary" sub="Review resource details before submitting">
          {res ? (
            <>
              <div className="res-top">
                <div>
                  <h3>{res.resource_name}</h3>
                  <span className="code">{res.resource_code}</span>
                </div>
                <ResourceBadge status={res.status} />
              </div>
              <div className="facts" style={{ margin: '10px 0 12px' }}>
                <span>{res.resource_type}</span>
                <span>{[res.building_name, res.room_number].filter(Boolean).join(' ') || 'Campus'}</span>
                <span>Capacity {res.capacity ?? '—'}</span>
              </div>
              <p className="muted">{res.description || 'No description provided.'}</p>
              <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '16px 0' }} />
              <div className="facts">
                <span>Duration: <b className="mono">{hours > 0 ? `${hours.toFixed(1)} hr` : 'Invalid range'}</b></span>
                <span>Requester: <b>{user.full_name}</b></span>
              </div>
              <p className="sm muted" style={{ marginTop: 10 }}>
                New requests enter the <b>Pending</b> queue until an administrator approves or rejects them.
              </p>
            </>
          ) : (
            <p className="muted">Select a resource to see its summary.</p>
          )}
        </Card>

        <Card title="Occupied &amp; pending slots" sub="Active reservations for the selected resource">
          {loadingSlots ? (
            <p className="muted sm">Checking resource calendar…</p>
          ) : schedule.length === 0 ? (
            <p className="muted sm">No upcoming or recent overlapping slots reserved for this resource.</p>
          ) : (
            <div className="slot-list">
              {schedule.map((slot) => {
                const isHit = conflictingSlots.some((c) => c.booking_id === slot.booking_id);
                return (
                  <div key={slot.booking_id} className={`slot-item ${isHit ? 'hit' : ''}`}>
                    <span className="mono">{fmtRange(slot.start_time, slot.end_time)}</span>
                    <BookingBadge status={slot.status} />
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
