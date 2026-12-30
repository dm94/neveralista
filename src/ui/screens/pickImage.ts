import type {PickedImage, PickImageOptions} from './pickImageTypes';
export type {PickedImage, PickImageOptions} from './pickImageTypes';
export function pickImage(options: PickImageOptions = {}): Promise<PickedImage | null> {
  return new Promise(resolve => {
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
        finish(null);
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => finish(null);
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        if (base64.length === 0) {
          finish(null);
          return;
        }
        finish({
          base64,
          fileName: file.name,
          fileSize: file.size,
          type: file.type,
        });
      };
      reader.readAsDataURL(file);
      void options;
    });
    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}
export function isCameraAvailable(): boolean {
  return false;
}
