import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const SUPABASE_URL = 'https://mdvijwvndguasurazjel.supabase.co';

// ⚠️ Replace with your real anon public key (starts with eyJ...)
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1kdmlqd3ZuZGd1YXN1cmF6amVsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ4MTUxMTUsImV4cCI6MjEwMDM5MTExNX0.532dSqO20LtkkAUd0YFrD0xh-lJX9ytRUZzdoF07Bjc'; 

// Custom storage adapter that safe-checks for Node.js (SSR) vs Browser vs Native Mobile
const SSRSafeStorage = {
  getItem: async (key) => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return null; // Safe check for Node.js server
      return localStorage.getItem(key);
    }
    return AsyncStorage.getItem(key);
  },
  setItem: async (key, value) => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      return localStorage.setItem(key, value);
    }
    return AsyncStorage.setItem(key, value);
  },
  removeItem: async (key) => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      return localStorage.removeItem(key);
    }
    return AsyncStorage.removeItem(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SSRSafeStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});