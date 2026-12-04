import React from 'react';
import { Path, Svg } from 'react-native-svg';
import type { GmailEnvelopeIconProps } from '../../types/opening';
import { sanitizeIconSize } from '../../types/opening';

export const GmailEnvelopeIcon: React.FC<GmailEnvelopeIconProps> = ({
  size = 22,
  testID = 'gmail-envelope-icon',
}) => {
  const safeSize = sanitizeIconSize(size, 22);

  return (
    <Svg
      width={safeSize}
      height={safeSize}
      viewBox="0 0 24 24"
      fill="none"
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* White envelope base */}
      <Path
        d="M3.5 6.5C3.5 5.39543 4.39543 4.5 5.5 4.5H18.5C19.6046 4.5 20.5 5.39543 20.5 6.5V17.5C20.5 18.6046 19.6046 19.5 18.5 19.5H5.5C4.39543 19.5 3.5 18.6046 3.5 17.5V6.5Z"
        fill="#FFFFFF"
      />
      {/* Blue left edge */}
      <Path
        d="M3.5 6.75V17.5C3.5 18.6046 4.39543 19.5 5.5 19.5H7.2V10.1L3.5 6.75Z"
        fill="#4285F4"
      />
      {/* Green right edge */}
      <Path
        d="M20.5 6.75V17.5C20.5 18.6046 19.6046 19.5 18.5 19.5H16.8V10.1L20.5 6.75Z"
        fill="#34A853"
      />
      {/* Red upper envelope fold */}
      <Path
        d="M3.5 6.75L12 13.45L20.5 6.75V6.5C20.5 5.39543 19.6046 4.5 18.5 4.5H17.6L12 8.95L6.4 4.5H5.5C4.39543 4.5 3.5 5.39543 3.5 6.5V6.75Z"
        fill="#EA4335"
      />
      {/* Yellow lower-right accent */}
      <Path
        d="M16.8 10.1V19.5H18.5L16.8 17.95V10.1Z"
        fill="#FBBC05"
      />
    </Svg>
  );
};
