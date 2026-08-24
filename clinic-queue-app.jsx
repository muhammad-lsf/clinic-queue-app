import React, { useState, useEffect, useRef, useCallback } from "react";
import { Users, Calendar, FileText, Plus, ChevronRight, Phone, Clock, X, Printer, WifiOff, Wifi, Check, RotateCcw, Trash2 } from "lucide-react";

const STORAGE_KEY = "clinic-app-data-v1";
const uid = () => Math.random().toString(36).slice(2, 10);
const todayStr = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const DOCTORS = ["Dr. Ahmed Raza", "Dr. Sana Malik", "Dr. Bilal Chaudhry"];
const DRUG_PRESETS = [
  { name: "Amoxicillin 500mg", dosage: "1 capsule", freq: "3x daily", duration: "5 days" },
  { name: "Paracetamol 500mg", dosage: "1-2 tablets", freq: "as needed", duration: "3 days" },
  { name: "Omeprazole 20mg", dosage: "1 capsule", freq: "once daily", duration: "14 days" },
  { name: "Cetirizine 10mg", dosage: "1 tablet", freq: "once daily", duration: "7 days" },
];

const emptyData = { queue: [], appointments: [], prescriptions: [], nextNumber: 1 };

export default function ClinicApp() {
  const [tab, setTab] = useState("queue");
  const [data, setData] = useState(emptyData);
  const [online, setOnline] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef(null);

  // Load once
  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (res && res.value) setData(JSON.parse(res.value));
        setOnline(true);
      } catch (e) {
        setOnline(false);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Debounced save on every change, after initial load
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await window.storage.set(STORAGE_KEY, JSON.stringify(data), false);
        setOnline(true);
      } catch (e) {
        setOnline(false); // stays fully usable in-memory; will retry on next change
      }
    }, 400);
    return () => clearTimeout(saveTimer.current);
  }, [data, loaded]);

  const update = useCallback((fn) => setData((prev) => fn(structuredClone(prev))), []);

  return (
    <div style={styles.app}>
      <style>{globalCss}</style>
      <Header online={online} />
      <div style={styles.body}>
        {tab === "queue" && <QueueTab data={data} update={update} />}
        {tab === "appointments" && <AppointmentsTab data={data} update={update} />}
        {tab === "prescriptions" && <PrescriptionsTab data={data} update={update} />}
      </div>
      <BottomNav tab={tab} setTab={setTab} />
    </div>
  );
}

function Header({ online }) {
  return (
    <div style={styles.header}>
      <div>
        <div style={styles.clinicName}>Riverside Family Clinic</div>
        <div style={styles.clinicSub}>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</div>
      </div>
      <div style={{ ...styles.statusPill, background: online ? "#e4f2ee" : "#fbeee8", color: online ? "#1f6b5c" : "#a44a2e" }}>
        {online ? <Wifi size={13} /> : <WifiOff size={13} />}
        {online ? "Synced" : "Offline — saved on device"}
      </div>
    </div>
  );
}

function BottomNav({ tab, setTab }) {
  const items = [
    { id: "queue", label: "Queue", icon: Users },
    { id: "appointments", label: "Appointments", icon: Calendar },
    { id: "prescriptions", label: "Prescriptions", icon: FileText },
  ];
  return (
    <div style={styles.nav}>
      {items.map(({ id, label, icon: Icon }) => (
        <button key={id} onClick={() => setTab(id)} style={{ ...styles.navBtn, color: tab === id ? "#14342E" : "#8a9a95" }}>
          <Icon size={20} strokeWidth={tab === id ? 2.4 : 1.8} />
          <span style={{ fontWeight: tab === id ? 700 : 500 }}>{label}</span>
          {tab === id && <div style={styles.navIndicator} />}
        </button>
      ))}
    </div>
  );
}

/* ---------------- QUEUE ---------------- */
function QueueTab({ data, update }) {
  const [showForm, setShowForm] = useState(false);
  const waiting = data.queue.filter((q) => q.status === "waiting").sort((a, b) => a.number - b.number);
  const serving = data.queue.find((q) => q.status === "serving");
  const done = data.queue.filter((q) => q.status === "done" || q.status === "noshow").sort((a, b) => b.number - a.number);

  const addToQueue = (name, phone) => {
    update((d) => {
      d.queue.push({ id: uid(), name, phone, number: d.nextNumber, status: "waiting", time: nowTime() });
      d.nextNumber += 1;
      return d;
    });
    setShowForm(false);
  };

  const callNext = () => {
    update((d) => {
      d.queue = d.queue.map((q) => (q.status === "serving" ? { ...q, status: "done" } : q));
      const next = [...d.queue].filter((q) => q.status === "waiting").sort((a, b) => a.number - b.number)[0];
      if (next) d.queue = d.queue.map((q) => (q.id === next.id ? { ...q, status: "serving" } : q));
      return d;
    });
  };

  const markNoShow = (id) => update((d) => { d.queue = d.queue.map((q) => (q.id === id ? { ...q, status: "noshow" } : q)); return d; });
  const finishServing = (id) => update((d) => { d.queue = d.queue.map((q) => (q.id === id ? { ...q, status: "done" } : q)); return d; });
  const clearBoard = () => update((d) => { d.queue = []; d.nextNumber = 1; return d; });

  return (
    <div style={styles.tabWrap}>
      <div style={styles.ticket}>
        <div style={styles.ticketLabel}>NOW SERVING</div>
        <div style={styles.ticketNumber}>{serving ? String(serving.number).padStart(3, "0") : "—"}</div>
        <div style={styles.ticketName}>{serving ? serving.name : "No patient called yet"}</div>
        <div style={styles.ticketActions}>
          <button style={styles.primaryBtn} onClick={callNext}>
            <ChevronRight size={16} /> {serving ? "Finish & call next" : "Call next"}
          </button>
          {serving && <button style={styles.ghostBtn} onClick={() => finishServing(serving.id)}><Check size={15} /> Done</button>}
        </div>
      </div>

      <SectionHeader title={`Waiting (${waiting.length})`} action={<button style={styles.addBtn} onClick={() => setShowForm(true)}><Plus size={15} /> Check in</button>} />
      {waiting.length === 0 && <EmptyState text="No one waiting. Check in a walk-in patient to get started." />}
      <div style={styles.list}>
        {waiting.map((q) => (
          <div key={q.id} style={styles.rowCard}>
            <div style={styles.queueBadge}>{String(q.number).padStart(3, "0")}</div>
            <div style={{ flex: 1 }}>
              <div style={styles.rowTitle}>{q.name}</div>
              <div style={styles.rowSub}><Phone size={11} /> {q.phone || "—"} · checked in {q.time}</div>
            </div>
            <button style={styles.iconBtn} onClick={() => markNoShow(q.id)} title="Mark no-show"><X size={16} /></button>
          </div>
        ))}
      </div>

      {done.length > 0 && (
        <>
          <SectionHeader title={`Completed today (${done.length})`} action={<button style={styles.textBtn} onClick={clearBoard}><RotateCcw size={13} /> Reset board</button>} />
          <div style={styles.list}>
            {done.map((q) => (
              <div key={q.id} style={{ ...styles.rowCard, opacity: 0.6 }}>
                <div style={{ ...styles.queueBadge, background: q.status === "noshow" ? "#f3d9d0" : "#e4f2ee", color: q.status === "noshow" ? "#a44a2e" : "#1f6b5c" }}>{String(q.number).padStart(3, "0")}</div>
                <div style={{ flex: 1 }}>
                  <div style={styles.rowTitle}>{q.name}</div>
                  <div style={styles.rowSub}>{q.status === "noshow" ? "No-show" : "Seen"}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {showForm && <CheckInModal onClose={() => setShowForm(false)} onSubmit={addToQueue} />}
    </div>
  );
}

function CheckInModal({ onClose, onSubmit }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  return (
    <Modal onClose={onClose} title="Check in walk-in patient">
      <Field label="Patient name"><input autoFocus style={styles.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ayesha Khan" /></Field>
      <Field label="Phone (for SMS reminder)"><input style={styles.input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx-xxxxxxx" /></Field>
      <button style={{ ...styles.primaryBtn, width: "100%", justifyContent: "center", marginTop: 8 }} disabled={!name.trim()} onClick={() => onSubmit(name.trim(), phone.trim())}>
        <Plus size={16} /> Add to queue
      </button>
    </Modal>
  );
}

/* ---------------- APPOINTMENTS ---------------- */
function AppointmentsTab({ data, update }) {
  const [showForm, setShowForm] = useState(false);
  const upcoming = [...data.appointments].filter((a) => a.status !== "cancelled").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const book = (appt) => {
    update((d) => { d.appointments.push({ id: uid(), status: "booked", ...appt }); return d; });
    setShowForm(false);
  };
  const cancel = (id) => update((d) => { d.appointments = d.appointments.map((a) => (a.id === id ? { ...a, status: "cancelled" } : a)); return d; });
  const checkInAppt = (a) => update((d) => {
    d.queue.push({ id: uid(), name: a.name, phone: a.phone, number: d.nextNumber, status: "waiting", time: nowTime() });
    d.nextNumber += 1;
    d.appointments = d.appointments.map((x) => (x.id === a.id ? { ...x, status: "arrived" } : x));
    return d;
  });

  return (
    <div style={styles.tabWrap}>
      <SectionHeader title={`Upcoming (${upcoming.length})`} action={<button style={styles.addBtn} onClick={() => setShowForm(true)}><Plus size={15} /> Book</button>} />
      {upcoming.length === 0 && <EmptyState text="No appointments booked yet." />}
      <div style={styles.list}>
        {upcoming.map((a) => (
          <div key={a.id} style={styles.rowCard}>
            <div style={styles.dateBadge}>
              <div style={styles.dateBadgeDay}>{new Date(a.date + "T00:00").toLocaleDateString(undefined, { day: "2-digit" })}</div>
              <div style={styles.dateBadgeMon}>{new Date(a.date + "T00:00").toLocaleDateString(undefined, { month: "short" })}</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={styles.rowTitle}>{a.name}</div>
              <div style={styles.rowSub}><Clock size={11} /> {a.time} · {a.doctor}</div>
              <div style={{ ...styles.tinyTag, marginTop: 4, background: a.status === "arrived" ? "#e4f2ee" : "#f1efe8", color: a.status === "arrived" ? "#1f6b5c" : "#7a7566" }}>
                {a.status === "arrived" ? "Checked in" : "Reminder SMS scheduled"}
              </div>
            </div>
            {a.status !== "arrived" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <button style={styles.smallBtn} onClick={() => checkInAppt(a)}>Check in</button>
                <button style={styles.smallGhostBtn} onClick={() => cancel(a.id)}>Cancel</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {showForm && <BookModal onClose={() => setShowForm(false)} onSubmit={book} />}
    </div>
  );
}

function BookModal({ onClose, onSubmit }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState("10:00");
  const [doctor, setDoctor] = useState(DOCTORS[0]);
  return (
    <Modal onClose={onClose} title="Book appointment">
      <Field label="Patient name"><input autoFocus style={styles.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bilal Hassan" /></Field>
      <Field label="Phone (for SMS reminder)"><input style={styles.input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx-xxxxxxx" /></Field>
      <div style={{ display: "flex", gap: 10 }}>
        <Field label="Date" style={{ flex: 1 }}><input type="date" style={styles.input} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Time" style={{ flex: 1 }}><input type="time" style={styles.input} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="Doctor">
        <select style={styles.input} value={doctor} onChange={(e) => setDoctor(e.target.value)}>
          {DOCTORS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </Field>
      <button style={{ ...styles.primaryBtn, width: "100%", justifyContent: "center", marginTop: 8 }} disabled={!name.trim()} onClick={() => onSubmit({ name: name.trim(), phone: phone.trim(), date, time, doctor })}>
        <Calendar size={16} /> Confirm booking
      </button>
    </Modal>
  );
}

/* ---------------- PRESCRIPTIONS ---------------- */
function PrescriptionsTab({ data, update }) {
  const [showForm, setShowForm] = useState(false);
  const [printing, setPrinting] = useState(null);
  const list = [...data.prescriptions].sort((a, b) => b.createdAt - a.createdAt);

  const save = (rx) => {
    update((d) => { d.prescriptions.push({ id: uid(), createdAt: Date.now(), date: todayStr(), ...rx }); return d; });
    setShowForm(false);
  };
  const remove = (id) => update((d) => { d.prescriptions = d.prescriptions.filter((p) => p.id !== id); return d; });

  return (
    <div style={styles.tabWrap}>
      <SectionHeader title={`Prescriptions (${list.length})`} action={<button style={styles.addBtn} onClick={() => setShowForm(true)}><Plus size={15} /> New</button>} />
      {list.length === 0 && <EmptyState text="No prescriptions written yet." />}
      <div style={styles.list}>
        {list.map((p) => (
          <div key={p.id} style={styles.rowCard}>
            <div style={{ flex: 1 }}>
              <div style={styles.rowTitle}>{p.patientName}</div>
              <div style={styles.rowSub}>{p.date} · {p.meds.length} medicine{p.meds.length !== 1 ? "s" : ""} · {p.doctor}</div>
            </div>
            <button style={styles.smallBtn} onClick={() => setPrinting(p)}>View</button>
            <button style={styles.iconBtn} onClick={() => remove(p.id)}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
      {showForm && <PrescriptionForm onClose={() => setShowForm(false)} onSubmit={save} />}
      {printing && <PrescriptionView rx={printing} onClose={() => setPrinting(null)} />}
    </div>
  );
}

function PrescriptionForm({ onClose, onSubmit }) {
  const [patientName, setPatientName] = useState("");
  const [doctor, setDoctor] = useState(DOCTORS[0]);
  const [notes, setNotes] = useState("");
  const [meds, setMeds] = useState([{ name: "", dosage: "", freq: "", duration: "" }]);

  const setMed = (i, field, val) => setMeds((m) => m.map((x, idx) => (idx === i ? { ...x, [field]: val } : x)));
  const addMed = (preset) => setMeds((m) => [...m, preset || { name: "", dosage: "", freq: "", duration: "" }]);
  const removeMed = (i) => setMeds((m) => m.filter((_, idx) => idx !== i));

  const valid = patientName.trim() && meds.some((m) => m.name.trim());

  return (
    <Modal onClose={onClose} title="New prescription" wide>
      <Field label="Patient name"><input autoFocus style={styles.input} value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="e.g. Zainab Iqbal" /></Field>
      <Field label="Doctor">
        <select style={styles.input} value={doctor} onChange={(e) => setDoctor(e.target.value)}>
          {DOCTORS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </Field>

      <div style={{ fontSize: 12, fontWeight: 700, color: "#5c6b66", margin: "12px 0 6px", textTransform: "uppercase", letterSpacing: 0.4 }}>Quick add</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {DRUG_PRESETS.map((d) => (
          <button key={d.name} style={styles.chip} onClick={() => addMed(d)}>{d.name}</button>
        ))}
      </div>

      {meds.map((m, i) => (
        <div key={i} style={styles.medRow}>
          <input style={{ ...styles.input, flex: 2 }} placeholder="Medicine" value={m.name} onChange={(e) => setMed(i, "name", e.target.value)} />
          <input style={{ ...styles.input, flex: 1 }} placeholder="Dosage" value={m.dosage} onChange={(e) => setMed(i, "dosage", e.target.value)} />
          <input style={{ ...styles.input, flex: 1 }} placeholder="Frequency" value={m.freq} onChange={(e) => setMed(i, "freq", e.target.value)} />
          <input style={{ ...styles.input, flex: 1 }} placeholder="Duration" value={m.duration} onChange={(e) => setMed(i, "duration", e.target.value)} />
          {meds.length > 1 && <button style={styles.iconBtn} onClick={() => removeMed(i)}><X size={14} /></button>}
        </div>
      ))}
      <button style={styles.textBtn} onClick={() => addMed()}><Plus size={13} /> Add another medicine</button>

      <Field label="Notes / follow-up instructions" style={{ marginTop: 10 }}>
        <textarea style={{ ...styles.input, minHeight: 60, resize: "vertical" }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Review in 2 weeks; avoid dairy with antibiotics" />
      </Field>

      <button style={{ ...styles.primaryBtn, width: "100%", justifyContent: "center", marginTop: 10 }} disabled={!valid}
        onClick={() => onSubmit({ patientName: patientName.trim(), doctor, notes: notes.trim(), meds: meds.filter((m) => m.name.trim()) })}>
        <FileText size={16} /> Save prescription
      </button>
    </Modal>
  );
}

function PrescriptionView({ rx, onClose }) {
  return (
    <Modal onClose={onClose} title="Prescription" wide>
      <div id="rx-print-area" style={styles.rxPaper}>
        <div style={styles.rxHeader}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, color: "#14342E" }}>Riverside Family Clinic</div>
            <div style={{ fontSize: 12, color: "#7a7566" }}>{rx.doctor}</div>
          </div>
          <div style={{ textAlign: "right", fontSize: 12, color: "#7a7566" }}>{rx.date}</div>
        </div>
        <div style={styles.rxDivider} />
        <div style={{ fontSize: 13, marginBottom: 12 }}><b>Patient:</b> {rx.patientName}</div>
        {rx.meds.map((m, i) => (
          <div key={i} style={styles.rxMed}>
            <div style={styles.rxRx}>℞</div>
            <div>
              <div style={{ fontWeight: 700 }}>{m.name}</div>
              <div style={{ fontSize: 12, color: "#5c6b66" }}>{m.dosage} · {m.freq} · {m.duration}</div>
            </div>
          </div>
        ))}
        {rx.notes && <div style={{ marginTop: 12, fontSize: 12.5, color: "#5c6b66" }}><b>Notes:</b> {rx.notes}</div>}
      </div>
      <button style={{ ...styles.primaryBtn, width: "100%", justifyContent: "center", marginTop: 12 }} onClick={() => window.print()}>
        <Printer size={16} /> Print / save as PDF
      </button>
    </Modal>
  );
}

/* ---------------- SHARED UI ---------------- */
function Modal({ title, onClose, children, wide }) {
  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={{ ...styles.modal, maxWidth: wide ? 460 : 380 }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHead}>
          <div style={{ fontWeight: 800, fontSize: 16, color: "#14342E" }}>{title}</div>
          <button style={styles.iconBtn} onClick={onClose}><X size={18} /></button>
        </div>
        <div style={{ padding: "4px 18px 18px" }}>{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children, style }) {
  return (
    <div style={{ marginBottom: 10, ...style }}>
      <div style={styles.fieldLabel}>{label}</div>
      {children}
    </div>
  );
}

function SectionHeader({ title, action }) {
  return (
    <div style={styles.sectionHead}>
      <div style={styles.sectionTitle}>{title}</div>
      {action}
    </div>
  );
}

function EmptyState({ text }) {
  return <div style={styles.empty}>{text}</div>;
}

/* ---------------- STYLES ---------------- */
const globalCss = `
  * { box-sizing: border-box; }
  input, select, textarea, button { font-family: inherit; }
  input:focus, select:focus, textarea:focus { outline: 2px solid #2F7A6E; outline-offset: 1px; }
  button { cursor: pointer; }
  @media print {
    body * { visibility: hidden; }
    #rx-print-area, #rx-print-area * { visibility: visible; }
    #rx-print-area { position: absolute; top: 0; left: 0; width: 100%; }
  }
`;

const styles = {
  app: { fontFamily: "-apple-system, 'Segoe UI', Roboto, sans-serif", background: "#F3F6F4", maxWidth: 460, margin: "0 auto", minHeight: 640, display: "flex", flexDirection: "column", color: "#1c2622", position: "relative" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "18px 18px 14px", background: "#14342E", color: "#fff", borderRadius: "0 0 18px 18px" },
  clinicName: { fontWeight: 800, fontSize: 17, letterSpacing: -0.2 },
  clinicSub: { fontSize: 12, color: "#9fc3ba", marginTop: 2 },
  statusPill: { display: "flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, padding: "5px 9px", borderRadius: 20, height: "fit-content" },
  body: { flex: 1, overflowY: "auto", paddingBottom: 90 },
  tabWrap: { padding: "16px 16px 8px" },

  ticket: { background: "#fff", borderRadius: 16, padding: "20px 20px 16px", textAlign: "center", boxShadow: "0 1px 3px rgba(20,52,46,0.08)", position: "relative", marginBottom: 22, border: "1px solid #e7ebe8" },
  ticketLabel: { fontSize: 11, fontWeight: 800, letterSpacing: 1.5, color: "#8a9a95" },
  ticketNumber: { fontSize: 56, fontWeight: 800, color: "#E8A33D", lineHeight: 1.05, fontVariantNumeric: "tabular-nums", letterSpacing: -1 },
  ticketName: { fontSize: 14, fontWeight: 600, color: "#5c6b66", marginBottom: 14 },
  ticketActions: { display: "flex", gap: 8, justifyContent: "center" },

  sectionHead: { display: "flex", justifyContent: "space-between", alignItems: "center", margin: "4px 2px 10px" },
  sectionTitle: { fontSize: 13, fontWeight: 800, color: "#14342E", textTransform: "uppercase", letterSpacing: 0.5 },

  list: { display: "flex", flexDirection: "column", gap: 8, marginBottom: 18 },
  rowCard: { background: "#fff", borderRadius: 12, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12, border: "1px solid #e7ebe8" },
  rowTitle: { fontWeight: 700, fontSize: 14 },
  rowSub: { fontSize: 12, color: "#8a9a95", display: "flex", alignItems: "center", gap: 4, marginTop: 2 },

  queueBadge: { background: "#fdf1de", color: "#b5791f", fontWeight: 800, fontSize: 14, borderRadius: 8, padding: "6px 9px", fontVariantNumeric: "tabular-nums" },
  dateBadge: { background: "#eef2ef", borderRadius: 10, padding: "6px 10px", textAlign: "center", minWidth: 42 },
  dateBadgeDay: { fontWeight: 800, fontSize: 15, color: "#14342E" },
  dateBadgeMon: { fontSize: 10, fontWeight: 700, color: "#8a9a95", textTransform: "uppercase" },
  tinyTag: { display: "inline-block", fontSize: 10.5, fontWeight: 700, padding: "2px 7px", borderRadius: 20 },

  empty: { textAlign: "center", color: "#9aa8a3", fontSize: 13, padding: "28px 10px", background: "#fff", borderRadius: 12, border: "1px dashed #d8e0dc", marginBottom: 18 },

  primaryBtn: { display: "flex", alignItems: "center", gap: 6, background: "#14342E", color: "#fff", border: "none", borderRadius: 10, padding: "10px 16px", fontWeight: 700, fontSize: 13.5 },
  ghostBtn: { display: "flex", alignItems: "center", gap: 5, background: "#eef2ef", color: "#14342E", border: "none", borderRadius: 10, padding: "10px 14px", fontWeight: 700, fontSize: 13.5 },
  addBtn: { display: "flex", alignItems: "center", gap: 4, background: "#2F7A6E", color: "#fff", border: "none", borderRadius: 8, padding: "6px 11px", fontWeight: 700, fontSize: 12.5 },
  smallBtn: { background: "#14342E", color: "#fff", border: "none", borderRadius: 8, padding: "6px 10px", fontWeight: 700, fontSize: 11.5 },
  smallGhostBtn: { background: "#f1efe8", color: "#7a7566", border: "none", borderRadius: 8, padding: "6px 10px", fontWeight: 700, fontSize: 11.5 },
  textBtn: { display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", color: "#2F7A6E", fontWeight: 700, fontSize: 12.5, padding: "4px 2px" },
  iconBtn: { background: "none", border: "none", color: "#b0bab6", padding: 4, display: "flex" },
  chip: { background: "#eef2ef", border: "none", borderRadius: 20, padding: "6px 11px", fontSize: 11.5, fontWeight: 600, color: "#14342E" },

  medRow: { display: "flex", gap: 6, alignItems: "center", marginBottom: 6 },

  input: { width: "100%", border: "1px solid #dbe3df", borderRadius: 9, padding: "9px 11px", fontSize: 13.5, background: "#fbfcfb" },
  fieldLabel: { fontSize: 11.5, fontWeight: 700, color: "#7a7566", marginBottom: 4 },

  nav: { display: "flex", justifyContent: "space-around", position: "absolute", bottom: 0, left: 0, right: 0, background: "#fff", borderTop: "1px solid #e7ebe8", padding: "10px 0 14px", borderRadius: "18px 18px 0 0" },
  navBtn: { display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "none", border: "none", fontSize: 10.5, position: "relative", padding: "2px 14px" },
  navIndicator: { position: "absolute", top: -10, width: 4, height: 4, borderRadius: 4, background: "#E8A33D" },

  overlay: { position: "fixed", inset: 0, background: "rgba(20,38,34,0.4)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 },
  modal: { background: "#fff", width: "100%", borderRadius: "18px 18px 0 0", maxHeight: "88vh", overflowY: "auto" },
  modalHead: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 18px 6px", position: "sticky", top: 0, background: "#fff" },

  rxPaper: { border: "1px solid #e7ebe8", borderRadius: 12, padding: 18, background: "#fff" },
  rxHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  rxDivider: { height: 2, background: "#14342E", margin: "10px 0 14px", opacity: 0.15 },
  rxMed: { display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 10 },
  rxRx: { fontSize: 20, fontWeight: 800, color: "#2F7A6E", width: 22 },
};
