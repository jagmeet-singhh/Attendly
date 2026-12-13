'use client';

import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import { getWeekdayName } from '@/lib/dates/timezone';
import type { ExtractedTimetableEntry, Profile } from '@/types/attendly';

export function TimetableImportClient({
  profile,
  defaultSemesterStart,
  defaultSemesterEnd,
}: {
  profile: Profile;
  defaultSemesterStart: string;
  defaultSemesterEnd: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<'upload' | 'processing' | 'review'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [importId, setImportId] = useState<string | undefined>(undefined);
  const [overallNotes, setOverallNotes] = useState('');
  const [entries, setEntries] = useState<ExtractedTimetableEntry[]>([]);
  const [semesterStart, setSemesterStart] = useState(defaultSemesterStart);
  const [semesterEnd, setSemesterEnd] = useState(defaultSemesterEnd);
  const [timezone, setTimezone] = useState(profile.timezone || 'UTC');
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missingGeminiKey, setMissingGeminiKey] = useState(false);
  const [approving, setApproving] = useState(false);

  function handleFileChange(selected: File | null) {
    setError(null);
    setMissingGeminiKey(false);
    setFile(selected);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (selected && selected.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleExtractUpload() {
    if (!file) return;
    setError(null);
    setMissingGeminiKey(false);
    setStep('processing');

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/timetable/extract', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'MISSING_GEMINI_KEY') {
          setMissingGeminiKey(true);
        }
        throw new Error(data.error || 'Extraction failed');
      }

      setImportId(data.importId);
      setEntries(data.extraction.entries);
      setOverallNotes(data.extraction.overall_notes || '');
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract timetable');
      setStep('upload');
    }
  }

  async function handleLoadSample() {
    setError(null);
    setMissingGeminiKey(false);
    setStep('processing');
    try {
      const res = await fetch('/api/timetable/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sample: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load sample');
      setImportId(data.importId);
      setEntries(data.extraction.entries);
      setOverallNotes(data.extraction.overall_notes || '');
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sample load failed');
      setStep('upload');
    }
  }

  function updateRow(index: number, patch: Partial<ExtractedTimetableEntry>) {
    setEntries((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addEmptyRow() {
    setEntries((prev) => [
      ...prev,
      {
        weekday_iso: 1,
        subject_name: '',
        subject_code: '',
        start_time: '09:00',
        end_time: '10:00',
        room: '',
        faculty: '',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
    ]);
  }

  function removeRow(index: number) {
    setEntries((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleApprove() {
    setApproving(true);
    setError(null);
    try {
      const res = await fetch('/api/timetable/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          import_id: importId,
          semester_start: semesterStart,
          semester_end: semesterEnd,
          timezone,
          replace_existing: replaceExisting,
          entries: entries.map((e) => ({
            subject_name: e.subject_name,
            subject_code: e.subject_code,
            weekday_iso: Number(e.weekday_iso),
            start_time: e.start_time,
            end_time: e.end_time,
            room: e.room,
            faculty: e.faculty,
            attendance_units: Number(e.attendance_units),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Approval failed');

      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
      setApproving(false);
    }
  }

  const uncertainCount = entries.filter((e) => e.confidence !== 'high').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
          Import Timetable Photo or PDF
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Upload your college timetable, review any flagged fields, and approve to generate your semester reminders.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center gap-3 text-xs font-medium">
        <span
          className={`rounded-full px-3 py-1 ${
            step === 'upload'
              ? 'bg-[#2563EB] text-white'
              : 'bg-emerald-50 text-[#16A34A]'
          }`}
        >
          1. Upload
        </span>
        <span className="text-[#CBD5E1]">→</span>
        <span
          className={`rounded-full px-3 py-1 ${
            step === 'processing'
              ? 'bg-[#2563EB] text-white'
              : step === 'review'
                ? 'bg-emerald-50 text-[#16A34A]'
                : 'bg-slate-100 text-[#64748B]'
          }`}
        >
          2. AI Extraction
        </span>
        <span className="text-[#CBD5E1]">→</span>
        <span
          className={`rounded-full px-3 py-1 ${
            step === 'review' ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-[#64748B]'
          }`}
        >
          3. Review &amp; Approve
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]"
        >
          <p className="font-medium">{error}</p>
          {missingGeminiKey && (
            <button
              type="button"
              onClick={handleLoadSample}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Load Sample College Timetable Extraction</span>
            </button>
          )}
        </div>
      )}

      {step === 'upload' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
            <label
              htmlFor="timetable-file"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center transition-colors hover:border-[#2563EB]"
            >
              <Upload className="h-8 w-8 text-[#2563EB]" />
              <p className="mt-3 text-sm font-semibold text-[#14213D]">
                Click to select a timetable photo or PDF
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Accepted: PNG, JPG, WEBP, PDF · Max 8 MB
              </p>
              <input
                id="timetable-file"
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>

            {file && (
              <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <FileImage className="h-5 w-5 text-[#2563EB]" />
                  <div>
                    <p className="text-sm font-medium text-[#14213D]">{file.name}</p>
                    <p className="text-xs text-[#64748B]">
                      {(file.size / 1024).toFixed(1)} KB · {file.type}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExtractUpload}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Extract with Gemini AI
                </button>
              </div>
            )}

            {previewUrl && (
              <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Uploaded timetable preview"
                  className="max-h-72 w-full object-contain bg-slate-50"
                />
              </div>
            )}

            <div className="border-t border-[#E2E8F0] pt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#64748B]">
                Want to try the review &amp; notification flow right away without uploading a photo?
              </p>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#14213D] hover:bg-slate-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Load sample college timetable</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#14213D]">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              <span>Privacy &amp; accuracy tips</span>
            </div>
            <ul className="space-y-2.5 text-xs text-[#64748B] leading-relaxed">
              <li>• Your file is sent to the server-side Gemini extractor and never exposed to other users.</li>
              <li>• Nothing becomes active until you review and click Approve.</li>
              <li>• Make sure day headers (Mon–Fri/Sat) and time slots are legible in your photo.</li>
              <li>• Multi-hour labs can be assigned 2 or 3 attendance units on the review screen.</li>
            </ul>
          </div>
        </div>
      )}

      {step === 'processing' && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-12 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2563EB]" />
          <h2 className="mt-4 text-base font-semibold text-[#14213D]">
            Reading your timetable...
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Extracting subjects, weekdays, times, rooms, and multi-period lab blocks.
          </p>
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-5">
          {overallNotes && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-[#14213D]">
              <strong>AI notes:</strong> {overallNotes}
            </div>
          )}

          {uncertainCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-[#D97706]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {uncertainCount} row{uncertainCount > 1 ? 's' : ''} flagged for manual verification. Check highlighted rows before approving.
              </span>
            </div>
          )}

          {/* Review Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                <tr>
                  <th className="px-3 py-3 font-medium">Day</th>
                  <th className="px-3 py-3 font-medium">Subject</th>
                  <th className="px-3 py-3 font-medium">Code</th>
                  <th className="px-3 py-3 font-medium">Start</th>
                  <th className="px-3 py-3 font-medium">End</th>
                  <th className="px-3 py-3 font-medium">Room</th>
                  <th className="px-3 py-3 font-medium">Units</th>
                  <th className="px-3 py-3 font-medium">Check</th>
                  <th className="px-3 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {entries.map((row, idx) => {
                  const needsCheck = row.confidence !== 'high';
                  return (
                    <tr
                      key={idx}
                      className={needsCheck ? 'bg-amber-50/40' : 'bg-white'}
                    >
                      <td className="px-3 py-2.5">
                        <select
                          aria-label="Weekday"
                          value={row.weekday_iso}
                          onChange={(e) =>
                            updateRow(idx, { weekday_iso: Number(e.target.value) })
                          }
                          className="rounded border border-[#E2E8F0] bg-white px-2 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                            <option key={d} value={d}>
                              {getWeekdayName(d, true)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          aria-label="Subject name"
                          value={row.subject_name}
                          onChange={(e) => updateRow(idx, { subject_name: e.target.value })}
                          className="w-full rounded border border-[#E2E8F0] px-2 py-1 text-xs"
                        />
                        {row.review_note && (
                          <p className="mt-1 text-[11px] text-[#D97706]">{row.review_note}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          aria-label="Subject code"
                          value={row.subject_code}
                          onChange={(e) => updateRow(idx, { subject_code: e.target.value })}
                          className="w-24 rounded border border-[#E2E8F0] px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="time"
                          aria-label="Start time"
                          value={row.start_time}
                          onChange={(e) => updateRow(idx, { start_time: e.target.value })}
                          className="rounded border border-[#E2E8F0] px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="time"
                          aria-label="End time"
                          value={row.end_time}
                          onChange={(e) => updateRow(idx, { end_time: e.target.value })}
                          className="rounded border border-[#E2E8F0] px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          aria-label="Room"
                          value={row.room}
                          onChange={(e) => updateRow(idx, { room: e.target.value })}
                          className="w-20 rounded border border-[#E2E8F0] px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={1}
                          max={6}
                          aria-label="Attendance units"
                          value={row.attendance_units}
                          onChange={(e) =>
                            updateRow(idx, { attendance_units: Number(e.target.value) })
                          }
                          className="w-14 rounded border border-[#E2E8F0] px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            row.confidence === 'high'
                              ? 'bg-emerald-50 text-[#16A34A]'
                              : row.confidence === 'medium'
                                ? 'bg-amber-50 text-[#D97706]'
                                : 'bg-red-50 text-[#DC2626]'
                          }`}
                        >
                          {row.confidence}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          aria-label="Remove row"
                          onClick={() => removeRow(idx)}
                          className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={addEmptyRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#14213D] hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add missing class row</span>
          </button>

          {/* Approval summary & semester dates */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#14213D]">
              Semester range &amp; approval
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#64748B]">Semester start</label>
                <input
                  type="date"
                  value={semesterStart}
                  onChange={(e) => setSemesterStart(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B]">Semester end</label>
                <input
                  type="date"
                  value={semesterEnd}
                  onChange={(e) => setSemesterEnd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B]">IANA time zone</label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="Asia/Kolkata"
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#64748B]">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="h-4 w-4 rounded border-[#E2E8F0]"
              />
              <span>
                Replace active weekly timetable entries (past marked attendance is always preserved)
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <p className="text-xs text-[#64748B]">
                Approving {entries.length} weekly slots will generate dated occurrences from{' '}
                <strong>{semesterStart}</strong> to <strong>{semesterEnd}</strong> and queue end-of-class reminders.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#64748B] hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={approving || entries.length === 0}
                  onClick={handleApprove}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{approving ? 'Generating classes...' : 'Approve & Generate Tracker'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
