// ─── Selector de imagen — implementación NATIVA (NeveraLista) ────────────────
// Este archivo solo se resuelve en Android/iOS (sufijo .native.ts de
// metro-resolver). Envuelve react-native-image-picker (módulo NATIVO: en web
// no se importa — su rama nativa necesita NativeModules.ImagePicker).
//
// Devuelve la imagen en base64 SIN el prefijo `data:` (contrato de
// `recognizeProduct`), con includeBase64:true obligatorio.

import {
  launchImageLibrary,
  type Asset,
  type ImageLibraryOptions,
} from 'react-native-image-picker';
import type {
  PickedImage,
  PickImageOptions,
} from './pickImageTypes';

export type { PickedImage, PickImageOptions } from './pickImageTypes';

/** Opciones por defecto: una foto, comprimida, con base64. */
const DEFAULT_OPTIONS: ImageLibraryOptions = {
  mediaType: 'photo',
  selectionLimit: 1,
  includeBase64: true,
  quality: 0.8,
};

/** Abre la galería del sistema; `null` si el usuario cancela o hay error. */
export function pickImage(options: PickImageOptions = {}): Promise<PickedImage | null> {
  void options; // includeBase64 ya es obligatorio en DEFAULT_OPTIONS
  return launchImageLibrary(DEFAULT_OPTIONS).then((response) => {
    if (response.errorCode !== undefined || response.didCancel === true) {
      return null;
    }
    const asset: Asset | undefined = response.assets?.[0];
    const base64 = asset?.base64;
    if (base64 === undefined || base64.length === 0) {
      return null;
    }
    return {
      base64,
      ...(asset?.fileName !== undefined && { fileName: asset.fileName }),
      ...(asset?.fileSize !== undefined && { fileSize: asset.fileSize }),
      ...(asset?.type !== undefined && { type: asset.type }),
    };
  });
}

/** La cámara está disponible en las plataformas nativas. */
export function isCameraAvailable(): boolean {
  return true;
}
