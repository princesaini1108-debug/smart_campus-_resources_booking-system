import { useEffect } from 'react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDT(s) {
  if (!s) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(s));
  if (!m) return String(s).slice(0, 16);
  const mon = MONTHS[Number(m[2]) - 1] || m[2];
  return `${Number(m[3])} ${mon}, ${m[4]}:${m[5]}`;
}

export function fmtRange(start, end) {
  if (!start) return '—';
  if (!end) return fmtDT(start);
  const ms = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(start));
  const me = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(end));
  if (ms && me && ms[1] === me[1] && ms[2] === me[2] && ms[3] === me[3]) {
    const mon = MONTHS[Number(ms[2]) - 1] || ms[2];
    return `${Number(ms[3])} ${mon}, ${ms[4]}:${ms[5]} – ${me[4]}:${me[5]}`;
  }
  return `${fmtDT(start)} → ${fmtDT(end)}`;
}

export const toSql = (v) => (v && v.length === 16 ? `${v.replace('T', ' ')}:00` : String(v || '').replace('T', ' '));
export const pad = (n) => String(n).padStart(2, '0');
export const toLocalInput = (d) => {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const parseValidDate = (v) => {
  if (!v) return null;
  const d = new Date(String(v).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? null : d;
};

export const isAvail = (s) => ['available', 'active'].includes(String(s || '').toLowerCase());
export const isApproved = (s) => ['confirmed', 'approved'].includes(String(s || '').toLowerCase());

export function ResourceBadge({ status }) {
  const s = String(status || '').toLowerCase();
  if (isAvail(s)) return <span className="badge b-ok">Available</span>;
  if (s.includes('maint')) return <span className="badge b-warn">Under maintenance</span>;
  if (s === 'occupied') return <span className="badge b-info">Occupied</span>;
  return <span className="badge b-bad">{status ? s.replace(/_/g, ' ') : 'Unavailable'}</span>;
}

export function BookingBadge({ status }) {
  const s = String(status || '').toLowerCase();
  if (s === 'pending') return <span className="badge b-warn">Pending</span>;
  if (isApproved(s)) return <span className="badge b-ok">Approved</span>;
  if (s === 'completed') return <span className="badge b-info">Completed</span>;
  if (s === 'cancelled') return <span className="badge b-gray">Cancelled</span>;
  return <span className="badge b-bad">{s ? s[0].toUpperCase() + s.slice(1) : 'Unknown'}</span>;
}

export const Empty = ({ title, children }) => (
  <div className="empty">
    <b>{title}</b>
    <div>{children}</div>
  </div>
);

export const Kpi = ({ label, value, note, alert }) => (
  <div className={`card kpi ${alert ? 'alert' : ''}`}>
    <small>{label}</small>
    <b className="mono">{value}</b>
    <span>{note}</span>
  </div>
);

export const Card = ({ title, sub, actions, children, flush }) => (
  <section className="card">
    {(title || actions) && (
      <div className="card-h">
        <div>
          <h2>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {actions && <div className="chips">{actions}</div>}
      </div>
    )}
    <div className={flush ? '' : 'card-b'}>{children}</div>
  </section>
);

export const Alert = ({ type, children }) => (
  children ? <div className={`alert ${type}`} role="alert">{children}</div> : null
);

export function SkeletonTable({ rows = 4 }) {
  return (
    <div style={{ padding: 20, display: 'grid', gap: 12 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: 22, width: `${88 - i * 6}%` }} />
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, small = false, footer, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={`modal ${small ? 'sm-modal' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-h">
          <h3>{title}</h3>
          <button type="button" className="btn ghost small" onClick={onClose} aria-label="Close modal">✕</button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', danger = true, busy = false, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      small
      footer={
        <>
          <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>Keep</button>
          <button type="button" className={`btn ${danger ? 'danger' : ''}`} disabled={busy} onClick={onConfirm}>
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--ink-2)' }}>{message}</p>
    </Modal>
  );
}
