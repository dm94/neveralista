// ─── Vision client (OpenAI-compatible) ───────────────────────────────────────
// Cliente puro de la IA de visión: dado el base64 de una foto de un producto,
// pide a un endpoint compatible con OpenAI ({baseUrl}/chat/completions) un
// JSON estricto con nombre, caducidad, cantidad, unidad y EAN visible.
//
// Contrato:
//  - `recognizeProduct(...)` LANZA con mensaje claro ante cualquier fallo
//    (el llamador UI decide cómo presentarlo); el cliente solo hace una
//    petición y parsea con robustez.
//  - La API key NUNCA se loguea (no hay console.log en este módulo).
//  - `fetchImpl` es inyectable para tests (determinismo, sin red real).
//  - Fecha → timestamp del mediodía UTC de ese día (evita desplazamientos
//    por huso horario al formatear YYYY-MM-DD).
//
// El prompt pide JSON estricto:
//   { name: string, expiry_date: string|null (YYYY-MM-DD), quantity_number:
//     number > 0, unit: 'unit'|'g'|'kg'|'ml'|'l'|'pack', ean: string|null }

import type { AppSettings, Unit } from '../domain/types';
import { UNITS } from '../domain/types';
import { validateEan } from '../domain/validation';
import type { VisionSuggestion } from './types';

/** Timeout por defecto de la petición de visión (ms). */
export const VISION_TIMEOUT_MS = 30_000;

/** Temperature baja: queremos JSON determinista, no creatividad. */
const VISION_TEMPERATURE = 0;

/** Tipo mínimo de `fetch` inyectable (igual que en openFoodFacts). */
export type FetchLike = (
  input: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

// ─── Prompt (en español; pide JSON estricto) ─────────────────────────────────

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

// ─── Helpers de parseo ───────────────────────────────────────────────────────

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Quita las vallas de markdown (` ```json ... ``` `) y espacios alrededor.
 * Devuelve el contenido interno tal cual si no hay vallas.
 */
export function stripMarkdownFences(text: string): string {
  const fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i.exec(text);
  return (fenced !== null ? (fenced[1] ?? text) : text).trim();
}

/** Extrae el primer bloque JSON balanceado del texto (para respuestas verbosas). */
function extractJsonCandidate(text: string): string {
  const start = text.indexOf('{');
  const startArray = text.indexOf('[');
  const from =
    start === -1 ? startArray : startArray === -1 ? start : Math.min(start, startArray);
  if (from === -1) return text;
  const open = text[from] as string;
  const close = open === '{' ? '}' : ']';
  for (let end = text.length - 1; end > from; end -= 1) {
    if (text[end] === close) {
      return text.slice(from, end + 1);
    }
  }
  return text;
}

/**
 * Convierte "YYYY-MM-DD" en timestamp del MEDIODÍA UTC de ese día.
 * Devuelve null ante formato inválido o fecha imposible (p. ej. 2026-02-30).
 */
export function parseIsoDateToUtcNoon(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Construir en UTC y verificar que el día existe (febrero 30, etc.).
  const ms = Date.UTC(year, month - 1, day, 12, 0, 0, 0);
  const d = new Date(ms);
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

/** Valida la unidad sugerida contra el enum del dominio. */
function parseUnit(value: unknown): Unit | null {
  if (typeof value !== 'string') return null;
  return (UNITS as readonly string[]).includes(value) ? (value as Unit) : null;
}

// ─── API ─────────────────────────────────────────────────────────────────────

/**
 * Reconoce un producto a partir de una imagen base64.
 *
 * @param base64Image Imagen JPEG en base64 (sin el prefijo data:).
 * @param settings    Ajustes de la app (baseUrl, modelo y API key de visión).
 * @param dependencies Inyección para tests: `fetchImpl`.
 * @returns Sugerencia lista para el formulario de confirmación.
 * @throws Error con mensaje claro ante red/HTTP/parseo/JSON inválido.
 */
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
    throw new Error('Elige una imagen JPEG, PNG, GIF o WebP.');
  }
  const body = {
    model: settings.visionModel,
    temperature: VISION_TEMPERATURE,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: VISION_PROMPT },
          {
            type: 'image_url',
            image_url: { url: `data:${mime};base64,${base64Image}` },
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
    throw new Error('No se pudo contactar con el servicio de visión (red o timeout).');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    // Mensaje genérico con status; NUNCA se incluye la API key en el error.
    throw new Error(`El servicio de visión respondió con error HTTP ${response.status}.`);
  }

  // Cuerpo → choices[0].message.content (string con el JSON del modelo).
  let outer: unknown;
  try {
    outer = JSON.parse(await response.text());
  } catch {
    throw new Error('La respuesta del servicio de visión no es JSON válido.');
  }
  if (!isRecord(outer) || !Array.isArray(outer['choices']) || outer['choices'].length === 0) {
    throw new Error('La respuesta del servicio de visión no contiene elecciones (choices).');
  }
  const firstChoice = outer['choices'][0] as unknown;
  if (!isRecord(firstChoice) || !isRecord(firstChoice['message'])) {
    throw new Error('La respuesta del servicio de visión tiene un formato inesperado.');
  }
  const content = firstChoice['message']['content'];
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new Error('El modelo de visión no devolvió contenido.');
  }

  // Contenido → JSON del modelo (robusto: fences, texto alrededor…).
  const rawJson = extractJsonCandidate(stripMarkdownFences(content));
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El modelo no devolvió un JSON de producto válido.');
  }
  if (!isRecord(parsed)) {
    throw new Error('El modelo no devolvió un objeto JSON de producto.');
  }

  // Validación campo a campo con las reglas del dominio.
  const name = typeof parsed['name'] === 'string' ? parsed['name'].trim() : '';
  if (name.length === 0) {
    throw new Error('El modelo no identificó el nombre del producto.');
  }

  const unit = parseUnit(parsed['unit']) ?? 'unit';
  const raw = parsed['quantity_number'];
  const quantityRaw = typeof raw === 'string' ? Number(raw.replace(',', '.')) : raw;
  const quantityNumber =
    typeof quantityRaw === 'number' && Number.isFinite(quantityRaw) && quantityRaw > 0
      ? quantityRaw
      : 1;

  const date = parsed['expiry_date'];
  const expiryDate = parseIsoDateToUtcNoon(
    typeof date === 'string' ? date.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1') : date,
  );

  // EAN: solo se acepta si es un EAN-13 con checksum válido; si no, null.
  let ean: string | null = null;
  if (typeof parsed['ean'] === 'string' && validateEan(parsed['ean']).valid) {
    ean = parsed['ean'];
  }

  return {
    name,
    expiryDate,
    quantityNumber,
    unit,
    ean,
  };
}
