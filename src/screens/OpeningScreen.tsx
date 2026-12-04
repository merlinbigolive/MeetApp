import React from 'react';
import type { OpeningScreenProps as ComponentOpeningScreenProps } from '../types/opening';
import { OpeningScreen as OpeningScreenComponent } from '../components/opening/OpeningScreen';
import type { GmailSignInResult } from '../types/opening';

export interface OpeningScreenProps {
  onGmailPress: () => Promise<GmailSignInResult>;
  onClearAuthError: () => void;
  isAuthenticating?: boolean;
  authError?: string | null;
}

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  onGmailPress,
  onClearAuthError,
  isAuthenticating = false,
  authError = null,
}) => (
  <OpeningScreenComponent
    isAuthenticating={isAuthenticating}
    authErrorMessage={authError}
    onPressGmailSignIn={onGmailPress}
    onClearAuthError={onClearAuthError}
  />
);
