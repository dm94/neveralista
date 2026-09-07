/**
 * Punto de entrada nativo (iOS / Android).
 * Web usa web/entry.js → bundle de Metro con platform=web.
 *
 * @format
 */

import {AppRegistry} from 'react-native';
import App from './src/app/App';
import {name as appName} from './app.json';

AppRegistry.registerComponent(appName, () => App);
