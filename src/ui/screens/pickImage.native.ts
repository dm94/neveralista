// ─── Selector de imagen — implementación NATIVA (NeveraLista) ────────────────
// Este archivo solo se resuelve en Android/iOS (sufijo .native.ts de
// metro-resolver). Envuelve react-native-image-picker (módulo NATIVO: en web
// no se importa — su rama nativa necesita NativeModules.ImagePicker).
//
// Devuelve la imagen en base64 SIN el prefijo `data:` (contrato de
// `recognizeProduct`), con includeBase64:true obligatorio.

import {PermissionsAndroid, Platform} from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
  type ImageLibraryOptions,
} from 'react-native-image-picker';
import type {PickedImage, PickImageOptions} from './pickImageTypes';
import {t} from '../../i18n';

export type {PickedImage, PickImageOptions} from './pickImageTypes';

/** Opciones por defecto: una foto, comprimida, con base64. */
const DEFAULT_OPTIONS: ImageLibraryOptions = {
  mediaType: 'photo',
  selectionLimit: 1,
  includeBase64: true,
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 0.8,
};

export async function pickImage(options: PickImageOptions = {}): Promise<PickedImage | null> {
  if (options.camera && Platform.OS === 'android') {
    const permission = PermissionsAndroid.PERMISSIONS.CAMERA;
    if (!permission || (await PermissionsAndroid.request(permission)) !== 'granted') {
      throw new Error(t('pick.cameraPermission'));
    }
  }
  const pick = options.camera ? launchCamera : launchImageLibrary;
  return pick(DEFAULT_OPTIONS).then(response => {
    if (response.didCancel) {
      return null;
    }
    if (response.errorCode) {
      throw new Error(t('pick.openError'));
    }
    const asset: Asset | undefined = response.assets?.[0];
    const base64 = asset?.base64;
    if (base64 === undefined || base64.length === 0) {
      throw new Error(t('pick.readError'));
    }
    return {
      base64,
      ...(asset?.fileName !== undefined && {fileName: asset.fileName}),
      ...(asset?.fileSize !== undefined && {fileSize: asset.fileSize}),
      ...(asset?.type !== undefined && {type: asset.type}),
    };
  });
}

/** La cámara está disponible en las plataformas nativas. */
export function isCameraAvailable(): boolean {
  return true;
}
