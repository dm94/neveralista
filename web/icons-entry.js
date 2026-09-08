/**
 * Punto de entrada de la demo de iconos (solo verificación visual).
 * Empaqueta Metro con: node node_modules/metro/src/cli.js build web/icons-demo.tsx
 *   --platform web --out web/dist/icons-demo.js --config metro.config.js
 */
import { AppRegistry } from 'react-native';
import IconsDemo from './icons-demo';
import { name as appName } from '../app.json';

AppRegistry.registerComponent(appName, () => IconsDemo);

function getRootTag() {
  const existing = document.getElementById('root');
  if (existing) {
    return existing;
  }
  const created = document.createElement('div');
  created.id = 'root';
  document.body.appendChild(created);
  return created;
}

AppRegistry.runApplication(appName, { rootTag: getRootTag() });
