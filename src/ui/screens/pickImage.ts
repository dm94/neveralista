// ─── Selector de imagen — implementación WEB (NeveraLista) ──────────────────
// Este archivo es el módulo base `./pickImage`. Metro resuelve la
// importación por plataforma: en web cae aquí (esta es la implementación de
// la plataforma web); en Android/iOS resuelve `pickImage.native.ts`
// (preferNativePlatform + resolución por sufijo .native.ts de metro-resolver,
// sin tocar metro.config.js).
//
// En web NO se usa react-native-image-picker: su rama nativa consulta
// `NativeModules.ImagePicker` (no existe en react-native-web) y su rama web
// de `launchImageLibrary` no devuelve `base64` usable sin plugins. Aquí se
// usa un `<input type="file">` HTML puro, que en RN-web funciona como
// componente DOM. `camera` no está soportado en web (se pide galería).
//
// La lectura del archivo es File API nativa del navegador y devuelve base64
// SIN el prefijo `data:` (contrato de `recognizeProduct`).

import type {PickedImage, PickImageOptions} from './pickImageTypes';

export type {PickedImage, PickImageOptions} from './pickImageTypes';

/**
 * Abre el selector de archivos del navegador (galería). Devuelve `null` si
 * el usuario cancela o el archivo no se puede leer.
 */
export function pickImage(options: PickImageOptions = {}): Promise<PickedImage | null> {
  return new Promise(resolve => {
    // En RN-web React permiten DOM; createElement('input') es el camino
    // canónico para un file picker imperativo.
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const finish = (result: PickedImage | null) => {
      if (settled) {
        return;
      }
      settled = true;
      input.remove();
      resolve(result);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null); // cancelado
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => finish(null);
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        // data:image/jpeg;base64,XXXX → XXXX (sin prefijo; lo añade el cliente)
        const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        if (base64.length === 0) {
          finish(null);
          return;
        }
        finish({base64, fileName: file.name, fileSize: file.size, type: file.type});
      };
      reader.readAsDataURL(file);
      // `options.includeBase64` no aplica: la base64 es la salida aquí.
      void options;
    });

    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}

/** La cámara nativa no está soportada en web (sin getUserMedia en el MVP). */
export function isCameraAvailable(): boolean {
  return false;
}
