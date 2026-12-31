import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, useColorScheme as useNativeColorScheme } from 'react-native';
import type { ReactNode } from 'react';

type ColorScheme = 'light' | 'dark';

type ThemeModeContextValue = {
  colorScheme: ColorScheme;
  toggleColorScheme: () => Promise<void>;
  storageError: string;
};

const THEME_STORAGE_KEY = 'boletasia-color-scheme';
export const ThemeModeContext = createContext<ThemeModeContextValue | null>(
  null
);

function applyWebTheme(scheme: ColorScheme) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;

  const backgroundColor = scheme === 'dark' ? '#000000' : '#ffffff';
  document.documentElement.dataset.theme = scheme;
  document.documentElement.style.colorScheme = scheme;
  document.documentElement.style.backgroundColor = backgroundColor;
  document.body.style.backgroundColor = backgroundColor;
  const root = document.getElementById('root');
  if (root) root.style.backgroundColor = backgroundColor;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', scheme === 'dark' ? '#0f172a' : '#ffffff');
}

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const deviceScheme = useNativeColorScheme();
  const [savedScheme, setSavedScheme] = useState<ColorScheme | null>(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const initialTheme = document.documentElement.dataset.theme;
      if (initialTheme === 'light' || initialTheme === 'dark') {
        return initialTheme;
      }
    }
    return null;
  });
  const [storageError, setStorageError] = useState('');
  const userSelectedTheme = useRef(false);
  const colorScheme = savedScheme ?? (deviceScheme === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    let isMounted = true;

    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((storedScheme) => {
        if (
          isMounted &&
          !userSelectedTheme.current &&
          (storedScheme === 'light' || storedScheme === 'dark')
        ) {
          applyWebTheme(storedScheme);
          setSavedScheme(storedScheme);
        } else if (isMounted && !userSelectedTheme.current) {
          applyWebTheme(colorScheme);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          if (!userSelectedTheme.current) applyWebTheme(colorScheme);
          setStorageError(
            `No se pudo cargar la preferencia de tema: ${
              error instanceof Error ? error.message : 'Error desconocido'
            }`
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const syncTheme = () => applyWebTheme(colorScheme);
    syncTheme();
    window.addEventListener('pageshow', syncTheme);
    return () => window.removeEventListener('pageshow', syncTheme);
  }, [colorScheme]);

  const toggleColorScheme = useCallback(async () => {
    userSelectedTheme.current = true;
    const nextScheme = colorScheme === 'dark' ? 'light' : 'dark';
    applyWebTheme(nextScheme);
    setSavedScheme(nextScheme);

    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, nextScheme);
      setStorageError('');
    } catch (error: unknown) {
      setStorageError(
        `No se pudo guardar la preferencia de tema: ${
          error instanceof Error ? error.message : 'Error desconocido'
        }`
      );
    }
  }, [colorScheme]);

  const contextValue = useMemo(
    () => ({ colorScheme, toggleColorScheme, storageError }),
    [colorScheme, toggleColorScheme, storageError]
  );

  return (
    <ThemeModeContext.Provider value={contextValue}>
      {children}
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode() {
  const context = useContext(ThemeModeContext);
  if (!context) {
    throw new Error('useThemeMode debe usarse dentro de ThemeModeProvider.');
  }
  return context;
}
