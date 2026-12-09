import { AppRegistry, LogBox, Platform, Settings } from 'react-native';
import App from './src/App';
import { registerBackgroundHandler } from './src/services/push';

// End-to-end runs (Maestro) launch the app with -voxeraE2E 1. In debug builds the warning bar
// would cover the tab bar the flows tap, so hide it then; developers still see warnings.
if (__DEV__ && Platform.OS === 'ios' && Settings.get('voxeraE2E')) LogBox.ignoreAllLogs(true);

// Must be set before the app registers, so Android can deliver data messages in the background.
registerBackgroundHandler();

AppRegistry.registerComponent('VoxeraMobile', () => App);
