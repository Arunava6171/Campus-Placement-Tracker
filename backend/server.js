
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();

app.use(express.json());

const {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY,
  FRONTEND_URL
} = process.env;

if (
  !SUPABASE_URL ||
  !SUPABASE_ANON_KEY ||
  !SUPABASE_SERVICE_ROLE_KEY
) {
  console.error('Missing required Supabase environment variables.');
  process.exit(1);
}

// Allow requests from the frontend and local development.
const allowedOrigins = [
  FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173'
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Public/anon client: verifies user access tokens.
const authClient = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  }
);

// Service-role client: backend database access only.
// Never expose this key in frontend code.
const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  }
);

const VALID_STATUSES = [
  'Applied',
  'Online Assessment',
  'Technical Interview',
  'HR Round',
  'Selected',
  'Rejected'
];

// Authenticate every placement API request.
const authenticateUser = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required. Please log in.'
      });
    }

    const token = authorization.substring(7);

    const {
      data: { user },
      error
    } = await authClient.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({
        error: 'Invalid or expired access token.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication error:', error.message);

    return res.status(401).json({
      error: 'Authentication failed.'
    });
  }
};

app.get('/', (req, res) => {
  res.json({
    message: 'Campus Placement Tracker API is running.',
    database: 'Supabase'
  });
});

// GET: Fetch only the logged-in user's placement records.
app.get('/api/placements', authenticateUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('placements')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Fetch error:', error.message);
    res.status(500).json({ error: 'Could not fetch placements.' });
  }
});

// POST: Add a placement record for the logged-in user.
app.post('/api/placements', authenticateUser, async (req, res) => {
  try {
    const {
      company,
      role,
      package_lpa,
      status,
      applied_date
    } = req.body;

    if (
      typeof company !== 'string' ||
      !company.trim() ||
      company.trim().length > 120 ||
      typeof role !== 'string' ||
      !role.trim() ||
      role.trim().length > 120
    ) {
      return res.status(400).json({
        error: 'Valid company and role are required.'
      });
    }

    const selectedStatus = status || 'Applied';

    if (!VALID_STATUSES.includes(selectedStatus)) {
      return res.status(400).json({
        error: 'Invalid placement status.'
      });
    }

    let packageValue = null;

    if (package_lpa !== undefined && package_lpa !== null && package_lpa !== '') {
      packageValue = Number(package_lpa);

      if (!Number.isFinite(packageValue) || packageValue < 0) {
        return res.status(400).json({
          error: 'Package must be a valid non-negative number.'
        });
      }
    }

    const record = {
      user_id: req.user.id,
      company: company.trim(),
      role: role.trim(),
      package_lpa: packageValue,
      status: selectedStatus,
      applied_date: applied_date || new Date().toISOString().slice(0, 10)
    };

    const { data, error } = await supabase
      .from('placements')
      .insert(record)
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(data);
  } catch (error) {
    console.error('Insert error:', error.message);
    res.status(500).json({ error: 'Could not add placement.' });
  }
});

// PUT: Update a record only if it belongs to the logged-in user.
app.put('/api/placements/:id', authenticateUser, async (req, res) => {
  try {
    const { status } = req.body;

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        error: 'Invalid placement status.'
      });
    }

    const { data, error } = await supabase
      .from('placements')
      .update({ status })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        error: 'Placement not found.'
      });
    }

    res.json({
      message: 'Placement status updated.',
      placement: data
    });
  } catch (error) {
    console.error('Update error:', error.message);
    res.status(500).json({ error: 'Could not update placement.' });
  }
});

// DELETE: Delete only the logged-in user's own record.
app.delete('/api/placements/:id', authenticateUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('placements')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({
        error: 'Placement not found.'
      });
    }

    res.json({
      message: 'Placement deleted successfully.',
      deleted: true
    });
  } catch (error) {
    console.error('Delete error:', error.message);
    res.status(500).json({ error: 'Could not delete placement.' });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
