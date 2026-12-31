import type {AppSettings, Unit} from '../domain/types';
import {UNITS} from '../domain/types';
import {validateEan} from '../domain/validation';
import type {VisionSuggestion} from './types';
import {t} from '../i18n';
export const VISION_TIMEOUT_MS = 30_000;
const VISION_TEMPERATURE = 0;
export type FetchLike = (
  input: string,
  init?: {
    signal?: AbortSignal;
  },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;
export const VISION_PROMPT = [
  'Analiza la foto de un producto de supermercado y responde SOLO con un objeto JSON válido, sin texto adicional.',
  'El JSON debe tener exactamente estas claves:',
  '- "name": nombre comercial del producto (string, en español si es posible).',
  '- "expiry_date": fecha de caducidad visible en la foto en formato "YYYY-MM-DD", o null si no se ve ninguna.',
  '- "quantity_number": cantidad numérica del producto (número mayor que 0). Si no es visible, usa 1.',
  '- "unit": una de estas cadenas exactas: "unit", "g", "kg", "ml", "l", "pack".',
  '- "ean": código de barras EAN-13 si es legible en la foto (13 dígitos como string), o null.',
  'No incluyas ningún texto fuera del JSON.',
].join('\n');
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
export function stripMarkdownFences(text: string): string {
  const fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i.exec(text);
  return (fenced !== null ? fenced[1] ?? text : text).trim();
}
function extractJsonCandidate(text: string): string {
  const start = text.indexOf('{');
  const startArray = text.indexOf('[');
  const from = start === -1 ? startArray : startArray === -1 ? start : Math.min(start, startArray);
  if (from === -1) {
    return text;
  }
  const open = text[from] as string;
  const close = open === '{' ? '}' : ']';
  for (let end = text.length - 1; end > from; end -= 1) {
    if (text[end] === close) {
      return text.slice(from, end + 1);
    }
  }
  return text;
}
export function parseIsoDateToUtcNoon(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const ms = Date.UTC(year, month - 1, day, 12, 0, 0, 0);
  const d = new Date(ms);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return ms;
}
function parseUnit(value: unknown): Unit | null {
  if (typeof value !== 'string') {
    return null;
  }
  return (UNITS as readonly string[]).includes(value) ? (value as Unit) : null;
}
export async function recognizeProduct(
  base64Image: string,
  settings: Pick<AppSettings, 'visionBaseUrl' | 'visionModel' | 'visionApiKey'>,
  dependencies: {
    readonly fetchImpl?: FetchLike;
    readonly timeoutMs?: number;
    readonly mimeType?: string | undefined;
  } = {},
): Promise<VisionSuggestion> {
  const doFetch = dependencies.fetchImpl ?? fetch;
  const timeoutMs = dependencies.timeoutMs ?? VISION_TIMEOUT_MS;
  const url = `${settings.visionBaseUrl.replace(/\/+$/, '')}/chat/completions`;
  const mime = dependencies.mimeType || 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)) {
    throw new Error(t('vision.err.imageType'));
  }
  const body = {
    model: settings.visionModel,
    temperature: VISION_TEMPERATURE,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: VISION_PROMPT,
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:${mime};base64,${base64Image}`,
            },
          },
        ],
      },
    ],
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await doFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.visionApiKey ?? ''}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new Error(t('vision.err.network'));
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new Error(
      t('vision.err.http', {
        status: response.status,
      }),
    );
  }
  let outer: unknown;
  try {
    outer = JSON.parse(await response.text());
  } catch {
    throw new Error(t('vision.err.invalidJson'));
  }
  if (!isRecord(outer) || !Array.isArray(outer.choices) || outer.choices.length === 0) {
    throw new Error(t('vision.err.noChoices'));
  }
  const firstChoice = outer.choices[0] as unknown;
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    throw new Error(t('vision.err.unexpectedFormat'));
  }
  const content = firstChoice.message.content;
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error(t('vision.err.noContent'));
  }
  const rawJson = extractJsonCandidate(stripMarkdownFences(content));
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error(t('vision.err.invalidProductJson'));
  }
  if (!isRecord(parsed)) {
    throw new Error(t('vision.err.notObject'));
  }
  const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
  if (name.length === 0) {
    throw new Error(t('vision.err.noName'));
  }
  const unit = parseUnit(parsed.unit) ?? 'unit';
  const raw = parsed.quantity_number;
  const quantityRaw = typeof raw === 'string' ? Number(raw.replace(',', '.')) : raw;
  const quantityNumber =
    typeof quantityRaw === 'number' && Number.isFinite(quantityRaw) && quantityRaw > 0
      ? quantityRaw
      : 1;
  const date = parsed.expiry_date;
  const expiryDate = parseIsoDateToUtcNoon(
    typeof date === 'string' ? date.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1') : date,
  );
  let ean: string | null = null;
  if (typeof parsed.ean === 'string' && validateEan(parsed.ean).valid) {
    ean = parsed.ean;
  }
  return {
    name,
    expiryDate,
    quantityNumber,
    unit,
    ean,
  };
}
