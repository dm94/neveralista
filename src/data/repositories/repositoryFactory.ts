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
  readonly preferencesRepository: PreferencesRepository;
  readonly notificationStateRepository: NotificationStateRepository;
}
export function isTestEnvironment(): boolean {
  const g = globalThis as any;
  return g.process?.env?.NODE_ENV === 'test';
}
let _testStore: ReturnType<typeof createInMemoryStore> | null = null;
function getTestStore() {
  if (!_testStore) {
    _testStore = createInMemoryStore();
  }
  return _testStore;
}
export function resetTestStore(): void {
  if (_testStore) {
    Object.assign(_testStore, createInMemoryStore());
  }
}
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
export const repositories: Repositories = createRepositories();
export async function clearLocalData(): Promise<void> {
  if (isTestEnvironment()) {
    resetTestStore();
    return;
  }
  for (const key of ALL_V1_KEYS) {
    await AsyncStorage.removeItem(key);
  }
}
