import { NextResponse } from 'next/server';
import {
  extractTimetableWithGemini,
  getSampleTimetableExtraction,
} from '@/features/timetable/gemini-extractor';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const contentType = req.headers.get('content-type') || '';
  const repo = getRepository();

  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as { sample?: boolean };
    if (body.sample) {
      const sample = getSampleTimetableExtraction();
      const importRow = await repo.createTimetableImport({
        id: crypto.randomUUID(),
        user_id: session.userId,
        storage_path: 'sample://college-timetable.png',
        extraction_json: sample,
        status: 'extracted',
        error_message: '',
        created_at: new Date().toISOString(),
      });
      return NextResponse.json({
        importId: importRow.id,
        extraction: sample,
        isSample: true,
      });
    }
    return NextResponse.json({ error: 'Upload a timetable image or PDF using multipart form data.' }, { status: 400 });
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Timetable file is required' }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload PNG, JPG, WEBP, or PDF.' },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'File must be between 1 byte and 8 MB.' },
      { status: 400 }
    );
  }

  const importId = crypto.randomUUID();
  const ext = file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1] || 'png';
  const storagePath = `${session.userId}/${importId}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (isSupabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    if (sb) {
      const { error: uploadErr } = await sb.storage
        .from('timetable-uploads')
        .upload(storagePath, buffer, { contentType: file.type, upsert: false });
      if (uploadErr) {
        return NextResponse.json({ error: `Storage upload failed: ${uploadErr.message}` }, { status: 500 });
      }
    }
  }

  await repo.createTimetableImport({
    id: importId,
    user_id: session.userId,
    storage_path: storagePath,
    extraction_json: null,
    status: 'uploaded',
    error_message: '',
    created_at: new Date().toISOString(),
  });

  try {
    const extraction = await extractTimetableWithGemini({
      buffer,
      mimeType: file.type,
    });

    await repo.updateTimetableImport(session.userId, importId, {
      extraction_json: extraction,
      status: 'extracted',
    });

    return NextResponse.json({
      importId,
      extraction,
      isSample: false,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction failed';
    await repo.updateTimetableImport(session.userId, importId, {
      status: 'failed',
      error_message: message,
    });

    if (message === 'MISSING_GEMINI_KEY') {
      return NextResponse.json(
        {
          error:
            'GEMINI_API_KEY is not configured on the server yet. Add GEMINI_API_KEY to .env.local to extract your own timetable photo, or click "Load Sample Timetable Extraction" to test the review & notification workflow.',
          code: 'MISSING_GEMINI_KEY',
          importId,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ error: message, importId }, { status: 422 });
  }
}
