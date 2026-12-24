import { styles } from '@/src/styles/tab-ia';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import type { User } from '@supabase/supabase-js';
import { Redirect } from 'expo-router';

import { Text, View } from '@/components/Themed';
import { useThemeMode } from '@/components/ThemeMode';
import { supabase } from '@/src/services/supabase';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

type ChatMessage = {
  role: 'user' | 'ia';
  text: string;
};

type ChatResumen = {
  id: number;
  titulo: string;
  actualizado_en: string | null;
};

const SUGERENCIAS = [
  '¿Cuánto gasté este mes y en qué?',
  '¿Cuál es mi categoría con más gastos?',
  '¿Cuánto tengo disponible en mis cuentas?',
  '¿Dónde puedo recortar gastos?',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function errorDetail(value: unknown) {
  if (isRecord(value)) {
    const detail = value.detail;
    if (typeof detail === 'string' && detail.trim()) return detail.trim();
  }
  return '';
}

function formatoFechaCorta(value: string | null) {
  if (!value) return '';
  const fecha = new Date(value);
  if (Number.isNaN(fecha.getTime())) return '';
  let horas = fecha.getHours();
  const ampm = horas < 12 ? 'AM' : 'PM';
  horas = horas % 12 || 12;
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos} ${ampm} ${fecha.getDate()}/${
    fecha.getMonth() + 1
  }/${fecha.getFullYear()}`;
}

export default function AsistenteScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  // Aviso del backend cuando el proveedor propio del usuario falló y se usaron los gratis.
  const [avisoIA, setAvisoIA] = useState('');
  const [chats, setChats] = useState<ChatResumen[]>([]);
  const [chatActivoId, setChatActivoId] = useState<number | null>(null);
  const [menuChats, setMenuChats] = useState(false);
  const { colorScheme } = useThemeMode();
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    let isMounted = true;
    let authEventReceived = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventReceived = true;
      if (isMounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    supabase.auth
      .getUser()
      .then(({ data: { user: currentUser } }) => {
        if (!isMounted || authEventReceived) return;
        setUser(currentUser);
        setLoading(false);
      })
      .catch(() => {
        if (!isMounted || authEventReceived) return;
        setLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, asking]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setProfileName(null);
      return;
    }
    let isMounted = true;
    async function loadProfile() {
      try {
        const { data } = await supabase
          .from('perfiles')
          .select('nombre')
          .eq('id', userId)
          .maybeSingle();
        if (isMounted) {
          setProfileName(
            typeof data?.nombre === 'string' && data.nombre.trim()
              ? data.nombre.trim()
              : null
          );
        }
      } catch {
        // silencioso: el saludo tendrá fallback al correo
      }
    }
    void loadProfile();
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setChats([]);
      return;
    }
    (
      async () => {
        try {
          const { data } = await supabase
            .from('chats')
            .select('id,titulo,actualizado_en')
            .order('actualizado_en', { ascending: false })
            .limit(30);
          setChats((data ?? []) as ChatResumen[]);
        } catch {
          // silencioso: la lista simplemente queda vacía
        }
      }
    )();
  }, [user?.id]);

  function iniciarNuevoChat() {
    setMessages([]);
    setChatActivoId(null);
    setError('');
  }

  function refrescarListaChats() {
    (
      async () => {
        try {
          const { data } = await supabase
            .from('chats')
            .select('id,titulo,actualizado_en')
            .order('actualizado_en', { ascending: false })
            .limit(30);
          setChats((data ?? []) as ChatResumen[]);
        } catch {
          // silencioso
        }
      }
    )();
  }

  function abrirChat(chat: ChatResumen) {
    setMenuChats(false);
    (
      async () => {
        try {
          const { data, error: mensajeError } = await supabase
            .from('chat_mensajes')
            .select('rol,contenido')
            .eq('chat_id', chat.id)
            .order('id', { ascending: true });
          if (mensajeError) throw mensajeError;
          setChatActivoId(chat.id);
          setMessages(
            (data ?? []).map((row: { rol: string; contenido: string }) => ({
              role: row.rol === 'user' ? ('user' as const) : ('ia' as const),
              text: String(row.contenido ?? ''),
            }))
          );
          setError('');
        } catch {
          setError('No se pudo abrir el chat. Intenta de nuevo.');
        }
      }
    )();
  }

  function eliminarChat(id: number) {
    (
      async () => {
        try {
          await supabase.from('chats').delete().eq('id', id);
          setChats((previous) => previous.filter((chat) => chat.id !== id));
          if (chatActivoId === id) {
            setChatActivoId(null);
            setMessages([]);
          }
        } catch {
          setError('No se pudo eliminar el chat. Intenta de nuevo.');
        }
      }
    )();
  }

  async function preguntar(question: string) {
    const value = question.trim();
    if (!value || asking) return;
    setError('');
    setAvisoIA('');
    setDraft('');
    setMessages((previous) => [...previous, { role: 'user', text: value }]);
    setAsking(true);

    try {
      if (!apiBaseUrl) {
        throw new Error(
          'Falta configurar EXPO_PUBLIC_API_URL con la dirección del backend FastAPI.'
        );
      }
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.refreshSession();
      if (sessionError || !session?.access_token) {
        throw new Error('No hay sesión activa. Inicia sesión nuevamente.');
      }

      const response = await fetch(`${apiBaseUrl}/ia/consultar`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pregunta: value, chat_id: chatActivoId }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          errorDetail(payload) ||
            `El servidor respondió con el estado ${response.status}.`
        );
      }
      const respuesta = isRecord(payload) ? payload.respuesta : null;
      if (typeof respuesta !== 'string' || !respuesta.trim()) {
        throw new Error('El asistente no entregó una respuesta válida.');
      }
      setMessages((previous) => [
        ...previous,
        { role: 'ia', text: respuesta.trim() },
      ]);
      if (isRecord(payload) && typeof payload.aviso_ia === 'string') {
        setAvisoIA(payload.aviso_ia);
      }
      const respondedChatId =
        isRecord(payload) && typeof payload.chat_id === 'number'
          ? payload.chat_id
          : null;
      if (respondedChatId !== null && respondedChatId !== chatActivoId) {
        setChatActivoId(respondedChatId);
        refrescarListaChats();
      }
    } catch (askError: unknown) {
      setError(
        askError instanceof Error
          ? askError.message
          : 'No se pudo consultar al asistente.'
      );
    } finally {
      setAsking(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  const metadataNombre = [
    user.user_metadata?.nombre,
    user.user_metadata?.full_name,
    user.user_metadata?.name,
  ].find(
    (value): value is string =>
      typeof value === 'string' && value.trim().length > 0
  );
  const displayName =
    profileName ?? metadataNombre ?? user.email?.split('@')[0] ?? 'usuario';

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.heading}>Asistente IA</Text>
        <Text style={styles.subtitle} lightColor="#6b7280" darkColor="#9ca3af">
          Pregúntame sobre tus finanzas. Conozco tus cuentas y transacciones.
        </Text>

        <View
          style={styles.accionesRow}
          lightColor="transparent"
          darkColor="transparent"
        >
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setMenuChats(true)}
            style={styles.accionBoton}
          >
            <Text style={styles.accionTexto}>☰ Historial</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={iniciarNuevoChat}
            style={[styles.accionBoton, styles.accionBotonNuevo]}
          >
            <Text style={styles.accionTexto}>＋ Nuevo chat</Text>
          </TouchableOpacity>
        </View>

        {messages.length === 0 && !asking ? (
          <View style={styles.welcomeCard} lightColor="#ffffff" darkColor="#1f2937">
            <Text style={styles.welcomeTitle}>👋 Hola {displayName}</Text>
            <Text style={styles.welcomeText} lightColor="#6b7280" darkColor="#9ca3af">
              Toca una sugerencia para empezar o escribe tu pregunta abajo.
            </Text>
          </View>
        ) : null}

        {messages.map((message, index) => (
          <View
            key={`mensaje-${index}`}
            style={
              message.role === 'user'
                ? styles.userRow
                : styles.iaRow
            }
            lightColor="transparent"
            darkColor="transparent"
          >
            <View
              style={
                message.role === 'user'
                  ? styles.userBubble
                  : styles.iaBubble
              }
              lightColor="#ffffff"
              darkColor="#1f2937"
            >
              <Text
                style={message.role === 'user' ? styles.userText : styles.iaText}
              >
                {message.text}
              </Text>
            </View>
          </View>
        ))}

        {asking ? (
          <View style={styles.iaRow} lightColor="transparent" darkColor="transparent">
            <View style={styles.iaBubble} lightColor="#ffffff" darkColor="#1f2937">
              <View
                style={styles.thinking}
                lightColor="transparent"
                darkColor="transparent"
              >
                <ActivityIndicator size="small" color="#4f46e5" />
                <Text
                  style={styles.thinkingText}
                  lightColor="#6b7280"
                  darkColor="#9ca3af"
                >
                  Analizando tus datos...
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {error ? (
          <Text style={styles.error} lightColor="#b91c1c" darkColor="#fca5a5">
            {error}
          </Text>
        ) : null}

        {avisoIA ? (
          <Text style={styles.error} lightColor="#92400e" darkColor="#fcd34d">
            ⚠️ {avisoIA}
          </Text>
        ) : null}

        {messages.length === 0 && !asking ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            style={styles.chipsScroll}
          >
            {SUGERENCIAS.map((sugerencia) => (
              <TouchableOpacity
                key={sugerencia}
                accessibilityRole="button"
                onPress={() => void preguntar(sugerencia)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      colorScheme === 'dark' ? '#312e81' : '#e0e7ff',
                  },
                ]}
              >
                <Text
                  style={styles.chipText}
                  lightColor="#4338ca"
                  darkColor="#c7d2fe"
                >
                  {sugerencia}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}
      </ScrollView>

      <View
        style={styles.inputRow}
        lightColor={colorScheme === 'dark' ? '#111827' : '#ffffff'}
        darkColor="#111827"
      >
        <TextInput
          style={[
            styles.input,
            {
              borderColor: colorScheme === 'dark' ? '#4b5563' : '#d1d5db',
              backgroundColor:
                colorScheme === 'dark' ? '#1f2937' : '#ffffff',
              color: colorScheme === 'dark' ? '#f9fafb' : '#111827',
            },
          ]}
          value={draft}
          onChangeText={setDraft}
          placeholder="Escribe tu pregunta..."
          placeholderTextColor={colorScheme === 'dark' ? '#9ca3af' : '#6b7280'}
          maxLength={500}
          onSubmitEditing={() => void preguntar(draft)}
          returnKeyType="send"
        />
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void preguntar(draft)}
          disabled={asking || !draft.trim()}
          style={[styles.sendButton, (!draft.trim() || asking) && styles.sendDisabled]}
        >
          <Text style={styles.sendText}>➤</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={menuChats}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuChats(false)}
      >
        <TouchableOpacity
          style={styles.menuBackdrop}
          activeOpacity={1}
          onPress={() => setMenuChats(false)}
        >
          <TouchableOpacity activeOpacity={1}>
            <View
              style={[
                styles.menuCard,
                {
                  backgroundColor:
                    colorScheme === 'dark' ? '#111827' : '#ffffff',
                },
              ]}
            >
              <Text
                style={[
                  styles.menuTitulo,
                  { color: colorScheme === 'dark' ? '#f9fafb' : '#111827' },
                ]}
              >
                Historial de chats
              </Text>
              <ScrollView style={styles.menuLista}>
                {chats.length === 0 ? (
                  <Text
                    style={[
                      styles.menuVacio,
                      {
                        color:
                          colorScheme === 'dark' ? '#9ca3af' : '#6b7280',
                      },
                    ]}
                  >
                    Aún no tienes chats guardados. Escribe tu primera
                    pregunta para empezar.
                  </Text>
                ) : (
                  chats.map((chat) => (
                    <View
                      key={chat.id}
                      style={[
                        styles.chatItemRow,
                        {
                          borderBottomColor:
                            colorScheme === 'dark'
                              ? 'rgba(148,163,184,0.25)'
                              : '#e5e7eb',
                        },
                      ]}
                    >
                      <TouchableOpacity
                        accessibilityRole="button"
                        style={styles.chatItemPrincipal}
                        onPress={() => abrirChat(chat)}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.chatTitulo,
                            {
                              color:
                                colorScheme === 'dark'
                                  ? '#f9fafb'
                                  : '#111827',
                            },
                          ]}
                        >
                          {chat.titulo || 'Nuevo chat'}
                        </Text>
                        <Text
                          style={[
                            styles.chatFecha,
                            {
                              color:
                                colorScheme === 'dark'
                                  ? '#9ca3af'
                                  : '#6b7280',
                            },
                          ]}
                        >
                          {formatoFechaCorta(chat.actualizado_en)}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => eliminarChat(chat.id)}
                        style={styles.chatEliminar}
                      >
                        <Text style={styles.chatEliminarTexto}>🗑</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setMenuChats(false)}
                style={styles.menuCerrar}
              >
                <Text style={styles.menuCerrarTexto}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  );
}

