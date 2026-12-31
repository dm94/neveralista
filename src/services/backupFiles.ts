function file(text: string) {
  return new File([text], `NeveraLista-${Date.now()}.json`, {type: 'application/json'});
}
export const backupFiles = {
  clearCache: () => Promise.resolve(),
  select: (): Promise<string | null> =>
    new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,.txt,application/json,text/plain';
      input.addEventListener('cancel', () => resolve(null));
      input.onchange = () => {
        const selected = input.files?.[0];
        if (!selected) {
          resolve(null);
          return;
        }
        if (selected.size > 16 * 1024 * 1024) {
          reject(new Error('File too large'));
          return;
        }
        selected.text().then(resolve, reject);
      };
      input.click();
    }),
  save: async (text: string) => {
    const data = file(text);
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = data.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return true;
  },
  share:
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'
      ? async (text: string) => {
          try {
            await navigator.share({files: [file(text)]});
            return true;
          } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
              return false;
            }
            throw error;
          }
        }
      : undefined,
};
