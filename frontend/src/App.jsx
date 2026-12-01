
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

const API_URL = `${API_BASE_URL}/api/placements`; 

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STATUS_OPTIONS = [
  'Applied',
  'Online Assessment',
  'Technical Interview',
  'HR Round',
  'Selected',
  'Rejected'
];

const emptyForm = () => ({
  company: '',
  role: '',
  package_lpa: '',
  status: 'Applied',
  applied_date: new Date().toISOString().split('T')[0]
});

const inputStyle = {
  padding: '0.65rem',
  borderRadius: '5px',
  border: '1px solid #cbd5e1',
  width: '100%',
  boxSizing: 'border-box'
};

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [placements, setPlacements] = useState([]);

  const [authMode, setAuthMode] = useState('login');
  const [authOpen, setAuthOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState(emptyForm());

  // Check the current login session.
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;

      if (error) {
        setError(error.message);
      }

      setSession(data?.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setError('');
      setMessage('');
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Send the logged-in user's access token to the backend.
  const apiRequest = async (url, options = {}) => {
    const {
      data: { session: currentSession }
    } = await supabase.auth.getSession();

    if (!currentSession?.access_token) {
      throw new Error('Your session has expired. Please log in again.');
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${currentSession.access_token}`,
        ...options.headers
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong.');
    }

    return data;
  };

  // Load placement records for the logged-in student.
  const fetchPlacements = async () => {
    if (!session) return;

    try {
      setLoading(true);
      setError('');

      const data = await apiRequest(API_URL);
      setPlacements(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      fetchPlacements();
    } else {
      setPlacements([]);
    }
  }, [session?.access_token]);

  // Student signup and login.
  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (!email.trim() || !password) {
        throw new Error('Enter your email and password.');
      }

      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password
        });

        if (error) throw error;

        if (!data.session) {
          setMessage(
            'Registration successful. Check your email to confirm your account, then log in.'
          );
        } else {
          setAuthOpen(false);
          setMessage('Account created successfully.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

        if (error) throw error;

        setAuthOpen(false);
        setEmail('');
        setPassword('');
        setMessage('Login successful.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Logout.
  const handleLogout = async () => {
    setError('');
    setMessage('');

    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
    } else {
      setPlacements([]);
      setForm(emptyForm());
    }
  };

  // Add a placement record.
  const handleAdd = async (e) => {
    e.preventDefault();

    if (!form.company.trim() || !form.role.trim()) {
      setError('Company and role are required.');
      return;
    }

    try {
      setError('');
      setMessage('');

      await apiRequest(API_URL, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          package_lpa: form.package_lpa === ''
            ? null
            : Number(form.package_lpa)
        })
      });

      setForm(emptyForm());
      setMessage('Placement application added successfully.');

      await fetchPlacements();
    } catch (err) {
      setError(err.message);
    }
  };

  // Update application status.
  const handleStatusChange = async (id, newStatus) => {
    try {
      setError('');

      await apiRequest(`${API_URL}/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus })
      });

      await fetchPlacements();
    } catch (err) {
      setError(err.message);
    }
  };

  // Delete an application.
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this placement record?')) {
      return;
    }

    try {
      setError('');

      await apiRequest(`${API_URL}/${id}`, {
        method: 'DELETE'
      });

      setMessage('Placement record deleted successfully.');
      await fetchPlacements();
    } catch (err) {
      setError(err.message);
    }
  };

  // Analytics.
  const totalApps = placements.length;

  const activeInterviews = placements.filter((p) =>
    ['Online Assessment', 'Technical Interview', 'HR Round'].includes(p.status)
  ).length;

  const offers = placements.filter(
    (p) => p.status === 'Selected'
  ).length;

  const packages = placements.filter(
    (p) => Number(p.package_lpa) > 0
  );

  const avgPackage = packages.length
    ? (
        packages.reduce(
          (sum, item) => sum + Number(item.package_lpa),
          0
        ) / packages.length
      ).toFixed(1)
    : '0.0';

  // Configuration check.
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return (
      <div style={{ maxWidth: '700px', margin: '3rem auto', padding: '1.5rem', fontFamily: 'system-ui' }}>
        <h2>Supabase configuration missing</h2>
        <p>
          Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
          to your frontend environment file.
        </p>
      </div>
    );
    
  }

  if (authLoading) {
    return (
      <div style={{ textAlign: 'center', marginTop: '5rem', fontFamily: 'system-ui' }}>
        Checking your login session...
      </div>
    );
  }

  // Student dashboard.
  return (
    <div style={{
      fontFamily: 'system-ui, sans-serif',
      maxWidth: '1100px',
      margin: '2rem auto',
      padding: '0 1rem'
    }}>
      <header style={{
        marginBottom: '2rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '1rem',
        flexWrap: 'wrap'
      }}>
        <div>
          <h1 style={{ color: '#0f172a', marginBottom: '0.25rem' }}>
            Campus Placement Tracker
          </h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            Manage your job applications, recruitment stages, and target packages.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{
  display: 'flex',
  alignItems: 'center',
  gap: '0.75rem',
  flexWrap: 'wrap'
}}>
  {session ? (
    <>
      <span style={{ color: '#475569', fontSize: '0.9rem' }}>
        {session.user.email}
      </span>

      <button
        onClick={handleLogout}
        style={{
          padding: '0.6rem 1rem',
          background: '#334155',
          color: '#fff',
          border: 'none',
          borderRadius: '5px',
          cursor: 'pointer'
        }}
      >
        Logout
      </button>
    </>
  ) : (
    <>
      <button
        onClick={() => {
          setAuthMode('login');
          setAuthOpen(true);
          setError('');
          setMessage('');
        }}
        style={{
          padding: '0.6rem 1rem',
          background: '#fff',
          color: '#2563eb',
          border: '1px solid #2563eb',
          borderRadius: '5px',
          cursor: 'pointer',
          fontWeight: '600'
        }}
      >
        Login
      </button>

      <button
        onClick={() => {
          setAuthMode('signup');
          setAuthOpen(true);
          setError('');
          setMessage('');
        }}
        style={{
          padding: '0.6rem 1rem',
          background: '#2563eb',
          color: '#fff',
          border: 'none',
          borderRadius: '5px',
          cursor: 'pointer',
          fontWeight: '600'
        }}
      >
        Sign Up
      </button>
    </>
  )}
           </div>

          <button
            onClick={handleLogout}
            style={{
              padding: '0.6rem 1rem',
              background: '#334155',
              color: '#fff',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" style={{
          padding: '0.75rem',
          background: '#fee2e2',
          color: '#991b1b',
          borderRadius: '6px',
          marginBottom: '1rem'
        }}>
          {error}
        </div>
      )}

      {message && (
        <div role="status" style={{
          padding: '0.75rem',
          background: '#dcfce7',
          color: '#166534',
          borderRadius: '6px',
          marginBottom: '1rem'
        }}>
          {message}
        </div>
      )}

      {!session && (
  <div style={{
    padding: '1.5rem',
    marginBottom: '2rem',
    background: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    textAlign: 'center'
  }}>
    <h2 style={{ color: '#1e3a8a', marginTop: 0 }}>
      Track Your Placement Journey
    </h2>

    <p style={{ color: '#475569' }}>
      Create an account or log in to add placement applications,
      track recruitment progress, and manage your records.
    </p>

    <button
      onClick={() => {
        setAuthMode('signup');
        setAuthOpen(true);
        setError('');
        setMessage('');
      }}
      style={{
        padding: '0.7rem 1.2rem',
        background: '#2563eb',
        color: '#fff',
        border: 'none',
        borderRadius: '5px',
        cursor: 'pointer',
        fontWeight: '600'
      }}
    >
      Get Started
    </button>
  </div>
)}
      
      {session && (
      <>
      {/* Analytics cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1rem',
        marginBottom: '2rem'
      }}>
        <div style={{ background: '#eff6ff', padding: '1rem', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
          <div style={{ fontSize: '0.875rem', color: '#1e40af', fontWeight: '600' }}>
            Total Applications
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1e3a8a', marginTop: '0.25rem' }}>
            {totalApps}
          </div>
        </div>

        <div style={{ background: '#fef3c7', padding: '1rem', borderRadius: '8px', border: '1px solid #fde68a' }}>
          <div style={{ fontSize: '0.875rem', color: '#92400e', fontWeight: '600' }}>
            Active Pipeline
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#78350f', marginTop: '0.25rem' }}>
            {activeInterviews}
          </div>
        </div>

        <div style={{ background: '#dcfce7', padding: '1rem', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
          <div style={{ fontSize: '0.875rem', color: '#166534', fontWeight: '600' }}>
            Offers Received
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#14532d', marginTop: '0.25rem' }}>
            {offers}
          </div>
        </div>

        <div style={{ background: '#f3e8ff', padding: '1rem', borderRadius: '8px', border: '1px solid #e9d5ff' }}>
          <div style={{ fontSize: '0.875rem', color: '#6b21a8', fontWeight: '600' }}>
            Avg Package (LPA)
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#581c87', marginTop: '0.25rem' }}>
            {avgPackage} LPA
          </div>
        </div>
      </div>

      {/* Add placement form */}
      <form onSubmit={handleAdd} style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
        gap: '0.75rem',
        marginBottom: '2rem',
        padding: '1.25rem',
        background: '#f8fafc',
        borderRadius: '8px',
        border: '1px solid #e2e8f0'
      }}>
        <input
          placeholder="Company Name"
          maxLength={120}
          value={form.company}
          onChange={(e) => setForm({ ...form, company: e.target.value })}
          required
          style={inputStyle}
        />

        <input
          placeholder="Role (e.g., SDE)"
          maxLength={120}
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          required
          style={inputStyle}
        />

        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="CTC (LPA)"
          value={form.package_lpa}
          onChange={(e) => setForm({ ...form, package_lpa: e.target.value })}
          style={inputStyle}
        />

        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
          style={inputStyle}
        >
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>

        <input
          type="date"
          value={form.applied_date}
          onChange={(e) => setForm({ ...form, applied_date: e.target.value })}
          style={inputStyle}
        />

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '0.65rem 1rem',
            background: '#2563eb',
            color: '#fff',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: '600'
          }}
        >
          + Add Drive
        </button>
      </form>

      {/* Placements table */}
      <div style={{
        overflowX: 'auto',
        background: '#fff',
        borderRadius: '8px',
        border: '1px solid #e2e8f0'
      }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'left'
        }}>
          <thead>
            <tr style={{
              background: '#f1f5f9',
              borderBottom: '2px solid #cbd5e1'
            }}>
              {['Company', 'Role', 'Package', 'Applied Date', 'Status', 'Action'].map((heading) => (
                <th key={heading} style={{ padding: '0.75rem 1rem' }}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading && placements.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  Loading placements...
                </td>
              </tr>
            ) : placements.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  No placement applications tracked yet. Add your first drive above!
                </td>
              </tr>
            ) : (
              placements.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '0.75rem 1rem', fontWeight: '600', color: '#1e293b' }}>
                    {item.company}
                  </td>

                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>
                    {item.role}
                  </td>

                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>
                    {item.package_lpa ? `${item.package_lpa} LPA` : '—'}
                  </td>

                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>
                    {item.applied_date}
                  </td>

                  <td style={{ padding: '0.75rem 1rem' }}>
                    <select
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                      style={{
                        padding: '0.35rem 0.5rem',
                        borderRadius: '4px',
                        border: '1px solid #cbd5e1',
                        fontWeight: '500',
                        background: item.status === 'Selected'
                          ? '#dcfce7'
                          : item.status === 'Rejected'
                            ? '#fee2e2'
                            : '#fff'
                      }}
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </td>

                  <td style={{ padding: '0.75rem 1rem' }}>
                    <button
                      onClick={() => handleDelete(item.id)}
                      style={{
                        padding: '0.35rem 0.65rem',
                        background: '#ef4444',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '0.85rem'
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
          </>
  )}

      
      {/* Login / Sign Up modal */}
      {authOpen && !session && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 1000
          }}
        >
          <div
            style={{
              background: '#fff',
              padding: '2rem',
              borderRadius: '12px',
              width: '100%',
              maxWidth: '420px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.2)'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <h2 style={{ color: '#0f172a', marginTop: 0 }}>
                {authMode === 'login' ? 'Login' : 'Create Account'}
              </h2>

              <button
                type="button"
                onClick={() => {
                  setAuthOpen(false);
                  setError('');
                  setMessage('');
                }}
                style={{
                  border: 'none',
                  background: 'none',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                  color: '#64748b'
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <p style={{ color: '#64748b' }}>
              {authMode === 'login'
                ? 'Log in to manage your placement applications.'
                : 'Create your student account to get started.'}
            </p>

            {error && (
              <div
                role="alert"
                style={{
                  padding: '0.75rem',
                  background: '#fee2e2',
                  color: '#991b1b',
                  borderRadius: '6px',
                  marginBottom: '1rem'
                }}
              >
                {error}
              </div>
            )}

            {message && (
              <div
                role="status"
                style={{
                  padding: '0.75rem',
                  background: '#dcfce7',
                  color: '#166534',
                  borderRadius: '6px',
                  marginBottom: '1rem'
                }}
              >
                {message}
              </div>
            )}

            <form
              onSubmit={handleAuth}
              style={{
                display: 'grid',
                gap: '1rem'
              }}
            >
              <label>
                <span
                  style={{
                    display: 'block',
                    marginBottom: '0.4rem',
                    fontWeight: '600'
                  }}
                >
                  Email address
                </span>

                <input
                  type="email"
                  placeholder="student@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={inputStyle}
                />
              </label>

              <label>
                <span
                  style={{
                    display: 'block',
                    marginBottom: '0.4rem',
                    fontWeight: '600'
                  }}
                >
                  Password
                </span>

                <input
                  type="password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                  style={inputStyle}
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '0.8rem',
                  background: '#2563eb',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                {loading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Log In'
                    : 'Create Account'}
              </button>
            </form>

            <p
              style={{
                textAlign: 'center',
                marginTop: '1.5rem',
                color: '#475569'
              }}
            >
              {authMode === 'login'
                ? "Don't have an account? "
                : 'Already have an account? '}

              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'signup' : 'login');
                  setError('');
                  setMessage('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563eb',
                  cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                {authMode === 'login' ? 'Sign Up' : 'Log In'}
              </button>
            </p>
          </div>
        </div>
      )}

    </div>
  );
}

