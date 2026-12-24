import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  TextInput,
  TouchableOpacity,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import SelectorFecha from '@/components/SelectorFecha';
import { Text, View } from '@/components/Themed';
import { styles as quickFormStyles } from '@/src/styles/registro-rapido-ingresos-gastos';
import { styles } from '@/src/styles/tab-ingresos-gastos';
import { formatChileanPesos } from '@/src/utils/currency';
import { formatearMontoEnEntrada } from '@/src/utils/moneda-formato';
import { textoEtiqueta } from '@/src/utils/etiqueta';
import {
  chipTexto,
  sumaItems,
  type CategoriaOpt,
  type CuentaOpt,
  type EtiquetaOpt,
  type QuickItem,
  type SubcatOpt,
} from '@/src/utils/ingresos-gastos';

type StateSetter<T> = (value: T | ((previous: T) => T)) => void;

type Props = {
  colorScheme: string | null | undefined;
  cuentaOptions: CuentaOpt[];
  categoriasRegistro: CategoriaOpt[];
  categoriasArticulo: CategoriaOpt[];
  etiquetaOptions: EtiquetaOpt[];
  qTipo: 'gasto' | 'ingreso' | 'transferencia';
  setQTipo: StateSetter<'gasto' | 'ingreso' | 'transferencia'>;
  qNombre: string;
  setQNombre: StateSetter<string>;
  qMonto: string;
  setQMonto: StateSetter<string>;
  qFecha: string;
  setQFecha: StateSetter<string>;
  qCuentaId: number | null;
  setCuentaId: StateSetter<number | null>;
  qCuentaDestinoId: number | null;
  setCuentaDestinoId: StateSetter<number | null>;
  qMetaOrigenAhorroId: number | null;
  setQMetaOrigenAhorroId: StateSetter<number | null>;
  qMetaDestinoAhorroId: number | null;
  setQMetaDestinoAhorroId: StateSetter<number | null>;
  qCategoriaId: number | null;
  setQCategoriaId: StateSetter<number | null>;
  qTagIds: number[];
  setQTagIds: StateSetter<number[]>;
  qItems: QuickItem[];
  qCreandoEtiqueta: number | null;
  qSaving: boolean;
  inputColors: Pick<TextStyle, 'borderColor' | 'backgroundColor' | 'color'>;
  inputStyle: StyleProp<TextStyle>;
  inputBoxStyle: StyleProp<ViewStyle>;
  chipInactivo: StyleProp<ViewStyle>;
  chipTextoInactivo: StyleProp<TextStyle>;
  selectorMetaAhorro: (
    titulo: string,
    cuentaId: number | null,
    metaSeleccionadaId: number | null,
    seleccionarMeta: StateSetter<number | null>
  ) => ReactNode;
  toggleTag: (lista: number[], id: number) => number[];
  agregarItem: () => void;
  actualizarItem: (index: number, patch: Partial<QuickItem>) => void;
  quitarItem: (index: number) => void;
  subcatsDeItem: (categoriaId: number | null) => SubcatOpt[];
  crearEtiquetaItem: (index: number) => Promise<void>;
  enviarRapido: () => Promise<void>;
};

export default function RegistroRapidoIngresosGastos(props: Props) {
  const {
    colorScheme,
    cuentaOptions,
    categoriasRegistro,
    categoriasArticulo,
    etiquetaOptions,
    qTipo,
    setQTipo,
    qNombre,
    setQNombre,
    qMonto,
    setQMonto,
    qFecha,
    setQFecha,
    qCuentaId,
    setCuentaId,
    qCuentaDestinoId,
    setCuentaDestinoId,
    qMetaOrigenAhorroId,
    setQMetaOrigenAhorroId,
    qMetaDestinoAhorroId,
    setQMetaDestinoAhorroId,
    qCategoriaId,
    setQCategoriaId,
    qTagIds,
    setQTagIds,
    qItems,
    qCreandoEtiqueta,
    qSaving,
    inputColors,
    inputStyle,
    inputBoxStyle,
    chipInactivo,
    chipTextoInactivo,
    selectorMetaAhorro,
    toggleTag,
    agregarItem,
    actualizarItem,
    quitarItem,
    subcatsDeItem,
    crearEtiquetaItem,
    enviarRapido,
  } = props;

  return (
    <>
      <Text style={styles.sectionTitle}>Registro rápido</Text>
      <View style={styles.card} lightColor="#ffffff" darkColor="#1f2937">
        <View
          style={styles.chipRow}
          lightColor="transparent"
          darkColor="transparent"
        >
          {(['gasto', 'ingreso', 'transferencia'] as const).map((tipoOpcion) => (
            <TouchableOpacity
              key={tipoOpcion}
              accessibilityRole="button"
              onPress={() => {
                if (qTipo !== tipoOpcion) setQCategoriaId(null);
                if (tipoOpcion !== 'transferencia') {
                  setQMetaOrigenAhorroId(null);
                  setQMetaDestinoAhorroId(null);
                }
                setQTipo(tipoOpcion);
                if (tipoOpcion === 'transferencia') {
                  // Preselección cómoda: una cuenta distinta a la de origen
                  setCuentaDestinoId(
                    (previa) =>
                      previa ??
                      cuentaOptions.find((cuenta) => cuenta.id !== qCuentaId)?.id ??
                      null
                  );
                }
              }}
              style={[chipInactivo, qTipo === tipoOpcion && styles.chipActivo]}
            >
              <Text
                style={[
                  chipTextoInactivo,
                  qTipo === tipoOpcion ? styles.chipTextActivo : null,
                ]}
              >
                {tipoOpcion === 'gasto'
                  ? '⬇️ Gasto'
                  : tipoOpcion === 'ingreso'
                    ? '⬆️ Ingreso'
                    : '🔁 Transferencia'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {qTipo !== 'transferencia' ? (
          <TextInput
            style={inputStyle}
            value={qNombre}
            onChangeText={setQNombre}
            placeholder="Descripción (ej: Farmacia, Sueldo freelance)"
            placeholderTextColor={colorScheme === 'dark' ? '#9ca3af' : '#6b7280'}
            autoCapitalize="sentences"
          />
        ) : null}
        {qTipo !== 'gasto' ? (
          <TextInput
            style={inputStyle}
            value={qMonto}
            onChangeText={(texto) => {
              const formateado = formatearMontoEnEntrada(texto);
              setQMonto(formateado);
            }}
            placeholder="Monto (ej: 12.990)"
            placeholderTextColor={colorScheme === 'dark' ? '#9ca3af' : '#6b7280'}
            keyboardType={Platform.OS === 'web' ? 'default' : 'numeric'}
          />
        ) : null}

        <SelectorFecha
          valor={qFecha}
          alCambiar={setQFecha}
          contenedorEstilo={inputBoxStyle}
          textoEstilo={[
            styles.fechaText,
            { color: colorScheme === 'dark' ? '#f9fafb' : '#111827' },
          ]}
          accesibilidadLabel="Fecha del registro rápido"
          bloquearFuturo
        />

        {qTipo === 'transferencia' ? (
          <>
            <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
              Cuenta origen (sale el dinero)
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              style={styles.chipScroll}
            >
              {cuentaOptions.filter((cuenta) => (qTipo as string) === 'transferencia' || cuenta.tipo !== 'ahorro').map((cuenta) => (
                <TouchableOpacity
                  key={cuenta.id}
                  accessibilityRole="button"
                  onPress={() => {
                    if (qCuentaId !== cuenta.id) {
                      setQMetaOrigenAhorroId(null);
                    }
                    setCuentaId(cuenta.id);
                  }}
                  style={[chipInactivo, qCuentaId === cuenta.id && styles.chipActivo]}
                >
                  <Text
                    style={[
                      chipTextoInactivo,
                      qCuentaId === cuenta.id ? styles.chipTextActivo : null,
                    ]}
                  >
                    {chipTexto(cuenta)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {selectorMetaAhorro(
              'Asociar retiro a una meta (opcional)',
              qCuentaId,
              qMetaOrigenAhorroId,
              setQMetaOrigenAhorroId
            )}
            <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
              Cuenta destino (llega el dinero)
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              style={styles.chipScroll}
            >
              {cuentaOptions.filter((cuenta) => (qTipo as string) === 'transferencia' || cuenta.tipo !== 'ahorro').map((cuenta) => (
                <TouchableOpacity
                  key={cuenta.id}
                  accessibilityRole="button"
                  onPress={() => {
                    if (qCuentaDestinoId !== cuenta.id) {
                      setQMetaDestinoAhorroId(null);
                    }
                    setCuentaDestinoId(cuenta.id);
                  }}
                  style={[
                    chipInactivo,
                    qCuentaDestinoId === cuenta.id && styles.chipActivo,
                  ]}
                >
                  <Text
                    style={[
                      chipTextoInactivo,
                      qCuentaDestinoId === cuenta.id ? styles.chipTextActivo : null,
                    ]}
                  >
                    {chipTexto(cuenta)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {selectorMetaAhorro(
              'Asociar aporte a una meta (opcional)',
              qCuentaDestinoId,
              qMetaDestinoAhorroId,
              setQMetaDestinoAhorroId
            )}
          </>
        ) : (
          <>
            <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
              Cuenta
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              style={styles.chipScroll}
            >
              {cuentaOptions.filter((cuenta) => (qTipo as string) === 'transferencia' || cuenta.tipo !== 'ahorro').map((cuenta) => (
                <TouchableOpacity
                  key={cuenta.id}
                  accessibilityRole="button"
                  onPress={() => setCuentaId(cuenta.id)}
                  style={[chipInactivo, qCuentaId === cuenta.id && styles.chipActivo]}
                >
                  <Text
                    style={[
                      chipTextoInactivo,
                      qCuentaId === cuenta.id ? styles.chipTextActivo : null,
                    ]}
                  >
                    {chipTexto(cuenta)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {qTipo !== 'transferencia' ? (
          <>
        <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
          Categoría
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}
        >
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setQCategoriaId(null)}
            style={[chipInactivo, qCategoriaId === null && styles.chipActivo]}
          >
            <Text
              style={[
                chipTextoInactivo,
                qCategoriaId === null ? styles.chipTextActivo : null,
              ]}
            >
              Sin categoría
            </Text>
          </TouchableOpacity>
          {categoriasRegistro.map((categoria) => (
            <TouchableOpacity
              key={categoria.id}
              accessibilityRole="button"
              onPress={() => setQCategoriaId(categoria.id)}
              style={[chipInactivo, qCategoriaId === categoria.id && styles.chipActivo]}
            >
              <Text
                style={[
                  chipTextoInactivo,
                  qCategoriaId === categoria.id ? styles.chipTextActivo : null,
                ]}
              >
                {categoria.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {etiquetaOptions.length > 0 ? (
          <>
            <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
              Etiquetas
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
              style={styles.chipScroll}
            >
              {etiquetaOptions.map((etiqueta) => (
                <TouchableOpacity
                  key={etiqueta.id}
                  accessibilityRole="button"
                  onPress={() => setQTagIds((previo) => toggleTag(previo, etiqueta.id))}
                  style={[
                    chipInactivo,
                    qTagIds.includes(etiqueta.id) && styles.chipActivo,
                  ]}
                >
                  <Text
                    style={[
                      chipTextoInactivo,
                      qTagIds.includes(etiqueta.id)
                        ? styles.chipTextActivo
                        : null,
                    ]}
                  >
                    {textoEtiqueta(etiqueta)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        ) : null}

        {qTipo === 'gasto' ? (
          <>
            <View
              style={quickFormStyles.itemsHeader}
              lightColor="transparent"
              darkColor="transparent"
            >
              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Artículos del gasto
              </Text>
              <TouchableOpacity accessibilityRole="button" onPress={agregarItem}>
                <Text style={styles.agregarText}>＋ Agregar artículo</Text>
              </TouchableOpacity>
            </View>
            {qItems.length === 0 ? (
              <Text
                style={styles.itemAyuda}
                lightColor="#6b7280"
                darkColor="#9ca3af"
              >
                Agrega al menos un artículo; el total se calcula sumando los
                precios.
              </Text>
            ) : null}
            {qItems.map((item, index) => {
              const subcats = subcatsDeItem(item.categoriaId);
              return (
                <View
                  key={`qitem-${index}`}
                  style={quickFormStyles.itemCard}
                  lightColor="#f9fafb"
                  darkColor="#111827"
                >
                  <View
                    style={quickFormStyles.itemHeader}
                    lightColor="transparent"
                    darkColor="transparent"
                  >
                    <Text style={quickFormStyles.itemHeading}>Artículo {index + 1}</Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={qCreandoEtiqueta !== null}
                      onPress={() => quitarItem(index)}
                    >
                      <Text style={quickFormStyles.removeText}>Quitar</Text>
                    </TouchableOpacity>
                  </View>
                  <TextInput
                    accessibilityLabel={`Nombre del artículo ${index + 1}`}
                    value={item.producto}
                    onChangeText={(producto) =>
                      actualizarItem(index, { producto })
                    }
                    placeholder="Nombre del artículo"
                    placeholderTextColor={
                      colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                    }
                    style={inputStyle}
                  />
                  <TextInput
                    accessibilityLabel={`Precio del artículo ${index + 1}`}
                    value={item.precio}
                    onChangeText={(precio) =>
                      actualizarItem(index, {
                        precio: formatearMontoEnEntrada(precio),
                      })
                    }
                    placeholder="Precio (ej: 1.990)"
                    placeholderTextColor={
                      colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                    }
                    keyboardType={Platform.OS === 'web' ? 'default' : 'numeric'}
                    style={inputStyle}
                  />
                  <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                    Categoría del artículo
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                    style={styles.chipScroll}
                  >
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() =>
                        actualizarItem(index, {
                          categoriaId: null,
                          subcategoriaId: null,
                        })
                      }
                      style={[
                        chipInactivo,
                        item.categoriaId === null && styles.chipActivo,
                      ]}
                    >
                      <Text
                        style={[
                          chipTextoInactivo,
                          item.categoriaId === null
                            ? styles.chipTextActivo
                            : null,
                        ]}
                      >
                        Sin categoría
                      </Text>
                    </TouchableOpacity>
                    {categoriasArticulo.map((categoria) => (
                      <TouchableOpacity
                        key={categoria.id}
                        accessibilityRole="button"
                        onPress={() =>
                          actualizarItem(index, {
                            categoriaId: categoria.id,
                            subcategoriaId: null,
                          })
                        }
                        style={[
                          chipInactivo,
                          item.categoriaId === categoria.id && styles.chipActivo,
                        ]}
                      >
                        <Text
                          style={[
                            chipTextoInactivo,
                            item.categoriaId === categoria.id
                              ? styles.chipTextActivo
                              : null,
                          ]}
                        >
                          {categoria.nombre}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  {subcats.length > 0 ? (
                    <>
                      <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                        Subcategoría
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.chipRow}
                        style={styles.chipScroll}
                      >
                        <TouchableOpacity
                          accessibilityRole="button"
                          onPress={() =>
                            actualizarItem(index, { subcategoriaId: null })
                          }
                          style={[
                            chipInactivo,
                            item.subcategoriaId === null && styles.chipActivo,
                          ]}
                        >
                          <Text
                            style={[
                              chipTextoInactivo,
                              item.subcategoriaId === null
                                ? styles.chipTextActivo
                                : null,
                            ]}
                          >
                            Ninguna
                          </Text>
                        </TouchableOpacity>
                        {subcats.map((sub) => (
                          <TouchableOpacity
                            key={sub.id}
                            accessibilityRole="button"
                            onPress={() =>
                              actualizarItem(index, { subcategoriaId: sub.id })
                            }
                            style={[
                              chipInactivo,
                              item.subcategoriaId === sub.id &&
                                styles.chipActivo,
                            ]}
                          >
                            <Text
                              style={[
                                chipTextoInactivo,
                                item.subcategoriaId === sub.id
                                  ? styles.chipTextActivo
                                  : null,
                              ]}
                            >
                              {sub.nombre}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </>
                  ) : null}
                  <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                    Etiquetas del artículo
                  </Text>
                  {etiquetaOptions.length > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                      style={styles.chipScroll}
                    >
                      {etiquetaOptions.map((etiqueta) => (
                        <TouchableOpacity
                          key={etiqueta.id}
                          accessibilityRole="button"
                          onPress={() =>
                            actualizarItem(index, {
                              etiquetaIds: item.etiquetaIds.includes(etiqueta.id)
                                ? item.etiquetaIds.filter(
                                    (id) => id !== etiqueta.id
                                  )
                                : [...item.etiquetaIds, etiqueta.id],
                            })
                          }
                          style={[
                            chipInactivo,
                            item.etiquetaIds.includes(etiqueta.id) &&
                              styles.chipActivo,
                          ]}
                        >
                          <Text
                            style={[
                              chipTextoInactivo,
                              item.etiquetaIds.includes(etiqueta.id)
                                ? styles.chipTextActivo
                                : null,
                            ]}
                          >
                            {textoEtiqueta(etiqueta)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  ) : (
                    <Text
                      style={styles.itemAyuda}
                      lightColor="#6b7280"
                      darkColor="#9ca3af"
                    >
                      Aún no tienes etiquetas. Puedes crear una aquí.
                    </Text>
                  )}
                  <TextInput
                    accessibilityLabel={`Nueva etiqueta del artículo ${index + 1}`}
                    value={item.nuevaEtiqueta}
                    onChangeText={(nuevaEtiqueta) =>
                      actualizarItem(index, { nuevaEtiqueta })
                    }
                    editable={qCreandoEtiqueta === null}
                    placeholder="Nueva etiqueta del artículo"
                    placeholderTextColor={
                      colorScheme === 'dark' ? '#9ca3af' : '#6b7280'
                    }
                    style={inputStyle}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => void crearEtiquetaItem(index)}
                    disabled={
                      qCreandoEtiqueta !== null ||
                      !item.nuevaEtiqueta.trim()
                    }
                    style={[
                      styles.miniBoton,
                      (qCreandoEtiqueta !== null ||
                        !item.nuevaEtiqueta.trim()) &&
                        styles.miniBotonDisabled,
                    ]}
                  >
                    {qCreandoEtiqueta === index ? (
                      <ActivityIndicator size="small" color="#4338ca" />
                    ) : (
                      <Text style={styles.miniBotonText}>
                        Crear y asignar etiqueta
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })}
            <View
              style={[
                quickFormStyles.totalGastoBox,
                {
                  borderColor: inputColors.borderColor,
                  backgroundColor: inputColors.backgroundColor,
                },
              ]}
              lightColor="transparent"
              darkColor="transparent"
            >
              <Text style={styles.labelMini} lightColor="#6b7280" darkColor="#9ca3af">
                Total del gasto (suma de artículos)
              </Text>
              <Text
                style={[quickFormStyles.totalGastoValor, { color: inputColors.color }]}
              >
                {formatChileanPesos(sumaItems(qItems))}
              </Text>
            </View>
          </>
        ) : null}
          </>
        ) : null}

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void enviarRapido()}
          disabled={qSaving}
          style={quickFormStyles.guardarButton}
        >
          <Text style={quickFormStyles.guardarText}>
            {qSaving ? 'Registrando...' : 'Registrar'}
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
}
