// ─── Escáner de códigos de barras — tipos compartidos (NeveraLista) ─────────

/** Props de la pantalla de escaneo (comunes a web y nativo). */
export interface BarcodeScannerScreenProps {
  /** Navegación mínima: solo hace falta volver atrás. */
  readonly onBack: () => void;
  /** Callback con el EAN-13 normalizado ya validado. */
  readonly onCode: (ean: string) => void;
}
