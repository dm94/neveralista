// ─── Repository factory ─────────────────────────────────────────────────────
// Devuelve las implementaciones de repositorio adecuadas según el entorno de
// ejecución. El factory es el único sitio que sabe si estamos en test, dev o
// producción.
//
// Detección de entorno:
//   - `process.env.NODE_ENV === 'test'` → InMemory (no necesita AsyncStorage)
//   - resto (development, production)   → AsyncStorage
//
// Import de ejemplo en el punto de entrada:
//
//   import { repositories } from '@/data/repositories/repositoryFactory';
//   const { productRepository, eanRepository, settingsRepository } = repositories;
//
// El objeto devuelto es un singleton congelado por proceso.

import {
  createEanRepository,
  createInMemoryStore,
  createProductRepository,
  createSettingsRepository,
  createShoppingRepository,
} from './InMemoryRepository';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createInMemoryPreferencesRepository} from './InMemoryPreferencesRepository';
import {
  eanRepository,
  productRepository,
  shoppingRepository,
  type AsyncStorageInterface,
} from './AsyncStorageRepository';
import {createProtectedSettings} from './protectedSettings';
import {apiKeyCipher} from '../storage/apiKeyCipher';
import {ALL_V1_KEYS} from '../storage/keys';
import {preferencesRepository} from './preferencesRepository';
import {loadNotificationState, saveNotificationState} from './notificationStateRepository';
import type {NotificationState} from './notificationStateRepository';
import type {
  EanRepository,
  ProductRepository,
  SettingsRepository,
  ShoppingRepository,
} from './types';
import type {PreferencesRepository} from './preferencesRepository';

/** Persistencia del estado de la fase de notificaciones (dedupe por día). */
export interface NotificationStateRepository {
  load(): Promise<NotificationState>;
  save(state: NotificationState): Promise<void>;
}

function createInMemoryNotificationStateRepository(): NotificationStateRepository {
  let state: NotificationState = {
    notifiedToday: [],
    day: '',
  };
  return {
    async load(): Promise<NotificationState> {
      return state;
    },
    async save(next: NotificationState): Promise<void> {
      state = next;
    },
  };
}

function createAsyncStorageNotificationStateRepository(): NotificationStateRepository {
  return {
    load: loadNotificationState,
    save: saveNotificationState,
  };
}

export interface Repositories {
  readonly productRepository: ProductRepository;
  readonly eanRepository: EanRepository;
  readonly settingsRepository: SettingsRepository;
  readonly shoppingRepository: ShoppingRepository;
  /** Preferencias de UI (tema). No es parte del dominio NeveraLista. */
  readonly preferencesRepository: PreferencesRepository;
  /** Estado de notificaciones (dedupe por día natural). */
  readonly notificationStateRepository: NotificationStateRepository;
}

/** True cuando el proceso actual es un test de Jest (no E2E, no browser). */
export function isTestEnvironment(): boolean {
  // Jest fija NODE_ENV=test por convención. Accedemos a `process` vía
  // globalThis para mantener compatibilidad con tsconfig estricto sin @types/node.

  const g = globalThis as any;
  return g.process?.env?.NODE_ENV === 'test';
}

/** Store en memoria singleton (solo se crea en entorno de test). */
let _testStore: ReturnType<typeof createInMemoryStore> | null = null;

function getTestStore() {
  if (!_testStore) {
    _testStore = createInMemoryStore();
  }
  return _testStore;
}

/**
 * Resetea el store en memoria entre tests.
 * Llamar en un `beforeEach` para evitar contaminación cruzada.
 */
export function resetTestStore(): void {
  if (_testStore) {
    Object.assign(_testStore, createInMemoryStore());
  }
}

/**
 * Factory con inyección: devuelve los repositorios para el entorno actual.
 * Para tests que quieran un store a medida, usar las funciones
 * `create*Repository(createInMemoryStore())` directamente.
 */
export function createRepositories(): Repositories {
  if (isTestEnvironment()) {
    const store = getTestStore();
    const shoppingRepoInstance = createShoppingRepository(store);
    return Object.freeze({
      productRepository: createProductRepository(store),
      eanRepository: createEanRepository(store),
      settingsRepository: createSettingsRepository(store),
      shoppingRepository: shoppingRepoInstance,
      preferencesRepository: createInMemoryPreferencesRepository(),
      notificationStateRepository: createInMemoryNotificationStateRepository(),
    });
  }

  // Production / development → AsyncStorage (API key cifrada con Keystore en Android)

  return Object.freeze({
    productRepository,
    eanRepository,
    settingsRepository: createProtectedSettings(
      AsyncStorage as unknown as AsyncStorageInterface,
      apiKeyCipher,
    ),
    shoppingRepository,
    preferencesRepository,
    notificationStateRepository: createAsyncStorageNotificationStateRepository(),
  });
}

/**
 * Instancia canónica de repositorios para el entorno actual.
 * Se construye perezosamente en el primer acceso; congelada tras crearse.
 */
export const repositories: Repositories = createRepositories();

/** Borra todos los datos locales de la app (inventario, EAN, ajustes, preferencias). */
export async function clearLocalData(): Promise<void> {
  if (isTestEnvironment()) {
    resetTestStore();
    return;
  }
  for (const key of ALL_V1_KEYS) {
    await AsyncStorage.removeItem(key);
  }
}
