
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { bibliotecaLSC } from "../data/lscLibrary";

import {
  cargarRegistrosFuenteLSC,
  tieneUrlHttpValida,
  guardarRegistrosFuenteLSC,
  type RegistroFuenteLSC,
  type RegistrosFuenteLSC,
  type PermisoFuenteLSC,
  type TipoMaterialFuenteLSC,
  type TipoUsoFuenteLSC,
  type PermisosPorUsoLSC,
} from "../data/lscSourceRecords";


const permisosIniciales: PermisosPorUsoLSC = {
  consulta: {
    estado: "por-verificar",
    evidencia: "",
  },
  almacenamiento: {
    estado: "por-verificar",
    evidencia: "",
  },
  adaptacion: {
    estado: "por-verificar",
    evidencia: "",
  },
  "entrenamiento-ia": {
    estado: "por-verificar",
    evidencia: "",
  },
  publicacion: {
    estado: "por-verificar",
    evidencia: "",
  },
  redistribucion: {
    estado: "por-verificar",
    evidencia: "",
  },
};

const usosFuente: {
  id: TipoUsoFuenteLSC;
  titulo: string;
  descripcion: string;
}[] = [
  {
    id: "consulta",
    titulo: "Consulta y visualización",
    descripcion: "Consultar o mostrar el material.",
  },
  {
    id: "almacenamiento",
    titulo: "Almacenamiento",
    descripcion: "Guardar una copia del material.",
  },
  {
    id: "adaptacion",
    titulo: "Modificación o adaptación",
    descripcion: "Editar o transformar el material.",
  },
  {
    id: "entrenamiento-ia",
    titulo: "Entrenamiento de inteligencia artificial",
    descripcion: "Usar el material para entrenar o ajustar modelos de IA.",
  },
  {
    id: "publicacion",
    titulo: "Publicación",
    descripcion: "Incluir el material en una versión publicada de LSC Conecta.",
  },
  {
    id: "redistribucion",
    titulo: "Redistribución",
    descripcion: "Compartir o entregar el material a terceros.",
  },
];

const registroVacio: RegistroFuenteLSC = {
  nombreFuente: "",
  referenciaEspecifica: "",
  urlReferencia: "",
  tipoMaterial: "otro",
  region: "",
  licencia: "",
  permisoUso: "por-verificar",
  evidenciaPermiso: "",
  responsableRevision: "",
  fechaRevision: "",
  observaciones: "",
};

function tieneReferenciaEspecifica(
  registro?: RegistroFuenteLSC
): boolean {
  return Boolean(
    registro &&
    registro.nombreFuente.trim() &&
    registro.referenciaEspecifica.trim() &&
    tieneUrlHttpValida(registro.urlReferencia)
  );
}

function tienePermisoDocumentado(
  registro?: RegistroFuenteLSC
): boolean {
  return Boolean(
    tieneReferenciaEspecifica(registro) &&
    registro?.permisoUso === "permitido" &&
    registro.licencia.trim() &&
    registro.evidenciaPermiso.trim() &&
    registro.responsableRevision.trim() &&
    registro.fechaRevision.trim()
  );
}

function obtenerEstado(
  registro?: RegistroFuenteLSC
): string {
  if (!tieneReferenciaEspecifica(registro)) {
    return "Pendiente de fuente específica";
  }

  if (registro?.permisoUso === "no-permitido") {
    return registro.evidenciaPermiso.trim()
      ? "Uso no permitido documentado"
      : "Uso no permitido: falta evidencia";
  }

  if (tienePermisoDocumentado(registro)) {
    return "Permiso documentado";
  }

  return "Referencia localizada; permiso pendiente";
}

export default function LSCSourceDossier() {
  const [conceptoId, setConceptoId] = useState(
    bibliotecaLSC[0]?.id ?? ""
  );

  const [registros, setRegistros] =
    useState<RegistrosFuenteLSC>(
      () => cargarRegistrosFuenteLSC()
    );

  const [formulario, setFormulario] =
    useState<RegistroFuenteLSC>({
      ...registroVacio,
    });

  const [mensaje, setMensaje] = useState("");

  const concepto = bibliotecaLSC.find(
    (sena) => sena.id === conceptoId
  );

  useEffect(() => {
    setFormulario({
      ...registroVacio,
      ...(registros[conceptoId] ?? {}),
      permisosPorUso: {
        ...permisosIniciales,
        ...(registros[conceptoId]?.permisosPorUso ?? {}),
      },
    });

    setMensaje("");
  }, [conceptoId, registros]);

  const resumen = useMemo(() => {
    const total = bibliotecaLSC.length;

    const referencias = bibliotecaLSC.filter(
      (sena) =>
        tieneReferenciaEspecifica(registros[sena.id])
    ).length;

    const permisos = bibliotecaLSC.filter(
      (sena) =>
        tienePermisoDocumentado(registros[sena.id])
    ).length;

    const noPermitidos = bibliotecaLSC.filter(
      (sena) =>
        registros[sena.id]?.permisoUso === "no-permitido"
    ).length;

    return {
      total,
      referencias,
      permisos,
      noPermitidos,
      pendientes: total - referencias,
    };
  }, [registros]);

  function actualizarCampo<
    K extends keyof RegistroFuenteLSC
  >(
    campo: K,
    valor: RegistroFuenteLSC[K]
  ) {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  }

  function actualizarPermiso(
    uso: TipoUsoFuenteLSC,
    campo: "estado" | "evidencia",
    valor: string
  ) {
    setFormulario((anterior) => {
      const permisos = {
        ...permisosIniciales,
        ...(anterior.permisosPorUso ?? {}),
      };

      return {
        ...anterior,
        permisosPorUso: {
          ...permisos,
          [uso]: {
            ...permisos[uso],
            [campo]: valor,
          },
        },
      };
    });
  }

  function guardarRegistro(
    evento: FormEvent<HTMLFormElement>
  ) {
    evento.preventDefault();

    if (!conceptoId) {
      setMensaje("No hay conceptos disponibles.");
      return;
    }

    if (
      !formulario.nombreFuente.trim() ||
      !formulario.referenciaEspecifica.trim() ||
      !tieneUrlHttpValida(formulario.urlReferencia)
    ) {
      setMensaje(
        "Para registrar una referencia debes indicar la fuente, el material específico y una URL válida que comience con http:// o https://."
      );
      return;
    }

    if (
      formulario.permisoUso !== "por-verificar" &&
      (
        !formulario.licencia.trim() ||
        !formulario.evidenciaPermiso.trim() ||
        !formulario.responsableRevision.trim() ||
        !formulario.fechaRevision
      )
    ) {
      setMensaje(
        "Para registrar un permiso o una prohibición debes documentar la licencia, la evidencia, el responsable y la fecha."
      );
      return;
    }

    const permisosActuales = {
      ...permisosIniciales,
      ...(formulario.permisosPorUso ?? {}),
    };

    const permisoSinEvidencia = usosFuente.find(
      (uso) =>
        permisosActuales[uso.id].estado !== "por-verificar" &&
        !permisosActuales[uso.id].evidencia.trim()
    );

    if (permisoSinEvidencia) {
      setMensaje(
        `Falta la evidencia del permiso para: ${permisoSinEvidencia.titulo}.`
      );
      return;
    }

    const nuevosRegistros: RegistrosFuenteLSC = {
      ...registros,
      [conceptoId]: { ...formulario },
    };

    const guardado = guardarRegistrosFuenteLSC(
      nuevosRegistros
    );

    if (!guardado) {
      setMensaje(
        "No fue posible guardar los datos en este dispositivo."
      );
      return;
    }

    setRegistros(nuevosRegistros);
    setMensaje(
      "Expediente de procedencia guardado correctamente."
    );
  }

  return (
    <section className="lsc-linguistic-review">
      <h2>Expedientes de procedencia de señas</h2>

      <p>
        Registra individualmente el origen de cada referencia
        de LSC, sus condiciones de uso y la evidencia
        documental correspondiente.
      </p>

      <div className="lsc-linguistic-summary">
        <h3>Estado general de los expedientes</h3>

        <div className="lsc-linguistic-summary-grid">
          <div className="panel">
            <strong>{resumen.total}</strong>
            <p>Conceptos registrados</p>
          </div>

          <div className="panel">
            <strong>{resumen.referencias}</strong>
            <p>Referencias específicas</p>
          </div>

          <div className="panel">
            <strong>{resumen.permisos}</strong>
            <p>Permisos documentados</p>
          </div>

          <div className="panel">
            <strong>{resumen.pendientes}</strong>
            <p>Sin referencia específica</p>
          </div>
        </div>

        <p>
          Usos no permitidos documentados:{" "}
          {resumen.noPermitidos}
        </p>
      </div>

      <label
        className="field-label"
        htmlFor="concepto-fuente-lsc"
      >
        Seleccionar concepto de la biblioteca
      </label>

      <select
        id="concepto-fuente-lsc"
        className="sign-input"
        value={conceptoId}
        onChange={(evento) =>
          setConceptoId(evento.target.value)
        }
      >
        {bibliotecaLSC.map((sena) => (
          <option key={sena.id} value={sena.id}>
            {sena.concepto}
          </option>
        ))}
      </select>

      {concepto && (
        <>
          <div className="recording-instructions">
            <h3>{concepto.concepto}</h3>

            <p>
              <strong>Estado del expediente:</strong>{" "}
              {obtenerEstado(registros[conceptoId])}
            </p>

            {concepto.trazabilidad?.nombreFuente && (
              <p>
                La biblioteca contiene una fuente candidata
                general:{" "}
                {concepto.trazabilidad.nombreFuente}.
                Esta información no se considera una
                referencia específica ni una autorización
                de reutilización.
              </p>
            )}
          </div>

          <form onSubmit={guardarRegistro}>
            <h3>1. Identificación de la fuente</h3>

            <label
              className="field-label"
              htmlFor="fuente-nombre-lsc"
            >
              Nombre de la institución, autor o fuente
            </label>

            <input
              id="fuente-nombre-lsc"
              className="sign-input"
              value={formulario.nombreFuente}
              onChange={(evento) =>
                actualizarCampo(
                  "nombreFuente",
                  evento.target.value
                )
              }
              placeholder="Nombre de la fuente consultada"
            />

            <label
              className="field-label"
              htmlFor="fuente-referencia-lsc"
            >
              Referencia específica del material
            </label>

            <input
              id="fuente-referencia-lsc"
              className="sign-input"
              value={formulario.referenciaEspecifica}
              onChange={(evento) =>
                actualizarCampo(
                  "referenciaEspecifica",
                  evento.target.value
                )
              }
              placeholder="Título, entrada del diccionario, documento o recurso"
            />

            <label
              className="field-label"
              htmlFor="fuente-url-lsc"
            >
              URL directa del material
            </label>

            <input
              id="fuente-url-lsc"
              className="sign-input"
              type="url"
              value={formulario.urlReferencia}
              onChange={(evento) =>
                actualizarCampo(
                  "urlReferencia",
                  evento.target.value
                )
              }
              placeholder="https://..."
            />

            <label
              className="field-label"
              htmlFor="fuente-tipo-lsc"
            >
              Tipo de material
            </label>

            <select
              id="fuente-tipo-lsc"
              className="sign-input"
              value={formulario.tipoMaterial}
              onChange={(evento) =>
                actualizarCampo(
                  "tipoMaterial",
                  evento.target.value as TipoMaterialFuenteLSC
                )
              }
            >
              <option value="video">Video</option>
              <option value="imagen">Imagen</option>
              <option value="animacion">Animación</option>
              <option value="dataset">Conjunto de datos</option>
              <option value="documento">Documento</option>
              <option value="otro">Otro</option>
            </select>

            <label
              className="field-label"
              htmlFor="fuente-region-lsc"
            >
              Región o comunidad relacionada
            </label>

            <input
              id="fuente-region-lsc"
              className="sign-input"
              value={formulario.region}
              onChange={(evento) =>
                actualizarCampo("region", evento.target.value)
              }
              placeholder="Región o comunidad, si está documentada"
            />

            <h3>2. Licencia y permisos de uso</h3>

            <label
              className="field-label"
              htmlFor="fuente-licencia-lsc"
            >
              Licencia o condiciones de uso
            </label>

            <input
              id="fuente-licencia-lsc"
              className="sign-input"
              value={formulario.licencia}
              onChange={(evento) =>
                actualizarCampo("licencia", evento.target.value)
              }
              placeholder="Licencia identificada o pendiente de verificar"
            />

            <label
              className="field-label"
              htmlFor="fuente-permiso-lsc"
            >
              Estado del permiso de reutilización
            </label>

            <select
              id="fuente-permiso-lsc"
              className="sign-input"
              value={formulario.permisoUso}
              onChange={(evento) =>
                actualizarCampo(
                  "permisoUso",
                  evento.target.value as PermisoFuenteLSC
                )
              }
            >
              <option value="por-verificar">
                Por verificar
              </option>
              <option value="permitido">
                Permitido, con evidencia
              </option>
              <option value="no-permitido">
                No permitido
              </option>
            </select>

            <label
              className="field-label"
              htmlFor="fuente-evidencia-lsc"
            >
              Evidencia del permiso o restricción
            </label>

            <textarea
              id="fuente-evidencia-lsc"
              className="sign-input"
              value={formulario.evidenciaPermiso}
              onChange={(evento) =>
                actualizarCampo(
                  "evidenciaPermiso",
                  evento.target.value
                )
              }
              placeholder="Describe el documento, autorización o condición que respalda el permiso."
            />


<h3>3. Autorizaciones según el uso</h3>

<p>
  Cada actividad requiere una autorización
  independiente. No supongas que un permiso
  incluye los demás.
</p>

{usosFuente.map((uso) => {
  const permiso = {
    ...permisosIniciales[uso.id],
    ...(formulario.permisosPorUso?.[uso.id] ?? {}),
  };

  return (
    <div
      className="recording-instructions"
      key={uso.id}
    >
      <h4>{uso.titulo}</h4>

      <p>{uso.descripcion}</p>

      <label
        className="field-label"
        htmlFor={`permiso-${uso.id}`}
      >
        Estado de autorización
      </label>

      <select
        id={`permiso-${uso.id}`}
        className="sign-input"
        value={permiso.estado}
        onChange={(evento) =>
          actualizarPermiso(
            uso.id,
            "estado",
            evento.target.value
          )
        }
      >
        <option value="por-verificar">
          Por verificar
        </option>
        <option value="permitido">
          Permitido
        </option>
        <option value="no-permitido">
          No permitido
        </option>
      </select>

      <label
        className="field-label"
        htmlFor={`evidencia-${uso.id}`}
      >
        Evidencia de esta autorización
      </label>

      <textarea
        id={`evidencia-${uso.id}`}
        className="sign-input"
        value={permiso.evidencia}
        onChange={(evento) =>
          actualizarPermiso(
            uso.id,
            "evidencia",
            evento.target.value
          )
        }
        placeholder="Documento, cláusula o autorización que respalda este estado."
      />
    </div>
  );
})}

<h3>4. Registro de revisión</h3>

            <label
              className="field-label"
              htmlFor="fuente-responsable-lsc"
            >
              Responsable de la revisión
            </label>

            <input
              id="fuente-responsable-lsc"
              className="sign-input"
              value={formulario.responsableRevision}
              onChange={(evento) =>
                actualizarCampo(
                  "responsableRevision",
                  evento.target.value
                )
              }
              placeholder="Persona responsable de verificar la información"
            />

            <label
              className="field-label"
              htmlFor="fuente-fecha-lsc"
            >
              Fecha de revisión
            </label>

            <input
              id="fuente-fecha-lsc"
              className="sign-input"
              type="date"
              value={formulario.fechaRevision}
              onChange={(evento) =>
                actualizarCampo(
                  "fechaRevision",
                  evento.target.value
                )
              }
            />

            <label
              className="field-label"
              htmlFor="fuente-observaciones-lsc"
            >
              Observaciones adicionales
            </label>

            <textarea
              id="fuente-observaciones-lsc"
              className="sign-input"
              value={formulario.observaciones}
              onChange={(evento) =>
                actualizarCampo(
                  "observaciones",
                  evento.target.value
                )
              }
              placeholder="Anotaciones sobre la fuente, sus condiciones o aspectos pendientes."
            />

            <button
              type="submit"
              className="primary"
            >
              Guardar expediente de esta seña
            </button>

            {mensaje && (
              <p className="helper-text" aria-live="polite">
                {mensaje}
              </p>
            )}
          </form>
        </>
      )}

      <p className="helper-text">
        Importante: registrar una fuente no demuestra por sí
        mismo que la seña sea lingüísticamente correcta ni
        que el material pueda copiarse, modificarse,
        entrenar modelos con él o redistribuirse. Cada uso
        debe respetar las condiciones documentadas.
      </p>

      <p className="helper-text">
        Los expedientes se guardan en este navegador y
        dispositivo. Todavía no se sincronizan con otros
        teléfonos ni con una base de datos central.
      </p>
    </section>
  );
}
