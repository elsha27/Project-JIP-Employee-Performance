import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { verifyDailyLocation } from '../../lib/dailyLocation';
import {
    meterToVisualKm,
    meterToMarkingPairs,
    parseJob,
    applyJobSavings,
    fetchPmcowSavings,
} from '../../lib/PerformanceField';
import Header from '../../components/header';
import Footer from '../../components/footer';

const STATUS_LIST = ['Finish', 'Continue'];
const WORK_TYPES = ['UTM', 'On Plot', 'Visual', 'Marking Sleeve', 'Pekerjaan Lain'];
const OTHER_MEASURES = ['Job', 'Panjang', 'Pairs'];

const blankSegment = () => ({
    workOrder: '',
    segmentName: '',
    manualSegment: false,
    area: '',
    permitNo: '',
    job: '',
    jointStart: '',
    jointEnd: '',
    length: '',
    status: '',
});

const blankSpk = () => ({
    spkNo: '',
    workType: 'UTM',
    measure: 'Job', // dipakai jika workType = Pekerjaan Lain
    segments: [blankSegment()],
});

const today = new Date().toLocaleDateString('en-CA');

const isWeekend = (dateStr) => {
    if (!dateStr) return false;
    const day = new Date(`${dateStr}T12:00:00`).getDay();
    return day === 0 || day === 6;
};

const jointsOf = (s) =>
    s.jointStart !== '' && s.jointEnd !== ''
        ? Math.max(0, Number(s.jointEnd) - Number(s.jointStart) + 1)
        : 0;

/* ---------------- JENIS PEKERJAAN ---------------- */

const isOther = (b) => b.workType === 'Pekerjaan Lain';
// Pekerjaan Lain selalu memakai nama manual; On Plot bisa memilih data terdaftar.
const isManual = (b, segment) =>
    isOther(b) || (b.workType === 'On Plot' && segment?.manualSegment === true);
const isVisual = (b) => b.workType === 'Visual';
// Marking Sleeve dan Pekerjaan Lain (Pairs): dihitung dari panjang menjadi pairs.
const isMarking = (b) =>
    b.workType === 'Marking Sleeve' || (isOther(b) && b.measure === 'Pairs');

// Dihitung per JOB (kolom job tampil, masuk tabungan job).
const isJobType = (b) =>
    b.workType === 'UTM' ||
    b.workType === 'On Plot' ||
    (isOther(b) && b.measure === 'Job');
// Pekerjaan Lain dengan tolok ukur Panjang: dihitung seperti Visual.
const isLengthCounted = (b) => isOther(b) && b.measure === 'Panjang';
// Joint awal/akhir wajib untuk UTM dan On Plot.
const jointRequired = (b) => b.workType === 'UTM' || b.workType === 'On Plot';

// Nilai yang disimpan ke kolom work_type
// (Lain - Job / Lain - Panjang / Lain - Pairs).
const storedWorkType = (b) =>
    isOther(b) ? `Lain - ${b.measure}` : b.workType;

const clickableStyle = {
    position: 'relative',
    zIndex: 5,
    pointerEvents: 'auto',
    cursor: 'pointer',
};

function SearchableSelect({
    value,
    onChange,
    options,
    onCreate,
    placeholder = 'Pilih...',
    disabled = false,
    required = false,
    ariaLabel,
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    const selected = options.find(
        (option) => String(option.value) === String(value),
    );

    const filteredOptions = options.filter((option) => {
        const keyword = query.trim().toLowerCase();
        if (!keyword) return true;

        return (
            String(option.label ?? '').toLowerCase().includes(keyword) ||
            String(option.value ?? '').toLowerCase().includes(keyword)
        );
    });

    const selectOption = (option) => {
        if (option.disabled) return;
        onChange(option.value);
        setQuery('');
        setOpen(false);
    };

    return (
        <div
            className="searchable-select"
            style={{ position: 'relative', width: '100%' }}
        >
            <input
                type="text"
                role="combobox"
                aria-label={ariaLabel}
                aria-autocomplete="list"
                aria-expanded={open}
                autoComplete="off"
                value={open ? query : selected?.label ?? ''}
                placeholder={selected?.label || placeholder}
                disabled={disabled}
                required={required && !value}
                onFocus={() => {
                    setQuery('');
                    setOpen(true);
                }}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                }}
                onBlur={() => {
                    setOpen(false);
                    setQuery('');
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                        setOpen(false);
                        setQuery('');
                    }

                    if (event.key === 'Enter' && open && filteredOptions.length === 1) {
                        event.preventDefault();
                        selectOption(filteredOptions[0]);
                    }
                }}
                style={{ width: '100%', boxSizing: 'border-box' }}
            />

            {open && !disabled && (
                <div
                    role="listbox"
                    className="searchable-select-options"
                    style={{
                        position: 'absolute',
                        top: 'calc(100% + 5px)',
                        left: 0,
                        right: 0,
                        zIndex: 100,
                        maxHeight: 240,
                        overflowY: 'auto',
                        background: '#fff',
                        border: '1px solid #d8dee9',
                        borderRadius: 10,
                        boxShadow: '0 10px 24px rgba(15, 23, 42, 0.12)',
                        padding: 5,
                    }}
                >
                    {filteredOptions.length > 0 &&
                        filteredOptions.map((option) => (
                            <button
                                key={String(option.value)}
                                type="button"
                                role="option"
                                aria-selected={String(option.value) === String(value)}
                                disabled={option.disabled}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => selectOption(option)}
                                style={{
                                    display: 'block',
                                    width: '100%',
                                    border: 0,
                                    borderRadius: 7,
                                    padding: '9px 10px',
                                    textAlign: 'left',
                                    background:
                                        String(option.value) === String(value)
                                            ? '#eff6ff'
                                            : '#fff',
                                    color: option.disabled ? '#9ca3af' : '#1f2937',
                                    cursor: option.disabled ? 'not-allowed' : 'pointer',
                                }}
                            >
                                {option.label}
                            </button>
                        ))}
                    {filteredOptions.length === 0 && !onCreate && (
                        <div style={{ padding: '10px', color: '#6b7280', fontSize: 13 }}>
                            Tidak ada opsi yang cocok.
                        </div>
                    )}
                    {onCreate && (
                            <button
                                type="button"
                                role="option"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                    onCreate(query.trim());
                                    setOpen(false);
                                    setQuery('');
                                }}
                                style={{
                                    display: 'block',
                                    width: '100%',
                                    border: 0,
                                    borderRadius: 7,
                                    padding: '9px 10px',
                                    textAlign: 'left',
                                    background: '#fff',
                                    color: '#1f2937',
                                    cursor: 'pointer',
                                }}
                            >
                                {query.trim()
                                    ? `Tidak menemukan "${query.trim()}"? Tambahkan manual`
                                    : '+ Tambah segment manual'}
                            </button>
                    )}
                </div>
            )}
        </div>
    );
}

const fetchAllSegments = async () => {
    const rows = [];

    while (true) {
        const { data, error } = await supabase
            .from('segments')
            .select('work_order, spk_number, no_segment, segment_desc, location')
            .order('spk_number')
            .order('no_segment')
            .order('work_order')
            .range(rows.length, rows.length + 999);

        if (error) return { data: null, error };
        if (!data.length) return { data: rows, error: null };

        rows.push(...data);
    }
};

function FieldDailyReport() {
    const [lead, setLead] = useState(null);
    const [crewOptions, setCrewOptions] = useState([]);
    const [spkList, setSpkList] = useState([]);
    const [segmentList, setSegmentList] = useState([]);

    const [form, setForm] = useState({
        reportDate: today,
        crew: [],
        crewCode: '',
        workStart: '',
        workEnd: '',
        notes: '',
        attendanceOnly: false,
    });

    const [spkBlocks, setSpkBlocks] = useState([blankSpk()]);
    const [message, setMessage] = useState(null);
    const [saving, setSaving] = useState(false);

    const [savings, setSavings] = useState({
        balanceBefore: 0,
        jobsOnDate: 0,
        loading: false,
        error: '',
    });

    const [savingsKey, setSavingsKey] = useState(0);
    const navigate = useNavigate();

    useEffect(() => {
        const load = async () => {
            const {
                data: { user },
            } = await supabase.auth.getUser();

            if (user) {
                const { data: me, error: meError } = await supabase
                    .from('employees')
                    .select('no_batch, employee_name, employee_position')
                    .eq('user_id', user.id)
                    .maybeSingle();

                if (meError) {
                    console.error('Gagal memuat data kepala tim:', meError.message);
                } else if (me) {
                    setLead(me);
                }
            }

            const { data: crewData, error: crewError } = await supabase
                .from('employees')
                .select('no_batch, employee_name, employee_position')
                .in('employee_position', ['CREW', 'PMCOW'])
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

            const { data: spkData, error: spkError } = await supabase
                .from('spk')
                .select('spk_number')
                .order('spk_number');

            if (spkError) {
                console.error('Gagal mengambil SPK:', spkError.message);
            } else {
                setSpkList(spkData ?? []);
            }

            const { data: segmentData, error: segmentError } = await fetchAllSegments();

            if (segmentError) {
                console.error('Gagal mengambil segmen:', segmentError.message);
            } else {
                setSegmentList(segmentData);
            }
        };

        load();
    }, []);

    useEffect(() => {
        if (!lead?.no_batch || !form.reportDate) return undefined;

        let cancelled = false;
        setSavings((old) => ({ ...old, loading: true, error: '' }));

        fetchPmcowSavings(lead.no_batch, form.reportDate)
            .then((result) => {
                if (!cancelled) {
                    setSavings({ ...result, loading: false, error: '' });
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setSavings((old) => ({
                        ...old,
                        loading: false,
                        error: err.message,
                    }));
                }
            });

        return () => {
            cancelled = true;
        };
    }, [lead?.no_batch, form.reportDate, savingsKey]);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/login', { replace: true });
    };

    const allSegments = useMemo(
        () => (form.attendanceOnly ? [] : spkBlocks.flatMap((b) => b.segments)),
        [spkBlocks, form.attendanceOnly],
    );

    const totalJoints = useMemo(
        () =>
            spkBlocks
                .filter((b) => !form.attendanceOnly && isJobType(b))
                .flatMap((b) => b.segments)
                .reduce((sum, s) => sum + jointsOf(s), 0),
        [spkBlocks, form.attendanceOnly],
    );

    const totalLength = useMemo(
        () => allSegments.reduce((sum, s) => sum + (Number(s.length) || 0), 0),
        [allSegments],
    );

    // Total job: UTM / On Plot / Lain - Job (kolom job)
    const totalJobs = useMemo(
        () =>
            form.attendanceOnly
                ? 0
                : spkBlocks.reduce(
                      (sum, b) =>
                          isJobType(b)
                              ? sum +
                                b.segments.reduce((a, s) => a + parseJob(s.job), 0)
                              : sum,
                      0,
                  ),
        [spkBlocks, form.attendanceOnly],
    );

    // Visual + Lain - Panjang (meter / 50, dibulatkan ke atas per segment)
    const totalVisualKm = useMemo(
        () =>
            form.attendanceOnly
                ? 0
                : spkBlocks
                      .filter((b) => isVisual(b) || isLengthCounted(b))
                      .flatMap((b) => b.segments)
                      .reduce((sum, s) => sum + meterToVisualKm(s.length), 0),
        [spkBlocks, form.attendanceOnly],
    );

    // Marking Sleeve + Lain - Pairs (total panjang / 1,2 m, dibulatkan ke atas)
    const totalMarkingPairs = useMemo(
        () =>
            form.attendanceOnly
                ? 0
                : meterToMarkingPairs(
                      spkBlocks
                          .filter(isMarking)
                          .flatMap((b) => b.segments)
                          .reduce((sum, s) => sum + (Number(s.length) || 0), 0),
                  ),
        [spkBlocks, form.attendanceOnly],
    );

    const savingsPreview = useMemo(() => {
        const dayJobs = savings.jobsOnDate + totalJobs;
        const { effectiveJobs, earned, used } = applyJobSavings(
            dayJobs,
            savings.balanceBefore,
        );

        const after =
            Math.round(
                (savings.balanceBefore + earned - used + Number.EPSILON) * 100,
            ) / 100;

        return { dayJobs, effectiveJobs, earned, used, after };
    }, [savings.jobsOnDate, savings.balanceBefore, totalJobs]);

    const weekend = isWeekend(form.reportDate);

    const assistantOptions = crewOptions.filter(
        (e) => e.no_batch !== String(lead?.no_batch ?? '').trim(),
    );

    const update = (key, value) =>
        setForm((old) => ({ ...old, [key]: value }));

    const changeSpk = (i, spkNo) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx === i ? { ...b, spkNo, segments: [blankSegment()] } : b,
            ),
        );

    const changeWorkType = (i, workType) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx === i ? { ...b, workType, segments: [blankSegment()] } : b,
            ),
        );

    const changeMeasure = (i, measure) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx === i ? { ...b, measure, segments: [blankSegment()] } : b,
            ),
        );

    const addSpk = () => setSpkBlocks((old) => [...old, blankSpk()]);

    const removeSpk = (i) =>
        setSpkBlocks((old) => old.filter((_, idx) => idx !== i));

    const addSegment = (i) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx === i
                    ? { ...b, segments: [...b.segments, blankSegment()] }
                    : b,
            ),
        );

    const removeSegment = (i, j) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx === i
                    ? { ...b, segments: b.segments.filter((_, k) => k !== j) }
                    : b,
            ),
        );

    const updateSegment = (i, j, key, value) =>
        setSpkBlocks((old) =>
            old.map((b, idx) =>
                idx !== i
                    ? b
                    : {
                          ...b,
                          segments: b.segments.map((s, k) =>
                              k === j ? { ...s, [key]: value } : s,
                          ),
                      },
            ),
        );

    const findSegment = (workOrder) =>
        workOrder
            ? segmentList.find((s) => String(s.work_order) === String(workOrder))
            : null;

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

    /* ---------------- SIMPAN: HADIR TANPA PEKERJAAN ---------------- */

    async function submitAttendanceOnly(fail) {
        if (!form.notes.trim()) {
            return fail('Tulis alasan di Catatan, contoh: Training BHT.');
        }

        if (form.workStart && form.workEnd && form.workEnd <= form.workStart) {
            return fail('Jam selesai harus lebih besar dari jam mulai.');
        }

        setSaving(true);

        try {
            const location = await verifyDailyLocation();
            const { error } = await supabase.from('field_daily_reports').insert({
                ...location,
                report_date: form.reportDate,
                batch_pmcow: lead.no_batch,
                crew_code: form.crewCode || null,
                permit_no: null,
                work_order: null,
                area: '-',
                spk_no: null,
                work_type: 'Kehadiran',
                work_start: form.workStart || null,
                work_end: form.workEnd || null,
                overtime: false,
                notes: form.notes.trim(),
                crew_names: [],
                crew_batches: [],
                job: null,
                start_joint: null,
                end_joint: null,
                total_joints: 0,
                total_length: 0,
                status: null,
            });

            if (error) throw error;

            setMessage({ type: 'success', text: 'Kehadiran berhasil dicatat!' });
            setSavingsKey((k) => k + 1);

            setForm((old) => ({
                ...old,
                crew: [],
                crewCode: '',
                workStart: '',
                workEnd: '',
                notes: '',
                attendanceOnly: false,
            }));
        } catch (err) {
            console.error(err);
            setMessage({ type: 'error', text: `Gagal menyimpan: ${err.message}` });
        } finally {
            setSaving(false);
        }
    }

    /* ---------------- SIMPAN: DAILY REPORT ---------------- */

    async function submitReport(event) {
        event.preventDefault();
        setMessage(null);

        const fail = (text) => setMessage({ type: 'error', text });

        if (!lead) {
            return fail('Data kepala tim belum termuat. Coba login ulang.');
        }

        if (form.attendanceOnly) {
            return submitAttendanceOnly(fail);
        }

        if (!form.crew.length || form.crew.some((b) => !b)) {
            return fail('Pilih crew untuk setiap slot yang ditugaskan.');
        }

        if (new Set(form.crew).size !== form.crew.length) {
            return fail('Setiap crew harus berbeda.');
        }

        if (form.workStart && form.workEnd && form.workEnd <= form.workStart) {
            return fail('Jam selesai harus lebih besar dari jam mulai.');
        }

        if (spkBlocks.some((b) => !b.spkNo)) {
            return fail('Pilih nomor SPK pada setiap blok SPK.');
        }

        if (
            spkBlocks.some((b) =>
                b.segments.some((s) =>
                    isManual(b, s) ? !s.segmentName.trim() : !s.workOrder,
                ),
            )
        ) {
            return fail('Isi/pilih segment pada setiap detail pekerjaan.');
        }

        if (allSegments.some((s) => !s.status)) {
            return fail('Pilih status pekerjaan pada setiap segment.');
        }

        if (
            spkBlocks.some(
                (b) =>
                    jointRequired(b) &&
                    b.segments.some(
                        (s) => s.jointStart === '' || s.jointEnd === '',
                    ),
            )
        ) {
            return fail('Isi joint awal dan joint akhir pada setiap segment.');
        }

        if (
            spkBlocks.some(
                (b) =>
                    (isVisual(b) || isMarking(b) || isLengthCounted(b)) &&
                    b.segments.some((s) => !(Number(s.length) > 0)),
            )
        ) {
            return fail('Pekerjaan ini wajib mengisi panjang (meter).');
        }

        const keys = spkBlocks.flatMap((b) =>
            b.segments.map(
                (s) =>
                    `${b.spkNo}|${storedWorkType(b)}|${isManual(b, s) ? s.segmentName.trim().toLowerCase() : s.workOrder}`,
            ),
        );

        if (new Set(keys).size !== keys.length) {
            return fail('Satu segment hanya boleh dipilih sekali dalam satu laporan.');
        }

        for (const s of allSegments) {
            if (
                s.jointStart !== '' &&
                s.jointEnd !== '' &&
                Number(s.jointEnd) < Number(s.jointStart)
            ) {
                return fail('Joint akhir tidak boleh lebih kecil dari joint awal.');
            }
        }

        setSaving(true);

        try {
            const location = await verifyDailyLocation();
            const nameMap = Object.fromEntries(
                crewOptions.map((e) => [e.no_batch, e.employee_name]),
            );

            const crewNames = form.crew.map((b) => nameMap[b]).filter(Boolean);

            // Segment manual: gunakan segment terdaftar jika namanya sudah ada.
            const manualMap = {};
            const spkCache = {};

            for (const b of spkBlocks) {
                const manualSegments = b.segments.filter((s) => isManual(b, s));
                if (!manualSegments.length) continue;

                if (!spkCache[b.spkNo]) {
                    const { data: existingSegments, error: loadError } =
                        await supabase
                            .from('segments')
                            .select('work_order, location, segment_desc, no_segment')
                            .eq('spk_number', Number(b.spkNo));

                    if (loadError) throw loadError;
                    spkCache[b.spkNo] = existingSegments ?? [];
                }

                for (const s of manualSegments) {
                    const name = s.segmentName.trim();
                    const key = `${b.spkNo}|${name.toLowerCase()}`;

                    if (manualMap[key]) continue;

                    const list = spkCache[b.spkNo];

                    let segment = list.find(
                        (x) =>
                            String(x.segment_desc ?? '').trim().toLowerCase() ===
                            name.toLowerCase(),
                    );

                    if (!segment) {
                        const nextNo =
                            list.reduce(
                                (max, x) => Math.max(max, Number(x.no_segment) || 0),
                                0,
                            ) + 1;

                        const { data: created, error: insertError } = await supabase
                            .from('segments')
                            .insert({
                                spk_number: Number(b.spkNo),
                                no_segment: nextNo,
                                segment_desc: name,
                                location: s.area.trim() || null,
                            })
                            .select('work_order, location, segment_desc, no_segment')
                            .single();

                        if (insertError) throw insertError;

                        segment = created;
                        list.push(created);
                    }

                    manualMap[key] = segment;
                }
            }

            const rows = spkBlocks.flatMap((b) =>
                b.segments.map((s) => {
                    const manual = isManual(b, s);

                    const manualSegment = manual
                        ? manualMap[`${b.spkNo}|${s.segmentName.trim().toLowerCase()}`]
                        : null;

                    const info = manual ? manualSegment : findSegment(s.workOrder);

                    return {
                        ...location,
                        report_date: form.reportDate,
                        batch_pmcow: lead.no_batch,
                        crew_code: form.crewCode || null,
                        permit_no: s.permitNo || null,
                        work_order: manual
                            ? Number(manualSegment.work_order)
                            : Number(s.workOrder),
                        area: manual
                            ? s.area.trim() || info?.location || '-'
                            : info?.location || '-',
                        spk_no: Number(b.spkNo),
                        work_type: storedWorkType(b),
                        work_start: form.workStart || null,
                        work_end: form.workEnd || null,
                        overtime: weekend,
                        notes: form.notes || null,
                        crew_names: crewNames,
                        crew_batches: [...form.crew],
                        job: isJobType(b) ? s.job || null : null,
                        start_joint: s.jointStart === '' ? null : Number(s.jointStart),
                        end_joint: s.jointEnd === '' ? null : Number(s.jointEnd),
                        total_joints: isJobType(b) ? jointsOf(s) : 0,
                        total_length: Number((Number(s.length) || 0).toFixed(2)),
                        status: s.status, // Finish / Continue
                    };
                }),
            );

            const { error } = await supabase
                .from('field_daily_reports')
                .insert(rows);

            if (error) throw error;

            const { data: freshSegments } = await fetchAllSegments();

            if (freshSegments) {
                setSegmentList(freshSegments);
            }

            setMessage({
                type: 'success',
                text: 'Daily report berhasil disimpan!',
            });

            setSavingsKey((k) => k + 1);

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
                        <Link to="/DaftarDaily">kembali</Link>
                    </div>

                    <section className="field-heading">
                        <div>
                            <div className="field-eyebrow">FORM OPERASIONAL HARIAN</div>
                            <h1>Daily Report Lapangan</h1>
                            <p>
                                Catat pekerjaan, segment yang dikerjakan, dan crew
                                yang benar-benar bertugas hari ini.
                            </p>
                        </div>

                        <div className="field-date-chip">
                            <span>●</span>{' '}
                            {new Date(`${form.reportDate}T12:00:00`).toLocaleDateString(
                                'id-ID',
                                {
                                    weekday: 'long',
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                },
                            )}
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
                                    {totalLength.toLocaleString('id-ID', {
                                        maximumFractionDigits: 2,
                                    })}{' '}
                                    <small>m</small>
                                </strong>
                                <em>akumulasi segment</em>
                            </div>
                        </div>
                    </div>

                    <form onSubmit={submitReport}>
                        {/* ---------------- 01 INFORMASI LAPORAN ---------------- */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">01</span>
                                <div>
                                    <h2>Informasi laporan</h2>
                                    <p>
                                        Informasi dasar kegiatan, penanggung jawab
                                        lapangan, dan jam kerja.
                                    </p>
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
                                    Kode crew / tim {!form.attendanceOnly && <b>*</b>}
                                    <input
                                        value={form.crewCode}
                                        onChange={(e) => update('crewCode', e.target.value)}
                                        placeholder="Contoh: SCI 02"
                                        required={!form.attendanceOnly}
                                    />
                                </label>

                                <label>
                                    PMCoW (kepala tim)
                                    <input
                                        value={lead?.employee_name ?? ''}
                                        readOnly
                                        placeholder="Memuat..."
                                    />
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

                            <label
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    marginTop: 14,
                                    padding: 12,
                                    border: '1px solid #fde68a',
                                    background: '#fffbeb',
                                    borderRadius: 10,
                                    cursor: 'pointer',
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={form.attendanceOnly}
                                    onChange={(e) =>
                                        update('attendanceOnly', e.target.checked)
                                    }
                                />
                                <span>
                                    <strong>Hadir tanpa pekerjaan lapangan</strong>
                                    <small style={{ display: 'block' }}>
                                        Contoh: training BHT, rapat, standby. Tidak
                                        perlu pilih crew dan SPK. Alasan wajib ditulis
                                        di Catatan, dan kehadiran tetap tercatat.
                                    </small>
                                </span>
                            </label>
                        </section>

                        {!form.attendanceOnly && (
                            <>
                                {/* ---------------- 02 PENUGASAN CREW ---------------- */}
                                <section className="field-panel">
                                    <div className="field-panel-heading">
                                        <span className="field-step">02</span>
                                        <div>
                                            <h2>Penugasan crew</h2>
                                            <p>
                                                Pilih semua pekerja yang ikut bekerja,
                                                termasuk pekerja dari tim lain.
                                            </p>
                                        </div>
                                        <span className="field-count">
                                            {form.crew.length} dipilih
                                        </span>
                                    </div>

                                    <div className="field-form-grid">
                                        <label>
                                            Jumlah crew yang ditugaskan <b>*</b>
                                            <select
                                                value={
                                                    form.crew.length === 0
                                                        ? ''
                                                        : form.crew.length
                                                }
                                                onChange={(e) => updateCrewCount(e.target.value)}
                                                required
                                            >
                                                <option value="">Pilih jumlah crew</option>
                                                {Array.from(
                                                    { length: assistantOptions.length },
                                                    (_, i) => i + 1,
                                                ).map((n) => (
                                                    <option key={n} value={n}>
                                                        {n} orang
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                    </div>

                                    <div
                                        className="field-crew-list"
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'minmax(0, 1fr)',
                                            gap: 12,
                                        }}
                                    >
                                        {form.crew.map((member, index) => (
                                            <label
                                                className="field-crew-option"
                                                key={index}
                                                style={{
                                                    display: 'grid',
                                                    gridTemplateColumns:
                                                        '40px minmax(130px, 0.8fr) minmax(280px, 1.6fr)',
                                                    alignItems: 'center',
                                                    gap: 14,
                                                    width: '100%',
                                                }}
                                            >
                                                <span className="field-avatar">
                                                    {String(index + 1).padStart(2, '0')}
                                                </span>

                                                <span className="field-crew-name">
                                                    Crew {index + 1}
                                                    <small>
                                                        Pilih nama pekerja yang ditugaskan
                                                    </small>
                                                </span>

                                                <div style={{ width: '100%', minWidth: 0 }}>
                                                    <SearchableSelect
                                                        ariaLabel={`Nama crew ${index + 1}`}
                                                        value={member}
                                                        onChange={(value) =>
                                                            updateCrewMember(index, value)
                                                        }
                                                        placeholder="Cari / pilih pekerja"
                                                        required
                                                        options={assistantOptions.map(
                                                            (emp) => ({
                                                                value: emp.no_batch,
                                                                label: `${emp.employee_name}${emp.employee_position === 'PMCOW' ? ' (PMCoW, asisten)' : ''}`,
                                                                disabled:
                                                                    form.crew.includes(
                                                                        emp.no_batch,
                                                                    ) &&
                                                                    member !== emp.no_batch,
                                                            }),
                                                        )}
                                                    />
                                                </div>
                                            </label>
                                        ))}
                                    </div>

                                    <p className="field-hint">
                                        Crew dipilih dari karyawan dengan posisi CREW atau
                                        PMCOW di tabel employees. Nama crew yang dipilih
                                        akan disimpan bersama daily report.
                                    </p>
                                </section>

                                {/* ---------------- 03 SPK DAN HASIL PEKERJAAN ---------------- */}
                                <section className="field-panel">
                                    <div className="field-panel-heading">
                                        <span className="field-step">03</span>
                                        <div>
                                            <h2>SPK dan hasil pekerjaan</h2>
                                            <p>
                                                Satu laporan dapat mencatat beberapa SPK,
                                                dan tiap SPK beberapa segment.
                                            </p>
                                        </div>
                                    </div>

                                    <div
                                        style={{
                                            border: '1px solid #bfdbfe',
                                            background: '#eff6ff',
                                            borderRadius: 12,
                                            padding: 14,
                                            marginBottom: 16,
                                            fontSize: 13,
                                            lineHeight: 1.6,
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                gap: 12,
                                                flexWrap: 'wrap',
                                            }}
                                        >
                                            <strong>Tabungan Job (kolom tabungan)</strong>
                                            <strong>
                                                Sisa tabungan:{' '}
                                                {savings.loading
                                                    ? 'memuat...'
                                                    : `${savings.balanceBefore.toLocaleString('id-ID', { maximumFractionDigits: 2 })} job`}
                                            </strong>
                                        </div>

                                        <small style={{ display: 'block', marginTop: 4 }}>
                                            Kolom ini terisi jika total job UTM / On Plot /
                                            Lain - Job dalam sehari lebih dari 90
                                            (kelebihannya disimpan). Saat job harian kurang
                                            dari 90, tabungan otomatis dipakai sampai 90 job.
                                            Saldo di atas adalah sisa tabungan sebelum
                                            tanggal laporan ini.
                                        </small>

                                        {savings.error && (
                                            <small
                                                style={{
                                                    display: 'block',
                                                    marginTop: 4,
                                                    color: '#b91c1c',
                                                }}
                                            >
                                                {savings.error}
                                            </small>
                                        )}

                                        {savingsPreview.dayJobs > 0 && (
                                            <small style={{ display: 'block', marginTop: 6 }}>
                                                <strong>Jika laporan ini disimpan:</strong>{' '}
                                                total job hari ini{' '}
                                                {savingsPreview.dayJobs.toLocaleString('id-ID')}
                                                , dihitung{' '}
                                                {savingsPreview.effectiveJobs.toLocaleString(
                                                    'id-ID',
                                                )}{' '}
                                                job
                                                {savingsPreview.earned > 0 &&
                                                    `, tabungan masuk +${savingsPreview.earned.toLocaleString('id-ID')}`}
                                                {savingsPreview.used > 0 &&
                                                    `, tabungan terpakai -${savingsPreview.used.toLocaleString('id-ID')}`}
                                                {' → sisa tabungan '}
                                                <strong>
                                                    {savingsPreview.after.toLocaleString(
                                                        'id-ID',
                                                    )}{' '}
                                                    job
                                                </strong>
                                                .
                                            </small>
                                        )}
                                    </div>

                                    {spkBlocks.map((block, i) => {
                                        const segmentOptions = block.spkNo
                                            ? segmentList.filter(
                                                  (s) =>
                                                      String(s.spk_number) ===
                                                      String(block.spkNo),
                                              )
                                            : [];

                                        const visual = isVisual(block);
                                        const marking = isMarking(block);
                                        const other = isOther(block);
                                        const lengthCounted = isLengthCounted(block);
                                        const needJoint = jointRequired(block);
                                        const lengthRequired =
                                            visual || marking || lengthCounted;
                                        const jobType = isJobType(block);
                                        const showJointFields = !marking;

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
                                                            <span>
                                                                {String(i + 1).padStart(2, '0')}
                                                            </span>{' '}
                                                            SPK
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
                                                        <SearchableSelect
                                                            value={block.spkNo}
                                                            onChange={(value) =>
                                                                changeSpk(i, value)
                                                            }
                                                            placeholder="Cari / pilih Nomor SPK"
                                                            required
                                                            options={spkList.map((spk) => ({
                                                                value: String(spk.spk_number),
                                                                label: String(spk.spk_number),
                                                            }))}
                                                        />
                                                    </label>

                                                    <label>
                                                        Jenis pekerjaan <b>*</b>
                                                        <select
                                                            value={block.workType}
                                                            onChange={(e) =>
                                                                changeWorkType(i, e.target.value)
                                                            }
                                                        >
                                                            {WORK_TYPES.map((t) => (
                                                                <option key={t} value={t}>
                                                                    {t}
                                                                </option>
                                                            ))}
                                                        </select>

                                                        {other && (
                                                            <>
                                                                <select
                                                                    value={block.measure}
                                                                    onChange={(e) =>
                                                                        changeMeasure(
                                                                            i,
                                                                            e.target.value,
                                                                        )
                                                                    }
                                                                    style={{ marginTop: 6 }}
                                                                >
                                                                    {OTHER_MEASURES.map((m) => (
                                                                        <option key={m} value={m}>
                                                                            Tolok ukur: {m}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                                <small>
                                                                    {block.measure === 'Job' &&
                                                                        'Dihitung per JOB, sama seperti UTM (maks 90/hari, kelebihan masuk tabungan).'}
                                                                    {block.measure === 'Panjang' &&
                                                                        'Dihitung per km: panjang ÷ 50 m, dibulatkan ke atas.'}
                                                                    {block.measure === 'Pairs' &&
                                                                        'Dihitung per pairs: total panjang ÷ 1,2 m, dibulatkan ke atas, langsung menjadi poin.'}
                                                                </small>
                                                            </>
                                                        )}

                                                        {!other && jobType && (
                                                            <small>
                                                                Dihitung per JOB: tanpa
                                                                minimal, maksimal 90 job
                                                                per hari. Kelebihan di atas
                                                                90 masuk tabungan.
                                                            </small>
                                                        )}

                                                        {visual && (
                                                            <small>
                                                                Dihitung per km (50 m = 1 km,
                                                                pecahan dibulatkan ke atas),
                                                                tanpa target harian.
                                                            </small>
                                                        )}

                                                        {marking && !other && (
                                                            <small>
                                                                Dihitung per pairs: total
                                                                panjang pipa ÷ 1,2 m,
                                                                dibulatkan ke atas. Jumlah
                                                                pairs langsung menjadi poin,
                                                                tanpa minimal dan tanpa batas.
                                                            </small>
                                                        )}

                                                        {other && (
                                                            <small>
                                                                Pekerjaan Lain: pilih SPK, nama
                                                                segment diisi manual dan otomatis disimpan
                                                                sebagai segment baru pada SPK
                                                                tersebut.
                                                            </small>
                                                        )}
                                                        {block.workType === 'On Plot' && (
                                                            <small>
                                                                Cari segment terdaftar terlebih dahulu.
                                                                Jika tidak ditemukan, pilih opsi tambah
                                                                manual dari hasil pencarian.
                                                            </small>
                                                        )}
                                                    </label>
                                                </div>

                                                <div
                                                    className="field-segment-title"
                                                    style={{ position: 'relative', zIndex: 4 }}
                                                >
                                                    <div>
                                                        <strong>Detail segment</strong>
                                                        <small>
                                                            Masukkan data hasil untuk setiap
                                                            segment.
                                                        </small>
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
                                                    const manual = isManual(block, segment);
                                                    const info = manual
                                                        ? null
                                                        : findSegment(segment.workOrder);

                                                    return (
                                                        <div
                                                            className="field-segment-card"
                                                            key={j}
                                                        >
                                                            <div className="field-segment-card-head">
                                                                <strong>
                                                                    <span>
                                                                        {String(j + 1).padStart(
                                                                            2,
                                                                            '0',
                                                                        )}
                                                                    </span>{' '}
                                                                    Segment pekerjaan
                                                                </strong>

                                                                {block.segments.length > 1 && (
                                                                    <button
                                                                        type="button"
                                                                        className="field-remove"
                                                                        style={clickableStyle}
                                                                        onClick={() =>
                                                                            removeSegment(i, j)
                                                                        }
                                                                    >
                                                                        Hapus
                                                                    </button>
                                                                )}
                                                            </div>

                                                            <div className="field-form-grid">
                                                                <label className="span-2">
                                                                    {manual
                                                                        ? 'Nama segment (isi manual)'
                                                                        : block.workType === 'On Plot'
                                                                            ? 'Cari segment terdaftar'
                                                                            : 'Kode segment / line number'}{' '}
                                                                    <b>*</b>
                                                                    {manual ? (
                                                                        <>
                                                                            <input
                                                                                value={segment.segmentName}
                                                                                onChange={(e) =>
                                                                                    updateSegment(
                                                                                        i,
                                                                                        j,
                                                                                        'segmentName',
                                                                                        e.target.value,
                                                                                    )
                                                                                }
                                                                                placeholder="Contoh: Line 12 area tank"
                                                                                required
                                                                            />
                                                                            {block.workType === 'On Plot' && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="field-button-secondary"
                                                                                    style={{ ...clickableStyle, marginTop: 6 }}
                                                                                    onClick={() => {
                                                                                        updateSegment(i, j, 'manualSegment', false);
                                                                                        updateSegment(i, j, 'segmentName', '');
                                                                                    }}
                                                                                >
                                                                                    Cari segment terdaftar
                                                                                </button>
                                                                            )}
                                                                        </>
                                                                    ) : (
                                                                        <SearchableSelect
                                                                            value={segment.workOrder}
                                                                            onChange={(value) =>
                                                                                updateSegment(
                                                                                    i,
                                                                                    j,
                                                                                    'workOrder',
                                                                                    value,
                                                                                )
                                                                            }
                                                                            placeholder={
                                                                                block.spkNo
                                                                                    ? 'Cari / pilih Segment'
                                                                                    : 'Pilih nomor SPK dulu'
                                                                            }
                                                                            required
                                                                            disabled={!block.spkNo}
                                                                            onCreate={
                                                                                block.workType === 'On Plot'
                                                                                    ? (name) => {
                                                                                          updateSegment(i, j, 'manualSegment', true);
                                                                                          updateSegment(i, j, 'segmentName', name);
                                                                                          updateSegment(i, j, 'workOrder', '');
                                                                                      }
                                                                                    : undefined
                                                                            }
                                                                            options={segmentOptions.map(
                                                                                (s) => ({
                                                                                    value: String(
                                                                                        s.work_order,
                                                                                    ),
                                                                                    label: `${s.no_segment}. ${s.segment_desc}`,
                                                                                    disabled:
                                                                                        block.segments.some(
                                                                                            (x, k) =>
                                                                                                k !== j &&
                                                                                                String(
                                                                                                    x.workOrder,
                                                                                                ) ===
                                                                                                    String(
                                                                                                        s.work_order,
                                                                                                    ),
                                                                                        ),
                                                                                }),
                                                                            )}
                                                                        />
                                                                    )}
                                                                </label>

                                                                {!manual && (
                                                                    <label>
                                                                        Nomor WO
                                                                        <input
                                                                            value={
                                                                                info?.work_order ?? ''
                                                                            }
                                                                            readOnly
                                                                            placeholder="Otomatis dari segment"
                                                                        />
                                                                    </label>
                                                                )}

                                                                <label>
                                                                    Area pekerjaan
                                                                    {manual ? (
                                                                        <input
                                                                            value={segment.area}
                                                                            onChange={(e) =>
                                                                                updateSegment(
                                                                                    i,
                                                                                    j,
                                                                                    'area',
                                                                                    e.target.value,
                                                                                )
                                                                            }
                                                                            placeholder="Isi area"
                                                                        />
                                                                    ) : (
                                                                        <input
                                                                            value={info?.location ?? ''}
                                                                            readOnly
                                                                            placeholder="Otomatis dari segment"
                                                                        />
                                                                    )}
                                                                </label>

                                                                <label>
                                                                    Nomor permit
                                                                    <input
                                                                        value={segment.permitNo}
                                                                        onChange={(e) =>
                                                                            updateSegment(
                                                                                i,
                                                                                j,
                                                                                'permitNo',
                                                                                e.target.value,
                                                                            )
                                                                        }
                                                                        placeholder="Nomor permit"
                                                                    />
                                                                </label>

                                                                {jobType && (
                                                                    <label>
                                                                        Job (untuk perhitungan poin
                                                                        {other
                                                                            ? ' Pekerjaan Lain'
                                                                            : ' UTM / On Plot'}
                                                                        )
                                                                        <input
                                                                            type="number"
                                                                            min="0"
                                                                            step="any"
                                                                            value={segment.job}
                                                                            onKeyDown={(e) => {
                                                                                if (
                                                                                    e.key === '-' ||
                                                                                    e.key === 'Subtract'
                                                                                ) {
                                                                                    e.preventDefault();
                                                                                }
                                                                            }}
                                                                            onChange={(e) =>
                                                                                updateSegment(
                                                                                    i,
                                                                                    j,
                                                                                    'job',
                                                                                    e.target.value === ''
                                                                                        ? ''
                                                                                        : String(
                                                                                              Math.max(
                                                                                                  0,
                                                                                                  Number(
                                                                                                      e.target.value,
                                                                                                  ) || 0,
                                                                                              ),
                                                                                          ),
                                                                                )
                                                                            }
                                                                            placeholder="Contoh: 51"
                                                                        />
                                                                        <small>
                                                                            Total job harian lebih
                                                                            dari 90 otomatis masuk
                                                                            Tabungan Job.
                                                                        </small>
                                                                    </label>
                                                                )}

                                                                <label>
                                                                    Status pekerjaan <b>*</b>
                                                                    <select
                                                                        value={segment.status}
                                                                        onChange={(e) =>
                                                                            updateSegment(
                                                                                i,
                                                                                j,
                                                                                'status',
                                                                                e.target.value,
                                                                            )
                                                                        }
                                                                        required
                                                                    >
                                                                        <option value="">
                                                                            Pilih status
                                                                        </option>
                                                                        {STATUS_LIST.map((s) => (
                                                                            <option key={s} value={s}>
                                                                                {s}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                </label>

                                                                {showJointFields && (
                                                                    <>
                                                                        <label>
                                                                            Joint awal{' '}
                                                                            {needJoint && <b>*</b>}
                                                                            <input
                                                                                type="number"
                                                                                min="0"
                                                                                value={
                                                                                    segment.jointStart
                                                                                }
                                                                                onChange={(e) =>
                                                                                    updateSegment(
                                                                                        i,
                                                                                        j,
                                                                                        'jointStart',
                                                                                        e.target.value,
                                                                                    )
                                                                                }
                                                                                placeholder="1"
                                                                                required={needJoint}
                                                                            />
                                                                        </label>

                                                                        <label>
                                                                            Joint akhir{' '}
                                                                            {needJoint && <b>*</b>}
                                                                            <input
                                                                                type="number"
                                                                                min="0"
                                                                                value={
                                                                                    segment.jointEnd
                                                                                }
                                                                                onChange={(e) =>
                                                                                    updateSegment(
                                                                                        i,
                                                                                        j,
                                                                                        'jointEnd',
                                                                                        e.target.value,
                                                                                    )
                                                                                }
                                                                                placeholder="47"
                                                                                required={needJoint}
                                                                            />
                                                                        </label>
                                                                    </>
                                                                )}

                                                                <label>
                                                                    {marking
                                                                        ? 'Total panjang pipa (meter)'
                                                                        : 'Panjang (meter)'}{' '}
                                                                    {lengthRequired && <b>*</b>}
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        step="0.01"
                                                                        value={segment.length}
                                                                        onChange={(e) =>
                                                                            updateSegment(
                                                                                i,
                                                                                j,
                                                                                'length',
                                                                                e.target.value,
                                                                            )
                                                                        }
                                                                        placeholder="0.00"
                                                                        required={lengthRequired}
                                                                    />

                                                                    {(visual || lengthCounted) && (
                                                                        <small>
                                                                            Nilai visual = panjang ÷
                                                                            50 m, dibulatkan ke atas ={' '}
                                                                            <strong>
                                                                                {meterToVisualKm(
                                                                                    segment.length,
                                                                                )}{' '}
                                                                                km
                                                                            </strong>
                                                                        </small>
                                                                    )}
                                                                </label>

                                                                {marking && (
                                                                    <label>
                                                                        Pairs (hasil perhitungan
                                                                        otomatis)
                                                                        <input
                                                                            value={meterToMarkingPairs(
                                                                                segment.length,
                                                                            )}
                                                                            readOnly
                                                                            placeholder="Otomatis dari panjang"
                                                                        />
                                                                        <small>
                                                                            Panjang pipa ÷ 1,2 m,
                                                                            dibulatkan ke atas.
                                                                            Jumlah pairs langsung
                                                                            menjadi poin.
                                                                        </small>
                                                                    </label>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}

                                                {marking && (
                                                    <div className="field-total-row">
                                                        <span>
                                                            Total pairs (hasil perhitungan
                                                            otomatis)
                                                        </span>
                                                        <strong>
                                                            {meterToMarkingPairs(
                                                                block.segments.reduce(
                                                                    (sum, x) =>
                                                                        sum +
                                                                        (Number(x.length) || 0),
                                                                    0,
                                                                ),
                                                            ).toLocaleString('id-ID')}{' '}
                                                            pairs
                                                        </strong>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}

                                    <button
                                        type="button"
                                        className="field-button-secondary"
                                        onClick={addSpk}
                                    >
                                        ＋ Tambah SPK
                                    </button>

                                    <div className="field-total-row">
                                        <span>Rekap hasil pekerjaan</span>
                                        <strong>
                                            {totalJobs} job ·{' '}
                                            {totalVisualKm.toLocaleString('id-ID', {
                                                maximumFractionDigits: 2,
                                            })}{' '}
                                            km visual ·{' '}
                                            {totalMarkingPairs.toLocaleString('id-ID')} pairs
                                            (otomatis, ={' '}
                                            {totalMarkingPairs.toLocaleString('id-ID')} poin)
                                        </strong>
                                    </div>
                                </section>
                            </>
                        )}

                        {/* ---------------- 04 CATATAN ---------------- */}
                        <section className="field-panel">
                            <div className="field-panel-heading">
                                <span className="field-step">04</span>
                                <div>
                                    <h2>Catatan</h2>
                                    <p>
                                        Informasi tambahan atau kendala untuk supervisor.
                                    </p>
                                </div>
                            </div>

                            <div className="field-form-grid">
                                <label className="span-2">
                                    Catatan / kendala {form.attendanceOnly && <b>*</b>}
                                    <textarea
                                        rows="4"
                                        value={form.notes}
                                        onChange={(e) => update('notes', e.target.value)}
                                        required={form.attendanceOnly}
                                        placeholder={
                                            form.attendanceOnly
                                                ? 'Wajib diisi alasan, contoh: Training BHT'
                                                : 'Contoh: kendala akses area, pekerjaan tertunda, atau catatan penting lainnya.'
                                        }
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
                                <small>
                                    {form.attendanceOnly
                                        ? 'Kehadiran dicatat bersama alasan di Catatan, tanpa data pekerjaan.'
                                        : 'Setiap segment dicatat dengan status pekerjaannya: Finish atau Continue.'}
                                </small>
                            </div>

                            <div className="field-actions">
                                <button
                                    type="submit"
                                    className="field-submit"
                                    disabled={saving}
                                >
                                    {saving
                                        ? 'Menyimpan…'
                                        : form.attendanceOnly
                                          ? 'Catat Kehadiran'
                                          : 'Kirim Daily Report'}{' '}
                                    <span>→</span>
                                </button>

                                <button
                                    type="button"
                                    className="df-btn-logout"
                                    onClick={handleLogout}
                                >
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