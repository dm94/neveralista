import {NativeModules} from 'react-native';
import type {ApiKeyCipher} from '../repositories/protectedSettings';

// Si falta el módulo nativo, el guardado falla en vez de escribir en claro.
export const apiKeyCipher: ApiKeyCipher = {
  encrypt: (value, endpoint) => NativeModules.NeveraSecrets.encrypt(value, endpoint),
  decrypt: (value, endpoint) => NativeModules.NeveraSecrets.decrypt(value, endpoint),
};
