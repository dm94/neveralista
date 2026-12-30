export interface BarcodeScannerScreenProps {
  readonly onBack: () => void;
  readonly onCode: (ean: string) => void;
}
