import { registerRootComponent } from 'expo';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerGlobals } from '@livekit/react-native';
import App, { MEEiOpeningExperience } from './App';
import AuthGate from './AuthGate';

registerGlobals();

function Root() {
  const [openingDone, setOpeningDone] = useState(false);
  const completeOpening = useCallback(() => setOpeningDone(true), []);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        <AuthGate>
          <App />
        </AuthGate>
        {!openingDone && <MEEiOpeningExperience onComplete={completeOpening} />}
      </View>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
