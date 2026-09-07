// ─── Serializer integration tests ───────────────────────────────────────────────
// Tests the JSON encode/decode round-trip and the graceful degradation when
// data is corrupt, null, or has the wrong schema. These scenarios are covered
// with the in-memory implementation of the serializer so no AsyncStorage is needed.
//
// Corresponds to: US-15 (JSON corrupto → estado vacío sin crasheo).

import {
  decode,
  encode,
  isSession,
  isSessionArray,
  isWorkoutTemplateArray,
  isExerciseArray,
  type SerializedResult,
} from '../../src/data/storage/serializer';
import { isV1Key } from '../../src/data/storage/keys';
import type { Session, WorkoutTemplate, Exercise } from '../../src/domain/types';

// ─── Narrowing helpers (TypeScript-safe assertions) ──────────────────────────

function expectOk<T>(result: SerializedResult<T>): T {
  if (!result.ok) {
    const error = (result as { error: string }).error;
    throw new Error(`expected ok:true, got ok:false with error="${error}"`);
  }
  return (result as { value: T }).value;
}

function expectFail<T>(result: SerializedResult<T>): string {
  if (result.ok) {
    throw new Error('expected ok:false, got ok:true');
  }
  return (result as { error: string }).error;
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const TEMPLATE_FIXTURE: WorkoutTemplate = {
  id: 'tpl-1',
  name: 'Tirón',
  createdAt: 1_000,
  updatedAt: 2_000,
  exercises: [
    {
      exerciseId: 'ex-remo',
      order: 0,
      sets: [{ targetReps: 10, restSeconds: 60 }],
    },
  ],
};

const SESSION_FIXTURE: Session = {
  id: 'session-1',
  templateId: 'tpl-1',
  templateName: 'Tirón',
  startedAt: 1_000,
  endedAt: 3_000,
  results: [
    {
      exerciseId: 'ex-remo',
      order: 0,
      setConfigs: [{ targetReps: 10, restSeconds: 60 }],
      sets: [{ targetReps: 10, performedReps: 10, weight: 60, completed: true }],
    },
  ],
  restState: null,
};

const EXERCISE_FIXTURE: Exercise = {
  id: 'ex-1',
  name: 'Press de banca',
  machineRef: 'M-1',
  muscleGroups: ['pecho', 'tríceps'],
};

// ─── encode ──────────────────────────────────────────────────────────────────

describe('encode', () => {
  it('serialises a WorkoutTemplate to JSON', () => {
    const json = encode(TEMPLATE_FIXTURE);
    expect(json).toContain('"id":"tpl-1"');
    expect(json).toContain('"name":"Tirón"');
  });

  it('serialises a Session to JSON preserving timestamps', () => {
    const json = encode(SESSION_FIXTURE);
    expect(json).toContain('"startedAt":1000');
    expect(json).toContain('"endedAt":3000');
  });

  it('serialises an Exercise to JSON', () => {
    const json = encode(EXERCISE_FIXTURE);
    expect(json).toContain('"id":"ex-1"');
    expect(json).toContain('"muscleGroups":["pecho","tríceps"]');
  });
});

// ─── decode: round-trip de datos válidos ─────────────────────────────────────

describe('decode — valid data round-trip', () => {
  it('round-trips a WorkoutTemplate array (T ≡ readonly WorkoutTemplate[])', () => {
    const json = encode([TEMPLATE_FIXTURE]);
    const value = expectOk(decode(json, isWorkoutTemplateArray));
    expect(value).toHaveLength(1);
    expect(value[0]?.id).toBe('tpl-1');
    expect(value[0]?.exercises[0]?.sets[0]?.restSeconds).toBe(60);
  });

  it('round-trips a Session (timestamps íntegros)', () => {
    const json = encode(SESSION_FIXTURE);
    const value = expectOk(decode(json, isSession));
    expect(value.id).toBe('session-1');
    expect(value.startedAt).toBe(1_000);
    expect(value.endedAt).toBe(3_000);
  });

  it('round-trips a Session array (historial)', () => {
    const json = encode([SESSION_FIXTURE]);
    const value = expectOk(decode(json, isSessionArray));
    expect(value).toHaveLength(1);
    expect(value[0]?.id).toBe('session-1');
  });

  it('round-trips an Exercise array', () => {
    const json = encode([EXERCISE_FIXTURE]);
    const value = expectOk(decode(json, isExerciseArray));
    expect(value).toHaveLength(1);
    expect(value[0]?.machineRef).toBe('M-1');
    expect(value[0]?.muscleGroups).toEqual(['pecho', 'tríceps']);
  });

  it('round-trips a Session with active restState', () => {
    const withRest: Session = {
      ...SESSION_FIXTURE,
      restState: { startedAt: 1_500, endsAt: 1_590, durationSeconds: 90 },
    };
    const value = expectOk(decode(encode(withRest), isSession));
    expect(value.restState?.durationSeconds).toBe(90);
    expect(value.restState?.endsAt).toBe(1_590);
  });

  it('round-trips a paused session (pausedAt + frozen remaining)', () => {
    const paused: Session = {
      ...SESSION_FIXTURE,
      pausedAt: 1_200,
      restState: {
        startedAt: 1_500,
        endsAt: 1_590,
        durationSeconds: 90,
        pausedRemainingSeconds: 45,
      },
    };
    const value = expectOk(decode(encode(paused), isSession));
    expect(value.pausedAt).toBe(1_200);
    expect(value.restState?.pausedRemainingSeconds).toBe(45);
  });

  it('round-trips an empty array', () => {
    const value = expectOk(decode(encode([]), isSessionArray));
    expect(value).toEqual([]);
  });
});

// ─── decode: entrada corrupta / inesperada ───────────────────────────────────

describe('decode — malformed input degrades without throwing', () => {
  it('null → ok:false, error:"empty"', () => {
    const error = expectFail(decode<Session>(null, isSession));
    expect(error).toBe('empty');
  });

  it('undefined → ok:false, error:"empty"', () => {
    const error = expectFail(decode<Session>(undefined as unknown as string, isSession));
    expect(error).toBe('empty');
  });

  it('non-JSON string → ok:false, error:"parse:…"', () => {
    const error = expectFail(decode<Session>('this is not json', isSession));
    expect(error).toMatch(/^parse:/);
  });

  it('truncated JSON (write interrumpido) → ok:false, error:"parse:…"', () => {
    const error = expectFail(
      decode<readonly WorkoutTemplate[]>('[{ "id": "tpl-1", "name', isWorkoutTemplateArray),
    );
    expect(error).toMatch(/^parse:/);
  });

  it('valid JSON object missing required Session fields (no id, no startedAt) → ok:false, error:"schema"', () => {
    const error = expectFail(decode<Session>('{"foo":"bar"}', isSession));
    expect(error).toBe('schema');
  });

  it('valid JSON array root type (vs Session) → ok:false, error:"schema"', () => {
    const error = expectFail(decode<Session>('[1,2,3]', isSession));
    expect(error).toBe('schema');
  });

  it('template with negative restSeconds → ok:false, error:"schema"', () => {
    const error = expectFail(
      decode<readonly WorkoutTemplate[]>(
        '[{ "id": "tpl-1", "name": "X", "createdAt": 1, "updatedAt": 2, "exercises": [{ "exerciseId": "ex", "order": 0, "setConfig": { "restSeconds": -1 } }] }]',
        isWorkoutTemplateArray,
      ),
    );
    expect(error).toBe('schema');
  });

  it('SetConfig with BOTH targetReps and targetTime (mutually exclusive) → ok:false', () => {
    const badSession: Session = {
      ...SESSION_FIXTURE,
      results: [
        {
          exerciseId: 'ex',
          order: 0,
          setConfigs: [{ targetReps: 10, targetTime: 60, restSeconds: 60 }],
          sets: [],
        },
      ],
    };
    const error = expectFail(decode(encode(badSession), isSession));
    expect(error).toBe('schema');
  });

  it('set with negative performedReps → ok:false, error:"schema"', () => {
    const bad: Session = {
      ...SESSION_FIXTURE,
      results: [
        {
          exerciseId: 'ex',
          order: 0,
          setConfigs: [{ restSeconds: 60 }],
          sets: [{ performedReps: -1, completed: true }],
        },
      ],
    };
    const error = expectFail(decode(encode(bad), isSession));
    expect(error).toBe('schema');
  });
});

// ─── isSession: guards de campo ──────────────────────────────────────────────

describe('isSession — field guards', () => {
  it('accepts a minimal session (optional fields absent)', () => {
    const minimal: Session = { id: 's1', startedAt: 100, results: [], restState: null };
    const value = expectOk(decode(encode(minimal), isSession));
    expect(value.id).toBe('s1');
  });

  it('accepts endedAt null (round-trip de sesión interrumpida)', () => {
    const interrupted = { ...SESSION_FIXTURE, endedAt: null as unknown as number };
    const value = expectOk(decode(encode(interrupted), isSession));
    expect(value.endedAt).toBeNull();
  });

  it('rejects non-string id', () => {
    const error = expectFail(decode<Session>('{"id":123,"startedAt":100,"results":[]}', isSession));
    expect(error).toBe('schema');
  });

  it('rejects non-number startedAt', () => {
    const error = expectFail(
      decode<Session>('{"id":"s1","startedAt":"now","results":[]}', isSession),
    );
    expect(error).toBe('schema');
  });

  it('rejects non-array results', () => {
    const error = expectFail(
      decode<Session>('{"id":"s1","startedAt":100,"results":"nope"}', isSession),
    );
    expect(error).toBe('schema');
  });

  it('rejects non-finite numbers (NaN/Infinity no sobreviven a JSON, pero el guard es defensivo)', () => {
    const error = expectFail(
      decode<Session>('{"id":"s1","startedAt":1e999,"results":[]}', isSession),
    );
    // 1e999 se parsea como Infinity → isFiniteNumber lo rechaza
    expect(error).toBe('schema');
  });
});

// ─── Namespace de claves ─────────────────────────────────────────────────────

describe('key namespace guard (isV1Key)', () => {
  it('acepta todas las claves v1 del contrato', () => {
    expect(isV1Key('gymbrosaurio/v1/templates')).toBe(true);
    expect(isV1Key('gymbrosaurio/v1/sessions')).toBe(true);
    expect(isV1Key('gymbrosaurio/v1/active-session')).toBe(true);
    expect(isV1Key('gymbrosaurio/v1/exercises')).toBe(true);
  });

  it('rechaza claves fuera del namespace', () => {
    expect(isV1Key('other-app/data')).toBe(false);
    expect(isV1Key('gymbrosaurio/v2/templates')).toBe(false);
    expect(isV1Key('random')).toBe(false);
    expect(isV1Key('gymbrosaurio/')).toBe(false);
  });
});
