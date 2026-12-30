export interface PickedImage {
  readonly base64: string;
  readonly fileName?: string;
  readonly fileSize?: number;
  readonly type?: string;
}
export interface PickImageOptions {
  readonly camera?: boolean;
  readonly includeBase64?: boolean;
}
