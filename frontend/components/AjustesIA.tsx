import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { supabase } from '@/src/services/supabase';

// Ajustes de IA del usuario: modelos gratis de la app o su propio proveedor con API key.
// La key solo viaja al backend (que la cifra); nunca se lee de vuelta, solo "••••1234".

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

type Proveedor = { id: string; nombre: string; modelo_sugerido: string };

type Ajustes = {
  modo: 'gratis' | 'propio';
  proveedor: string | null;
  modelo: string | null;
  base_url: string | null;
  api_key_ultimos4: string | null;
  cifrado_disponible: boolean;
  proveedores: Proveedor[];
};

function esAjustes(valor: unknown): valor is Ajustes {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'modo' in valor &&
    Array.isArray((valor as { proveedores?: unknown }).proveedores)
  );
}

function detalleError(valor: unknown) {
  const detalle = (valor as { detail?: unknown } | null)?.detail;
  return typeof detalle === 'string' && detalle.trim() ? detalle.trim() : '';
}

async function llamarApi(ruta: string, metodo: 'GET' | 'PUT' | 'DELETE', cuerpo?: unknown) {
  if (!apiBaseUrl) {
    throw new Error('Falta configurar EXPO_PUBLIC_API_URL con la dirección del backend.');
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('No hay sesión activa.');
  const respuesta = await fetch(`${apiBaseUrl}${ruta}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    throw new Error(detalleError(datos) || `El servidor respondió con el estado ${respuesta.status}.`);
  }
  if (!esAjustes(datos)) throw new Error('El servidor devolvió una respuesta inesperada.');
  return datos;
}

export default function AjustesIA({ colorScheme }: { colorScheme: 'light' | 'dark' }) {
  const oscuro = colorScheme === 'dark';
  const c = {
    tarjeta: oscuro ? '#1f2937' : '#ffffff',
    texto: oscuro ? '#f9fafb' : '#111827',
    secundario: oscuro ? '#9ca3af' : '#6b7280',
    borde: oscuro ? '#4b5563' : '#d1d5db',
    fondoInput: oscuro ? '#111827' : '#ffffff',
    chip: oscuro ? '#1e293b' : '#e0e7ff',
    chipTexto: oscuro ? '#e2e8f0' : '#4338ca',
    error: oscuro ? '#fca5a5' : '#b91c1c',
    exito: oscuro ? '#34d399' : '#15803d',
    peligro: oscuro ? '#f87171' : '#b91c1c',
  };

  const [ajustes, setAjustes] = useState<Ajustes | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  // Formulario del modo propio
  const [modoVista, setModoVista] = useState<'gratis' | 'propio'>('gratis');
  const [proveedor, setProveedor] = useState('gemini');
  const [modelo, setModelo] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');

  function aplicar(datos: Ajustes) {
    setAjustes(datos);
    setModoVista(datos.modo);
    if (datos.proveedor) setProveedor(datos.proveedor);
    setModelo(
      datos.modelo ??
        datos.proveedores.find((p) => p.id === (datos.proveedor ?? 'gemini'))?.modelo_sugerido ??
        ''
    );
    setBaseUrl(datos.base_url ?? '');
    setApiKey('');
  }

  useEffect(() => {
    let activo = true;
    llamarApi('/ia/ajustes', 'GET')
      .then((datos) => {
        if (activo) aplicar(datos);
      })
      .catch((e: unknown) => {
        if (activo) setError(e instanceof Error ? e.message : 'No se pudieron cargar los ajustes de IA.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  async function ejecutar(accion: () => Promise<Ajustes>, exito: string) {
    setGuardando(true);
    setError('');
    setMensaje('');
    try {
      aplicar(await accion());
      setMensaje(exito);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudieron guardar los ajustes.');
    } finally {
      setGuardando(false);
    }
  }

  function elegirGratis() {
    setModoVista('gratis');
    if (ajustes?.modo === 'propio') {
      void ejecutar(
        () => llamarApi('/ia/ajustes', 'PUT', { modo: 'gratis' }),
        'Listo: ahora se usan los modelos gratis de la app.'
      );
    }
  }

  function elegirProveedor(id: string) {
    setProveedor(id);
    setError('');
    const sugerido = ajustes?.proveedores.find((p) => p.id === id)?.modelo_sugerido ?? '';
    setModelo(id === ajustes?.proveedor && ajustes?.modelo ? ajustes.modelo : sugerido);
  }

  function probarYGuardar() {
    void ejecutar(
      () =>
        llamarApi('/ia/ajustes', 'PUT', {
          modo: 'propio',
          proveedor,
          modelo: modelo.trim(),
          base_url: proveedor === 'compatible' ? baseUrl.trim() : null,
          api_key: apiKey.trim() || null,
        }),
      'Listo: tu proveedor respondió bien y quedó guardado.'
    );
  }

  function quitarKey() {
    void ejecutar(
      () => llamarApi('/ia/ajustes/key', 'DELETE'),
      'Tu API key fue eliminada. Se usan los modelos gratis.'
    );
  }

  const inputStyle = [
    styles.input,
    { borderColor: c.borde, backgroundColor: c.fondoInput, color: c.texto },
  ];
  const keyGuardadaMismoProveedor =
    !!ajustes?.api_key_ultimos4 && ajustes.proveedor === proveedor;
  const nombreProveedor = (id: string | null) =>
    ajustes?.proveedores.find((p) => p.id === id)?.nombre ?? id ?? '';

  return (
    <View>
      <View style={styles.cabecera}>
        <Text style={[styles.titulo, { color: c.texto }]}>Inteligencia artificial</Text>
      </View>
      <Text style={[styles.intro, { color: c.secundario }]}>
        Elige qué IA lee tus boletas y responde en el asistente.
      </Text>

      <View style={[styles.tarjeta, { backgroundColor: c.tarjeta }]}>
        {cargando ? (
          <ActivityIndicator color="#4f46e5" />
        ) : !ajustes ? (
          <Text style={[styles.textoChico, { color: c.error }]}>{error}</Text>
        ) : (
          <>
            <Text style={[styles.textoChico, { color: c.secundario }]}>
              Usando ahora:{' '}
              <Text style={{ color: c.texto, fontWeight: '600' }}>
                {ajustes.modo === 'propio'
                  ? `${nombreProveedor(ajustes.proveedor)} · ${ajustes.modelo ?? ''}`
                  : 'Modelos gratis de la app'}
              </Text>
            </Text>

            <View style={styles.fila}>
              {(
                [
                  { valor: 'gratis', texto: 'Modelos gratis de la app' },
                  { valor: 'propio', texto: 'Mi propio proveedor' },
                ] as const
              ).map((opcion) => {
                const activo = modoVista === opcion.valor;
                const deshabilitado =
                  guardando || (opcion.valor === 'propio' && !ajustes.cifrado_disponible);
                return (
                  <TouchableOpacity
                    key={opcion.valor}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo, disabled: deshabilitado }}
                    disabled={deshabilitado}
                    onPress={() =>
                      opcion.valor === 'gratis' ? elegirGratis() : setModoVista('propio')
                    }
                    style={[
                      styles.modo,
                      { backgroundColor: activo ? '#4f46e5' : c.chip },
                      deshabilitado && !activo && styles.deshabilitado,
                    ]}
                  >
                    <Text style={[styles.modoTexto, { color: activo ? '#ffffff' : c.chipTexto }]}>
                      {opcion.texto}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {!ajustes.cifrado_disponible ? (
              <Text style={[styles.textoChico, { color: c.secundario }]}>
                El servidor no tiene configurado el cifrado (IA_KEYS_SECRET), así que por ahora
                no se pueden guardar API keys.
              </Text>
            ) : null}

            {modoVista === 'gratis' ? (
              <Text style={[styles.textoChico, { color: c.secundario }]}>
                La app usa Gemini, Groq y OpenRouter sin costo. Si uno está saturado, prueba con
                el siguiente.
                {ajustes.api_key_ultimos4 && ajustes.proveedor
                  ? ` Tienes guardada una key de ${nombreProveedor(ajustes.proveedor)} (••••${ajustes.api_key_ultimos4}); puedes volver a activarla con "Mi propio proveedor".`
                  : ''}
              </Text>
            ) : (
              <>
                <Text style={[styles.etiqueta, { color: c.secundario }]}>Proveedor</Text>
                <View style={styles.chips}>
                  {ajustes.proveedores.map((p) => {
                    const activo = proveedor === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        accessibilityRole="button"
                        onPress={() => elegirProveedor(p.id)}
                        disabled={guardando}
                        style={[styles.chip, { backgroundColor: activo ? '#4f46e5' : c.chip }]}
                      >
                        <Text style={[styles.chipTexto, { color: activo ? '#ffffff' : c.chipTexto }]}>
                          {p.id === 'compatible' ? 'Otro (compatible con OpenAI)' : p.nombre}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {proveedor === 'compatible' ? (
                  <>
                    <Text style={[styles.etiqueta, { color: c.secundario }]}>URL base</Text>
                    <TextInput
                      style={inputStyle}
                      value={baseUrl}
                      onChangeText={setBaseUrl}
                      placeholder="https://api.deepseek.com/v1"
                      placeholderTextColor={c.secundario}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                    />
                  </>
                ) : null}

                <Text style={[styles.etiqueta, { color: c.secundario }]}>Modelo</Text>
                <TextInput
                  style={inputStyle}
                  value={modelo}
                  onChangeText={setModelo}
                  placeholder={
                    ajustes.proveedores.find((p) => p.id === proveedor)?.modelo_sugerido ||
                    'Nombre del modelo'
                  }
                  placeholderTextColor={c.secundario}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={[styles.etiqueta, { color: c.secundario }]}>API key</Text>
                <TextInput
                  style={inputStyle}
                  value={apiKey}
                  onChangeText={setApiKey}
                  placeholder={
                    keyGuardadaMismoProveedor
                      ? `••••${ajustes.api_key_ultimos4} guardada (déjalo vacío para mantenerla)`
                      : 'Pega tu API key'
                  }
                  placeholderTextColor={c.secundario}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={[styles.textoChico, { color: c.secundario }]}>
                  Se guarda cifrada en el servidor y nunca se vuelve a mostrar. Si falla (sin
                  saldo, límite o key inválida) se usan los modelos gratis y te avisamos. Para
                  leer boletas el modelo debe aceptar imágenes.
                </Text>

                <View style={styles.acciones}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={probarYGuardar}
                    disabled={guardando || !modelo.trim()}
                    style={[styles.boton, (guardando || !modelo.trim()) && styles.deshabilitado]}
                  >
                    {guardando ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.botonTexto}>Probar y guardar</Text>
                    )}
                  </TouchableOpacity>
                  {ajustes.api_key_ultimos4 ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={quitarKey}
                      disabled={guardando}
                      style={styles.botonSecundario}
                    >
                      <Text style={[styles.botonSecundarioTexto, { color: c.peligro }]}>
                        Quitar mi key
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </>
            )}

            {error ? <Text style={[styles.textoChico, { color: c.error }]}>{error}</Text> : null}
            {mensaje ? (
              <Text style={[styles.textoChico, { color: c.exito }]}>{mensaje}</Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cabecera: {
    marginTop: 24,
    marginBottom: 4,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '600',
  },
  intro: {
    fontSize: 13,
    marginBottom: 12,
  },
  tarjeta: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    gap: 10,
  },
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modo: {
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modoTexto: {
    fontSize: 14,
    fontWeight: '600',
  },
  deshabilitado: {
    opacity: 0.5,
  },
  etiqueta: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: -4,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  textoChico: {
    fontSize: 12,
    lineHeight: 17,
  },
  acciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  boton: {
    backgroundColor: '#4f46e5',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    minWidth: 150,
    alignItems: 'center',
  },
  botonTexto: {
    color: '#ffffff',
    fontWeight: '600',
  },
  botonSecundario: {
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  botonSecundarioTexto: {
    fontWeight: '600',
  },
});
