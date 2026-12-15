
import { useMemo, useState } from "react";
import { etiquetasLSC50 } from "../data/lsc50Labels";

import LSC50ManifestImporter from "./LSC50ManifestImporter";

import LSC50CoverageAudit from "./LSC50CoverageAudit";

import LSC50AuditTests from "./LSC50AuditTests";

const modalidades = [
  {
    nombre: "Vídeos RGB del rostro",
    cantidad: 1000,
    formato: ".avi",
  },
  {
    nombre: "Vídeos RGB del cuerpo",
    cantidad: 1000,
    formato: ".avi",
  },
  {
    nombre: "Vídeos de profundidad",
    cantidad: 1000,
    formato: ".avi",
  },
  {
    nombre: "Vídeos infrarrojos",
    cantidad: 1000,
    formato: ".avi",
  },
  {
    nombre: "Landmarks del rostro",
    cantidad: 1000,
    formato: ".csv",
  },
  {
    nombre: "Landmarks del cuerpo",
    cantidad: 1000,
    formato: ".csv",
  },
  {
    nombre: "Landmarks de las manos",
    cantidad: 1000,
    formato: ".csv",
  },
  {
    nombre: "Mediciones inerciales IMU",
    cantidad: 250,
    formato: "STO / RAW / MOT",
  },
];

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CO")
    .trim();
}

export default function LSC50Inventory() {
  const [busqueda, setBusqueda] = useState("");

  const etiquetasFiltradas = useMemo(() => {
    const consulta = normalizar(busqueda);

    if (!consulta) return etiquetasLSC50;

    return etiquetasLSC50.filter(
      (etiqueta) =>
        normalizar(etiqueta.codigo).includes(consulta) ||
        normalizar(etiqueta.concepto).includes(consulta)
    );
  }, [busqueda]);

  const totalVideos = modalidades
    .filter((item) => item.formato === ".avi")
    .reduce((total, item) => total + item.cantidad, 0);

  const totalLandmarks = modalidades
    .filter((item) => item.formato === ".csv")
    .reduce((total, item) => total + item.cantidad, 0);

  return (
    <section className="lsc50-inventory">
      <h2>Inventario maestro del conjunto LSC50</h2>

      <p>
        Registro de las clases, modalidades y estructura
        documental del conjunto de datos de Lengua de
        Señas Colombiana LSC50.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
          gap: "12px",
          margin: "18px 0",
        }}
      >
        {[
          ["50", "Clases de señas"],
          [totalVideos.toLocaleString("es-CO"), "Vídeos publicados"],
          [totalLandmarks.toLocaleString("es-CO"), "Archivos CSV publicados"],
          ["250", "Mediciones IMU publicadas"],
        ].map(([valor, titulo]) => (
          <article
            key={titulo}
            style={{
              padding: "14px",
              border: "1px solid var(--border-color, #ccc)",
              borderRadius: "10px",
            }}
          >
            <strong style={{ display: "block", fontSize: "1.4rem" }}>
              {valor}
            </strong>
            <span>{titulo}</span>
          </article>
        ))}
      </div>

      <LSC50ManifestImporter />

<LSC50CoverageAudit />

<LSC50AuditTests />

      <h3>Modalidades documentadas</h3>

      <p>
        Cantidades informadas por la publicación científica.
        No representan archivos que ya estén almacenados
        dentro de LSC Conecta.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "8px" }}>
                Modalidad
              </th>
              <th style={{ textAlign: "right", padding: "8px" }}>
                Cantidad publicada
              </th>
              <th style={{ textAlign: "left", padding: "8px" }}>
                Formato
              </th>
            </tr>
          </thead>
          <tbody>
            {modalidades.map((item) => (
              <tr key={item.nombre}>
                <td style={{ padding: "8px" }}>{item.nombre}</td>
                <td style={{ textAlign: "right", padding: "8px" }}>
                  {item.cantidad.toLocaleString("es-CO")}
                </td>
                <td style={{ padding: "8px" }}>{item.formato}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Catálogo de las 50 clases</h3>

      <label htmlFor="buscar-lsc50">
        Buscar por código o concepto
      </label>

      <input
        id="buscar-lsc50"
        type="search"
        value={busqueda}
        onChange={(evento) => setBusqueda(evento.target.value)}
        placeholder="Ejemplo: 0001 o buenos días"
        style={{
          display: "block",
          width: "100%",
          padding: "10px",
          margin: "8px 0 16px",
          boxSizing: "border-box",
        }}
      />

      <p>
        Mostrando {etiquetasFiltradas.length} de{" "}
        {etiquetasLSC50.length} clases.
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "10px",
        }}
      >
        {etiquetasFiltradas.map((etiqueta) => (
          <article
            key={etiqueta.codigo}
            style={{
              border: "1px solid var(--border-color, #ccc)",
              borderRadius: "8px",
              padding: "12px",
            }}
          >
            <strong>{etiqueta.codigo}</strong>
            <p style={{ margin: "6px 0" }}>
              {etiqueta.concepto}
            </p>
            <small>
              Archivo original: pendiente de inventariar
            </small>
          </article>
        ))}
      </div>

      {etiquetasFiltradas.length === 0 && (
        <p>No se encontraron clases con esa búsqueda.</p>
      )}

      <h3>Regla de identificación de archivos</h3>

      <p>
        La publicación utiliza identificadores que representan
        la clase, el participante y la repetición:
      </p>

      <p>
        <strong>CCCC_PPPP_RRRR</strong>
      </p>

      <p>
        Ejemplo documentado: <code>0001_0002_0003</code>.
        No se deben inventar identificadores ni asignar
        archivos a una clase sin comprobar su nombre original.
      </p>

      <h3>Estado de incorporación en LSC Conecta</h3>

      <p>
        <strong>Catálogo de clases:</strong> disponible para consulta.
      </p>

      <p>
        <strong>Importador de manifiestos:</strong>{" "}
        disponible para registrar archivos originales
        mediante sus metadatos y rutas.
      </p>

      <p>
        <strong>Archivos originales:</strong>{" "}
        únicamente se consideran registrados cuando sus
        metadatos han sido incorporados correctamente.
        Los videos originales no se almacenan ni descargan
        automáticamente en LSC Conecta.
      </p>

      <p>
        <strong>Validación lingüística:</strong> independiente
        y pendiente para cada concepto que corresponda.
      </p>

      <p>
        <strong>Entrenamiento de IA:</strong> no autorizado
        automáticamente por aparecer en este inventario.
      </p>

      <p>
        Este módulo es un inventario documental. No descarga
        vídeos, no altera las muestras y no habilita datos
        para entrenamiento.
      </p>

      <p>
        Fuente del conjunto:{" "}
        <a
          href="https://doi.org/10.6084/m9.figshare.27383016"
          target="_blank"
          rel="noopener noreferrer"
        >
          LSC50 en Figshare
        </a>
      </p>

      <p>
        Publicación científica:{" "}
        <a
          href="https://doi.org/10.1038/s41597-024-04172-5"
          target="_blank"
          rel="noopener noreferrer"
        >
          Scientific Data (2024)
        </a>
      </p>
    </section>
  );
}
