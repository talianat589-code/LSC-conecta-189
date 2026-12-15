
export type MuestraGesto = {
  nombre: string;
  momento: number;
};

export type SecuenciaDetectada = {
  id: string;
  idSesion?: string;
  pasos: string[];
  momentos?: number[];
  inicio: string;
  fin: string;
  estado: "experimental";
};

export const MAX_PASOS_SECUENCIA = 8;

const MAX_SECUENCIAS = 50;
const CLAVE_HISTORIAL = "lsc-conecta-secuencias-v1";

function normalizarGesto(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es-CO");
}

export function crearIdSesion(): string {
  return `sesion-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function esSecuenciaValida(
  valor: unknown
): valor is SecuenciaDetectada {
  if (
    !valor ||
    typeof valor !== "object" ||
    Array.isArray(valor)
  ) {
    return false;
  }

  const secuencia = valor as SecuenciaDetectada;

  if (
    typeof secuencia.id !== "string" ||
    !secuencia.id.trim() ||
    !Array.isArray(secuencia.pasos) ||
    secuencia.pasos.length < 2 ||
    secuencia.pasos.length > MAX_PASOS_SECUENCIA ||
    !secuencia.pasos.every(
      (paso) =>
        typeof paso === "string" &&
        paso.trim().length > 0
    ) ||
    typeof secuencia.inicio !== "string" ||
    typeof secuencia.fin !== "string" ||
    !Number.isFinite(Date.parse(secuencia.inicio)) ||
    !Number.isFinite(Date.parse(secuencia.fin)) ||
    Date.parse(secuencia.fin) < Date.parse(secuencia.inicio) ||
    secuencia.estado !== "experimental"
  ) {
    return false;
  }

  if (
    secuencia.idSesion !== undefined &&
    (
      typeof secuencia.idSesion !== "string" ||
      !secuencia.idSesion.trim()
    )
  ) {
    return false;
  }

  if (secuencia.momentos !== undefined) {
    if (
      !Array.isArray(secuencia.momentos) ||
      secuencia.momentos.length !== secuencia.pasos.length ||
      !secuencia.momentos.every(
        (momento) =>
          typeof momento === "number" &&
          Number.isFinite(momento) &&
          momento >= 0 &&
          momento <= 8640000000000000
      )
    ) {
      return false;
    }

    for (
      let indice = 1;
      indice < secuencia.momentos.length;
      indice++
    ) {
      if (
        secuencia.momentos[indice] <
        secuencia.momentos[indice - 1]
      ) {
        return false;
      }
    }

    if (
      secuencia.momentos[0] !== Date.parse(secuencia.inicio) ||
      secuencia.momentos[secuencia.momentos.length - 1] !==
        Date.parse(secuencia.fin)
    ) {
      return false;
    }
  }

  return true;
}

export function agregarMuestra(
  historial: MuestraGesto[],
  nombre: string,
  momento = Date.now()
): MuestraGesto[] {
  if (
    !Array.isArray(historial) ||
    typeof nombre !== "string" ||
    !nombre.trim() ||
    !Number.isFinite(momento) ||
    momento < 0 ||
    momento > 8640000000000000
  ) {
    return historial;
  }

  const nuevoNombre = normalizarGesto(nombre);

  if (!nuevoNombre) return historial;

  const ultimo = historial[historial.length - 1];

  if (ultimo && momento < ultimo.momento) {
    return historial;
  }

  // Evita repetir el mismo gesto en cada fotograma.
  if (
    ultimo &&
    normalizarGesto(ultimo.nombre) === nuevoNombre
  ) {
    return historial;
  }

  if (historial.length >= MAX_PASOS_SECUENCIA) {
    return historial;
  }

  return [
    ...historial,
    { nombre: nombre.trim(), momento },
  ];
}

export function crearSecuencia(
  pasos: MuestraGesto[],
  idSesion = crearIdSesion()
): SecuenciaDetectada | null {
  if (
    !Array.isArray(pasos) ||
    pasos.length < 2 ||
    pasos.length > MAX_PASOS_SECUENCIA ||
    typeof idSesion !== "string" ||
    !idSesion.trim()
  ) {
    return null;
  }

  // No se descartan muestras inválidas silenciosamente.
  const muestrasValidas = pasos.every(
    (paso) =>
      paso &&
      typeof paso.nombre === "string" &&
      paso.nombre.trim().length > 0 &&
      typeof paso.momento === "number" &&
      Number.isFinite(paso.momento) &&
      paso.momento >= 0 &&
      paso.momento <= 8640000000000000
  );

  if (!muestrasValidas) return null;

  for (let indice = 1; indice < pasos.length; indice++) {
    if (
      pasos[indice].momento <
      pasos[indice - 1].momento
    ) {
      return null;
    }
  }

  const primera = pasos[0];
  const ultima = pasos[pasos.length - 1];

  const nueva: SecuenciaDetectada = {
    id: `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
    idSesion: idSesion.trim(),
    pasos: pasos.map((paso) => paso.nombre.trim()),
    momentos: pasos.map((paso) => paso.momento),
    inicio: new Date(primera.momento).toISOString(),
    fin: new Date(ultima.momento).toISOString(),
    estado: "experimental",
  };

  return esSecuenciaValida(nueva) ? nueva : null;
}

export function guardarSecuencia(
  secuencias: SecuenciaDetectada[],
  nueva: SecuenciaDetectada
): SecuenciaDetectada[] {
  if (!esSecuenciaValida(nueva)) return secuencias;

  const anteriores = secuencias.filter(esSecuenciaValida);

  const sinDuplicado = anteriores.filter(
    (secuencia) => secuencia.id !== nueva.id
  );

  return [nueva, ...sinDuplicado].slice(0, MAX_SECUENCIAS);
}

export function cargarSecuencias(): SecuenciaDetectada[] {
  try {
    const contenido = localStorage.getItem(CLAVE_HISTORIAL);

    if (!contenido) return [];

    const datos: unknown = JSON.parse(contenido);

    if (!Array.isArray(datos)) return [];

    return datos
      .filter(esSecuenciaValida)
      .slice(0, MAX_SECUENCIAS);
  } catch {
    return [];
  }
}

export function persistirSecuencias(
  secuencias: SecuenciaDetectada[]
): boolean {
  try {
    if (
      !Array.isArray(secuencias) ||
      !secuencias.every(esSecuenciaValida)
    ) {
      return false;
    }

    localStorage.setItem(
      CLAVE_HISTORIAL,
      JSON.stringify(secuencias.slice(0, MAX_SECUENCIAS))
    );

    return true;
  } catch {
    return false;
  }
}

export function borrarSecuenciasGuardadas(): boolean {
  try {
    localStorage.removeItem(CLAVE_HISTORIAL);
    return true;
  } catch {
    return false;
  }
}
