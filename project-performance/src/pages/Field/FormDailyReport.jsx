import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import Header from '../../components/header';
import Footer from '../../components/footer';

const STATUS_LIST = ['Finish', 'Continue', 'Partial', 'Revisi'];

const blankSegment = () => ({
    segmentCode: '',
    jobCode: '',
    jointStart: '',
    jointEnd: '',
    jointCount: '',
    length: '',
    status: 'Finish',
});

const today = new Date().toLocaleDateString('en-CA');

function FieldDailyReport() {
    const [lead, setLead] = useState(null); // kepala tim (PMCoW) yang sedang login
    const [crewOptions, setCrewOptions] = useState([]); // karyawan dengan employee_position 'CREW'
    const [spkList, setSpkList] = useState([]);
    const [segmentList, setSegmentList] = useState([]);

    const [form, setForm] = useState({
        reportDate: today,
        crew: [],
        crewCode: '',
        permitNo: '',
        workOrder: '',
        area: '',
        workType: 'UTM',
        spkNo: '',
        workStart: '',
        workEnd: '',
        overtime: false,
        notes: '',
    });
    const [segments, setSegments] = useState([blankSegment()]);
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

            // 4. Daftar Segmen
            const { data: segmentData, error: segmentError } = await supabase
                .from('segments')
                .select('work_order, spk_number, no_segment, segment_desc');

            if (segmentError) console.error('Gagal mengambil segmen:', segmentError.message);
            else setSegmentList(segmentData ?? []);
        };

        load();
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/login', { replace: true });
    };

    const totalJoints = useMemo(
        () => segments.reduce((sum, s) => sum + (Number(s.jointCount) || 0), 0),
        [segments],
    );
    const totalLength = useMemo(
        () => segments.reduce((sum, s) => sum + (Number(s.length) || 0), 0),
        [segments],
    );

    const update = (key, value) => {
        setForm((old) => ({ ...old, [key]: value }));
        // Reset pilihan segment ketika SPK berubah
        if (key === 'spkNo') {
            setSegments([blankSegment()]);
        }
    };

    const updateSegment = (index, key, value) =>
        setSegments((old) => old.map((s, i) => (i === index ? { ...s, [key]: value } : s)));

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

        if (!lead)
            return setMessage({ type: 'error', text: 'Data kepala tim belum termuat. Coba login ulang.' });
        if (!form.crew.length || form.crew.some((b) => !b))
            return setMessage({ type: 'error', text: 'Pilih crew untuk setiap slot yang ditugaskan.' });
        if (new Set(form.crew).size !== form.crew.length)
            return setMessage({ type: 'error', text: 'Setiap crew harus berbeda.' });
        if (!segments.length || segments.some((s) => !s.segmentCode.trim()))
            return setMessage({ type: 'error', text: 'Isi kode segment pada setiap detail pekerjaan.' });
        if (form.workStart && form.workEnd && form.workEnd <= form.workStart)
            return setMessage({ type: 'error', text: 'Jam selesai harus lebih besar dari jam mulai.' });
        for (const s of segments) {
            if (s.jointStart !== '' && s.jointEnd !== '' && Number(s.jointEnd) < Number(s.jointStart))
                return setMessage({ type: 'error', text: 'Joint akhir tidak boleh lebih kecil dari joint awal.' });
        }

        setSaving(true);
        try {
            const nameMap = Object.fromEntries(crewOptions.map((e) => [e.no_batch, e.employee_name]));
            const crewNames = form.crew.map((b) => nameMap[b]).filter(Boolean);

            // 1. Laporan utama
            const { data: report, error } = await supabase
                .from('field_daily_reports')
                .insert({
                    report_date: form.reportDate,
                    crew_code: form.crewCode,
                    crew_lead_name: lead.employee_name,
                    pmcow: lead.employee_name,
                    permit_no: form.permitNo || null,
                    work_order: form.workOrder || null,
                    area: form.area,
                    work_type: form.workType,
                    spk_no: form.spkNo,
                    work_start: form.workStart || null,
                    work_end: form.workEnd || null,
                    overtime: form.overtime,
                    notes: form.notes || null,
                    crew_names: crewNames,
                    segments: segments.map((s) => ({
                        ...s,
                        jointCount: Number(s.jointCount) || 0,
                        length: Number(s.length) || 0,
                    })),
                    total_joints: totalJoints,
                    total_length: Number(totalLength.toFixed(2)),
                    status: 'Menunggu verifikasi',
                })
                .select('id')
                .single();
            if (error) throw error;

            const reportId = report.id;

            // 2. Peserta: kepala tim + crew
            const members = [
                { no_batch: lead.no_batch, role_in_report: 'PMCoW' },
                ...form.crew.map((b) => ({ no_batch: b, role_in_report: 'Crew' })),
            ];
            const { error: crewError } = await supabase
                .from('daily_report_crew')
                .insert(members.map((m) => ({ ...m, report_id: reportId })));
            if (crewError) throw crewError;

            // 3. Detail segment
            const { error: segError } = await supabase.from('daily_report_segments').insert(
                segments.map((s) => ({
                    report_id: reportId,
                    segment_code: s.segmentCode.trim(),
                    job_type: s.jobCode || null,
                    start_joint: s.jointStart === '' ? null : Number(s.jointStart),
                    end_joint: s.jointEnd === '' ? null : Number(s.jointEnd),
                    actual_joints: Number(s.jointCount) || 0,
                    actual_length: Number(s.length) || 0,
                    status: s.status,
                })),
            );
            if (segError) throw segError;

            // 4. Absen otomatis
            const { error: attError } = await supabase.from('attendance').upsert(
                members.map((m) => ({
                    no_batch: m.no_batch,
                    attendance_date: form.reportDate,
                    status: 'Hadir',
                    source_report_id: reportId,
                })),
                { onConflict: 'no_batch,attendance_date', ignoreDuplicates: true },
            );
            if (attError) throw attError;

            setMessage({
                type: 'success',
                text: 'Daily report tersimpan. Absen dan performa kepala tim serta crew sudah tercatat.',
            });

            // Reset form
            setForm((old) => ({
                ...old,
                crew: [],
                crewCode: '',
                permitNo: '',
                workOrder: '',
                area: '',
                spkNo: '',
                workStart: '',
                workEnd: '',
                overtime: false,
                notes: '',
            }));
            setSegments([blankSegment()]);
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

    // Filter segmen sesuai Nomor SPK terpilih
    const segmentOptions = useMemo(() => {
        if (!form.spkNo) return [];
        return segmentList.filter((s) => String(s.spk_number) === String(form.spkNo));
    }, [segmentList, form.spkNo]);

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
                                <strong>{segments.length}</strong>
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
                                    <p>Informasi dasar kegiatan dan penanggung jawab lapangan.</p>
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
                                    Nomor permit
                                    <input
                                        value={form.permitNo}
                                        onChange={(e) => update('permitNo', e.target.value)}
                                        placeholder="Nomor permit"
                                    />
                                </label>
                                <label>
                                    Nomor WO
                                    <input
                                        value={form.workOrder}
                                        onChange={(e) => update('workOrder', e.target.value)}
                                        placeholder="Nomor work order (opsional)"
                                    />
                                </label>
                                <label>
                                    Area pekerjaan <b>*</b>
                                    <input
                                        value={form.area}
                                        onChange={(e) => update('area', e.target.value)}
                                        placeholder="Contoh: AWT 6 SE"
                                        required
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
                                Crew dipilih dari karyawan dengan posisi CREW di tabel employees. Performa dan absen hari
                                ini otomatis tercatat untuk kepala tim dan semua crew yang dipilih.
                            </p>
                        </section>

                        {/* ===== 03 SPK DAN HASIL PEKERJAAN ===== */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">03</span>
                                <div>
                                    <h2>SPK dan hasil pekerjaan</h2>
                                    <p>Satu laporan dapat mencatat beberapa segment dalam satu SPK.</p>
                                </div>
                            </div>
                            <div className="field-form-grid field-spk-grid">
                                <label>
                                    Nomor SPK <b>*</b>
                                    <select
                                        value={form.spkNo}
                                        onChange={(e) => update('spkNo', e.target.value)}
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
                                    <select value={form.workType} onChange={(e) => update('workType', e.target.value)}>
                                        <option value="UTM">UTM</option>
                                        <option value="Visual">Visual</option>
                                    </select>
                                </label>
                            </div>

                            <div className="field-segment-title">
                                <div>
                                    <strong>Detail segment</strong>
                                    <small>Masukkan data hasil untuk setiap segment.</small>
                                </div>
                                <button
                                    type="button"
                                    className="field-button-secondary"
                                    onClick={() => setSegments((old) => [...old, blankSegment()])}
                                >
                                    ＋ Tambah segment
                                </button>
                            </div>

                            {segments.map((segment, index) => (
                                <div className="field-segment-card" key={index}>
                                    <div className="field-segment-card-head">
                                        <strong>
                                            <span>{String(index + 1).padStart(2, '0')}</span> Segment pekerjaan
                                        </strong>
                                        {segments.length > 1 && (
                                            <button
                                                type="button"
                                                className="field-remove"
                                                onClick={() => setSegments((old) => old.filter((_, i) => i !== index))}
                                            >
                                                Hapus
                                            </button>
                                        )}
                                    </div>
                                    <div className="field-form-grid">
                                        <label className="span-2">
                                            Kode segment / line number <b>*</b>
                                            <select
                                                value={segment.segmentCode}
                                                onChange={(e) => updateSegment(index, 'segmentCode', e.target.value)}
                                                required
                                                disabled={!form.spkNo}
                                            >
                                                <option value="">Pilih Segment</option>
                                                {segmentOptions.map((s) => (
                                                    <option key={s.work_order} value={s.no_segment}>
                                                        {s.no_segment}. {s.segment_desc}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label>
                                            Kode JOB
                                            <input
                                                value={segment.jobCode}
                                                onChange={(e) => updateSegment(index, 'jobCode', e.target.value)}
                                                placeholder="Contoh: 5.1"
                                            />
                                        </label>
                                        <label>
                                            Status
                                            <select
                                                value={segment.status}
                                                onChange={(e) => updateSegment(index, 'status', e.target.value)}
                                            >
                                                {STATUS_LIST.map((s) => (
                                                    <option key={s} value={s}>
                                                        {s}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label>
                                            Joint awal
                                            <input
                                                type="number"
                                                min="0"
                                                value={segment.jointStart}
                                                onChange={(e) => updateSegment(index, 'jointStart', e.target.value)}
                                                placeholder="1"
                                            />
                                        </label>
                                        <label>
                                            Joint akhir
                                            <input
                                                type="number"
                                                min="0"
                                                value={segment.jointEnd}
                                                onChange={(e) => updateSegment(index, 'jointEnd', e.target.value)}
                                                placeholder="47"
                                            />
                                        </label>
                                        <label>
                                            Jumlah joint
                                            <input
                                                type="number"
                                                min="0"
                                                value={segment.jointCount}
                                                onChange={(e) => updateSegment(index, 'jointCount', e.target.value)}
                                                placeholder="0"
                                            />
                                        </label>
                                        <label>
                                            Panjang (meter)
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={segment.length}
                                                onChange={(e) => updateSegment(index, 'length', e.target.value)}
                                                placeholder="0.00"
                                            />
                                        </label>
                                    </div>
                                </div>
                            ))}

                            <div className="field-total-row">
                                <span>Rekap hasil pekerjaan</span>
                                <strong>
                                    {totalJoints} joint <i>·</i>{' '}
                                    {totalLength.toLocaleString('id-ID', { maximumFractionDigits: 2 })} meter
                                </strong>
                            </div>
                        </section>

                        {/* ===== 04 JAM KERJA DAN CATATAN ===== */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">04</span>
                                <div>
                                    <h2>Jam kerja dan catatan</h2>
                                    <p>Catat waktu kerja aktual dan informasi tambahan untuk supervisor.</p>
                                </div>
                            </div>
                            <div className="field-form-grid">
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
                                <label className="field-toggle span-2">
                                    <input
                                        type="checkbox"
                                        checked={form.overtime}
                                        onChange={(e) => update('overtime', e.target.checked)}
                                    />
                                    <span>
                                        <strong>Aktivitas overtime</strong>
                                        <small>Centang jika ada lembur atau rencana lembur yang perlu dicatat.</small>
                                    </span>
                                </label>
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
                                <small>Laporan yang dikirim akan berstatus menunggu verifikasi supervisor.</small>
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