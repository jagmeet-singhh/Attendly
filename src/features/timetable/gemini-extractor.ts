import { GoogleGenAI } from '@google/genai';
import { timetableExtractionResultSchema } from '@/lib/validation/timetable';
import type { TimetableExtractionResult } from '@/types/attendly';

const EXTRACTION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    entries: {
      type: 'array',
      description: 'List of recurring weekly class slots extracted from the timetable.',
      items: {
        type: 'object',
        properties: {
          weekday_iso: {
            type: 'integer',
            description: 'ISO weekday: 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday, 7=Sunday.',
          },
          subject_name: { type: 'string', description: 'Course or subject name.' },
          subject_code: { type: 'string', description: 'Course code if visible, otherwise empty string.' },
          start_time: { type: 'string', description: '24-hour start time in HH:MM format, e.g. 09:00 or 14:30.' },
          end_time: { type: 'string', description: '24-hour end time in HH:MM format, e.g. 10:00 or 16:30.' },
          room: { type: 'string', description: 'Classroom or lab identifier if visible, otherwise empty string.' },
          faculty: { type: 'string', description: 'Instructor name if visible, otherwise empty string.' },
          attendance_units: {
            type: 'integer',
            description: 'Number of attendance periods/units for this slot (usually 1 for a lecture, 2 or 3 for multi-hour labs).',
          },
          confidence: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
            description: 'Extraction confidence for this row.',
          },
          review_note: {
            type: 'string',
            description: 'Short note explaining any ambiguity, merged cells, or low-confidence field.',
          },
        },
        required: [
          'weekday_iso',
          'subject_name',
          'subject_code',
          'start_time',
          'end_time',
          'room',
          'faculty',
          'attendance_units',
          'confidence',
          'review_note',
        ],
      },
    },
    overall_notes: {
      type: 'string',
      description: 'Overall observations about timetable layout, abbreviations, or ambiguities.',
    },
  },
  required: ['entries', 'overall_notes'],
};

const EXTRACTION_PROMPT = `You are extracting a college student's weekly class timetable from an uploaded image or PDF.
Rules:
1. Extract every recurring class slot with ISO weekday (1=Monday .. 7=Sunday), subject_name, subject_code, 24-hour start_time (HH:MM), 24-hour end_time (HH:MM), room, faculty, attendance_units, confidence ('high'|'medium'|'low'), and review_note.
2. Convert 12-hour college schedules to 24-hour HH:MM (e.g., 1:30 PM -> 13:30, 2:00 PM -> 14:00).
3. Support merged cells and multi-hour lab/practical blocks: if a lab spans 2 standard periods (e.g. 2 hours), set attendance_units to 2.
4. Ignore lunch breaks, free periods, and empty slots.
5. Never invent missing details. If a subject code, room, or time is blurry or ambiguous, mark confidence as "low" or "medium" and explain what to check in review_note.
6. Return valid JSON matching the provided schema.`;

export async function extractTimetableWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<TimetableExtractionResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_KEY');
  }

  const ai = new GoogleGenAI({ apiKey });
  const base64Data = params.buffer.toString('base64');

  const mediaBlock =
    params.mimeType === 'application/pdf'
      ? {
          type: 'document' as const,
          data: base64Data,
          mime_type: 'application/pdf' as const,
        }
      : {
          type: 'image' as const,
          data: base64Data,
          mime_type: params.mimeType,
        };

  const interaction = await ai.interactions.create({
    model: 'gemini-3.8-flash',
    input: [
      {
        type: 'text',
        text: EXTRACTION_PROMPT,
      },
      mediaBlock,
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: EXTRACTION_JSON_SCHEMA,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response for this timetable.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new Error('Gemini response was not valid JSON.');
  }

  const validated = timetableExtractionResultSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(
      `Extracted timetable failed schema validation: ${validated.error.issues[0]?.message ?? 'Invalid shape'}`
    );
  }

  return validated.data;
}

export function getSampleTimetableExtraction(): TimetableExtractionResult {
  return {
    overall_notes:
      'Sample extraction from a standard 5-day college timetable. Verify lab units and room numbers before approving.',
    entries: [
      {
        weekday_iso: 1,
        subject_name: 'Data Structures & Algorithms',
        subject_code: 'CS301',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-201',
        faculty: 'Dr. A. Menon',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
      {
        weekday_iso: 1,
        subject_name: 'Operating Systems',
        subject_code: 'CS302',
        start_time: '10:15',
        end_time: '11:15',
        room: 'LH-204',
        faculty: 'Prof. R. Kapoor',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
      {
        weekday_iso: 1,
        subject_name: 'DBMS Lab',
        subject_code: 'CS303L',
        start_time: '14:00',
        end_time: '16:00',
        room: 'Lab-3',
        faculty: 'Dr. S. Iyer',
        attendance_units: 2,
        confidence: 'medium',
        review_note: 'Merged 2-hour block detected; confirm 2 attendance units.',
      },
      {
        weekday_iso: 2,
        subject_name: 'Linear Algebra & Probability',
        subject_code: 'MA204',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-105',
        faculty: 'Prof. N. Verma',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
      {
        weekday_iso: 2,
        subject_name: 'Data Structures & Algorithms',
        subject_code: 'CS301',
        start_time: '11:30',
        end_time: '12:30',
        room: 'LH-201',
        faculty: 'Dr. A. Menon',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
      {
        weekday_iso: 3,
        subject_name: 'Operating Systems',
        subject_code: 'CS302',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-204',
        faculty: 'Prof. R. Kapoor',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
      {
        weekday_iso: 3,
        subject_name: 'Engineering Ethics',
        subject_code: 'HS105',
        start_time: '10:15',
        end_time: '11:15',
        room: 'Sem-2',
        faculty: 'Dr. K. Bose',
        attendance_units: 1,
        confidence: 'low',
        review_note: 'Room code "Sem-2" partially clipped in photo; please verify.',
      },
      {
        weekday_iso: 4,
        subject_name: 'Linear Algebra & Probability',
        subject_code: 'MA204',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-105',
        faculty: 'Prof. N. Verma',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
      {
        weekday_iso: 4,
        subject_name: 'DBMS Lab',
        subject_code: 'CS303L',
        start_time: '14:00',
        end_time: '16:00',
        room: 'Lab-3',
        faculty: 'Dr. S. Iyer',
        attendance_units: 2,
        confidence: 'medium',
        review_note: 'Merged 2-hour block detected; confirm 2 attendance units.',
      },
      {
        weekday_iso: 5,
        subject_name: 'Data Structures & Algorithms',
        subject_code: 'CS301',
        start_time: '09:00',
        end_time: '10:00',
        room: 'LH-201',
        faculty: 'Dr. A. Menon',
        attendance_units: 1,
        confidence: 'high',
        review_note: '',
      },
    ],
  };
}
