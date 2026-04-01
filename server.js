const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

// ── MongoDB Connection ─────────────────────────────────────────────────────
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/printops';
mongoose.connect(MONGODB_URI).then(() => console.log('✅ MongoDB connected')).catch(err => console.error('MongoDB error:', err));

// ── Schemas ────────────────────────────────────────────────────────────────
const JobSchema = new mongoose.Schema({
  jobId: String, client: String, type: String, qty: Number,
  status: { type: String, enum: ['printing', 'queued', 'done', 'error'], default: 'queued' },
  priority: { type: String, enum: ['urgent', 'high', 'normal', 'low'], default: 'normal' },
  machine: String, progress: { type: Number, default: 0 },
  deadline: String, operator: String,
}, { timestamps: true });

const MachineSchema = new mongoose.Schema({
  machineId: String, name: String, type: String,
  status: { type: String, enum: ['running', 'idle', 'error', 'maintenance'], default: 'idle' },
  job: String, progress: { type: Number, default: 0 },
  operator: String, tempOk: { type: Boolean, default: true },
}, { timestamps: true });

const InkSchema = new mongoose.Schema({
  color: String, hex: String, level: Number,
}, { timestamps: true });

const MediaSchema = new mongoose.Schema({
  name: String, unit: String, stock: Number, warn: Number,
}, { timestamps: true });

const OperatorSchema = new mongoose.Schema({
  name: String, jobs: Number, hours: Number, status: String,
}, { timestamps: true });

const Job = mongoose.model('Job', JobSchema);
const Machine = mongoose.model('Machine', MachineSchema);
const Ink = mongoose.model('Ink', InkSchema);
const Media = mongoose.model('Media', MediaSchema);
const Operator = mongoose.model('Operator', OperatorSchema);

// ── Seed Data ──────────────────────────────────────────────────────────────
async function seedData() {
  const jobCount = await Job.countDocuments();
  if (jobCount === 0) {
    await Job.insertMany([
      { jobId: 'JOB-041', client: 'NovaBrand', type: 'Banner 5×2m', qty: 12, status: 'printing', priority: 'high', machine: 'M1', progress: 67, deadline: 'Today 17:00', operator: 'Amir K.' },
      { jobId: 'JOB-038', client: 'CityEvents', type: 'Roll-up 85×200', qty: 30, status: 'printing', priority: 'high', machine: 'M2', progress: 91, deadline: 'Today 15:30', operator: 'Sara M.' },
      { jobId: 'JOB-039', client: 'RetailPlus', type: 'Window Decal A1', qty: 50, status: 'error', priority: 'urgent', machine: 'M4', progress: 34, deadline: 'Today 16:00', operator: 'Lena P.' },
      { jobId: 'JOB-042', client: 'MegaMart', type: 'Backlit PVC A0', qty: 8, status: 'printing', priority: 'normal', machine: 'M5', progress: 22, deadline: 'Tomorrow 10:00', operator: 'Tom R.' },
      { jobId: 'JOB-043', client: 'UrbanPrint', type: 'Fabric Flag 1×2m', qty: 20, status: 'queued', priority: 'normal', machine: null, progress: 0, deadline: 'Tomorrow 14:00', operator: '—' },
      { jobId: 'JOB-040', client: 'FreshFoods', type: 'Floor Sticker A2', qty: 60, status: 'done', priority: 'normal', machine: null, progress: 100, deadline: 'Today 12:00', operator: 'Sara M.' },
    ]);
    await Machine.insertMany([
      { machineId: 'M1', name: 'HP Latex 700', type: 'Wide Format', status: 'running', job: 'JOB-041', progress: 67, operator: 'Amir K.', tempOk: true },
      { machineId: 'M2', name: 'Roland VG3-64', type: 'Eco-Solvent', status: 'running', job: 'JOB-038', progress: 91, operator: 'Sara M.', tempOk: true },
      { machineId: 'M3', name: 'Epson S80600', type: 'Sublimation', status: 'idle', job: null, progress: 0, operator: '—', tempOk: true },
      { machineId: 'M4', name: 'Mimaki JV300', type: 'Solvent', status: 'error', job: 'JOB-039', progress: 34, operator: 'Lena P.', tempOk: false },
      { machineId: 'M5', name: 'Canon Arizona', type: 'Flatbed UV', status: 'running', job: 'JOB-042', progress: 22, operator: 'Tom R.', tempOk: true },
      { machineId: 'M6', name: 'HP Indigo 7K', type: 'Digital Offset', status: 'maintenance', job: null, progress: 0, operator: 'Amir K.', tempOk: true },
    ]);
    await Ink.insertMany([
      { color: 'Cyan', hex: '#06b6d4', level: 78 },
      { color: 'Magenta', hex: '#ec4899', level: 45 },
      { color: 'Yellow', hex: '#fbbf24', level: 62 },
      { color: 'Black', hex: '#94a3b8', level: 31 },
      { color: 'White', hex: '#e2e8f0', level: 88 },
      { color: 'Varnish', hex: '#a78bfa', level: 19 },
    ]);
    await Media.insertMany([
      { name: 'Vinyl Gloss', unit: 'm²', stock: 340, warn: 100 },
      { name: 'Vinyl Matte', unit: 'm²', stock: 210, warn: 100 },
      { name: 'PVC Banner', unit: 'm²', stock: 87, warn: 80 },
      { name: 'Fabric', unit: 'm²', stock: 55, warn: 60 },
      { name: 'Canvas', unit: 'm²', stock: 120, warn: 80 },
    ]);
    await Operator.insertMany([
      { name: 'Amir K.', jobs: 2, hours: 6.5, status: 'active' },
      { name: 'Sara M.', jobs: 2, hours: 7.0, status: 'active' },
      { name: 'Lena P.', jobs: 1, hours: 5.0, status: 'active' },
      { name: 'Tom R.', jobs: 1, hours: 4.5, status: 'active' },
    ]);
    console.log('✅ Seed data inserted');
  }
}

// ── Helper: Emit updates ───────────────────────────────────────────────────
const emitUpdate = (event, data) => io.emit(event, data);

// ── JOBS API ───────────────────────────────────────────────────────────────
app.get('/api/jobs', async (req, res) => {
  const jobs = await Job.find().sort({ createdAt: -1 });
  res.json(jobs);
});

app.post('/api/jobs', async (req, res) => {
  const job = new Job({ ...req.body, jobId: `JOB-${Date.now()}` });
  await job.save();
  emitUpdate('jobs:updated', await Job.find());
  res.json(job);
});

app.put('/api/jobs/:id', async (req, res) => {
  const job = await Job.findByIdAndUpdate(req.params.id, req.body, { new: true });
  emitUpdate('jobs:updated', await Job.find());
  res.json(job);
});

app.delete('/api/jobs/:id', async (req, res) => {
  await Job.findByIdAndDelete(req.params.id);
  emitUpdate('jobs:updated', await Job.find());
  res.json({ success: true });
});

// ── MACHINES API ───────────────────────────────────────────────────────────
app.get('/api/machines', async (req, res) => {
  const machines = await Machine.find();
  res.json(machines);
});

app.put('/api/machines/:id', async (req, res) => {
  const machine = await Machine.findByIdAndUpdate(req.params.id, req.body, { new: true });
  emitUpdate('machines:updated', await Machine.find());
  res.json(machine);
});

// ── INK API ────────────────────────────────────────────────────────────────
app.get('/api/ink', async (req, res) => {
  const ink = await Ink.find();
  res.json(ink);
});

app.put('/api/ink/:id', async (req, res) => {
  const ink = await Ink.findByIdAndUpdate(req.params.id, req.body, { new: true });
  emitUpdate('ink:updated', await Ink.find());
  res.json(ink);
});

// ── MEDIA API ──────────────────────────────────────────────────────────────
app.get('/api/media', async (req, res) => {
  const media = await Media.find();
  res.json(media);
});

app.put('/api/media/:id', async (req, res) => {
  const media = await Media.findByIdAndUpdate(req.params.id, req.body, { new: true });
  emitUpdate('media:updated', await Media.find());
  res.json(media);
});

// ── OPERATORS API ──────────────────────────────────────────────────────────
app.get('/api/operators', async (req, res) => {
  const operators = await Operator.find();
  res.json(operators);
});

app.put('/api/operators/:id', async (req, res) => {
  const operator = await Operator.findByIdAndUpdate(req.params.id, req.body, { new: true });
  emitUpdate('operators:updated', await Operator.find());
  res.json(operator);
});

// ── Health Check ───────────────────────────────────────────────────────────
app.get('/', (req, res) => res.json({ status: 'PrintOps Server Running ✅' }));

// ── Socket.IO ──────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('📱 Device connected:', socket.id);
  socket.on('disconnect', () => console.log('📱 Device disconnected:', socket.id));
});

// ── Start ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
  await seedData();
  console.log(`🚀 PrintOps Server running on port ${PORT}`);
});
