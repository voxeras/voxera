import { AppRegistry } from 'react-native';
import App from './src/App';
import { registerBackgroundHandler } from './src/services/push';

// Must be set before the app registers, so Android can deliver data messages in the background.
registerBackgroundHandler();

AppRegistry.registerComponent('VoxeraMobile', () => App);
