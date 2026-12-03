import { registerRootComponent } from 'expo';
import React, { useState } from 'react';
import { View } from 'react-native';
import 'react-native-get-random-values';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerGlobals } from '@livekit/react-native';
import App, { MEEiOpeningExperience } from './App';
import AuthGate from './AuthGate';

registerGlobals();

function Root() {
  const [openingDone, setOpeningDone] = useState(false);
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        <AuthGate><App /></AuthGate>
        {!openingDone && <MEEiOpeningExperience onComplete={() => setOpeningDone(true)} />}
      </View>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
