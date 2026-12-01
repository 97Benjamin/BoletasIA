import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Polyline, RadialGradient, Rect, Stop } from 'react-native-svg';

// Fondo de las pantallas de acceso (login/registro): azul noche como el ícono, con una
// cuadrícula suave y líneas de gráfico que suben y bajan. Siempre oscuro, sea cual sea el tema.

export const COLORES_AUTH = {
  tarjeta: 'rgba(15, 23, 42, 0.82)',
  borde: '#334155',
  texto: '#f8fafc',
  secundario: '#94a3b8',
  inputFondo: '#0f172a',
  inputBorde: '#334155',
  placeholder: '#64748b',
  primario: '#4f46e5',
  acento: '#818cf8',
  error: '#fca5a5',
  exito: '#86efac',
};

const LINEAS_V = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const LINEAS_H = [100, 200, 300, 400, 500, 600, 700, 800, 900];

export function FondoAuth() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="fondo" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1e293b" />
          <Stop offset="0.55" stopColor="#0f172a" />
          <Stop offset="1" stopColor="#020617" />
        </LinearGradient>
        <RadialGradient id="brillo" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#4f46e5" stopOpacity="0.35" />
          <Stop offset="1" stopColor="#4f46e5" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="brilloVerde" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#22c55e" stopOpacity="0.18" />
          <Stop offset="1" stopColor="#22c55e" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      <Rect x="0" y="0" width="1000" height="1000" fill="url(#fondo)" />
      <Circle cx="180" cy="160" r="360" fill="url(#brillo)" />
      <Circle cx="860" cy="860" r="320" fill="url(#brilloVerde)" />

      {LINEAS_V.map((x) => (
        <Line key={`v${x}`} x1={x} y1="0" x2={x} y2="1000" stroke="#94a3b8" strokeOpacity="0.06" strokeWidth="1.5" />
      ))}
      {LINEAS_H.map((y) => (
        <Line key={`h${y}`} x1="0" y1={y} x2="1000" y2={y} stroke="#94a3b8" strokeOpacity="0.06" strokeWidth="1.5" />
      ))}

      <Polyline
        points="0,820 120,760 220,790 330,680 440,720 540,600 650,640 760,520 860,560 1000,430"
        fill="none"
        stroke="#ef4444"
        strokeOpacity="0.35"
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Circle cx="1000" cy="430" r="8" fill="#ef4444" fillOpacity="0.5" />
      <Polyline
        points="0,900 140,870 260,890 380,820 500,850 620,770 740,800 860,720 1000,700"
        fill="none"
        stroke="#22c55e"
        strokeOpacity="0.22"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
    </View>
  );
}

// Logo, nombre y frase de la app sobre la tarjeta de acceso.
export function MarcaAuth({ subtitulo }: { subtitulo: string }) {
  return (
    <View style={styles.marca}>
      <Image
        source={require('../assets/images/icon.png')}
        style={styles.logo}
        accessibilityLabel="Logo de BitácoraFin"
      />
      <Text style={styles.nombre}>BitácoraFin</Text>
      <Text style={styles.subtitulo}>{subtitulo}</Text>
    </View>
  );
}

export function CaracteristicasAuth() {
  return (
    <View style={styles.caracteristicas}>
      {['📸 Escanea boletas', '📊 Controla tus gastos', '🤖 Asesor con IA'].map((texto) => (
        <Text key={texto} style={styles.caracteristica}>
          {texto}
        </Text>
      ))}
    </View>
  );
}

export function TarjetaAuth({ children }: { children: ReactNode }) {
  return <View style={styles.tarjeta}>{children}</View>;
}

const styles = StyleSheet.create({
  marca: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 22,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  nombre: {
    color: COLORES_AUTH.texto,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitulo: {
    color: COLORES_AUTH.secundario,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 6,
  },
  caracteristicas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  caracteristica: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(30, 41, 59, 0.75)',
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  tarjeta: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 24,
    backgroundColor: COLORES_AUTH.tarjeta,
    borderWidth: 1,
    borderColor: COLORES_AUTH.borde,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 8,
  },
});
