import { registerRootComponent } from 'expo';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import 'react-native-get-random-values';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerGlobals } from '@livekit/react-native';
import App, { MEEiOpeningExperience } from './App';
import AuthGate from './AuthGate';
import { supabase } from './supabase';

registerGlobals();

function Root() {
  const [openingState, setOpeningState] = useState('checking');

  useEffect(() => {
    if (!supabase) {
      setOpeningState('visible');
      return;
    }

    let alive = true;
    let authEventVersion = 0;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventVersion += 1;
      if (alive) setOpeningState(session ? 'hidden' : 'visible');
    });

    const versionBeforeSessionCheck = authEventVersion;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive || authEventVersion !== versionBeforeSessionCheck) return;
      setOpeningState(error ? 'visible' : data.session ? 'hidden' : 'visible');
    }).catch(() => {
      if (alive && authEventVersion === versionBeforeSessionCheck) setOpeningState('visible');
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        {openingState === 'checking' ? (
          <View style={{ flex: 1, backgroundColor: '#1DA1F2' }} />
        ) : openingState === 'visible' ? (
          <MEEiOpeningExperience onComplete={() => setOpeningState('hidden')} />
        ) : (
          <AuthGate><App /></AuthGate>
        )}
      </View>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
