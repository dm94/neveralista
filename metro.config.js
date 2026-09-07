const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * Soporta web vía react-native-web:
 *  - `npm run web`       → Metro server (bundle bajo demanda con ?platform=web)
 *  - `npm run build:web` → `metro build` para web
 *
 * Clave: registrar 'web' como plataforma para que Metro use los archivos
 * .web.tsx y NO intente resolver ./Libraries/StyleSheet desde react-native
 * nativo. También alias react-native → react-native-web en plataforma web.
 *
 * @type {import('metro-config').MetroConfig}
 */
const defaultConfig = getDefaultConfig(__dirname);

// Register 'web' as a first-class platform so Metro knows about it.
// This prevents Metro from resolving 'react-native/Libraries/...' paths
// (which don't exist in react-native-web) when platform=web.
const config = {
  resolver: {
    // Extensiones específicas de web resueltas antes que las genéricas.
    sourceExts: [...defaultConfig.resolver.sourceExts, 'web.jsx', 'web.js', 'web.ts', 'web.tsx'],
    // Alias react-native → react-native-web solo en plataforma web.
    resolveRequest: (context, moduleName, platform) => {
      if (platform === 'web' && moduleName === 'react-native') {
        return {
          type: 'sourceFile',
          filePath: require.resolve('react-native-web'),
        };
      }
      if (
        platform === 'web' &&
        (moduleName.startsWith('./') || moduleName.startsWith('../'))
      ) {
        // `preferNativePlatform` hace que Metro prefiera `archivo.native.ts`
        // TAMBIÉN en web (solo comprueba la plataforma, no si es nativa).
        // Eso rompería el split multiplataforma (p. ej. pickImage.ts /
        // pickImage.native.ts: el bundle web arrastraría el módulo NATIVO
        // react-native-image-picker y fallaría). En web resolvemos los
        // imports relativos sin preferencia nativa: .web.ts → .ts.
        return context.resolveRequest(
          { ...context, preferNativePlatform: false },
          moduleName,
          platform,
        );
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(defaultConfig, config);
