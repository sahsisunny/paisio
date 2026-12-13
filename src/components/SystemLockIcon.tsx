import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Platform } from 'react-native';

export type SystemLockIconKind = 'face' | 'fingerprint' | 'iris' | 'passcode';

export function resolveLockIconKind(
  types: LocalAuthentication.AuthenticationType[]
): SystemLockIconKind {
  if (Platform.OS === 'ios') {
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
    return 'passcode';
  }
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
  if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'iris';
  return 'passcode';
}

interface SystemLockIconProps {
  kind: SystemLockIconKind;
  size: number;
  color: string;
}

export const SystemLockIcon: React.FC<SystemLockIconProps> = ({ kind, size, color }) => {
  if (Platform.OS === 'ios') {
    const sfName =
      kind === 'face' ? 'faceid' : kind === 'fingerprint' ? 'touchid' : 'lock.fill';
    const fallbackName =
      kind === 'face' ? 'scan-outline' : kind === 'fingerprint' ? 'finger-print' : 'lock-closed';

    return (
      <SymbolView
        name={sfName}
        size={size}
        tintColor={color}
        resizeMode="scaleAspectFit"
        fallback={<Ionicons name={fallbackName} size={size} color={color} />}
      />
    );
  }

  if (kind === 'face') {
    return <MaterialCommunityIcons name="face-recognition" size={size} color={color} />;
  }
  if (kind === 'fingerprint') {
    return <MaterialCommunityIcons name="fingerprint" size={size} color={color} />;
  }
  if (kind === 'iris') {
    return <Ionicons name="eye-outline" size={size} color={color} />;
  }
  return <MaterialCommunityIcons name="shield-lock-outline" size={size} color={color} />;
};
