import { styles } from '@/src/styles/auth-login';
import React, { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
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

