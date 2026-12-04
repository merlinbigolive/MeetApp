import React from 'react';
import Svg, { Path } from 'react-native-svg';

export interface GmailEnvelopeIconProps {
  size?: number;
}

export const GmailEnvelopeIcon: React.FC<GmailEnvelopeIconProps> = ({ size = 22 }) => {
  const height = Math.round(size * 0.75);
  return (
    <Svg width={size} height={height} viewBox="0 0 24 18" fill="none" accessibilityLabel="Gmail icon">
      <Path d="M1.636 18H5.455V8.727L0 4.636V16.364C0 17.268 0.732 18 1.636 18Z" fill="#4285F4" />
      <Path d="M18.545 18H22.364C23.268 18 24 17.268 24 16.364V4.636L18.545 8.727V18Z" fill="#34A853" />
      <Path d="M18.545 1.636V8.727L24 4.636V2.455C24 0.432 21.691 -0.723 20.073 0.491L18.545 1.636Z" fill="#FBBC05" />
      <Path d="M5.455 8.727V1.636L12 6.545L18.545 1.636V8.727L12 13.636L5.455 8.727Z" fill="#EA4335" />
      <Path d="M0 2.455V4.636L5.455 8.727V1.636L3.927 0.491C2.309 -0.723 0 0.432 0 2.455Z" fill="#C5221F" />
    </Svg>
  );
};
