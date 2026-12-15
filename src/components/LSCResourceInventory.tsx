
import { useMemo, useState } from "react";
import {
  bibliotecaLSC,
  type SenaLSC,
} from "../data/lscLibrary";

import {
  cargarRegistrosLSC,
  type RegistrosLSC,
} from "../data/lscLinguisticRecords";

import {
  cargarRegistrosFuenteLSC,
  tieneUrlHttpValida,
  type RegistrosFuenteLSC,
} from "../data/lscSourceRecords";

type FiltroRecursos =
  | "todos"
  | "con-recursos"
  | "sin-recursos"
  | "pendientes";

function tieneRecurso(sena: SenaLSC): boolean {
  return Boolean(sena.video || sena.imagen || sena.animacion);
}

function tieneValidacionCompleta(
  sena: SenaLSC,
  registros: RegistrosLSC
): boolean {
  const registro = registros[sena.id];

  return Boolean(
    registro &&
    registro.estado === "validada-por-revisor" &&
    registro.responsable.trim() &&
    registro.fecha.trim() &&
    registro.evidencia.trim()
  );
}

function contarRecursos(sena: SenaLSC): number {
  return [
    sena.video,
    sena.imagen,
    sena.animacion,
  ].filter(Boolean).length;
}

export default function LSCResourceInventory() {
  const [filtro, setFiltro] =
    useState<FiltroRecursos>("todos");

  const [registros] = useState<RegistrosLSC>(
    () => cargarRegistrosLSC()
  );

  const [registrosFuente] = useState<RegistrosFuenteLSC>(
    () => cargarRegistrosFuenteLSC()
  );

  const resumen = useMemo(() => {
    const total = bibliotecaLSC.length;

    const conRecursos = bibliotecaLSC.filter(
      tieneRecurso
    ).length;

    const validadas = bibliotecaLSC.filter(
      (sena) => tieneValidacionCompleta(sena, registros)
    ).length;

    return {
      total,
      conRecursos,
      sinRecursos: total - conRecursos,
      pendientes: total - validadas,
      validadas,
    };
  }, [registros]);

  const senasFiltradas = useMemo(() => {
    return bibliotecaLSC.filter((sena) => {
      switch (filtro) {
        case "con-recursos":
          return tieneRecurso(sena);

        case "sin-recursos":
          return !tieneRecurso(sena);

          case "pendientes":
            return !tieneValidacionCompleta(
              sena,
              registros
            );

        default:
          return true;
      }
    });
  }, [filtro, registros]);

  return (
    <section className="lsc-resource-inventory">
      <h3>Inventario de recursos LSC</h3>

      <p>
        Consulta el estado de cada concepto de la
        biblioteca y detecta qué recursos faltan.
      </p>

      <div className="lsc-resource-summary">
        <article>
          <strong>{resumen.total}</strong>
          <span>Conceptos registrados</span>
        </article>

        <article>
          <strong>{resumen.conRecursos}</strong>
          <span>Con recursos visuales</span>
        </article>

        <article>
          <strong>{resumen.sinRecursos}</strong>
          <span>Sin recursos visuales</span>
        </article>

        <article>
          <strong>{resumen.pendientes}</strong>
          <span>Pendientes de validación</span>
        </article>
      </div>

      <label htmlFor="lsc-resource-filter">
        Mostrar conceptos
      </label>

      <select
        id="lsc-resource-filter"
        value={filtro}
        onChange={(evento) =>
          setFiltro(
            evento.target.value as FiltroRecursos
          )
        }
      >
        <option value="todos">Todos los conceptos</option>
        <option value="con-recursos">
          Con recursos visuales
        </option>
        <option value="sin-recursos">
          Sin recursos visuales
        </option>
        <option value="pendientes">
          Pendientes de validación
        </option>
      </select>

      <p className="lsc-resource-result-count">
        Mostrando {senasFiltradas.length} de{" "}
        {resumen.total} conceptos
      </p>

      <div className="lsc-resource-list">
        {senasFiltradas.map((sena) => {
          const cantidad = contarRecursos(sena);

          const registroRevision = registros[sena.id];

          const registroFuente = registrosFuente[sena.id];

          const validacionCompleta =
            tieneValidacionCompleta(sena, registros);

          const tieneVisual = cantidad > 0;

          return (
            <article
              className="lsc-resource-item"
              key={sena.id}
            >
              <div className="lsc-resource-item-header">
                <h4>{sena.concepto}</h4>

                <span
                  className={
                    tieneVisual
                      ? "lsc-resource-badge disponible"
                      : "lsc-resource-badge faltante"
                  }
                >
                  {tieneVisual
                    ? "Tiene recursos"
                    : "Falta recurso"}
                </span>
              </div>

              <p>
                <strong>Categoría:</strong>{" "}
                {sena.categoria}
              </p>

              <p>
                <strong>Estado:</strong>{" "}
                {sena.estado === "pendiente-validacion"
                  ? "Pendiente de validación"
                  : sena.estado === "referencia-validada"
                    ? "Referencia validada"
                    : "Disponible para práctica"}
              </p>

              <p>
                <strong>Validación lingüística:</strong>{" "}
                {validacionCompleta
                  ? "Validada por revisor"
                  : registroRevision?.estado === "en-revision"
                    ? "En revisión"
                    : "Pendiente de validación"}
              </p>

              {registroRevision && (
                <>
                  {registroRevision.responsable && (
                    <p>
                      <strong>Revisor:</strong>{" "}
                      {registroRevision.responsable}
                    </p>
                  )}

                  {registroRevision.fecha && (
                    <p>
                      <strong>Fecha de revisión:</strong>{" "}
                      {registroRevision.fecha}
                    </p>
                  )}

                  {registroRevision.region && (
                    <p>
                      <strong>Región:</strong>{" "}
                      {registroRevision.region}
                    </p>
                  )}
                </>
              )}

              <ul>
                <li>
                  Video: {sena.video ? "Registrado" : "Falta"}
                </li>
                <li>
                  Imagen: {sena.imagen ? "Registrada" : "Falta"}
                </li>
                <li>
                  Animación:{" "}
                  {sena.animacion ? "Registrada" : "Falta"}
                </li>
              </ul>

              <p className="lsc-resource-description">
                {sena.descripcion}
              </p>

              {sena.fuenteId ? (
                <p>
                  <strong>Fuente:</strong> {sena.fuenteId}
                </p>
              ) : (
                <p className="lsc-resource-warning">
                  Falta registrar una fuente identificable.
                </p>
              )}

<section className="lsc-resource-traceability">
  <h5>Trazabilidad del recurso</h5>

  <p>
    <strong>Nombre de la fuente:</strong>{" "}
    {sena.trazabilidad?.nombreFuente ??
      "Pendiente de registrar"}
  </p>

  <p>
    <strong>URL de referencia:</strong>{" "}
    {sena.trazabilidad?.urlFuente ? (
      <a
        href={sena.trazabilidad.urlFuente}
        target="_blank"
        rel="noopener noreferrer"
      >
        Consultar fuente
      </a>
    ) : (
      "Pendiente de registrar"
    )}
  </p>

  <p>
    <strong>Licencia:</strong>{" "}
    {sena.trazabilidad?.licencia ??
      "Pendiente de verificar"}
  </p>

  <p>
    <strong>Permiso de uso:</strong>{" "}
    {sena.trazabilidad?.permisoUso === "permitido"
      ? "Registrado como permitido"
      : sena.trazabilidad?.permisoUso === "no-permitido"
        ? "No permitido"
        : "Pendiente de verificar"}
  </p>

  <p>
    <strong>Responsable de revisión:</strong>{" "}
    {sena.trazabilidad?.responsableRevision ??
      "Pendiente de asignar"}
  </p>

  <p>
    <strong>Fecha de revisión:</strong>{" "}
    {sena.trazabilidad?.fechaRevision ??
      "Sin registrar"}
  </p>

  <p>
    <strong>Evidencia lingüística:</strong>{" "}
    {sena.trazabilidad?.evidenciaLinguistica ??
      "Pendiente de documentar"}
  </p>

  {sena.trazabilidad?.observaciones && (
    <p>
      <strong>Observaciones:</strong>{" "}
      {sena.trazabilidad.observaciones}
    </p>
  )}
</section>


<section className="lsc-resource-traceability">
  <h5>Expediente individual de procedencia</h5>

  {registroFuente ? (
    <>
      <p>
        <strong>Estado:</strong>{" "}
        {registroFuente.nombreFuente &&
        registroFuente.referenciaEspecifica &&
        tieneUrlHttpValida(registroFuente.urlReferencia)
          ? "Referencia específica registrada"
          : "Referencia incompleta"}
      </p>

      <p>
        <strong>Fuente:</strong>{" "}
        {registroFuente.nombreFuente || "Sin registrar"}
      </p>

      <p>
        <strong>Material:</strong>{" "}
        {registroFuente.referenciaEspecifica || "Sin registrar"}
      </p>

      <p>
        <strong>Enlace:</strong>{" "}
        {registroFuente.urlReferencia ? (
          <a
            href={registroFuente.urlReferencia}
            target="_blank"
            rel="noopener noreferrer"
          >
            Consultar referencia específica
          </a>
        ) : (
          "Sin registrar"
        )}
      </p>

      <p>
        <strong>Tipo de material:</strong>{" "}
        {registroFuente.tipoMaterial}
      </p>

      <p>
        <strong>Región:</strong>{" "}
        {registroFuente.region || "Sin documentar"}
      </p>

      <p>
        <strong>Licencia:</strong>{" "}
        {registroFuente.licencia || "Pendiente de verificar"}
      </p>

      <p>
        <strong>Permiso de reutilización:</strong>{" "}
        {registroFuente.permisoUso === "permitido"
          ? "Registrado como permitido; revisar evidencia"
          : registroFuente.permisoUso === "no-permitido"
            ? "No permitido"
            : "Pendiente de verificar"}
      </p>

      <p>
        <strong>Evidencia del permiso:</strong>{" "}
        {registroFuente.evidenciaPermiso || "Sin documentar"}
      </p>


      <div className="lsc-resource-traceability">
        <h5>Autorizaciones independientes</h5>

        {([
          ["consulta", "Consulta y visualización"],
          ["almacenamiento", "Almacenamiento"],
          ["adaptacion", "Modificación o adaptación"],
          ["entrenamiento-ia", "Entrenamiento de IA"],
          ["publicacion", "Publicación"],
          ["redistribucion", "Redistribución"],
        ] as const).map(([id, titulo]) => {
          const permiso = registroFuente.permisosPorUso?.[id];

          return (
            <div key={id}>
              <p>
                <strong>{titulo}:</strong>{" "}
                {permiso?.estado === "permitido"
                  ? "Permitido"
                  : permiso?.estado === "no-permitido"
                    ? "No permitido"
                    : "Por verificar"}
              </p>

              {permiso?.evidencia && (
                <p>
                  <strong>Evidencia:</strong>{" "}
                  {permiso.evidencia}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <p>
        <strong>Responsable:</strong>{" "}
        {registroFuente.responsableRevision || "Sin asignar"}
      </p>

      <p>
        <strong>Fecha:</strong>{" "}
        {registroFuente.fechaRevision || "Sin registrar"}
      </p>

      {registroFuente.observaciones && (
        <p>
          <strong>Observaciones:</strong>{" "}
          {registroFuente.observaciones}
        </p>
      )}
    </>
  ) : (
    <p className="lsc-resource-warning">
      Todavía no existe un expediente individual de
      procedencia para este concepto.
    </p>
  )}
</section>

              {sena.validacionLinguistica !==
                "validada" && (
                <p className="lsc-resource-warning">
                  La referencia lingüística todavía
                  requiere revisión.
                </p>
              )}
            </article>
          );
        })}
      </div>

      {senasFiltradas.length === 0 && (
        <p>
          No hay conceptos que coincidan con este filtro.
        </p>
      )}

      <p className="lsc-resource-note">
        Tener un recurso visual no significa que la seña
        esté validada. La fuente, los permisos de uso y la
        correspondencia con la LSC deben revisarse antes
        de incorporarla como referencia oficial.
      </p>
    </section>
  );
}
