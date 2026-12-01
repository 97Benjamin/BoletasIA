import React, { useState } from 'react';
import {
  StyleSheet, Text, TextInput, TouchableOpacity, View,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';

import { COLORES_AUTH as C, FondoAuth, MarcaAuth, TarjetaAuth } from '@/components/FondoAuth';
import { supabase } from '../../src/services/supabase';

// Errores de Supabase Auth en español y con una salida para el usuario.
function mensajeErrorRegistro(mensaje: string) {
  const texto = mensaje.toLowerCase();
  if (texto.includes('rate limit')) {
    return 'Se alcanzó el límite de correos de confirmación por ahora. Intenta de nuevo en un rato.';
  }
  if (texto.includes('already registered') || texto.includes('already exists')) {
    return 'Ya existe una cuenta con ese correo. Inicia sesión o usa otro correo.';
  }
  if (texto.includes('password')) {
    return `La contraseña no cumple los requisitos: ${mensaje}`;
  }
  if (texto.includes('invalid') && texto.includes('email')) {
    return 'El correo no es válido.';
  }
  return `No se pudo crear la cuenta: ${mensaje}`;
}

export default function RegisterScreen() {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  // Errores de validación en la misma pantalla: Alert.alert no se muestra en la versión web.
  const [error, setError] = useState('');
  const router = useRouter();

  async function handleRegister() {
    if (!nombre.trim() || !email.trim() || !password) {
      setError('Completa tu nombre, correo y contraseña.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Ingresa un correo válido, como ejemplo@dominio.cl');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no son iguales.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      // 1) Signup con Supabase Auth (como tu receta: POST REST + confirm email)
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { nombre: nombre.trim() } },
      });
      if (error) { setError(mensajeErrorRegistro(error.message)); setLoading(false); return; }
      const userId = data.user?.id;
      if (!userId) { setError('No se creó la cuenta. Intenta de nuevo.'); setLoading(false); return; }

      // 2) Confirmar email (como haces para pruebas: UPDATE auth.users + INSERT perfiles)
      // Nota: en este flujo por web el usuario recibirá el correo de confirmación.
      // Para el entorno de prueba local, confirmamos inmediatamente con REST.
      const anonKey = (supabase as any).supabaseKey || '';
      // No usamos REST directo aquí; confiamos en que el usuario confirma por correo.
      // Pero sí creamos el perfil inmediatamente (como tu receta manual) para que pueda
      // entrar directo tras confirmar.

      // 3) Insertar perfil (como tu receta con el usuario prueba)
      const { error: perfilErr } = await supabase.from('perfiles').insert({
        id: userId,
        email: email.trim(),
        nombre: nombre.trim(),
      });
      if (perfilErr && !perfilErr.message?.includes('duplicate')) {
        console.warn('[registro] perfil:', perfilErr.message);
      }

      // 4) Etiquetas de fábrica y cuenta básica (como haces tras un nuevo registro)
      const { error: tagErr } = await supabase.from('etiquetas').insert([
        { user_id: userId, nombre: 'Gasto hormiga', icono: '🐜' },
        { user_id: userId, nombre: 'Gastos básicos', icono: '🏠' },
      ]).select();
      if (tagErr && !tagErr.message?.includes('duplicate') && !tagErr.message?.includes('23505')) {
        console.warn('[registro] etiquetas:', tagErr.message);
      }

      // Si Supabase no exige confirmar el correo, el registro ya deja la sesión abierta.
      if (data.session) {
        router.replace('/(tabs)');
        return;
      }
      Alert.alert(
        '¡Cuenta creada!',
        'Revisa tu correo para confirmar el registro. Después inicia sesión con el mismo correo y contraseña.'
      );
      router.replace({ pathname: '/(auth)/login', params: { creada: '1' } });
    } catch (e: any) {
      setError(`Error inesperado: ${e?.message || String(e)}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.pantalla}>
      <FondoAuth />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <MarcaAuth subtitulo="Crea tu cuenta y ordena tus finanzas personales" />

          <TarjetaAuth>
            <Text style={styles.title}>Crear cuenta</Text>

            <TextInput
              style={styles.input}
              placeholder="Nombre (ej: Benjamin)" placeholderTextColor={C.placeholder}
              value={nombre} onChangeText={setNombre} autoCapitalize="words" />

            <TextInput
              style={styles.input}
              placeholder="Correo electrónico" placeholderTextColor={C.placeholder}
              value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />

            <TextInput
              style={styles.input}
              placeholder="Contraseña (mín. 6)" placeholderTextColor={C.placeholder}
              value={password} onChangeText={setPassword} secureTextEntry={!showPass} />

            <TextInput
              style={styles.input}
              placeholder="Confirmar contraseña" placeholderTextColor={C.placeholder}
              value={confirm} onChangeText={setConfirm} secureTextEntry={!showPass} />

            <TouchableOpacity onPress={() => setShowPass((v) => !v)}>
              <Text style={styles.mostrar}>
                {showPass ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
              </Text>
            </TouchableOpacity>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity onPress={handleRegister} disabled={loading}
              style={[styles.button, loading && { opacity: 0.7 }]}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Crear cuenta</Text>}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={styles.volver}>
              <Text style={styles.volverTexto}>
                ¿Ya tienes cuenta? <Text style={styles.volverEnlace}>Inicia sesión</Text>
              </Text>
            </TouchableOpacity>
          </TarjetaAuth>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0f172a' },
  flex: { flex: 1 },
  contenido: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  title: { color: C.texto, fontSize: 20, fontWeight: '700', marginBottom: 16 },
  input: {
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 10,
    backgroundColor: C.inputFondo, borderColor: C.inputBorde, color: C.texto,
  },
  mostrar: { color: C.acento, fontSize: 12, fontWeight: '600', alignSelf: 'flex-end', marginBottom: 10 },
  error: { color: C.error, fontSize: 13, marginBottom: 12 },
  button: {
    borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: C.primario,
    shadowColor: C.primario, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 10, elevation: 3,
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  volver: { marginTop: 16, alignSelf: 'center' },
  volverTexto: { color: C.secundario, fontSize: 14 },
  volverEnlace: { color: C.acento, fontWeight: '600' },
});
