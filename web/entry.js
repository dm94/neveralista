/**
 * Punto de entrada web (react-native-web).
 * Metro lo empaqueta con `--platform web`:
 *   - `npm run web`       → server de Metro (dev)
 *   - `npm run build:web` → bundle estático en web/dist/bundle.js
 */

import {AppRegistry} from 'react-native';
import App from '../src/app/App';
import {name as appName} from '../app.json';

AppRegistry.registerComponent(appName, () => App);

function getRootTag() {
  const existing = document.getElementById('root');
  if (existing) {
    return existing;
  }
  // Fallback: si el HTML no trae #root, lo creamos.
  const created = document.createElement('div');
  created.id = 'root';
  document.body.appendChild(created);
  return created;
}

AppRegistry.runApplication(appName, {rootTag: getRootTag()});
