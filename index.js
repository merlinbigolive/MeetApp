import 'react-native-get-random-values';
import { registerRootComponent } from 'expo';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { registerGlobals } from '@livekit/react-native';
import App, { MEEiOpeningExperience } from './App';
import AuthGate from './AuthGate';
import { supabase } from './supabase';

registerGlobals();

function Root() {
  const [openingVisible, setOpeningVisible] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [sessionResolved, setSessionResolved] = useState(false);

  useEffect(() => {
    if (!supabase) { setSessionResolved(true); return; }
    let alive = true;
    let authEventVersion = 0;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventVersion += 1;
      if (alive) { setHasSession(!!session); setSessionResolved(true); }
    });
    const versionBeforeSessionCheck = authEventVersion;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!alive || authEventVersion !== versionBeforeSessionCheck) return;
      setHasSession(!error && !!data.session);
      setSessionResolved(true);
    }).catch(() => {
      if (alive && authEventVersion === versionBeforeSessionCheck) setSessionResolved(true);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  // Existing signed-in users should enter the app without being trapped
  // behind the Gmail welcome screen on every launch.
  useEffect(() => {
    if (sessionResolved && hasSession) setOpeningVisible(false);
  }, [sessionResolved, hasSession]);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        {openingVisible ? (
          <MEEiOpeningExperience
            onComplete={() => setOpeningVisible(false)}
          />
        ) : (
          <AuthGate><App /></AuthGate>
        )}
      </View>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
