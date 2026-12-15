
export type PosicionMunecaLSC = {
  x: number;
  y: number;
  z: number;
};

export type FotogramaMovimientoGuardado = {
  tiempoMs: number;
  cambioPostura: number;
  desplazamientoMuneca: number;
  caracteristicas: number[];
  posicionMuneca?: PosicionMunecaLSC;
};

export type TipoEventoAuditoriaTrayectoria =
  | "revision-tecnica"
  | "validacion-linguistica"
  | "importacion-json"
  | "migracion";

export type EventoAuditoriaTrayectoria = {
  id: string;
  tipo: TipoEventoAuditoriaTrayectoria;
  fecha: string;
  responsable: string;
  estadoAnterior: string;
  estadoNuevo: string;
  fuente?: string;
  observacion?: string;
};

export type SegmentoMovimientoGuardado = {
  id: string;
  inicio: number;
  fin: number;
  fotogramas: number;
  movimientoMaximo: number;
  trayectoria: FotogramaMovimientoGuardado[];
  lado: "Left" | "Right" | "No identificado";
  estado: "experimental";
  estadoValidacion: "no_validado_linguisticamente";

  calidadCaptura?: "alta" | "media" | "baja";
  intervaloPromedioMs?: number;
  intervaloMaximoMs?: number;
  frecuenciaPromedioFps?: number;
  porcentajeCaracteristicasValidas?: number;
  observacionesCalidad?: string[];

  reviewStatus?: "pendiente" | "revisada" | "descartada";

  validacionLinguistica?:
    | "pendiente"
    | "validada"
    | "requiere-correccion";

  fechaImportacion?: string;
  fechaActualizacion?: string;
  fechaMigracion?: string;

  origenRegistro?:
    | "captura"
    | "importacion-json"
    | "migracion-antigua"
    | "origen-no-registrado";

  responsableRevisionTecnica?: string;
  observacionRevisionTecnica?: string;

  responsableValidacionLinguistica?: string;
  fuenteValidacion?: string;
  observacionValidacionLinguistica?: string;

  historialAuditoria?: EventoAuditoriaTrayectoria[];
};

const CLAVE_ALMACENAMIENTO =
  "lsc-conecta-motion-dataset-v1";

export const MAX_SEGMENTOS_MOVIMIENTO = 200;

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function esFechaValida(valor: unknown): boolean {
  return (
    typeof valor === "string" &&
    Number.isFinite(Date.parse(valor))
  );
}

function esTextoOpcionalValido(
  valor: unknown,
  maximo = 500
): boolean {
  return (
    valor === undefined ||
    (
      typeof valor === "string" &&
      valor.length <= maximo
    )
  );
}

function validarEventoAuditoria(
  valor: unknown
): valor is EventoAuditoriaTrayectoria {
  if (
    typeof valor !== "object" ||
    valor === null ||
    Array.isArray(valor)
  ) {
    return false;
  }

  const evento = valor as Record<string, unknown>;

  if (
    typeof evento.id !== "string" ||
    !evento.id.trim() ||
    ![
      "revision-tecnica",
      "validacion-linguistica",
      "importacion-json",
      "migracion",
    ].includes(evento.tipo as string) ||
    !esFechaValida(evento.fecha) ||
    typeof evento.responsable !== "string" ||
    !evento.responsable.trim() ||
    typeof evento.estadoAnterior !== "string" ||
    typeof evento.estadoNuevo !== "string" ||
    !esTextoOpcionalValido(evento.fuente, 200) ||
    !esTextoOpcionalValido(evento.observacion, 500)
  ) {
    return false;
  }

  return true;
}

export function analizarCalidadCaptura(
  trayectoria: FotogramaMovimientoGuardado[]
) {
  const intervalos = trayectoria
    .slice(1)
    .map(
      (fotograma, indice) =>
        fotograma.tiempoMs - trayectoria[indice].tiempoMs
    )
    .filter(
      (intervalo) =>
        Number.isFinite(intervalo) && intervalo > 0
    );

  const intervaloPromedioMs =
    intervalos.length > 0
      ? intervalos.reduce((suma, valor) => suma + valor, 0) /
        intervalos.length
      : 0;

  const intervaloMaximoMs =
    intervalos.length > 0
      ? Math.max(...intervalos)
      : 0;

  const frecuenciaPromedioFps =
    intervaloPromedioMs > 0
      ? 1000 / intervaloPromedioMs
      : 0;

  const fotogramasValidos = trayectoria.filter(
    (fotograma) =>
      Array.isArray(fotograma.caracteristicas) &&
      fotograma.caracteristicas.length >= 63 &&
      fotograma.caracteristicas
        .slice(0, 63)
        .every(esNumeroFinito)
  ).length;

  const porcentajeCaracteristicasValidas =
    trayectoria.length > 0
      ? (fotogramasValidos / trayectoria.length) * 100
      : 0;

  const observacionesCalidad: string[] = [];

  if (trayectoria.length < 4) {
    observacionesCalidad.push(
      "La muestra tiene pocos fotogramas."
    );
  }

  if (intervalos.length === 0) {
    observacionesCalidad.push(
      "No se pudieron calcular los intervalos temporales."
    );
  }

  if (intervaloPromedioMs > 150) {
    observacionesCalidad.push(
      "La separación promedio entre fotogramas es elevada."
    );
  }

  if (intervaloMaximoMs > 250) {
    observacionesCalidad.push(
      "Hay pausas prolongadas entre algunos fotogramas."
    );
  }

  if (porcentajeCaracteristicasValidas < 95) {
    observacionesCalidad.push(
      "Algunos fotogramas no contienen las 63 características válidas."
    );
  }

  let calidadCaptura: "alta" | "media" | "baja";

  if (
    trayectoria.length >= 8 &&
    intervaloPromedioMs > 0 &&
    intervaloPromedioMs <= 150 &&
    intervaloMaximoMs <= 250 &&
    porcentajeCaracteristicasValidas >= 95
  ) {
    calidadCaptura = "alta";
  } else if (
    trayectoria.length >= 4 &&
    intervaloPromedioMs > 0 &&
    intervaloPromedioMs <= 220 &&
    intervaloMaximoMs <= 400 &&
    porcentajeCaracteristicasValidas >= 80
  ) {
    calidadCaptura = "media";
  } else {
    calidadCaptura = "baja";
  }

  if (observacionesCalidad.length === 0) {
    observacionesCalidad.push(
      "No se detectaron problemas importantes en las métricas básicas."
    );
  }

  return {
    calidadCaptura,
    intervaloPromedioMs,
    intervaloMaximoMs,
    frecuenciaPromedioFps,
    porcentajeCaracteristicasValidas,
    observacionesCalidad,
  };
}

export function normalizarSegmentoMovimiento(
  valor: unknown,
  indice = 0
): SegmentoMovimientoGuardado | null {
  if (
    typeof valor !== "object" ||
    valor === null ||
    Array.isArray(valor)
  ) {
    return null;
  }

  const original = valor as Record<string, unknown>;

  const normalizado: Record<string, unknown> = {
    ...original,

    fotogramas: Array.isArray(original.trayectoria)
      ? original.trayectoria.length
      : original.fotogramas,

    id:
      original.id === undefined
        ? `trayectoria-importada-${Date.now()}-${indice}`
        : original.id,

    lado:
      original.lado === undefined
        ? "No identificado"
        : original.lado,

    estado:
      original.estado === undefined
        ? "experimental"
        : original.estado,

    estadoValidacion:
      original.estadoValidacion === undefined
        ? "no_validado_linguisticamente"
        : original.estadoValidacion,

    reviewStatus:
      original.reviewStatus === undefined
        ? "pendiente"
        : original.reviewStatus,

    validacionLinguistica:
      original.validacionLinguistica === undefined
        ? "pendiente"
        : original.validacionLinguistica,

    origenRegistro:
      original.origenRegistro === undefined
        ? "origen-no-registrado"
        : original.origenRegistro,
  };

  if (!validarSegmentoMovimiento(normalizado)) {
    return null;
  }

  return normalizado as SegmentoMovimientoGuardado;
}

export function validarSegmentoMovimiento(
  valor: unknown
): valor is SegmentoMovimientoGuardado {
  if (
    typeof valor !== "object" ||
    valor === null ||
    Array.isArray(valor)
  ) {
    return false;
  }

  const segmento = valor as Record<string, unknown>;

  if (
    typeof segmento.id !== "string" ||
    !segmento.id.trim() ||
    !esNumeroFinito(segmento.inicio) ||
    !esNumeroFinito(segmento.fin) ||
    segmento.inicio < 0 ||
    segmento.fin < segmento.inicio ||
    !esNumeroFinito(segmento.fotogramas) ||
    segmento.fotogramas <= 0 ||
    !esNumeroFinito(segmento.movimientoMaximo) ||
    segmento.movimientoMaximo < 0 ||
    !Array.isArray(segmento.trayectoria) ||
    segmento.trayectoria.length === 0 ||
    !["Left", "Right", "No identificado"].includes(
      segmento.lado as string
    ) ||
    segmento.estado !== "experimental" ||
    segmento.estadoValidacion !==
      "no_validado_linguisticamente"
  ) {
    return false;
  }

  let tiempoAnterior = -1;

  for (const elemento of segmento.trayectoria) {
    if (
      typeof elemento !== "object" ||
      elemento === null ||
      Array.isArray(elemento)
    ) {
      return false;
    }

    const fotograma =
      elemento as Record<string, unknown>;

    if (
      !esNumeroFinito(fotograma.tiempoMs) ||
      fotograma.tiempoMs < 0 ||
      fotograma.tiempoMs <= tiempoAnterior ||
      !esNumeroFinito(fotograma.cambioPostura) ||
      !esNumeroFinito(fotograma.desplazamientoMuneca) ||
      !Array.isArray(fotograma.caracteristicas) ||
      fotograma.caracteristicas.length === 0 ||
      !fotograma.caracteristicas.every(esNumeroFinito)
    ) {
      return false;
    }

    tiempoAnterior = fotograma.tiempoMs;

    if (fotograma.posicionMuneca !== undefined) {
      const posicion = fotograma.posicionMuneca;

      if (
        typeof posicion !== "object" ||
        posicion === null ||
        Array.isArray(posicion)
      ) {
        return false;
      }

      const punto =
        posicion as Record<string, unknown>;

      if (
        !esNumeroFinito(punto.x) ||
        !esNumeroFinito(punto.y) ||
        !esNumeroFinito(punto.z)
      ) {
        return false;
      }
    }
  }

  if (
    segmento.calidadCaptura !== undefined &&
    !["alta", "media", "baja"].includes(
      segmento.calidadCaptura as string
    )
  ) {
    return false;
  }

  const metricasNumericas = [
    "intervaloPromedioMs",
    "intervaloMaximoMs",
    "frecuenciaPromedioFps",
  ];

  for (const campo of metricasNumericas) {
    const dato = segmento[campo];

    if (
      dato !== undefined &&
      (!esNumeroFinito(dato) || dato < 0)
    ) {
      return false;
    }
  }

  if (
    segmento.porcentajeCaracteristicasValidas !== undefined &&
    (
      !esNumeroFinito(
        segmento.porcentajeCaracteristicasValidas
      ) ||
      segmento.porcentajeCaracteristicasValidas < 0 ||
      segmento.porcentajeCaracteristicasValidas > 100
    )
  ) {
    return false;
  }

  if (
    segmento.observacionesCalidad !== undefined &&
    (
      !Array.isArray(segmento.observacionesCalidad) ||
      !segmento.observacionesCalidad.every(
        (observacion) => typeof observacion === "string"
      )
    )
  ) {
    return false;
  }

  if (
    segmento.reviewStatus !== undefined &&
    !["pendiente", "revisada", "descartada"].includes(
      segmento.reviewStatus as string
    )
  ) {
    return false;
  }

  if (
    segmento.validacionLinguistica !== undefined &&
    ![
      "pendiente",
      "validada",
      "requiere-correccion",
    ].includes(segmento.validacionLinguistica as string)
  ) {
    return false;
  }

  if (
    segmento.fechaImportacion !== undefined &&
    !esFechaValida(segmento.fechaImportacion)
  ) {
    return false;
  }

  if (
    segmento.fechaActualizacion !== undefined &&
    !esFechaValida(segmento.fechaActualizacion)
  ) {
    return false;
  }

  if (
    segmento.fechaMigracion !== undefined &&
    !esFechaValida(segmento.fechaMigracion)
  ) {
    return false;
  }

  if (
    segmento.origenRegistro !== undefined &&
    ![
      "captura",
      "importacion-json",
      "migracion-antigua",
      "origen-no-registrado",
    ].includes(segmento.origenRegistro as string)
  ) {
    return false;
  }

  const camposTexto = [
    "responsableRevisionTecnica",
    "observacionRevisionTecnica",
    "responsableValidacionLinguistica",
    "fuenteValidacion",
    "observacionValidacionLinguistica",
  ];

  for (const campo of camposTexto) {
    const maximo =
      campo.includes("observacion") ? 500 : 200;

    if (!esTextoOpcionalValido(segmento[campo], maximo)) {
      return false;
    }
  }

  if (
    segmento.historialAuditoria !== undefined &&
    (
      !Array.isArray(segmento.historialAuditoria) ||
      !segmento.historialAuditoria.every(
        validarEventoAuditoria
      )
    )
  ) {
    return false;
  }

  return true;
}

export function cargarSegmentosMovimiento():
  SegmentoMovimientoGuardado[] {
  try {
    const contenido =
      localStorage.getItem(CLAVE_ALMACENAMIENTO);

    if (!contenido) return [];

    const datos: unknown = JSON.parse(contenido);

    if (!Array.isArray(datos)) return [];

    const resultado: SegmentoMovimientoGuardado[] = [];
    const ids = new Set<string>();

    datos.forEach((elemento, indice) => {
      const segmento = normalizarSegmentoMovimiento(
        elemento,
        indice
      );

      if (!segmento || ids.has(segmento.id)) {
        return;
      }

      ids.add(segmento.id);
      resultado.push(segmento);
    });

    return resultado;
  } catch (error) {
    console.error(
      "No se pudo cargar la biblioteca de movimientos:",
      error
    );

    return [];
  }
}

export function guardarSegmentosMovimiento(
  segmentos: SegmentoMovimientoGuardado[]
): boolean {
  try {
    const validos: SegmentoMovimientoGuardado[] = [];
    const ids = new Set<string>();

    segmentos.forEach((elemento, indice) => {
      const segmento = normalizarSegmentoMovimiento(
        elemento,
        indice
      );

      if (!segmento || ids.has(segmento.id)) {
        return;
      }

      ids.add(segmento.id);
      validos.push(segmento);
    });

    if (validos.length > MAX_SEGMENTOS_MOVIMIENTO) {
      console.warn(
        `La biblioteca contiene ${validos.length} trayectorias y supera el límite de ${MAX_SEGMENTOS_MOVIMIENTO}. No se sobrescribirán los datos anteriores.`
      );

      return false;
    }

    localStorage.setItem(
      CLAVE_ALMACENAMIENTO,
      JSON.stringify(validos)
    );

    return true;
  } catch (error) {
    console.error(
      "No se pudo guardar la biblioteca de movimientos:",
      error
    );

    return false;
  }
}

export function agregarSegmentoMovimiento(
  actuales: SegmentoMovimientoGuardado[],
  nuevo: SegmentoMovimientoGuardado
): SegmentoMovimientoGuardado[] {
  if (!validarSegmentoMovimiento(nuevo)) {
    return actuales;
  }

  const sinDuplicado = actuales.filter(
    (segmento) => segmento.id !== nuevo.id
  );

  if (sinDuplicado.length >= MAX_SEGMENTOS_MOVIMIENTO) {
    return actuales;
  }

  return [nuevo, ...sinDuplicado];
}

export function eliminarSegmentoMovimiento(
  actuales: SegmentoMovimientoGuardado[],
  id: string
): SegmentoMovimientoGuardado[] {
  return actuales.filter((segmento) => segmento.id !== id);
}

export function exportarBibliotecaMovimiento(
  segmentos: SegmentoMovimientoGuardado[]
): string {
  return JSON.stringify(
    {
      proyecto: "LSC Conecta",
      versionFormato: "1.3.0",
      fechaExportacion: new Date().toISOString(),
      tipoDatos: "biblioteca_de_trayectorias_experimentales",
      estadoValidacion: "no_validado_linguisticamente",
      cantidadSegmentos: segmentos.length,
      segmentos,
    },
    null,
    2
  );
}
