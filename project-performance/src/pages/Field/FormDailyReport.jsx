import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import Header from '../../components/header';
import Footer from '../../components/footer';

const STATUS_LIST = ['Finish', 'Continue', 'Revisi'];

const blankSegment = () => ({
    workOrder: '', // work_order dari tabel segments (nomor WO & area ikut otomatis)
    permitNo: '',
    job: '',
    jointStart: '',
    jointEnd: '',
    length: '',
    status: '',
});

// Satu blok SPK bisa berisi beberapa segment
const blankSpk = () => ({ spkNo: '', workType: 'UTM', segments: [blankSegment()] });

const today = new Date().toLocaleDateString('en-CA');

// Sabtu / Minggu otomatis dihitung overtime
const isWeekend = (dateStr) => {
    if (!dateStr) return false;
    const day = new Date(`${dateStr}T12:00:00`).getDay();
    return day === 0 || day === 6;
};

// Jumlah joint dihitung dari rentang joint awal - joint akhir
const jointsOf = (s) =>
    s.jointStart !== '' && s.jointEnd !== ''
        ? Math.max(0, Number(s.jointEnd) - Number(s.jointStart) + 1)
        : 0;

// Style inline agar tombol tidak tertutup elemen lain (override CSS)
const clickableStyle = { position: 'relative', zIndex: 5, pointerEvents: 'auto', cursor: 'pointer' };

function FieldDailyReport() {
    const [lead, setLead] = useState(null); // kepala tim (PMCoW) yang sedang login
    const [crewOptions, setCrewOptions] = useState([]); // karyawan dengan employee_position 'CREW'
    const [spkList, setSpkList] = useState([]);
    const [segmentList, setSegmentList] = useState([]);

    const [form, setForm] = useState({
        reportDate: today,
        crew: [],
        crewCode: '',
        workStart: '',
        workEnd: '',
        notes: '',
    });
    const [spkBlocks, setSpkBlocks] = useState([blankSpk()]);
    const [message, setMessage] = useState(null);
    const [saving, setSaving] = useState(false);
    const navigate = useNavigate();

    /* ---------- Muat kepala tim (user login), daftar crew, SPK & segment ---------- */
    useEffect(() => {
        const load = async () => {
            // 1. User login
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (user) {
                const { data: me, error: meError } = await supabase
                    .from('employees')
                    .select('no_batch, employee_name, employee_position')
                    .eq('user_id', user.id)
                    .maybeSingle();

                if (meError) console.error('Gagal memuat data kepala tim:', meError.message);
                else if (me) setLead(me);
            }

            // 2. Daftar crew
            const { data: crewData, error: crewError } = await supabase
                .from('employees')
                .select('no_batch, employee_name, employee_position')
                .eq('employee_position', 'CREW')
                .not('employee_name', 'is', null)
                .order('employee_name');

            if (crewError) {
                console.error('Gagal memuat daftar crew:', crewError.message);
            } else {
                setCrewOptions(
                    (crewData ?? [])
                        .map((e) => ({
                            no_batch: String(e.no_batch ?? '').trim(),
                            employee_name: String(e.employee_name ?? '').trim(),
                            employee_position: String(e.employee_position ?? '').trim(),
                        }))
                        .filter((e) => e.no_batch && e.employee_name),
                );
            }

            // 3. Daftar SPK
            const { data: spkData, error: spkError } = await supabase
                .from('spk')
                .select('spk_number')
                .order('spk_number');

            if (spkError) console.error('Gagal mengambil SPK:', spkError.message);
            else setSpkList(spkData ?? []);

            // 4. Daftar Segmen (location = area pekerjaan)
            const { data: segmentData, error: segmentError } = await supabase
                .from('segments')
                .select('work_order, spk_number, no_segment, segment_desc, location');

            if (segmentError) console.error('Gagal mengambil segmen:', segmentError.message);
            else setSegmentList(segmentData ?? []);
        };

        load();
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/login', { replace: true });
    };

    const allSegments = useMemo(() => spkBlocks.flatMap((b) => b.segments), [spkBlocks]);
    const totalJoints = useMemo(
        () => allSegments.reduce((sum, s) => sum + jointsOf(s), 0),
        [allSegments],
    );
    const totalLength = useMemo(
        () => allSegments.reduce((sum, s) => sum + (Number(s.length) || 0), 0),
        [allSegments],
    );
    // jumlah keseluruhan job yang diinputkan (field Job yang terisi)
    const totalJobs = useMemo(
        () => allSegments.filter((s) => s.job.trim() !== '').length,
        [allSegments],
    );

    const weekend = isWeekend(form.reportDate);

    const update = (key, value) => setForm((old) => ({ ...old, [key]: value }));

    /* ---------- SPK & segment ---------- */
    // ganti SPK -> pilihan segment direset
    const changeSpk = (i, spkNo) =>
        setSpkBlocks((old) =>
            old.map((b, idx) => (idx === i ? { ...b, spkNo, segments: [blankSegment()] } : b)),
        );

    const changeWorkType = (i, workType) =>
        setSpkBlocks((old) => old.map((b, idx) => (idx === i ? { ...b, workType } : b)));

    const addSpk = () => setSpkBlocks((old) => [...old, blankSpk()]);
    const removeSpk = (i) => setSpkBlocks((old) => old.filter((_, idx) => idx !== i));

    const addSegment = (i) =>
        setSpkBlocks((old) =>
            old.map((b, idx) => (idx === i ? { ...b, segments: [...b.segments, blankSegment()] } : b)),
        );

    const removeSegment = (i, j) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx === i ? { ...b, segments: b.segments.filter((_, k) => k !== j) } : b,
            ),
        );

    const updateSegment = (i, j, key, value) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx !== i
                    ? b
                    : {
                          ...b,
                          segments: b.segments.map((s, k) => (k === j ? { ...s, [key]: value } : s)),
                      },
            ),
        );

    const findSegment = (workOrder) =>
        workOrder ? segmentList.find((s) => String(s.work_order) === String(workOrder)) : null;

    /* ---------- Crew ---------- */
    const updateCrewCount = (count) => {
        const nextCount = Number(count) || 0;
        setForm((old) => ({
            ...old,
            crew: old.crew
                .slice(0, nextCount)
                .concat(Array(Math.max(0, nextCount - old.crew.length)).fill('')),
        }));
    };

    const updateCrewMember = (index, noBatch) => {
        setForm((old) => ({
            ...old,
            crew: old.crew.map((member, i) => (i === index ? noBatch : member)),
        }));
    };

    /* ---------- Kirim laporan ---------- */
    async function submitReport(event) {
        event.preventDefault();
        setMessage(null);

        const fail = (text) => setMessage({ type: 'error', text });

        if (!lead) return fail('Data kepala tim belum termuat. Coba login ulang.');
        if (!form.crew.length || form.crew.some((b) => !b))
            return fail('Pilih crew untuk setiap slot yang ditugaskan.');
        if (new Set(form.crew).size !== form.crew.length) return fail('Setiap crew harus berbeda.');
        if (form.workStart && form.workEnd && form.workEnd <= form.workStart)
            return fail('Jam selesai harus lebih besar dari jam mulai.');
        if (spkBlocks.some((b) => !b.spkNo)) return fail('Pilih nomor SPK pada setiap blok SPK.');
        if (allSegments.some((s) => !s.workOrder))
            return fail('Pilih segment pada setiap detail pekerjaan.');
        if (allSegments.some((s) => !s.status))
            return fail('Pilih status pekerjaan pada setiap segment.');
        if (allSegments.some((s) => s.jointStart === '' || s.jointEnd === ''))
            return fail('Isi joint awal dan joint akhir pada setiap segment.');

        const keys = spkBlocks.flatMap((b) => b.segments.map((s) => `${b.spkNo}|${s.workOrder}`));
        if (new Set(keys).size !== keys.length)
            return fail('Satu segment hanya boleh dipilih sekali dalam satu laporan.');

        for (const s of allSegments) {
            if (Number(s.jointEnd) < Number(s.jointStart))
                return fail('Joint akhir tidak boleh lebih kecil dari joint awal.');
        }

        setSaving(true);
        try {
            const nameMap = Object.fromEntries(crewOptions.map((e) => [e.no_batch, e.employee_name]));
            const crewNames = form.crew.map((b) => nameMap[b]).filter(Boolean);

            // 1. Satu baris database per segment
            const rows = spkBlocks.flatMap((b) =>
                b.segments.map((s) => {
                    const info = findSegment(s.workOrder);
                    return {
                        report_date: form.reportDate,
                        batch_pmcow: lead.no_batch,
                        crew_code: form.crewCode || null,
                        permit_no: s.permitNo || null,
                        work_order: Number(s.workOrder),
                        area: info?.location || '-', // area otomatis dari segment
                        spk_no: Number(b.spkNo),
                        work_type: b.workType,
                        work_start: form.workStart || null,
                        work_end: form.workEnd || null,
                        overtime: weekend, // Sabtu / Minggu = overtime
                        notes: form.notes || null,
                        crew_names: crewNames,
                        job: s.job || null,
                        start_joint: s.jointStart === '' ? null : Number(s.jointStart),
                        end_joint: s.jointEnd === '' ? null : Number(s.jointEnd),
                        total_joints: jointsOf(s), // dihitung dari joint awal - akhir
                        total_length: Number((Number(s.length) || 0).toFixed(2)),
                        status: s.status, // Finish / Continue / Revisi
                    };
                }),
            );

            // Simpan langsung ke tabel field_daily_reports tanpa proses absensi
            const { error } = await supabase.from('field_daily_reports').insert(rows);

            if (error) throw error;

            setMessage({
                type: 'success',
                text: 'Daily report berhasil disimpan!',
            });

            // Reset form
            setForm((old) => ({
                ...old,
                crew: [],
                crewCode: '',
                workStart: '',
                workEnd: '',
                notes: '',
            }));
            setSpkBlocks([blankSpk()]);
        } catch (err) {
            console.error(err);
            setMessage({
                type: 'error',
                text: `Gagal menyimpan: ${err.message}. Pastikan tabel dan kebijakan RLS sudah dibuat.`,
            });
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="field-report-page">
            <Header />
            <main className="main field-report-main">
                <div className="field-page">
                    <div className="field-breadcrumb">
                        <Link to="/">Beranda</Link>
                        <span>/</span>Daily Report Lapangan
                        <Link to="/formDailyOffice">Form Admin ↗</Link>
                    </div>

                    <section className="field-heading">
                        <div>
                            <div className="field-eyebrow">FORM OPERASIONAL HARIAN</div>
                            <h1>Daily Report Lapangan</h1>
                            <p>Catat pekerjaan, segment yang dikerjakan, dan crew yang benar-benar bertugas hari ini.</p>
                        </div>
                        <div className="field-date-chip">
                            <span>●</span>{' '}
                            {new Date(`${form.reportDate}T12:00:00`).toLocaleDateString('id-ID', {
                                weekday: 'long',
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                            })}
                        </div>
                    </section>

                    <div className="field-summary-grid">
                        <div className="field-summary-card">
                            <span className="field-summary-icon blue">▤</span>
                            <div>
                                <small>Detail segment</small>
                                <strong>{allSegments.length}</strong>
                                <em>segment dilaporkan</em>
                            </div>
                        </div>
                        <div className="field-summary-card">
                            <span className="field-summary-icon green">✓</span>
                            <div>
                                <small>Total joint</small>
                                <strong>{totalJoints.toLocaleString('id-ID')}</strong>
                                <em>joint terinput</em>
                            </div>
                        </div>
                        <div className="field-summary-card">
                            <span className="field-summary-icon amber">↗</span>
                            <div>
                                <small>Total panjang</small>
                                <strong>
                                    {totalLength.toLocaleString('id-ID', { maximumFractionDigits: 2 })} <small>m</small>
                                </strong>
                                <em>akumulasi segment</em>
                            </div>
                        </div>
                    </div>

                    <form onSubmit={submitReport}>
                        {/* ===== 01 INFORMASI LAPORAN ===== */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">01</span>
                                <div>
                                    <h2>Informasi laporan</h2>
                                    <p>Informasi dasar kegiatan, penanggung jawab lapangan, dan jam kerja.</p>
                                </div>
                            </div>
                            <div className="field-form-grid">
                                <label>
                                    Tanggal pekerjaan <b>*</b>
                                    <input
                                        type="date"
                                        value={form.reportDate}
                                        onChange={(e) => update('reportDate', e.target.value)}
                                        required
                                    />
                                    {weekend && (
                                        <small style={{ display: 'block', marginTop: 4 }}>
                                            Akhir pekan: otomatis terhitung overtime.
                                        </small>
                                    )}
                                </label>
                                <label>
                                    Kode crew / tim <b>*</b>
                                    <input
                                        value={form.crewCode}
                                        onChange={(e) => update('crewCode', e.target.value)}
                                        placeholder="Contoh: SCI 02"
                                        required
                                    />
                                </label>
                                <label>
                                    PMCoW (kepala tim)
                                    <input value={lead?.employee_name ?? ''} readOnly placeholder="Memuat..." />
                                </label>
                                <label>
                                    Jam mulai
                                    <input
                                        type="time"
                                        value={form.workStart}
                                        onChange={(e) => update('workStart', e.target.value)}
                                    />
                                </label>
                                <label>
                                    Jam selesai
                                    <input
                                        type="time"
                                        value={form.workEnd}
                                        onChange={(e) => update('workEnd', e.target.value)}
                                    />
                                </label>
                            </div>
                        </section>

                        {/* ===== 02 PENUGASAN CREW ===== */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">02</span>
                                <div>
                                    <h2>Penugasan crew</h2>
                                    <p>Pilih semua pekerja yang ikut bekerja, termasuk pekerja dari tim lain.</p>
                                </div>
                                <span className="field-count">{form.crew.length} dipilih</span>
                            </div>
                            <div className="field-form-grid">
                                <label>
                                    Jumlah crew yang ditugaskan <b>*</b>
                                    <select
                                        value={form.crew.length === 0 ? '' : form.crew.length}
                                        onChange={(e) => updateCrewCount(e.target.value)}
                                        required
                                    >
                                        <option value="">Pilih jumlah crew</option>
                                        {Array.from({ length: crewOptions.length }, (_, i) => i + 1).map((n) => (
                                            <option key={n} value={n}>
                                                {n} orang
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                            <div className="field-crew-list">
                                {form.crew.map((member, index) => (
                                    <label className="field-crew-option" key={index}>
                                        <span className="field-avatar">{String(index + 1).padStart(2, '0')}</span>
                                        <span className="field-crew-name">
                                            Crew {index + 1}
                                            <small>Pilih nama pekerja yang ditugaskan</small>
                                        </span>
                                        <select
                                            aria-label={`Nama crew ${index + 1}`}
                                            value={member}
                                            onChange={(e) => updateCrewMember(index, e.target.value)}
                                            required
                                        >
                                            <option value="">Pilih pekerja</option>
                                            {crewOptions.map((emp) => (
                                                <option
                                                    key={emp.no_batch}
                                                    value={emp.no_batch}
                                                    disabled={form.crew.includes(emp.no_batch) && member !== emp.no_batch}
                                                >
                                                    {emp.employee_name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                ))}
                            </div>
                            <p className="field-hint">
                                Crew dipilih dari karyawan dengan posisi CREW di tabel employees. Nama crew yang dipilih
                                akan disimpan bersama daily report.
                            </p>
                        </section>

                        {/* ===== 03 SPK DAN HASIL PEKERJAAN ===== */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">03</span>
                                <div>
                                    <h2>SPK dan hasil pekerjaan</h2>
                                    <p>Satu laporan dapat mencatat beberapa SPK, dan tiap SPK beberapa segment.</p>
                                </div>
                            </div>

                            {spkBlocks.map((block, i) => {
                                const segmentOptions = block.spkNo
                                    ? segmentList.filter((s) => String(s.spk_number) === String(block.spkNo))
                                    : [];

                                return (
                                    <div
                                        key={i}
                                        style={{
                                            border: '1px solid #e1e5ee',
                                            borderRadius: 12,
                                            padding: 16,
                                            marginBottom: 16,
                                        }}
                                    >
                                        {spkBlocks.length > 1 && (
                                            <div className="field-segment-card-head">
                                                <strong>
                                                    <span>{String(i + 1).padStart(2, '0')}</span> SPK
                                                </strong>
                                                <button
                                                    type="button"
                                                    className="field-remove"
                                                    style={clickableStyle}
                                                    onClick={() => removeSpk(i)}
                                                >
                                                    Hapus SPK
                                                </button>
                                            </div>
                                        )}

                                        <div className="field-form-grid field-spk-grid">
                                            <label>
                                                Nomor SPK <b>*</b>
                                                <select
                                                    value={block.spkNo}
                                                    onChange={(e) => changeSpk(i, e.target.value)}
                                                    required
                                                >
                                                    <option value="">Pilih SPK</option>
                                                    {spkList.map((spk) => (
                                                        <option key={spk.spk_number} value={spk.spk_number}>
                                                            {spk.spk_number}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label>
                                                Jenis pekerjaan <b>*</b>
                                                <select
                                                    value={block.workType}
                                                    onChange={(e) => changeWorkType(i, e.target.value)}
                                                >
                                                    <option value="UTM">UTM</option>
                                                    <option value="Visual">Visual</option>
                                                </select>
                                            </label>
                                        </div>

                                        <div
                                            className="field-segment-title"
                                            style={{ position: 'relative', zIndex: 4 }}
                                        >
                                            <div>
                                                <strong>Detail segment</strong>
                                                <small>Masukkan data hasil untuk setiap segment.</small>
                                            </div>
                                            <button
                                                type="button"
                                                className="field-button-secondary"
                                                style={clickableStyle}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    addSegment(i);
                                                }}
                                            >
                                                ＋ Tambah segment
                                            </button>
                                        </div>

                                        {block.segments.map((segment, j) => {
                                            const info = findSegment(segment.workOrder);

                                            return (
                                                <div className="field-segment-card" key={j}>
                                                    <div className="field-segment-card-head">
                                                        <strong>
                                                            <span>{String(j + 1).padStart(2, '0')}</span> Segment pekerjaan
                                                        </strong>
                                                        {block.segments.length > 1 && (
                                                            <button
                                                                type="button"
                                                                className="field-remove"
                                                                style={clickableStyle}
                                                                onClick={() => removeSegment(i, j)}
                                                            >
                                                                Hapus
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="field-form-grid">
                                                        <label className="span-2">
                                                            Kode segment / line number <b>*</b>
                                                            <select
                                                                value={segment.workOrder}
                                                                onChange={(e) =>
                                                                    updateSegment(i, j, 'workOrder', e.target.value)
                                                                }
                                                                required
                                                                disabled={!block.spkNo}
                                                            >
                                                                <option value="">
                                                                    {block.spkNo ? 'Pilih Segment' : 'Pilih nomor SPK dulu'}
                                                                </option>
                                                                {segmentOptions.map((s) => (
                                                                    <option
                                                                        key={s.work_order}
                                                                        value={s.work_order}
                                                                        disabled={block.segments.some(
                                                                            (x, k) =>
                                                                                k !== j && String(x.workOrder) === String(s.work_order),
                                                                        )}
                                                                    >
                                                                        {s.no_segment}. {s.segment_desc}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </label>
                                                        <label>
                                                            Nomor WO
                                                            <input
                                                                value={info?.work_order ?? ''}
                                                                readOnly
                                                                placeholder="Otomatis dari segment"
                                                            />
                                                        </label>
                                                        <label>
                                                            Area pekerjaan
                                                            <input
                                                                value={info?.location ?? ''}
                                                                readOnly
                                                                placeholder="Otomatis dari segment"
                                                            />
                                                        </label>
                                                        <label>
                                                            Nomor permit
                                                            <input
                                                                value={segment.permitNo}
                                                                onChange={(e) =>
                                                                    updateSegment(i, j, 'permitNo', e.target.value)
                                                                }
                                                                placeholder="Nomor permit"
                                                            />
                                                        </label>
                                                        <label>
                                                            Job
                                                            <input
                                                                value={segment.job}
                                                                onChange={(e) => updateSegment(i, j, 'job', e.target.value)}
                                                                placeholder="Contoh: 51"
                                                            />
                                                        </label>
                                                        <label>
                                                            Status pekerjaan <b>*</b>
                                                            <select
                                                                value={segment.status}
                                                                onChange={(e) => updateSegment(i, j, 'status', e.target.value)}
                                                                required
                                                            >
                                                                <option value="">Pilih status</option>
                                                                {STATUS_LIST.map((s) => (
                                                                    <option key={s} value={s}>
                                                                        {s}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </label>
                                                        <label>
                                                            Joint awal <b>*</b>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={segment.jointStart}
                                                                onChange={(e) =>
                                                                    updateSegment(i, j, 'jointStart', e.target.value)
                                                                }
                                                                placeholder="1"
                                                                required
                                                            />
                                                        </label>
                                                        <label>
                                                            Joint akhir <b>*</b>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={segment.jointEnd}
                                                                onChange={(e) =>
                                                                    updateSegment(i, j, 'jointEnd', e.target.value)
                                                                }
                                                                placeholder="47"
                                                                required
                                                            />
                                                        </label>
                                                        <label>
                                                            Panjang (meter)
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="0.01"
                                                                value={segment.length}
                                                                onChange={(e) => updateSegment(i, j, 'length', e.target.value)}
                                                                placeholder="0.00"
                                                            />
                                                        </label>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                );
                            })}

                            <button type="button" className="field-button-secondary" onClick={addSpk}>
                                ＋ Tambah SPK
                            </button>

                            <div className="field-total-row">
                                <span>Rekap hasil pekerjaan</span>
                                <strong>{totalJobs} job</strong>
                            </div>
                        </section>

                        {/* ===== 04 CATATAN ===== */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">04</span>
                                <div>
                                    <h2>Catatan</h2>
                                    <p>Informasi tambahan atau kendala untuk supervisor.</p>
                                </div>
                            </div>
                            <div className="field-form-grid">
                                <label className="span-2">
                                    Catatan / kendala
                                    <textarea
                                        rows="4"
                                        value={form.notes}
                                        onChange={(e) => update('notes', e.target.value)}
                                        placeholder="Contoh: kendala akses area, pekerjaan tertunda, atau catatan penting lainnya."
                                    />
                                </label>
                            </div>
                        </section>

                        {message && (
                            <div className={`field-message ${message.type}`} role="status">
                                {message.text}
                            </div>
                        )}

                        <div className="field-submit-bar">
                            <div>
                                <strong>Periksa data sebelum dikirim</strong>
                                <small>Setiap segment dicatat dengan status pekerjaannya: Finish, Continue, atau Revisi.</small>
                            </div>
                            <div className="field-actions">
                                <button type="submit" className="field-submit" disabled={saving}>
                                    {saving ? 'Menyimpan…' : 'Kirim Daily Report'} <span>→</span>
                                </button>
                                <button type="button" className="df-btn-logout" onClick={handleLogout}>
                                    Logout
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            </main>
            <Footer />
        </div>
    );
}

export default FieldDailyReport;