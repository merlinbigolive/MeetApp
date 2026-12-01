import * as ExpoCrypto from 'expo-crypto';

// Supabase PKCE calls globalThis.crypto.getRandomValues(). Some Android
// Hermes builds expose crypto without getRandomValues, so provide the
// cryptographically secure Expo-native implementation before app imports.
const runtime = globalThis as typeof globalThis & { crypto?: Crypto };
const existingCrypto = runtime.crypto;
const cryptoObject = (existingCrypto ?? {}) as Crypto & {
  getRandomValues?: Crypto['getRandomValues'];
};

if (typeof cryptoObject.getRandomValues !== 'function') {
  Object.defineProperty(cryptoObject, 'getRandomValues', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: ExpoCrypto.getRandomValues,
  });
}

if (!existingCrypto) {
  Object.defineProperty(runtime, 'crypto', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: cryptoObject,
  });
}

if (typeof runtime.crypto?.getRandomValues !== 'function') {
  throw new Error('MEEi secure random generator is unavailable; Google sign-in cannot start safely.');
}
