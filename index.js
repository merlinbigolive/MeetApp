import './cryptoPolyfill';

import { registerRootComponent } from 'expo';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerGlobals } from '@livekit/react-native';
import App, { MEEiOpeningExperience } from './App';
import AuthGate from './AuthGate';
import { supabase } from './supabase';
import { shouldShowOpeningExperience } from './openingExperience';

registerGlobals();

function Root() {
  const [authChecked, setAuthChecked] = useState(false);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setAuthChecked(true);
      return () => { active = false; };
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setHasSession(!error && !!data.session);
      setAuthChecked(true);
    }).catch(() => {
      if (active) setAuthChecked(true);
    });

    return () => { active = false; };
  }, []);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
      <AuthGate><App /></AuthGate>
      {shouldShowOpeningExperience(authChecked, hasSession) && (
        <MEEiOpeningExperience onComplete={() => setHasSession(true)} />
      )}
      </View>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
