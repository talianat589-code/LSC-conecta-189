
import { useState } from "react";
import {
  ejecutarPruebasIntegridadLSC50,
  type ResultadoPruebaLSC50,
} from "../data/lsc50AuditTests";

export default function LSC50AuditTests() {
  const [resultados, setResultados] = useState<
    ResultadoPruebaLSC50[]
  >([]);
  const [ejecutadas, setEjecutadas] = useState(false);

  function ejecutarPruebas() {
    const nuevosResultados = ejecutarPruebasIntegridadLSC50();
    setResultados(nuevosResultados);
    setEjecutadas(true);
  }

  const aprobadas = resultados.filter(
    (prueba) => prueba.estado === "Aprobada"
  ).length;

  const fallidas = resultados.filter(
    (prueba) => prueba.estado === "Fallida"
  ).length;

  const noComprobables = resultados.filter(
    (prueba) => prueba.estado === "No comprobable"
  ).length;

  return (
    <section
      style={{
        border: "1px solid var(--border-color, #ccc)",
        borderRadius: "10px",
        padding: "14px",
        margin: "18px 0",
      }}
    >
      <h3>Pruebas controladas de integridad LSC50</h3>

      <p>
        Comprueba el funcionamiento de la auditoría con registros
        sintéticos creados temporalmente en memoria. Estas pruebas
        no incorporan muestras al inventario.
      </p>

      <button type="button" onClick={ejecutarPruebas}>
        Ejecutar pruebas de integridad
      </button>

      {!ejecutadas && (
        <p>
          Las pruebas todavía no se han ejecutado. Puedes iniciarlas
          cuando quieras.
        </p>
      )}

      {ejecutadas && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
              gap: "10px",
              margin: "16px 0",
            }}
          >
            <article>
              <strong>{aprobadas}</strong>
              <p>Aprobadas</p>
            </article>
            <article>
              <strong>{fallidas}</strong>
              <p>Fallidas</p>
            </article>
            <article>
              <strong>{noComprobables}</strong>
              <p>No comprobables</p>
            </article>
          </div>

          <h4>Resultado de cada prueba</h4>

          {resultados.map((prueba) => (
            <article
              key={prueba.nombre}
              style={{
                border: "1px solid var(--border-color, #ccc)",
                borderRadius: "8px",
                padding: "12px",
                marginBottom: "10px",
              }}
            >
              <strong>{prueba.nombre}</strong>
              <p>
                <strong>Estado:</strong> {prueba.estado}
              </p>
              <p>{prueba.detalle}</p>
            </article>
          ))}

          <p>
            <strong>Resumen:</strong> {aprobadas} de{" "}
            {resultados.length} pruebas aprobadas.
          </p>
        </>
      )}
    </section>
  );
}
