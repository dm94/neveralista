// ─── Tipos compartidos del selector de imagen (NeveraLista) ─────────────────
// Contrato común de `pickImage` entre plataformas (web y nativa). Vive en un
// módulo propio para que ambas implementaciones (`pickImage.ts` web y
// `pickImage.native.ts` nativa) compartan la superficie exacta.

/** Resultado de seleccionar/tomar una foto. Base64 SIN el prefijo data:. */
export interface PickedImage {
  readonly base64: string;
  readonly fileName?: string;
  readonly fileSize?: number;
  readonly type?: string;
}

/** Opciones del selector (paridad con las opciones del image-picker). */
export interface PickImageOptions {
  readonly camera?: boolean;
  /** Paridad con react-native-image-picker; la base64 siempre se devuelve. */
  readonly includeBase64?: boolean;
}
