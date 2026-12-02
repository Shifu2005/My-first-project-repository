import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown,
  ChevronLeft, ChevronRight, CircleHelp, Clock3, Droplets, Flower2, Heart, Info,
  Leaf, Menu, Plus, RotateCcw, ShieldCheck, Sparkles, Stethoscope, Sun, Trash2,
  TrendingUp, X,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip,
  XAxis, YAxis,
} from 'recharts';

const STORAGE_KEY = 'cyclecare-v1';
const SYMPTOMS = ['Cramps', 'Bloating', 'Acne', 'Fatigue', 'Mood changes', 'Headache', 'Hair fall', 'Other'];
const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: Flower2 },
  { id: 'cycles', label: 'Cycle tracker', icon: CalendarDays },
  { id: 'symptoms', label: 'Symptom journal', icon: Activity },
  { id: 'estimate', label: 'Cycle estimate', icon: Sparkles },
  { id: 'learn', label: 'Learn', icon: Leaf },
  { id: 'privacy', label: 'Privacy & about', icon: ShieldCheck },
];
const pad = (n) => String(n).padStart(2, '0');
const localISO = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const fromISO = (value) => { const [y, m, d] = value.split('-').map(Number); return new Date(y, m - 1, d); };
const shiftDays = (date, n) => { const next = new Date(date); next.setDate(next.getDate() + n); return next; };
const dayDiff = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);
const fmt = (value, options = { month: 'short', day: 'numeric', year: 'numeric' }) => value ? fromISO(value).toLocaleDateString('en-US', options) : '—';
const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

function demoData() {
  const today = new Date();
  const anchor = shiftDays(today, -12);
  const gaps = [29, 31, 27, 35, 24, 32, 30, 39, 26];
  const starts = [localISO(anchor)];
  for (let i = 0; i < 9; i++) starts.push(localISO(shiftDays(fromISO(starts[i]), -gaps[i])));
  const cycles = starts.map((start, i) => ({
    id: `demo-cycle-${i}`, start, end: localISO(shiftDays(fromISO(start), [5, 4, 6, 5, 4, 5, 6, 5, 4, 5][i])),
    flow: ['medium', 'light', 'heavy', 'medium', 'light', 'medium', 'heavy', 'medium', 'light', 'medium'][i],
  }));
  const symptomPlan = [
    ['Cramps', 4], ['Fatigue', 3], ['Bloating', 3], ['Mood changes', 4], ['Headache', 2],
    ['Acne', 3], ['Cramps', 3], ['Fatigue', 4], ['Bloating', 2], ['Hair fall', 2],
  ];
  const symptoms = [];
  cycles.forEach((cycle, i) => {
    const [symptom, severity] = symptomPlan[i];
    symptoms.push({ id: `demo-sym-${i}-a`, date: localISO(shiftDays(fromISO(cycle.start), i % 2)), symptom, severity, notes: i % 3 === 0 ? 'Taking it a little easier today.' : '' });
    if (i % 2 === 0) symptoms.push({ id: `demo-sym-${i}-b`, date: localISO(shiftDays(fromISO(cycle.start), 2)), symptom: ['Bloating', 'Cramps', 'Mood changes'][i % 3], severity: 2 + i % 3, notes: '' });
    symptoms.push({ id: `demo-sym-${i}-c`, date: localISO(shiftDays(fromISO(cycle.start), 10 + i % 4)), symptom: ['Acne', 'Fatigue', 'Headache', 'Bloating'][i % 4], severity: 2 + (i % 3), notes: '' });
  });
  return { cycles, symptoms };
}
function readData() {
  try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); if (saved?.cycles && saved?.symptoms) return saved; } catch { /* use demo data */ }
  return demoData();
}
function sortedCycles(cycles) { return [...cycles].sort((a, b) => a.start.localeCompare(b.start)); }
function cycleLengths(cycles) {
  const sorted = sortedCycles(cycles);
  return sorted.slice(1).map((cycle, i) => ({ ...cycle, length: dayDiff(sorted[i].start, cycle.start) }));
}
function statsFor(cycles) {
  const lengths = cycleLengths(cycles).map((c) => c.length);
  if (!lengths.length) return { average: null, shortest: null, longest: null, variability: null, lengths };
  const average = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variability = Math.sqrt(lengths.reduce((sum, n) => sum + (n - average) ** 2, 0) / lengths.length);
  return { average, shortest: Math.min(...lengths), longest: Math.max(...lengths), variability, lengths };
}
function estimateFor(cycles) {
  const ordered = sortedCycles(cycles);
  const stats = statsFor(cycles);
  if (!ordered.length || ordered.length < 2) return null;
  const recent = cycleLengths(ordered).slice(-6);
  if (!recent.length) return null;
  const sample = recent.slice(-Math.min(6, Math.max(3, recent.length))).map((c) => c.length);
  const average = sample.reduce((sum, n) => sum + n, 0) / sample.length;
  const sd = Math.sqrt(sample.reduce((sum, n) => sum + (n - average) ** 2, 0) / sample.length);
  const next = shiftDays(fromISO(ordered.at(-1).start), Math.round(average));
  const spread = Math.max(1, Math.round(sd));
  return { start: localISO(shiftDays(next, -spread)), end: localISO(shiftDays(next, spread)), midpoint: localISO(next), average, sd, confidence: stats.variability > 7 || ordered.length < 4 ? 'Lower confidence' : 'Moderate' };
}
function cx(...values) { return values.filter(Boolean).join(' '); }
function Field({ label, children, className = '' }) { return <label className={cx('field-wrap', className)}><span className="field-label">{label}</span>{children}</label>; }
function PrimaryButton({ children, onClick, type = 'button', variant = 'primary', className = '', disabled = false }) { return <button type={type} onClick={onClick} disabled={disabled} className={cx('btn', `btn-${variant}`, className)}>{children}</button>; }
function SectionTitle({ eyebrow, title, description, action }) { return <div className="section-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>; }
function EmptyState({ icon: Icon = CircleHelp, title, text }) { return <div className="empty-state"><span className="empty-icon"><Icon size={20} /></span><strong>{title}</strong><p>{text}</p></div>; }

export default function App() {
  const [data, setData] = useState(readData);
  const [page, setPage] = useState('dashboard');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState('');
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 2800); return () => clearTimeout(timer); }, [toast]);
  const updateData = (key, values) => setData((current) => ({ ...current, [key]: values }));
  const reset = () => { if (window.confirm('Reset your journal to the original fictional demo data? This will remove your changes on this device.')) { const demo = demoData(); setData(demo); setToast('Demo data restored'); } };
  const navigate = (id) => { setPage(id); setMobileMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); navigate('dashboard'); }}><span className="brand-mark"><Flower2 size={21} /></span><span>cyclecare<span className="brand-dot">.</span><small>YOUR CYCLE, UNDERSTOOD</small></span></a>
      <div className="nav-caption">YOUR SPACE</div>
      <nav className="side-nav">{NAV.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} className={cx('nav-item', page === id && 'active')}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{id === 'estimate' && <span className="nav-new">NEW</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="privacy-mini"><ShieldCheck size={18} /><div><strong>Your data stays yours</strong><span>Saved only on this device</span></div></div><button className="reset-button" onClick={reset}><RotateCcw size={15} /> Reset demo data</button><div className="sidebar-version">CYCLECARE · AWARENESS JOURNAL</div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open navigation">{mobileMenu ? <X size={21} /> : <Menu size={21} />}</button><div className="breadcrumb">Your space <ChevronRight size={14} /> <strong>{NAV.find((n) => n.id === page)?.label}</strong></div><div className="topbar-right"><span className="private-pill"><span /> Private & local</span><div className="avatar">C</div></div></header>
      {mobileMenu && <div className="mobile-menu-panel">{NAV.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} className={cx('nav-item', page === id && 'active')}><Icon size={18} />{label}</button>)}<button className="reset-button" onClick={reset}><RotateCcw size={15} /> Reset demo data</button></div>}
      <div className="page-content">{page === 'dashboard' && <Dashboard data={data} navigate={navigate} />}{page === 'cycles' && <CycleTracker data={data} updateData={updateData} notify={setToast} />}{page === 'symptoms' && <SymptomTracker data={data} updateData={updateData} notify={setToast} />}{page === 'estimate' && <EstimatePage cycles={data.cycles} />}{page === 'learn' && <LearnPage />}{page === 'privacy' && <PrivacyPage />}</div>
      <footer className="persistent-disclaimer"><Info size={15} /><span>For awareness and self-monitoring only. Not a diagnostic or treatment tool.</span><button onClick={() => navigate('privacy')}>About this journal <ArrowRight size={13} /></button></footer>
    </main>
    <nav className="bottom-nav">{NAV.slice(0, 5).map(({ id, label, icon: Icon }) => <button key={id} className={cx(page === id && 'active')} onClick={() => navigate(id)}><Icon size={19} /><span>{label.replace(' tracker', '').replace(' journal', '')}</span></button>)}</nav>
    {toast && <div role="status" className="toast"><Check size={17} />{toast}</div>}
  </div>;
}

function Dashboard({ data, navigate }) {
  const [range, setRange] = useState('90');
  const [symptomFilter, setSymptomFilter] = useState('All symptoms');
  const cycles = sortedCycles(data.cycles);
  const stats = statsFor(cycles);
  const estimate = estimateFor(cycles);
  const cutoff = localISO(shiftDays(new Date(), -Number(range)));
  const filtered = data.symptoms.filter((s) => s.date >= cutoff && (symptomFilter === 'All symptoms' || s.symptom === symptomFilter));
  const frequency = SYMPTOMS.map((symptom) => ({ symptom: symptom.length > 10 ? symptom.slice(0, 9) + '…' : symptom, count: filtered.filter((s) => s.symptom === symptom).length })).filter((item) => item.count > 0);
  const monthly = useMemo(() => {
    const map = new Map();
    [...filtered].sort((a, b) => b.date.localeCompare(a.date)).forEach((item) => { const month = fromISO(item.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); if (!map.has(month)) map.set(month, []); map.get(month).push(item); });
    return [...map.entries()];
  }, [filtered]);
  const chartData = cycleLengths(cycles).map((c) => ({ date: fmt(c.start, { month: 'short', year: '2-digit' }), length: c.length }));
  const statCards = [
    { label: 'Average cycle', value: stats.average ? `${Math.round(stats.average)} days` : '—', note: 'Across recorded cycles', icon: Activity, color: 'lilac' },
    { label: 'Shortest cycle', value: stats.shortest ? `${stats.shortest} days` : '—', note: 'Your shortest on record', icon: ArrowDown, color: 'mint' },
    { label: 'Longest cycle', value: stats.longest ? `${stats.longest} days` : '—', note: 'Your longest on record', icon: ArrowUpRight, color: 'peach' },
    { label: 'Cycle variability', value: stats.variability != null ? `±${Math.round(stats.variability)} days` : '—', note: 'How much lengths vary', icon: TrendingUp, color: 'blue' },
  ];
  return <>
    <SectionTitle eyebrow="A LITTLE MORE IN TUNE" title="Your cycle at a glance" description="A gentle space to notice patterns, one day at a time." action={<div className="today-chip"><Sun size={16} /> {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>} />
    <div className="stat-grid">{statCards.map(({ label, value, note, icon: Icon, color }) => <div className="stat-card" key={label}><div className="stat-card-top"><span>{label}</span><span className={`stat-icon ${color}`}><Icon size={17} /></span></div><strong className="stat-value">{value}</strong><span className="stat-note">{note}</span></div>)}</div>
    <div className="next-period-card"><div className="next-icon"><CalendarDays size={20} /></div><div className="next-copy"><span className="next-label">YOUR NEXT PERIOD · ESTIMATE ONLY</span><strong>{estimate ? `${fmt(estimate.start, { month: 'short', day: 'numeric' })} – ${fmt(estimate.end, { month: 'short', day: 'numeric' })}` : 'Add more cycle dates'}</strong><span>{estimate ? 'A window based on your recent cycle history' : 'Log at least two cycle starts to see an estimate'}</span></div><button onClick={() => navigate('estimate')}>View estimate <ArrowRight size={15} /></button><div className="flower-decoration">✳</div></div>
    <div className="chart-grid"><div className="panel chart-panel"><div className="panel-heading"><div><h2>Cycle length over time</h2><p>Each point is the number of days between starts</p></div><span className="legend-dot"><i /> Cycle length</span></div>{chartData.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="cycleFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9b7ce0" stopOpacity={0.2} /><stop offset="95%" stopColor="#9b7ce0" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#efedf3" vertical={false} /><XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#9995a5', fontSize: 11 }} dy={8} /><YAxis domain={['dataMin - 5', 'dataMax + 5']} tickLine={false} axisLine={false} tick={{ fill: '#9995a5', fontSize: 11 }} /><Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #efedf3', boxShadow: '0 8px 24px #29263a12' }} formatter={(value) => [`${value} days`, 'Cycle length']} /><Area type="monotone" dataKey="length" stroke="#9073d0" strokeWidth={2.5} fill="url(#cycleFill)" activeDot={{ r: 5, fill: '#9073d0', stroke: '#fff', strokeWidth: 3 }} dot={{ r: 3, fill: '#fff', stroke: '#9073d0', strokeWidth: 2 }} /></AreaChart></ResponsiveContainer></div> : <EmptyState title="Your chart starts here" text="Log a second period start to see cycle lengths." />}</div>
      <div className="panel chart-panel"><div className="panel-heading"><div><h2>Symptom patterns</h2><p>Journal entries by symptom</p></div><span className="soft-tag">{filtered.length} entries</span></div>{frequency.length ? <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={frequency} margin={{ top: 10, right: 4, left: -24, bottom: 0 }}><CartesianGrid stroke="#efedf3" vertical={false} /><XAxis dataKey="symptom" tickLine={false} axisLine={false} tick={{ fill: '#9995a5', fontSize: 10 }} dy={8} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#9995a5', fontSize: 11 }} /><Tooltip cursor={{ fill: '#f5f2fa' }} contentStyle={{ borderRadius: 12, border: '1px solid #efedf3' }} /><Bar dataKey="count" name="Entries" fill="#8ac9b9" radius={[6, 6, 0, 0]} maxBarSize={28} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No symptoms in this view" text="Try a wider date range or log a symptom." />}</div></div>
    <section className="panel summary-panel"><div className="panel-heading summary-heading"><div><h2>Your symptom journal</h2><p>Small observations can help you notice your own patterns.</p></div><div className="filter-row"><Field label="Date range"><select value={range} onChange={(e) => setRange(e.target.value)}><option value="30">Last 30 days</option><option value="90">Last 3 months</option><option value="180">Last 6 months</option><option value="365">Last year</option></select></Field><Field label="Symptom"><select value={symptomFilter} onChange={(e) => setSymptomFilter(e.target.value)}><option>All symptoms</option>{SYMPTOMS.map((s) => <option key={s}>{s}</option>)}</select></Field></div></div>
      {monthly.length ? <div className="monthly-list">{monthly.map(([month, items]) => <div className="month-group" key={month}><div className="month-label">{month}<span>{items.length} {items.length === 1 ? 'entry' : 'entries'}</span></div><div className="symptom-chips">{items.map((item) => <div className="symptom-entry" key={item.id}><span className="entry-date">{fmt(item.date, { month: 'short', day: 'numeric' })}</span><span className="symptom-pill">{item.symptom}</span><span className="severity">{item.severity}/5 <i style={{ '--level': `${item.severity * 20}%` }} /></span></div>)}</div></div>)}</div> : <EmptyState icon={Heart} title="No journal entries to show" text="Choose another date range or start your symptom journal." />}
      <button className="text-link" onClick={() => navigate('symptoms')}>Open symptom journal <ArrowRight size={15} /></button>
    </section>
  </>;
}

function CycleTracker({ data, updateData, notify }) {
  const blank = { start: localISO(new Date()), end: '', flow: 'medium' };
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const cycles = sortedCycles(data.cycles);
  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1); const offset = (first.getDay() + 6) % 7;
    const start = shiftDays(first, -offset); return Array.from({ length: 42 }, (_, i) => shiftDays(start, i));
  }, [month]);
  const estimate = estimateFor(data.cycles);
  const save = (e) => {
    e.preventDefault(); if (!form.start || !form.end || form.end < form.start) { notify('Please choose valid start and end dates'); return; }
    if (editing) updateData('cycles', data.cycles.map((c) => c.id === editing ? { ...c, ...form } : c));
    else updateData('cycles', [...data.cycles, { ...form, id: makeId() }]);
    setForm(blank); setEditing(null); notify(editing ? 'Cycle updated' : 'Period added');
  };
  const edit = (cycle) => { setEditing(cycle.id); setForm({ start: cycle.start, end: cycle.end, flow: cycle.flow }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const remove = (id) => { if (window.confirm('Delete this cycle entry?')) { updateData('cycles', data.cycles.filter((c) => c.id !== id)); notify('Cycle removed'); } };
  const inPeriod = (day) => cycles.some((c) => localISO(day) >= c.start && localISO(day) <= c.end);
  const isEstimate = (day) => { if (!estimate) return false; const k = localISO(day); return k >= estimate.start && k <= estimate.end; };
  const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return <><SectionTitle eyebrow="YOUR CYCLE, YOUR NOTES" title="Cycle tracker" description="Record period dates and get a clearer picture of your personal rhythm." />
    <div className="tracker-layout"><section className="panel form-panel"><div className="form-heading"><span className="form-icon"><Droplets size={18} /></span><div><h2>{editing ? 'Edit period' : 'Add a period'}</h2><p>Just the dates and flow. No pressure to be exact.</p></div></div><form onSubmit={save} className="stack-form"><Field label="Period start date"><input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} required /></Field><Field label="Period end date"><input type="date" min={form.start} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} required /></Field><Field label="Flow"><select value={form.flow} onChange={(e) => setForm({ ...form, flow: e.target.value })}><option value="light">Light</option><option value="medium">Medium</option><option value="heavy">Heavy</option></select></Field><div className="calculation-note"><Info size={15} /><span>Cycle length is counted from this start date to your previous period start.</span></div><div className="form-actions"><PrimaryButton type="submit"><Plus size={16} />{editing ? 'Save changes' : 'Add period'}</PrimaryButton>{editing && <PrimaryButton variant="ghost" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</PrimaryButton>}</div></form></section>
    <section className="panel calendar-panel"><div className="calendar-title"><div><h2>Your calendar</h2><p>Past period days and estimated window</p></div><div className="calendar-arrows"><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={17} /></button><button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={17} /></button></div></div><div className="calendar-month">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div><div className="calendar-grid">{weekdayNames.map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}{calendarDays.map((day) => { const key = localISO(day); return <span key={key} className={cx('calendar-day', day.getMonth() !== month.getMonth() && 'muted-day', inPeriod(day) && 'period-day', isEstimate(day) && 'estimate-day')}>{day.getDate()}</span>; })}</div><div className="calendar-legend"><span><i className="legend-period" /> Period recorded</span><span><i className="legend-estimate" /> Estimated window</span></div></section></div>
    <section className="panel table-panel"><div className="panel-heading"><div><h2>Past cycles</h2><p>Cycle length is the number of days between period start dates.</p></div><span className="soft-tag">{cycles.length} cycles</span></div>{cycles.length ? <div className="table-scroll"><table><thead><tr><th>Period started</th><th>Period ended</th><th>Cycle length</th><th>Flow</th><th aria-label="Actions" /></tr></thead><tbody>{cycles.map((c, i) => { const length = i > 0 ? dayDiff(cycles[i - 1].start, c.start) : null; return <tr key={c.id}><td className="table-date">{fmt(c.start)}</td><td>{fmt(c.end)}</td><td>{length ? <span className="length-tag">{length} days</span> : <span className="quiet">First logged</span>}</td><td><span className={`flow-pill flow-${c.flow}`}>{c.flow}</span></td><td className="table-actions"><button onClick={() => edit(c)} aria-label="Edit cycle"><span className="edit-word">Edit</span></button><button onClick={() => remove(c.id)} aria-label="Delete cycle"><Trash2 size={15} /></button></td></tr>; })}</tbody></table></div> : <EmptyState icon={CalendarDays} title="No cycle dates yet" text="Add a period to start building your private cycle history." />}</section>
  </>;
}

function SymptomTracker({ data, updateData, notify }) {
  const [form, setForm] = useState({ date: localISO(new Date()), symptom: 'Cramps', severity: '3', notes: '' });
  const [filter, setFilter] = useState('All symptoms');
  const entries = [...data.symptoms].filter((s) => filter === 'All symptoms' || s.symptom === filter).sort((a, b) => b.date.localeCompare(a.date));
  const save = (e) => { e.preventDefault(); updateData('symptoms', [...data.symptoms, { ...form, severity: Number(form.severity), id: makeId() }]); setForm({ ...form, notes: '' }); notify('Symptom added to your journal'); };
  const remove = (id) => { updateData('symptoms', data.symptoms.filter((s) => s.id !== id)); notify('Journal entry removed'); };
  return <><SectionTitle eyebrow="NOTICE, WITHOUT JUDGMENT" title="Symptom journal" description="A private place to note what you feel. Your experience is yours." />
    <div className="tracker-layout symptom-layout"><section className="panel form-panel"><div className="form-heading"><span className="form-icon mint-icon"><Heart size={18} /></span><div><h2>Log a symptom</h2><p>There are no right or wrong answers.</p></div></div><form onSubmit={save} className="stack-form"><Field label="Date"><input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></Field><Field label="Symptom"><select value={form.symptom} onChange={(e) => setForm({ ...form, symptom: e.target.value })}>{SYMPTOMS.map((s) => <option key={s}>{s}</option>)}</select></Field><Field label={`How noticeable? · ${form.severity} of 5`}><input className="severity-range" type="range" min="1" max="5" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} /><div className="range-labels"><span>A little</span><span>A lot</span></div></Field><Field label="Notes (optional)"><textarea rows="3" maxLength="300" placeholder="Anything you want to remember…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field><PrimaryButton type="submit"><Plus size={16} />Add to journal</PrimaryButton></form></section>
    <section className="panel journal-panel"><div className="panel-heading"><div><h2>Recent notes</h2><p>Your entries, saved on this device.</p></div><Field label="Filter"><select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All symptoms</option>{SYMPTOMS.map((s) => <option key={s}>{s}</option>)}</select></Field></div>{entries.length ? <div className="journal-list">{entries.map((item) => <article className="journal-entry" key={item.id}><div className="journal-date"><span>{fromISO(item.date).toLocaleDateString('en-US', { day: '2-digit' })}</span><small>{fromISO(item.date).toLocaleDateString('en-US', { month: 'short' })}</small></div><div className="journal-body"><div className="journal-topline"><strong>{item.symptom}</strong><span className="severity-chip">{item.severity}/5 noticeable</span><button onClick={() => remove(item.id)} aria-label="Delete symptom"><Trash2 size={15} /></button></div>{item.notes && <p>{item.notes}</p>}</div></article>)}</div> : <EmptyState icon={Heart} title="Your journal is ready" text="Add a note when it feels useful. You can filter entries by symptom." />}</section></div>
  </>;
}

function EstimatePage({ cycles }) {
  const estimate = estimateFor(cycles);
  const stats = statsFor(cycles);
  const ordered = sortedCycles(cycles);
  const recent = cycleLengths(ordered).slice(-6);
  return <><SectionTitle eyebrow="A GENTLE LOOK AHEAD" title="Cycle estimate" description="A personal estimate from the dates you have logged — not a prediction you need to plan around." />
    <section className="estimate-hero"><div className="estimate-orbit"><div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><div className="orbit-center"><CalendarDays size={25} /></div><span className="orbit-dot dot-a" /><span className="orbit-dot dot-b" /><span className="orbit-dot dot-c" /></div><div className="estimate-copy"><span className="estimate-kicker"><Sparkles size={14} /> YOUR NEXT PERIOD WINDOW</span>{estimate ? <><h2>{fmt(estimate.start, { month: 'long', day: 'numeric' })}<span> to </span>{fmt(estimate.end, { month: 'long', day: 'numeric' })}</h2><p>Midpoint estimate: around <strong>{fmt(estimate.midpoint, { month: 'long', day: 'numeric', year: 'numeric' })}</strong></p><span className={cx('confidence-pill', estimate.confidence === 'Moderate' ? 'confidence-mid' : 'confidence-low')}><span />{estimate.confidence}</span></> : <><h2>More dates will help</h2><p>Log at least two period start dates to see a first estimate.</p></>}<div className="estimate-disclaimer"><Info size={16} /><strong>Estimate only, not medical advice</strong></div></div></section>
    <div className="estimate-detail-grid"><section className="panel method-panel"><div className="panel-heading"><div><h2>How we estimate</h2><p>Simple, transparent, and based on your own history.</p></div><span className="method-icon"><Activity size={18} /></span></div><div className="method-steps"><div><span>01</span><p>We look at your <strong>most recent 3–6 cycle lengths</strong> (or all available, if fewer).</p></div><div><span>02</span><p>We calculate their average and use it to estimate a next start date.</p></div><div><span>03</span><p>Your window spans <strong>one standard deviation</strong> on either side of that average.</p></div></div><div className="why-note"><Sparkles size={17} /><p><strong>Why a range?</strong> Cycle timing can naturally shift. When cycles are irregular, a past average may be less representative of what happens next — so the estimate can be wider or less reliable.</p></div></section>
    <section className="panel confidence-panel"><div className="panel-heading"><div><h2>Your data snapshot</h2><p>What this estimate is working with</p></div></div><div className="snapshot-row"><span>Logged period starts</span><strong>{ordered.length}</strong></div><div className="snapshot-row"><span>Cycles used</span><strong>{recent.length ? Math.min(6, Math.max(3, recent.length)) : 0} <small>of {recent.length}</small></strong></div><div className="snapshot-row"><span>Average cycle length</span><strong>{stats.average ? `${Math.round(stats.average)} days` : '—'}</strong></div><div className="snapshot-row"><span>Cycle variability</span><strong>{stats.variability != null ? `±${Math.round(stats.variability)} days` : '—'}</strong></div><div className="confidence-rule"><CircleHelp size={16} /><span>Confidence is lower when variability is above 7 days or fewer than 3 cycles are logged. This label is a guide, not a measure of health.</span></div></section></div>
    <div className="care-note"><Stethoscope size={19} /><p>Periods that change over time can have many explanations. If a change concerns you, a healthcare professional can help you understand your individual situation.</p></div>
  </>;
}

function LearnPage() {
  const cards = [
    { n: '01', title: 'PCOS & PCOD: what do the words mean?', icon: Flower2, color: 'learn-purple', body: 'PCOS (polycystic ovary syndrome) is a commonly used medical term for a hormonal condition. PCOD is a term used in some places, often to describe similar ovarian or hormonal features. Usage and definitions can vary. These terms are not interchangeable for everyone, and only a qualified clinician can discuss what they mean for you.', note: 'Your experiences are valid, whatever words you use.' },
    { n: '02', title: 'Symptoms can look different for everyone', icon: Heart, color: 'learn-rose', body: 'Some people notice irregular periods, acne, changes in hair growth, scalp hair thinning, or difficulty with weight changes. Others may notice few symptoms. These experiences can also have other causes, so a symptom alone cannot tell you what is happening.', note: 'A personal symptom journal may help you describe patterns at an appointment.' },
    { n: '03', title: 'Everyday nutrition, made approachable', icon: Leaf, color: 'learn-green', body: 'There is no single food plan that suits everybody. When possible, aim for a mix of filling, accessible foods: grains such as rice or oats, beans or lentils, seasonal vegetables, fruit, and protein sources that work for your budget and preferences.', note: 'Small, flexible choices count. Food should not be a source of shame.' },
    { n: '04', title: 'Movement that feels like yours', icon: Activity, color: 'learn-blue', body: 'Enjoyable movement can support general wellbeing. Walking, stretching, dancing, cycling, or everyday activities all count. Start gently if that feels right, adapt to your body, and take rest when you need it.', note: 'There is no one-size-fits-all exercise routine.' },
    { n: '05', title: 'When to talk with a doctor', icon: Stethoscope, color: 'learn-peach', body: 'Consider checking in with a healthcare professional if your cycle changes concern you, your periods stop unexpectedly, bleeding is unusually heavy or painful, or symptoms are affecting your daily life. They can listen to your history and help decide whether any evaluation is appropriate.', note: 'Seek urgent care for severe or sudden symptoms. This app cannot assess emergencies.' },
  ];
  return <><SectionTitle eyebrow="GENTLE, GENERAL INFORMATION" title="A little knowledge, kindly shared" description="A starting point for learning — not a substitute for individual care." /><div className="learn-grid">{cards.map(({ n, title, icon: Icon, color, body, note }) => <article className="panel learn-card" key={n}><div className="learn-card-top"><span className={`learn-icon ${color}`}><Icon size={19} /></span><span className="learn-number">{n} / 05</span></div><h2>{title}</h2><p>{body}</p><div className="learn-note"><Sparkles size={15} /><span>{note}</span></div></article>)}</div><div className="learn-footer-note"><Info size={17} /><p>Health information can change and may differ by location. For personal questions, consider a licensed healthcare professional who knows your situation.</p></div></>;
}

function PrivacyPage() {
  return <><SectionTitle eyebrow="YOUR PRIVACY MATTERS" title="A private space, by design" description="CycleCare is a self-monitoring journal, not a service that collects your health history." /><section className="privacy-banner"><div className="privacy-shield"><ShieldCheck size={25} /></div><div><span>LOCAL-FIRST · NO ACCOUNT</span><h2>Your notes stay on this device.</h2><p>CycleCare saves the information you enter in your browser's local storage. It is not sent to a server by this app.</p></div></section><div className="privacy-grid"><article className="panel privacy-card"><span className="privacy-card-icon"><Droplets size={18} /></span><h2>What is saved?</h2><p>Period start and end dates, flow, symptom names, symptom severity, and any notes you choose to add. The app also starts with fictional sample entries to demonstrate the features.</p></article><article className="panel privacy-card"><span className="privacy-card-icon teal-card-icon"><ShieldCheck size={18} /></span><h2>Where is it stored?</h2><p>In local storage in this browser on this device. Clearing browser data or switching browsers/devices may remove or make this information unavailable. Anyone with access to this device or browser profile may be able to see it.</p></article><article className="panel privacy-card"><span className="privacy-card-icon peach-card-icon"><RotateCcw size={18} /></span><h2>How do I clear it?</h2><p>Use “Reset demo data” in the sidebar to replace your entries with the original fictional sample set. You can also clear this site's browser storage through your browser settings.</p></article><article className="panel privacy-card"><span className="privacy-card-icon blue-card-icon"><Info size={18} /></span><h2>What this app is not</h2><p>CycleCare does not provide diagnosis, treatment, clinical monitoring, or medical advice. Estimates are based on recorded dates and may not reflect your body's future timing.</p></article></div><section className="disclaimer-panel"><div className="disclaimer-icon"><CircleHelp size={20} /></div><div><h2>A note on health decisions</h2><p>Information in CycleCare is for general awareness and self-monitoring only. It is not a diagnostic or treatment tool, and it cannot replace advice from a qualified healthcare professional. Please seek individual care for personal concerns.</p></div></section><div className="about-line"><span className="brand-mark"><Flower2 size={18} /></span><span><strong>CycleCare</strong> · A thoughtful, local-first cycle awareness journal.</span><span className="about-version">Working title · 1.0</span></div></>;
}
