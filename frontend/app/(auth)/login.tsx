import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  CaracteristicasAuth,
  COLORES_AUTH as C,
  FondoAuth,
  MarcaAuth,
  TarjetaAuth,
} from '@/components/FondoAuth';
import { supabase } from '../../src/services/supabase';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // Error en la misma pantalla: Alert.alert no se muestra en la versión web.
  const [error, setError] = useState('');
  const router = useRouter();
  const { creada } = useLocalSearchParams<{ creada?: string }>();

  async function handleSignIn() {
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }

    setLoading(true);
    setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? 'Correo o contraseña incorrectos.'
          : signInError.message === 'Email not confirmed'
            ? 'Confirma tu correo antes de iniciar sesión (revisa tu bandeja de entrada).'
            : signInError.message
      );
    } else {
      router.replace('/(tabs)');
    }
    setLoading(false);
  }

  return (
    <View style={styles.pantalla}>
      <FondoAuth />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <MarcaAuth subtitulo="Tus finanzas personales, claras y al día" />

          <TarjetaAuth>
            <Text style={styles.titulo}>Iniciar sesión</Text>

            {creada === '1' && !error ? (
              <Text style={styles.exito}>
                ¡Cuenta creada! Revisa tu correo para confirmarla y luego inicia sesión.
              </Text>
            ) : null}

            <TextInput
              style={styles.input}
              placeholder="Correo electrónico"
              placeholderTextColor={C.placeholder}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
            />

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Contraseña"
                placeholderTextColor={C.placeholder}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="password"
                onSubmitEditing={() => void handleSignIn()}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
                accessibilityRole="button"
              >
                <Text style={styles.eyeButtonText}>{showPassword ? 'Ocultar' : 'Ver'}</Text>
              </TouchableOpacity>
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.deshabilitado]}
                onPress={() => void handleSignIn()}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryButtonText}>Iniciar sesión</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => router.push('/(auth)/register')}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryButtonText}>Crear una cuenta</Text>
              </TouchableOpacity>
            </View>
          </TarjetaAuth>

          <CaracteristicasAuth />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  flex: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  titulo: {
    color: C.texto,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 14,
    backgroundColor: C.inputFondo,
    borderColor: C.inputBorde,
    color: C.texto,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    height: 50,
    marginBottom: 14,
    paddingRight: 8,
    backgroundColor: C.inputFondo,
    borderColor: C.inputBorde,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 16,
    fontSize: 16,
    color: C.texto,
  },
  eyeButton: {
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeButtonText: {
    color: C.acento,
    fontWeight: '600',
    fontSize: 14,
  },
  exito: {
    color: C.exito,
    fontSize: 13,
    marginBottom: 14,
  },
  error: {
    color: C.error,
    fontSize: 13,
    marginBottom: 12,
  },
  buttonContainer: {
    gap: 12,
    marginTop: 6,
  },
  primaryButton: {
    backgroundColor: C.primario,
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: C.primario,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 3,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderColor: '#475569',
    borderWidth: 1.5,
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: '600',
  },
  deshabilitado: {
    opacity: 0.7,
  },
});
