import React from 'react';
import { Path, Svg } from 'react-native-svg';

export function GmailEnvelopeIcon({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3.5 6.5C3.5 5.39543 4.39543 4.5 5.5 4.5H18.5C19.6046 4.5 20.5 5.39543 20.5 6.5V17.5C20.5 18.6046 19.6046 19.5 18.5 19.5H5.5C4.39543 19.5 3.5 18.6046 3.5 17.5V6.5Z" fill="#FFFFFF" />
      <Path d="M3.5 6.75V17.5C3.5 18.6046 4.39543 19.5 5.5 19.5H7.2V10.1L3.5 6.75Z" fill="#4285F4" />
      <Path d="M20.5 6.75V17.5C20.5 18.6046 19.6046 19.5 18.5 19.5H16.8V10.1L20.5 6.75Z" fill="#34A853" />
      <Path d="M3.5 6.75L12 13.45L20.5 6.75V6.5C20.5 5.39543 19.6046 4.5 18.5 4.5H17.6L12 8.95L6.4 4.5H5.5C4.39543 4.5 3.5 5.39543 3.5 6.5V6.75Z" fill="#EA4335" />
      <Path d="M16.8 10.1V19.5H18.5L16.8 17.95V10.1Z" fill="#FBBC05" />
    </Svg>
  );
}
