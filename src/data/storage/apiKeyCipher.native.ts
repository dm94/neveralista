import {NativeModules} from 'react-native';
import type {ApiKeyCipher} from '../repositories/protectedSettings';
export const apiKeyCipher: ApiKeyCipher = {
  encrypt: (value, endpoint) => NativeModules.NeveraSecrets.encrypt(value, endpoint),
  decrypt: (value, endpoint) => NativeModules.NeveraSecrets.decrypt(value, endpoint),
};
