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
  const [introCompleted, setIntroCompleted] = useState(false);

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

  useEffect(() => {
    if (sessionResolved && hasSession && introCompleted) setOpeningVisible(false);
  }, [sessionResolved, hasSession, introCompleted]);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        <AuthGate><App /></AuthGate>
        {openingVisible && (
          <MEEiOpeningExperience
            onComplete={() => setOpeningVisible(false)}
            onIntroComplete={() => setIntroCompleted(true)}
          />
        )}
      </View>
    </SafeAreaProvider>
  );
}

registerRootComponent(Root);
