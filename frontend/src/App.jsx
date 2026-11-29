import { useEffect, useState } from 'react';

const API_URL = 'http://localhost:5000/api/placements';
const STATUS_OPTIONS = ['Applied', 'Online Assessment', 'Technical Interview', 'HR Round', 'Selected', 'Rejected'];

export default function App() {
  const [placements, setPlacements] = useState([]);
  const [form, setForm] = useState({
    company: '',
    role: '',
    package_lpa: '',
    status: 'Applied',
    applied_date: new Date().toISOString().split('T')[0],
  });

  const fetchPlacements = async () => {
    const res = await fetch(API_URL);
    const data = await res.json();
    setPlacements(data);
  };

  useEffect(() => {
    fetchPlacements();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) return;

    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        package_lpa: parseFloat(form.package_lpa) || 0,
      }),
    });

    setForm({
      company: '',
      role: '',
      package_lpa: '',
      status: 'Applied',
      applied_date: new Date().toISOString().split('T')[0],
    });
    fetchPlacements();
  };

  const handleStatusChange = async (id, newStatus) => {
    await fetch(`${API_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    fetchPlacements();
  };

  const handleDelete = async (id) => {
    await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
    fetchPlacements();
  };

  // Analytics Calculations
  const totalApps = placements.length;
  const activeInterviews = placements.filter(p => ['Online Assessment', 'Technical Interview', 'HR Round'].includes(p.status)).length;
  const offers = placements.filter(p => p.status === 'Selected').length;
  const avgPackage = totalApps > 0 
    ? (placements.reduce((acc, curr) => acc + (curr.package_lpa || 0), 0) / (placements.filter(p => p.package_lpa > 0).length || 1)).toFixed(1)
    : 0;

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: '1000px', margin: '2rem auto', padding: '0 1rem' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h1 style={{ color: '#0f172a', marginBottom: '0.25rem' }}>Campus Placement Tracker</h1>
        <p style={{ color: '#64748b', margin: 0 }}>Manage your job applications, recruitment stages, and target packages.</p>
      </header>

      {/* Analytics Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: '#eff6ff', padding: '1rem', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
          <div style={{ fontSize: '0.875rem', color: '#1e40af', fontWeight: '600' }}>Total Applications</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1e3a8a', marginTop: '0.25rem' }}>{totalApps}</div>
        </div>
        <div style={{ background: '#fef3c7', padding: '1rem', borderRadius: '8px', border: '1px solid #fde68a' }}>
          <div style={{ fontSize: '0.875rem', color: '#92400e', fontWeight: '600' }}>Active Pipeline</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#78350f', marginTop: '0.25rem' }}>{activeInterviews}</div>
        </div>
        <div style={{ background: '#dcfce7', padding: '1rem', borderRadius: '8px', border: '1px solid #bbf7d0' }}>
          <div style={{ fontSize: '0.875rem', color: '#166534', fontWeight: '600' }}>Offers Received</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#14532d', marginTop: '0.25rem' }}>{offers}</div>
        </div>
        <div style={{ background: '#f3e8ff', padding: '1rem', borderRadius: '8px', border: '1px solid #e9d5ff' }}>
          <div style={{ fontSize: '0.875rem', color: '#6b21a8', fontWeight: '600' }}>Avg Package (LPA)</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#581c87', marginTop: '0.25rem' }}>{avgPackage} LPA</div>
        </div>
      </div>

      {/* Add Drive Form */}
      <form onSubmit={handleAdd} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '2rem', padding: '1.25rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
        <input
          placeholder="Company Name"
          value={form.company}
          onChange={(e) => setForm({ ...form, company: e.target.value })}
          required
          style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
        />
        <input
          placeholder="Role (e.g., SDE)"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          required
          style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
        />
        <input
          type="number"
          step="0.1"
          placeholder="CTC (LPA)"
          value={form.package_lpa}
          onChange={(e) => setForm({ ...form, package_lpa: e.target.value })}
          style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
        />
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
          style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          value={form.applied_date}
          onChange={(e) => setForm({ ...form, applied_date: e.target.value })}
          style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
        />
        <button type="submit" style={{ padding: '0.5rem 1rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '600' }}>
          + Add Drive
        </button>
      </form>

      {/* Placements Table */}
      <div style={{ overflowX: 'auto', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Company</th>
              <th style={{ padding: '0.75rem 1rem' }}>Role</th>
              <th style={{ padding: '0.75rem 1rem' }}>Package</th>
              <th style={{ padding: '0.75rem 1rem' }}>Applied Date</th>
              <th style={{ padding: '0.75rem 1rem' }}>Status</th>
              <th style={{ padding: '0.75rem 1rem' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {placements.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                  No placement applications tracked yet. Add your first drive above!
                </td>
              </tr>
            ) : (
              placements.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '0.75rem 1rem', fontWeight: '600', color: '#1e293b' }}>{item.company}</td>
                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{item.role}</td>
                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{item.package_lpa ? `${item.package_lpa} LPA` : '—'}</td>
                  <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{item.applied_date}</td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <select
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                      style={{ padding: '0.35rem 0.5rem', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: '500', background: item.status === 'Selected' ? '#dcfce7' : item.status === 'Rejected' ? '#fee2e2' : '#fff' }}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <button
                      onClick={() => handleDelete(item.id)}
                      style={{ padding: '0.35rem 0.65rem', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem' }}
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
    </div>
  );
}