
import { useMemo, useState } from "react";
import {
  calcularAuditoriaLSC50,
  modalidadesMuestra,
} from "../data/lsc50Audit";
import {
  cargarManifiestoLSC50,
  type RegistroArchivoLSC50,
} from "../data/lsc50Manifest";

export default function LSC50CoverageAudit() {
  const [registros, setRegistros] = useState<
    RegistroArchivoLSC50[]
  >(() => cargarManifiestoLSC50());

  const auditoria = useMemo(
    () => calcularAuditoriaLSC50(registros),
    [registros]
  );

  function actualizarAuditoria() {
    setRegistros(cargarManifiestoLSC50());
  }

  const totalDuplicados = auditoria.porModalidad.reduce(
    (total, modalidad) => total + modalidad.duplicados,
    0
  );

  return (
    <section className="lsc50-coverage-audit">
      <h3>Auditoría de cobertura del inventario LSC50</h3>

      <p>
        Compara los metadatos registrados con la estructura
        publicada del conjunto de datos. Esta auditoría no
        comprueba que los videos o CSV estén físicamente
        disponibles: comprueba los registros importados.
      </p>

      <button type="button" onClick={actualizarAuditoria}>
        Actualizar auditoría
      </button>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
          gap: "10px",
          margin: "16px 0",
        }}
      >
        <article>
          <strong>{auditoria.totalRegistros}</strong>
          <p>Registros de las 7 modalidades</p>
        </article>
        <article>
          <strong>{auditoria.totalMuestras}</strong>
          <p>Muestras identificadas</p>
        </article>
        <article>
          <strong>{auditoria.completas}</strong>
          <p>Muestras con 7 modalidades</p>
        </article>
        <article>
          <strong>{auditoria.incompletas.length}</strong>
          <p>Muestras con modalidades faltantes</p>
        </article>
      </div>

      <h4>Cobertura por modalidad</h4>

      {auditoria.porModalidad.map((modalidad) => (
        <article
          key={modalidad.id}
          style={{
            border: "1px solid var(--border-color, #ccc)",
            borderRadius: "8px",
            padding: "12px",
            marginBottom: "10px",
          }}
        >
          <strong>{modalidad.nombre}</strong>
          <p>Registros importados: {modalidad.registrados}</p>
          <p>
            Muestras únicas: {modalidad.muestrasUnicas} de{" "}
            {modalidad.esperados}
          </p>

          <div
            style={{
              height: "10px",
              background: "var(--border-color, #ddd)",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${modalidad.porcentaje}%`,
                height: "100%",
                background: "#27845b",
              }}
            />
          </div>

          <small>
            Muestras únicas: {modalidad.muestrasUnicas}.
            {" "}Registros repetidos: {modalidad.duplicados}.
          </small>
        </article>
      ))}

      <h4>Integridad de las muestras</h4>
      <p>
        Una muestra se considera completa cuando su mismo
        identificador aparece en las cuatro modalidades de
        video y las tres modalidades de landmarks.
      </p>
      <p>
        <strong>Muestras completas:</strong> {auditoria.completas}
      </p>
      <p>
        <strong>Muestras incompletas:</strong>{" "}
        {auditoria.incompletas.length}
      </p>
      <p>
        <strong>Duplicados por identificador y modalidad:</strong>{" "}
        {totalDuplicados}
      </p>

      {auditoria.incompletas.length > 0 && (
        <details>
          <summary>Consultar muestras incompletas</summary>
          <ul>
            {auditoria.incompletas.slice(0, 50).map(([clave, grupo]) => {
              const faltantes = modalidadesMuestra
                .filter(
                  (modalidad) =>
                    !grupo.modalidades.has(modalidad.id)
                )
                .map((modalidad) => modalidad.nombre);

              return (
                <li key={clave}>
                  <strong>{clave}</strong>
                  <br />
                  Faltan: {faltantes.join(", ")}
                </li>
              );
            })}
          </ul>

          {auditoria.incompletas.length > 50 && (
            <p>Se muestran las primeras 50 muestras incompletas.</p>
          )}
        </details>
      )}

      <h4>Cobertura por clase</h4>
      <p>
        Esta tabla muestra cuántas muestras distintas aparecen
        registradas para cada clase. No presupone una cantidad
        fija de repeticiones por clase.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
          }}
        >
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "8px" }}>Código</th>
              <th style={{ textAlign: "left", padding: "8px" }}>Concepto</th>
              <th style={{ textAlign: "right", padding: "8px" }}>Muestras</th>
              <th style={{ textAlign: "right", padding: "8px" }}>Completas</th>
              <th style={{ textAlign: "right", padding: "8px" }}>Incompletas</th>
            </tr>
          </thead>
          <tbody>
            {auditoria.porClase.map((clase) => (
              <tr key={clase.codigo}>
                <td style={{ padding: "8px" }}>{clase.codigo}</td>
                <td style={{ padding: "8px" }}>{clase.concepto}</td>
                <td style={{ textAlign: "right", padding: "8px" }}>
                  {clase.muestras}
                </td>
                <td style={{ textAlign: "right", padding: "8px" }}>
                  {clase.completas}
                </td>
                <td style={{ textAlign: "right", padding: "8px" }}>
                  {clase.incompletas}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4>Alcance de esta auditoría</h4>
      <p>
        Las mediciones IMU se mantienen fuera del cálculo
        de las siete modalidades porque tienen una estructura
        documental distinta. Tampoco se cuentan los archivos
        auxiliares INFO como muestras.
      </p>
      <p>
        Los resultados reflejan exclusivamente los metadatos
        importados en este navegador. No certifican la
        integridad del contenido audiovisual, la calidad
        lingüística ni los permisos de entrenamiento.
      </p>
    </section>
  );
}
