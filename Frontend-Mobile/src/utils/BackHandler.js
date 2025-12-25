import { BackHandler as RNBackHandler } from 'react-native';

// Polyfill for old BackHandler API
const BackHandler = {
  ...RNBackHandler,
  addEventListener: (eventType, handler) => {
    if (eventType === 'hardwareBackPress') {
      return RNBackHandler.addEventListener('hardwareBackPress', handler);
    }
    return { remove: () => {} };
  },
  removeEventListener: (eventType, handler) => {
    // This is deprecated, but we provide it for compatibility
    console.warn('BackHandler.removeEventListener is deprecated. Use subscription.remove() instead.');
  },
};

export default BackHandler;
