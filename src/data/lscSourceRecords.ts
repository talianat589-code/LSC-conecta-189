
export type PermisoFuenteLSC =
| "por-verificar"
| "permitido"
| "no-permitido";

export type TipoMaterialFuenteLSC =
| "video"
| "imagen"
| "animacion"
| "dataset"
| "documento"
| "otro";

export type TipoUsoFuenteLSC =
  | "consulta"
  | "almacenamiento"
  | "adaptacion"
  | "entrenamiento-ia"
  | "publicacion"
  | "redistribucion";

export type PermisoPorUsoLSC = {
  estado: PermisoFuenteLSC;
  evidencia: string;
};

export type PermisosPorUsoLSC = Record<
  TipoUsoFuenteLSC,
  PermisoPorUsoLSC
>;

export type RegistroFuenteLSC = {
  nombreFuente: string;
  referenciaEspecifica: string;
  urlReferencia: string;
  tipoMaterial: TipoMaterialFuenteLSC;
  region: string;
  licencia: string;
  permisoUso: PermisoFuenteLSC;
  evidenciaPermiso: string;
  responsableRevision: string;
  fechaRevision: string;
  observaciones: string;
  permisosPorUso?: PermisosPorUsoLSC;
};

export type RegistrosFuenteLSC = Record<
string,
RegistroFuenteLSC
>;


const CLAVE_ALMACENAMIENTO =
  "lsc-conecta-registros-fuentes-v1";

function esObjetoRegistro(
  valor: unknown
): valor is Record<string, unknown> {
  return (
    typeof valor === "object" &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

function textoSeguro(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function normalizarEstadoPermiso(
  valor: unknown
): PermisoFuenteLSC {
  if (
    valor === "permitido" ||
    valor === "no-permitido"
  ) {
    return valor;
  }

  return "por-verificar";
}

function normalizarTipoMaterial(
  valor: unknown
): TipoMaterialFuenteLSC {
  const tipos: TipoMaterialFuenteLSC[] = [
    "video",
    "imagen",
    "animacion",
    "dataset",
    "documento",
    "otro",
  ];

  return tipos.includes(valor as TipoMaterialFuenteLSC)
    ? (valor as TipoMaterialFuenteLSC)
    : "otro";
}

function normalizarPermisoPorUso(
  valor: unknown
): PermisoPorUsoLSC {
  const datos = esObjetoRegistro(valor) ? valor : {};

  return {
    estado: normalizarEstadoPermiso(datos.estado),
    evidencia: textoSeguro(datos.evidencia),
  };
}

function normalizarPermisosPorUso(
  valor: unknown
): PermisosPorUsoLSC {
  const datos = esObjetoRegistro(valor) ? valor : {};

  return {
    consulta: normalizarPermisoPorUso(datos.consulta),
    almacenamiento: normalizarPermisoPorUso(datos.almacenamiento),
    adaptacion: normalizarPermisoPorUso(datos.adaptacion),
    "entrenamiento-ia": normalizarPermisoPorUso(
      datos["entrenamiento-ia"]
    ),
    publicacion: normalizarPermisoPorUso(datos.publicacion),
    redistribucion: normalizarPermisoPorUso(datos.redistribucion),
  };
}

function normalizarRegistroFuente(
  valor: unknown
): RegistroFuenteLSC | null {
  if (!esObjetoRegistro(valor)) {
    return null;
  }

  return {
    nombreFuente: textoSeguro(valor.nombreFuente),
    referenciaEspecifica: textoSeguro(
      valor.referenciaEspecifica
    ),
    urlReferencia: textoSeguro(valor.urlReferencia),
    tipoMaterial: normalizarTipoMaterial(valor.tipoMaterial),
    region: textoSeguro(valor.region),
    licencia: textoSeguro(valor.licencia),
    permisoUso: normalizarEstadoPermiso(valor.permisoUso),
    evidenciaPermiso: textoSeguro(valor.evidenciaPermiso),
    responsableRevision: textoSeguro(
      valor.responsableRevision
    ),
    fechaRevision: textoSeguro(valor.fechaRevision),
    observaciones: textoSeguro(valor.observaciones),
    permisosPorUso: normalizarPermisosPorUso(
      valor.permisosPorUso
    ),
  };
}

export function tieneUrlHttpValida(valor: string): boolean {
  try {
    const url = new URL(valor.trim());

    return (
      (url.protocol === "http:" ||
        url.protocol === "https:") &&
      Boolean(url.hostname)
    );
  } catch {
    return false;
  }
}

function tieneDatosDocumentalesFuente(
  registro: RegistroFuenteLSC
): boolean {
  return Boolean(
    registro.nombreFuente.trim() &&
    registro.referenciaEspecifica.trim() &&
    tieneUrlHttpValida(registro.urlReferencia) &&
    registro.licencia.trim() &&
    registro.responsableRevision.trim() &&
    registro.fechaRevision.trim()
  );
}


function normalizarRegistrosFuenteLSC(
  datos: unknown
): RegistrosFuenteLSC {
  const resultado = Object.create(
    null
  ) as RegistrosFuenteLSC;

  if (!esObjetoRegistro(datos)) {
    return resultado;
  }

  for (const [id, valor] of Object.entries(datos)) {
    if (!id) {
      continue;
    }

    const registro = normalizarRegistroFuente(valor);

    if (registro) {
      resultado[id] = registro;
    }
  }

  return resultado;
}

export function cargarRegistrosFuenteLSC(): RegistrosFuenteLSC {
  try {
    if (typeof localStorage === "undefined") {
      return {};
    }

    const contenido = localStorage.getItem(
      CLAVE_ALMACENAMIENTO
    );

    if (!contenido) {
      return {};
    }

    const datos: unknown = JSON.parse(contenido);

    return normalizarRegistrosFuenteLSC(datos);
  } catch {
    return {};
  }
}

export function guardarRegistrosFuenteLSC(
  registros: RegistrosFuenteLSC
): boolean {
  try {
    if (typeof localStorage === "undefined") {
      return false;
    }

    const registrosSeguros =
      normalizarRegistrosFuenteLSC(registros);

    localStorage.setItem(
      CLAVE_ALMACENAMIENTO,
      JSON.stringify(registrosSeguros)
    );

    return true;
  } catch {
    return false;
  }
}

export function diagnosticarPermisosMovimientoLSC(
  senaId: string
): {
  pendientes: string[];
  errores: string[];
} {
  const pendientes: string[] = [];
  const errores: string[] = [];

  const registro = cargarRegistrosFuenteLSC()[senaId];

  if (!registro) {
    pendientes.push(
      "No existe un expediente individual de procedencia para esta seña."
    );

    return { pendientes, errores };
  }

  if (!registro.nombreFuente.trim()) {
    pendientes.push("Falta identificar la fuente del material.");
  }

  if (!registro.referenciaEspecifica.trim()) {
    pendientes.push("Falta identificar el material específico.");
  }

  if (!tieneUrlHttpValida(registro.urlReferencia)) {
    pendientes.push("Falta una URL válida de la fuente.");
  }

  if (!registro.licencia.trim()) {
    pendientes.push("Falta documentar la licencia.");
  }

  if (!registro.responsableRevision.trim()) {
    pendientes.push("Falta el responsable de revisión de la fuente.");
  }

  if (!registro.fechaRevision.trim()) {
    pendientes.push("Falta la fecha de revisión de la fuente.");
  }

  const usosNecesarios: {
    id: TipoUsoFuenteLSC;
    nombre: string;
  }[] = [
    { id: "consulta", nombre: "Consulta y visualización" },
    { id: "almacenamiento", nombre: "Almacenamiento" },
    { id: "adaptacion", nombre: "Modificación o adaptación" },
  ];

  for (const uso of usosNecesarios) {
    const permiso = registro.permisosPorUso?.[uso.id];

    if (permiso?.estado === "no-permitido") {
      errores.push(
        `La autorización para ${uso.nombre.toLowerCase()} está denegada.`
      );
      continue;
    }

    if (permiso?.estado !== "permitido") {
      pendientes.push(
        `Falta autorización confirmada para ${uso.nombre.toLowerCase()}.`
      );
      continue;
    }

    if (!permiso.evidencia.trim()) {
      pendientes.push(
        `Falta evidencia de autorización para ${uso.nombre.toLowerCase()}.`
      );
    }
  }

  return { pendientes, errores };
}


export function tienePermisoDeUsoFuenteLSC(
  senaId: string,
  uso: TipoUsoFuenteLSC
): boolean {
  const registros = cargarRegistrosFuenteLSC();
  const registro = registros[senaId];

  if (!registro) {
    return false;
  }

  const permiso = registro.permisosPorUso?.[uso];

  return Boolean(
    tieneDatosDocumentalesFuente(registro) &&
    permiso?.estado === "permitido" &&
    permiso.evidencia.trim()
  );
}
