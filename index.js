import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';
import { registerRootComponent } from 'expo';
import React from 'react';
import { registerGlobals } from '@livekit/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import App from './App';
import AuthGate from './AuthGate';
import { OpeningScreen } from './src/screens/OpeningScreen';

registerGlobals();

function Root() {
  return (
    <SafeAreaProvider>
      <AuthGate renderLogin={(loginProps) => <OpeningScreen {...loginProps} />}>
        <App />
      </AuthGate>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
