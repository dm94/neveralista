import {NativeModules} from 'react-native';
export const backupFiles: {
  clearCache: () => Promise<void>;
  select: () => Promise<string | null>;
  save: (text: string) => Promise<boolean | null>;
  share: (text: string) => Promise<boolean>;
} = {
  clearCache: () => NativeModules.BackupFiles.clearCache(),
  select: () => NativeModules.BackupFiles.select(null),
  save: text => NativeModules.BackupFiles.select(text),
  share: text => NativeModules.BackupFiles.share(text),
};
