
export type EstadoRevisionLSC =
| "pendiente"
| "en-revision"
| "validada-por-revisor";

export type RegistroRevisionLSC = {
  estado: EstadoRevisionLSC;
  responsable: string;
  fecha: string;
  region: string;
  variante: string;
  contextoComunicativo: string;
  evidencia: string;
  observaciones: string;
};

export type RegistrosLSC = Record<
string,
RegistroRevisionLSC
>;

export const CLAVE_ALMACENAMIENTO_LSC =
"lsc-conecta-revisiones-linguisticas-v1";

export const EVENTO_REGISTROS_LSC_ACTUALIZADOS =
"lsc-registros-lsc-actualizados";

const estadosValidos: EstadoRevisionLSC[] = [
"pendiente",
"en-revision",
"validada-por-revisor",
];

function esObjetoValido(
valor: unknown
): valor is Record<string, unknown> {
return (
  typeof valor === "object" &&
  valor !== null &&
  !Array.isArray(valor)
);
}

function obtenerTextoSeguro(
valor: unknown
): string {
return typeof valor === "string" ? valor : "";
}

function normalizarRegistrosLSC(
datos: unknown
): RegistrosLSC {
const resultado = Object.create(null) as RegistrosLSC;

if (!esObjetoValido(datos)) {
  return resultado;
}

for (const [id, valor] of Object.entries(datos)) {
  if (!id || !esObjetoValido(valor)) {
    continue;
  }

  const estado = estadosValidos.includes(
    valor.estado as EstadoRevisionLSC
  )
    ? (valor.estado as EstadoRevisionLSC)
    : "pendiente";

  resultado[id] = {
    estado,
    responsable: obtenerTextoSeguro(
      valor.responsable
    ),
    fecha: obtenerTextoSeguro(
      valor.fecha
    ),
    region: obtenerTextoSeguro(
      valor.region
    ),
    variante: obtenerTextoSeguro(
      valor.variante
    ),
    contextoComunicativo: obtenerTextoSeguro(
      valor.contextoComunicativo
    ),
    evidencia: obtenerTextoSeguro(
      valor.evidencia
    ),
    observaciones: obtenerTextoSeguro(
      valor.observaciones
    ),
  };
}

return resultado;
}

export function cargarRegistrosLSC(): RegistrosLSC {
try {
  if (typeof localStorage === "undefined") {
    return {};
  }

  const contenido = localStorage.getItem(
    CLAVE_ALMACENAMIENTO_LSC
  );

  if (!contenido) {
    return {};
  }

  const datos: unknown = JSON.parse(contenido);

  return normalizarRegistrosLSC(datos);
} catch {
  return {};
}
}

export function guardarRegistrosLSC(
registros: RegistrosLSC
): boolean {
try {
  if (typeof localStorage === "undefined") {
    return false;
  }

  const registrosSeguros =
    normalizarRegistrosLSC(registros);

    localStorage.setItem(
      CLAVE_ALMACENAMIENTO_LSC,
      JSON.stringify(registrosSeguros)
    );
    
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new Event(EVENTO_REGISTROS_LSC_ACTUALIZADOS)
      );
    }
    
    return true;

} catch {
  return false;
}
}

export type ResumenRevisionLSC = {
total: number;
pendientes: number;
enRevision: number;
validadas: number;
incompletos: number;
sinResponsable: number;
sinEvidencia: number;
};

export function resumirRevisionesLSC(
conceptos: { id: string }[]
): ResumenRevisionLSC {
const registros = cargarRegistrosLSC();

let pendientes = 0;
let enRevision = 0;
let validadas = 0;
let incompletos = 0;
let sinResponsable = 0;
let sinEvidencia = 0;

for (const concepto of conceptos) {
  const registro = registros[concepto.id];

  if (!registro || registro.estado === "pendiente") {
    pendientes++;
    continue;
  }

  if (registro.estado === "en-revision") {
    enRevision++;
  }

  const faltaResponsable =
    !registro.responsable.trim();

  const faltaEvidencia =
    !registro.evidencia.trim();

  const faltaFecha =
    !registro.fecha.trim();

  if (faltaResponsable) {
    sinResponsable++;
  }

  if (faltaEvidencia) {
    sinEvidencia++;
  }

  if (
    faltaResponsable ||
    faltaEvidencia ||
    faltaFecha
  ) {
    incompletos++;
  }

  if (
    registro.estado === "validada-por-revisor" &&
    !faltaResponsable &&
    !faltaEvidencia &&
    !faltaFecha
  ) {
    validadas++;
  }
}

return {
  total: conceptos.length,
  pendientes,
  enRevision,
  validadas,
  incompletos,
  sinResponsable,
  sinEvidencia,
};
}
