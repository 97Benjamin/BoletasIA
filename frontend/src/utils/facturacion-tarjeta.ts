export type PeriodoFacturacion = {
  inicio: string;
  fin: string;
};

export type PeriodoFacturacionTarjeta = PeriodoFacturacion & {
  corte: Date;
};

export function fechaEnPeriodoFacturacion(
  fecha: string,
  inicio: string,
  fin: string
) {
  return fecha >= inicio && fecha < fin;
}

export function fechaCorteEfectiva(anio: number, mes: number, dia: number) {
  const ultimoDia = new Date(anio, mes + 1, 0).getDate();
  const fecha = new Date(anio, mes, Math.min(dia, ultimoDia));
  const diaSemana = fecha.getDay();
  if (diaSemana === 6) fecha.setDate(fecha.getDate() + 2);
  else if (diaSemana === 0) fecha.setDate(fecha.getDate() + 1);
  return fecha;
}

function fechaLocalIso(fecha: Date) {
  const pad2 = (value: number) => String(value).padStart(2, '0');
  return `${fecha.getFullYear()}-${pad2(fecha.getMonth() + 1)}-${pad2(fecha.getDate())}`;
}

export function periodoFacturacionDeMes(
  anio: number,
  mes: number,
  diaCorte: number
): PeriodoFacturacionTarjeta {
  const corteAnterior = fechaCorteEfectiva(
    anio,
    mes - 1,
    diaCorte
  );
  const corte = fechaCorteEfectiva(anio, mes, diaCorte);
  return {
    inicio: fechaLocalIso(corteAnterior),
    fin: fechaLocalIso(corte),
    corte,
  };
}

function periodoAsociadoAlCorteReal(
  corteIntermedio: string,
  diaCorte: number
): PeriodoFacturacionTarjeta | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(corteIntermedio);
  if (
    !partes ||
    !Number.isInteger(diaCorte) ||
    diaCorte < 1 ||
    diaCorte > 31
  ) {
    return null;
  }

  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const fechaElegida = new Date(anio, mes - 1, dia);
  if (
    fechaElegida.getFullYear() !== anio ||
    fechaElegida.getMonth() !== mes - 1 ||
    fechaElegida.getDate() !== dia
  ) {
    return null;
  }

  const fechaElegidaUtc = Date.UTC(anio, mes - 1, dia);
  let mejorPeriodo: PeriodoFacturacionTarjeta | null = null;
  let menorDistancia = Number.POSITIVE_INFINITY;
  for (let desplazamiento = -2; desplazamiento <= 1; desplazamiento += 1) {
    const mesBusqueda = new Date(anio, mes - 1 + desplazamiento, 1);
    const periodo = periodoFacturacionDeMes(
      mesBusqueda.getFullYear(),
      mesBusqueda.getMonth(),
      diaCorte
    );
    if (periodo.inicio >= corteIntermedio) continue;

    const [anioFin, mesFin, diaFin] = periodo.fin.split('-').map(Number);
    const fechaFinUtc = Date.UTC(anioFin, mesFin - 1, diaFin);
    const distancia = Math.abs(fechaFinUtc - fechaElegidaUtc);
    if (distancia < menorDistancia) {
      menorDistancia = distancia;
      mejorPeriodo = periodo;
    }
  }

  return mejorPeriodo;
}

export function inicioCicloAnteriorDesdeCorte(
  corteIntermedio: string,
  diaCorte: number
) {
  return periodoAsociadoAlCorteReal(corteIntermedio, diaCorte)?.inicio ?? null;
}

export function siguienteCorteProgramadoDesdeCorteReal(
  corteReal: string,
  diaCorte: number
) {
  const periodo = periodoAsociadoAlCorteReal(corteReal, diaCorte);
  if (!periodo) return null;

  const [anio, mes] = periodo.fin.split('-').map(Number);
  const periodoSiguiente = new Date(anio, mes, 1);
  return periodoFacturacionDeMes(
    periodoSiguiente.getFullYear(),
    periodoSiguiente.getMonth(),
    diaCorte
  ).fin;
}

export function cicloFacturacionActual(
  diaCorte: number,
  hoy = new Date()
): PeriodoFacturacion {
  const fechaHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const corteEsteMes = fechaCorteEfectiva(
    fechaHoy.getFullYear(),
    fechaHoy.getMonth(),
    diaCorte
  );
  const corteEnMesFuturo = fechaHoy < corteEsteMes;
  return periodoFacturacionDeMes(
    fechaHoy.getFullYear(),
    fechaHoy.getMonth() + (corteEnMesFuturo ? 0 : 1),
    diaCorte
  );
}

export function fechaPagoDespuesDelCorte(corte: Date, diaPago: number) {
  let fechaPago = new Date(
    corte.getFullYear(),
    corte.getMonth(),
    Math.min(diaPago, new Date(corte.getFullYear(), corte.getMonth() + 1, 0).getDate())
  );
  if (fechaPago <= corte) {
    fechaPago = new Date(
      corte.getFullYear(),
      corte.getMonth() + 1,
      Math.min(
        diaPago,
        new Date(corte.getFullYear(), corte.getMonth() + 2, 0).getDate()
      )
    );
  }
  return fechaPago;
}
