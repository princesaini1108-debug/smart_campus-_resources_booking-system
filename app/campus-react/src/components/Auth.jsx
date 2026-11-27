import { useState } from 'react';
import { api, session } from '../api.js';
import { Alert } from './ui.jsx';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('signin');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [f, setF] = useState({ first_name: '', last_name: '', email: '', password: '' });

  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    if (fieldErr[k]) setFieldErr({ ...fieldErr, [k]: '' });
  };

  function validate() {
    const errs = {};
    const email = f.email.trim();
    if (mode === 'signup') {
      if (!f.first_name.trim()) errs.first_name = 'First name is required.';
      if (!f.last_name.trim()) errs.last_name = 'Last name is required.';
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Enter a valid email address.';
    }
    if (!f.password) {
      errs.password = 'Password is required.';
    } else if (mode === 'signup' && f.password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }
    setFieldErr(errs);
    return Object.keys(errs).length === 0;
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setInfo('');
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === 'signin') {
        const r = await api.login(f.email.trim(), f.password);
        session.save(r.token, r.user);
        onLogin(r.user);
      } else {
        await api.signup({
          first_name: f.first_name.trim(),
          last_name: f.last_name.trim(),
          email: f.email.trim(),
          password: f.password
        });
        setMode('signin');
        setF({ ...f, password: '' });
        setFieldErr({});
        setInfo('Account created successfully. Please sign in.');
      }
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(email, password) {
    setMode('signin');
    setErr('');
    setInfo('');
    setFieldErr({});
    setF({ ...f, email, password });
  }

  return (
    <div className="auth">
      <aside className="auth-art">
        <div className="logo">
          <div className="logo-mark">SC</div>
          <div>
            <b>Smart Campus</b>
            <span>Resource &amp; Lab Booking</span>
          </div>
        </div>
        <div>
          <h1>Book labs, seminar halls, and GPU servers in one place.</h1>
          <p>
            Slot conflicts are enforced directly at the MySQL transaction level so two users can never
            double-book the same campus resource.
          </p>
        </div>
        <div className="auth-points">
          <div>Real-time availability and occupied slot previews</div>
          <div>Admin approval workflow with full audit trail</div>
          <div>MongoDB-powered equipment maintenance tracking</div>
        </div>
      </aside>

      <main className="auth-form">
        <form className="auth-box" onSubmit={submit} noValidate>
          <h2>{mode === 'signin' ? 'Sign in' : 'Create your account'}</h2>
          <p>{mode === 'signin' ? 'Access your campus reservations and live schedules.' : 'New registrations are created with the Student role.'}</p>

          <Alert type="bad">{err}</Alert>
          <Alert type="ok">{info}</Alert>

          {mode === 'signup' && (
            <div className="row2">
              <div className="field">
                <label htmlFor="fn">First name</label>
                <input
                  id="fn"
                  className={fieldErr.first_name ? 'invalid' : ''}
                  value={f.first_name}
                  onChange={set('first_name')}
                  autoComplete="given-name"
                />
                {fieldErr.first_name && <span className="field-err">{fieldErr.first_name}</span>}
              </div>
              <div className="field">
                <label htmlFor="ln">Last name</label>
                <input
                  id="ln"
                  className={fieldErr.last_name ? 'invalid' : ''}
                  value={f.last_name}
                  onChange={set('last_name')}
                  autoComplete="family-name"
                />
                {fieldErr.last_name && <span className="field-err">{fieldErr.last_name}</span>}
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="em">Email</label>
            <input
              id="em"
              type="email"
              className={fieldErr.email ? 'invalid' : ''}
              value={f.email}
              onChange={set('email')}
              autoComplete="email"
              placeholder="name@campus.edu"
            />
            {fieldErr.email && <span className="field-err">{fieldErr.email}</span>}
          </div>

          <div className="field">
            <label htmlFor="pw">Password</label>
            <div className="pw-wrap">
              <input
                id="pw"
                type={showPw ? 'text' : 'password'}
                className={fieldErr.password ? 'invalid' : ''}
                value={f.password}
                onChange={set('password')}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowPw(!showPw)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>
            {fieldErr.password && <span className="field-err">{fieldErr.password}</span>}
          </div>

          <button className="btn block" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>

          <p style={{ textAlign: 'center', marginTop: 16, color: 'var(--muted)' }}>
            {mode === 'signin' ? 'Need a new account?' : 'Already have an account?'}{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setErr('');
                setInfo('');
                setFieldErr({});
              }}
            >
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </button>
          </p>

          {mode === 'signin' && (
            <div className="demo">
              <div><b>Quick demo accounts:</b></div>
              <div className="chips">
                <button
                  type="button"
                  className="chip"
                  onClick={() => fillDemo('admin@gmail.com', '12345678')}
                >
                  Fill Admin (admin@gmail.com)
                </button>
                <button
                  type="button"
                  className="chip"
                  onClick={() => fillDemo('rohan.mehta@student.campus.edu', 'password')}
                >
                  Fill Student (Rohan)
                </button>
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
