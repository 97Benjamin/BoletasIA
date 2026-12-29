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
  const corteEnMesFuturo = fechaHoy <= corteEsteMes;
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
