import './cryptoPolyfill';
import 'react-native-get-random-values';

import { registerRootComponent } from 'expo';
import React, { useState } from 'react';
import { View } from 'react-native';
import { registerGlobals } from '@livekit/react-native';
import App, { MEEiOpeningExperience } from './App';
import AuthGate from './AuthGate';

registerGlobals();

function Root() {
  const [openingDone, setOpeningDone] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  return (
    <View style={{ flex: 1 }}>
      <AuthGate initialMode={authMode}><App /></AuthGate>
      {!openingDone && <MEEiOpeningExperience onComplete={mode => { setAuthMode(mode); setOpeningDone(true); }} />}
    </View>
  );
}

registerRootComponent(Root);
