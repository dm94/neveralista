import {getActiveLanguage, setActiveLanguage} from '../../src/i18n';
import type {AppSettings} from '../../src/domain/types';
import {DEFAULT_APP_SETTINGS} from '../../src/domain/types';
import {
  parseIsoDateToUtcNoon,
  recognizeProduct,
  stripMarkdownFences,
  VISION_PROMPT,
} from '../../src/services/visionClient';
const SETTINGS: Pick<AppSettings, 'visionBaseUrl' | 'visionModel' | 'visionApiKey'> = {
  visionBaseUrl: 'https://api.openai.com/v1',
  visionModel: 'gpt-4o-mini',
  visionApiKey: 'sk-TEST-KEY',
};
function openAiResponse(content: string): {
  ok: boolean;
  status: number;
  text: string;
} {
  return {
    ok: true,
    status: 200,
    text: JSON.stringify({
      id: 'chatcmpl-1',
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content,
          },
        },
      ],
    }),
  };
}
interface FakeFetch {
  (
    input: string,
    init?: {
      signal?: AbortSignal;
    },
  ): Promise<{
    ok: boolean;
    status: number;
    text(): Promise<string>;
  }>;
  calls: number;
  lastInit?:
    | {
        method?: string;
        headers?: Record<string, string>;
        body?: string;
      }
    | undefined;
}
function fakeFetch(
  responder: (input: string) =>
    | {
        ok: boolean;
        status: number;
        text: string;
      }
    | Promise<never>,
): FakeFetch {
  const fn = (async (
    input: string,
    init?: {
      method?: string;
      headers?: Record<string, string>;
      body?: string;
    },
  ) => {
    fn.calls += 1;
    fn.lastInit = init;
    const r = await responder(input);
    return {
      ok: r.ok,
      status: r.status,
      text: () => Promise.resolve(r.text),
    };
  }) as unknown as FakeFetch;
  fn.calls = 0;
  return fn;
}
const JSON_OK = JSON.stringify({
  name: 'Danonino fresa',
  expiry_date: '2026-09-20',
  quantity_number: 4,
  unit: 'unit',
  ean: null,
});
describe('parseIsoDateToUtcNoon', () => {
  it('convierte YYYY-MM-DD al mediodía UTC de ese día', () => {
    expect(parseIsoDateToUtcNoon('2026-09-20')).toBe(Date.UTC(2026, 8, 20, 12, 0, 0, 0));
  });
  it('rechaza formatos inválidos y fechas imposibles', () => {
    expect(parseIsoDateToUtcNoon('20/09/2026')).toBeNull();
    expect(parseIsoDateToUtcNoon('2026-13-01')).toBeNull();
    expect(parseIsoDateToUtcNoon('2026-02-30')).toBeNull();
    expect(parseIsoDateToUtcNoon('')).toBeNull();
    expect(parseIsoDateToUtcNoon(12345)).toBeNull();
    expect(parseIsoDateToUtcNoon(null)).toBeNull();
  });
});
describe('stripMarkdownFences', () => {
  it('quita fences con y sin etiqueta de lenguaje', () => {
    expect(stripMarkdownFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripMarkdownFences('```\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripMarkdownFences('{"a":1}')).toBe('{"a":1}');
  });
});
describe('recognizeProduct', () => {
  it('respuesta válida → producto parseado con expiresAt = mediodía UTC', async () => {
    const fetchImpl = fakeFetch(() => openAiResponse(JSON_OK));
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r).toEqual({
      name: 'Danonino fresa',
      expiryDate: Date.UTC(2026, 8, 20, 12, 0, 0, 0),
      quantityNumber: 4,
      unit: 'unit',
      ean: null,
    });
  });
  it('contiene el ean cuando el modelo lo ve en la foto', async () => {
    const contenido = JSON.stringify({
      name: 'Cola Zero',
      expiry_date: null,
      quantity_number: 6,
      unit: 'unit',
      ean: '8412345678905',
    });
    const fetchImpl = fakeFetch(() => openAiResponse(contenido));
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r.ean).toBe('8412345678905');
  });
  it('descarta un ean inválido (checksum mal) → ean null', async () => {
    const contenido = JSON.stringify({
      name: 'Cola Zero',
      expiry_date: null,
      quantity_number: 6,
      unit: 'unit',
      ean: '8412345678900',
    });
    const fetchImpl = fakeFetch(() => openAiResponse(contenido));
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r.ean).toBeNull();
  });
  it('respuesta con fences de markdown se parsea igual', async () => {
    const fetchImpl = fakeFetch(() =>
      openAiResponse(`¡Claro! Aquí tienes:\n\`\`\`json\n${JSON_OK}\n\`\`\``),
    );
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r.name).toBe('Danonino fresa');
    expect(r.expiryDate).toBe(Date.UTC(2026, 8, 20, 12, 0, 0, 0));
  });
  it('JSON inválido → excepción con mensaje claro', async () => {
    const fetchImpl = fakeFetch(() => openAiResponse('no soy json {{'));
    await expect(
      recognizeProduct('BASE64', SETTINGS, {
        fetchImpl,
      }),
    ).rejects.toThrow(/no devolvió un JSON de producto válido/);
  });
  it('fecha con formato inválido → expiryDate null (no excepción)', async () => {
    const contenido = JSON.stringify({
      name: 'Leche',
      expiry_date: 'mañana',
      quantity_number: 1,
      unit: 'l',
      ean: null,
    });
    const fetchImpl = fakeFetch(() => openAiResponse(contenido));
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r.expiryDate).toBeNull();
  });
  it('expira_date null del modelo → expiryDate null', async () => {
    const contenido = JSON.stringify({
      name: 'Leche',
      expiry_date: null,
      quantity_number: 1,
      unit: 'l',
      ean: null,
    });
    const fetchImpl = fakeFetch(() => openAiResponse(contenido));
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r.expiryDate).toBeNull();
  });
  it('sin nombre en el JSON → excepción clara', async () => {
    const contenido = JSON.stringify({
      expiry_date: null,
      quantity_number: 1,
      unit: 'unit',
    });
    const fetchImpl = fakeFetch(() => openAiResponse(contenido));
    await expect(
      recognizeProduct('BASE64', SETTINGS, {
        fetchImpl,
      }),
    ).rejects.toThrow(/no identificó el nombre/);
  });
  it.each([
    ['es', 'El servicio de visión respondió con error HTTP 401.'],
    ['en', 'The vision service responded with HTTP error 401.'],
  ] as const)('HTTP 401 en %s sin revelar la API key', async (language, message) => {
    const fetchImpl = fakeFetch(() => ({
      ok: false,
      status: 401,
      text: 'unauthorized',
    }));
    const previous = getActiveLanguage();
    try {
      setActiveLanguage(language);
      await expect(recognizeProduct('BASE64', SETTINGS, {fetchImpl})).rejects.toThrow(
        new Error(message),
      );
    } finally {
      setActiveLanguage(previous);
    }
  });
  it('error de red → excepción clara (no colgado)', async () => {
    const fetchImpl = fakeFetch((): Promise<never> => Promise.reject(new Error('ECONNRESET')));
    await expect(
      recognizeProduct('BASE64', SETTINGS, {
        fetchImpl,
      }),
    ).rejects.toThrow(/No se pudo contactar con el servicio de visión/);
  });
  it('choices vacío → excepción de formato', async () => {
    const fetchImpl = fakeFetch(() => ({
      ok: true,
      status: 200,
      text: JSON.stringify({
        choices: [],
      }),
    }));
    await expect(
      recognizeProduct('BASE64', SETTINGS, {
        fetchImpl,
      }),
    ).rejects.toThrow(/choices/);
  });
  it('cantidad inválida → cae a 1; unidad inválida → cae a unit', async () => {
    const contenido = JSON.stringify({
      name: 'Pesto',
      expiry_date: null,
      quantity_number: 0,
      unit: 'kilos',
      ean: null,
    });
    const fetchImpl = fakeFetch(() => openAiResponse(contenido));
    const r = await recognizeProduct('BASE64', SETTINGS, {
      fetchImpl,
    });
    expect(r.quantityNumber).toBe(1);
    expect(r.unit).toBe('unit');
  });
  it('envía POST correcto: url, headers, imagen data-url y el prompt en español', async () => {
    const fetchImpl = fakeFetch(() => openAiResponse(JSON_OK));
    await recognizeProduct('QUFCQVNlNjQ=', SETTINGS, {
      fetchImpl,
    });
    expect(fetchImpl.calls).toBe(1);
    const init = fetchImpl.lastInit;
    expect(init?.method).toBe('POST');
    expect(init?.headers?.['Content-Type']).toBe('application/json');
    expect(init?.headers?.Authorization).toBe(`Bearer ${SETTINGS.visionApiKey}`);
    const body = JSON.parse(init?.body ?? '{}') as {
      model: string;
      messages: {
        role: string;
        content: {
          type: string;
          text?: string;
          image_url?: {
            url: string;
          };
        }[];
      }[];
    };
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.messages[0]?.role).toBe('user');
    const texto = body.messages[0]?.content[0]?.text;
    expect(texto).toBe(VISION_PROMPT);
    expect(texto).toContain('JSON');
    expect(body.messages[0]?.content[1]?.image_url?.url).toBe(
      'data:image/jpeg;base64,QUFCQVNlNjQ=',
    );
  });
  it('normaliza la baseUrl quitando la barra final', async () => {
    const fetchImpl = fakeFetch(() => openAiResponse(JSON_OK));
    await recognizeProduct(
      'B',
      {
        ...SETTINGS,
        visionBaseUrl: 'https://api.mine.io/v1/',
      },
      {
        fetchImpl,
      },
    );
    expect(fetchImpl.calls).toBe(1);
  });
  it('los valores por defecto del dominio funcionan como settings', async () => {
    const fetchImpl = fakeFetch(() => openAiResponse(JSON_OK));
    const r = await recognizeProduct('B', DEFAULT_APP_SETTINGS, {
      fetchImpl,
    });
    expect(r.name).toBe('Danonino fresa');
  });
});
it('envía PNG y reconoce fecha española y cantidad decimal en texto', async () => {
  const fetchImpl = fakeFetch(() =>
    openAiResponse(
      JSON.stringify({
        name: 'Leche',
        quantity_number: '1,5',
        unit: 'l',
        expiry_date: '08/09/2027',
      }),
    ),
  );
  const result = await recognizeProduct('AAAA', SETTINGS, {
    fetchImpl,
    mimeType: 'image/png',
  });
  expect(fetchImpl.lastInit?.body).toContain('data:image/png;base64,AAAA');
  expect(result.quantityNumber).toBe(1.5);
  expect(result.expiryDate).toBe(Date.UTC(2027, 8, 8, 12));
});
