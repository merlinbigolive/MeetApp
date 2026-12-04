import { registerRootComponent } from 'expo';
import React from 'react';
import { registerGlobals } from '@livekit/react-native';
import App from './App';
import AuthGate from './AuthGate';
import { OpeningScreen } from './src/screens/OpeningScreen';

registerGlobals();

function Root() {
  return (
    <AuthGate renderLogin={(loginProps) => <OpeningScreen {...loginProps} />}>
      <App />
    </AuthGate>
  );
}

registerRootComponent(Root);
