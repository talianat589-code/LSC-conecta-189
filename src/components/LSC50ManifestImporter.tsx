
import { useState, type ChangeEvent } from "react";
import {
  agregarRegistrosManifiestoLSC50,
  cargarManifiestoLSC50,
  validarManifiestoLSC50,
  type RegistroArchivoLSC50,
} from "../data/lsc50Manifest";

export default function LSC50ManifestImporter() {
  const [registros, setRegistros] = useState<
    RegistroArchivoLSC50[]
  >(() => cargarManifiestoLSC50());

  const [errores, setErrores] = useState<string[]>([]);
  const [mensaje, setMensaje] = useState("");
  const [procesando, setProcesando] = useState(false);

  async function importarArchivo(
    evento: ChangeEvent<HTMLInputElement>
  ) {
    const archivo = evento.target.files?.[0];

    setErrores([]);
    setMensaje("");

    if (!archivo) return;

    if (archivo.size > 10 * 1024 * 1024) {
      setMensaje(
        "El manifiesto supera el límite permitido de 10 MB."
      );
      evento.target.value = "";
      return;
    }

    setProcesando(true);

    try {
      const texto = await archivo.text();
      const contenido: unknown = JSON.parse(texto);

      const resultado = validarManifiestoLSC50(contenido);

      if (!resultado.valido) {
        setErrores(resultado.errores);
        setMensaje(
          "No se importaron registros porque el manifiesto contiene errores."
        );
        return;
      }

      const resultadoGuardado =
        agregarRegistrosManifiestoLSC50(
          resultado.registros
        );

      if (!resultadoGuardado.guardado) {
        setMensaje(
          "No se pudieron guardar los registros. Comprueba el almacenamiento disponible."
        );
        return;
      }

      setRegistros(cargarManifiestoLSC50());

      setMensaje(
        `Importación completada: ${resultadoGuardado.agregados} registros nuevos y ${resultadoGuardado.duplicados} duplicados omitidos.`
      );

      if (resultado.advertencias.length > 0) {
        setErrores(resultado.advertencias);
      }
    } catch {
      setMensaje(
        "No se pudo leer el archivo. Debe ser un manifiesto JSON válido."
      );
    } finally {
      setProcesando(false);
      evento.target.value = "";
    }
  }

  const porModalidad = registros.reduce<
    Record<string, number>
  >((resumen, registro) => {
    resumen[registro.modalidad] =
      (resumen[registro.modalidad] ?? 0) + 1;

    return resumen;
  }, {});

  return (
    <section className="lsc50-manifest-importer">
      <h3>Importación de archivos originales</h3>

      <p>
        Importa un manifiesto JSON con las rutas y los
        nombres originales de los archivos LSC50.
        El sistema verificará su estructura antes de
        guardarlos.
      </p>

      <label htmlFor="lsc50-manifest-file">
        Seleccionar manifiesto JSON
      </label>

      <input
        id="lsc50-manifest-file"
        type="file"
        accept=".json,application/json"
        onChange={importarArchivo}
        disabled={procesando}
      />

      {procesando && (
        <p>Verificando manifiesto...</p>
      )}

      {mensaje && (
        <p role="status" aria-live="polite">
          {mensaje}
        </p>
      )}

      {errores.length > 0 && (
        <div role="alert">
          <strong>Observaciones de validación</strong>
          <ul>
            {errores.slice(0, 30).map((error, indice) => (
              <li key={`${indice}-${error}`}>
                {error}
              </li>
            ))}
          </ul>
          {errores.length > 30 && (
            <p>
              Se muestran los primeros 30 mensajes.
            </p>
          )}
        </div>
      )}

      <div className="lsc50-manifest-summary">
        <h4>Archivos registrados localmente</h4>

        <p>
          <strong>{registros.length}</strong> registros
          individuales incorporados.
        </p>

        {Object.keys(porModalidad).length === 0 ? (
          <p>
            Todavía no hay archivos originales registrados.
          </p>
        ) : (
          <ul>
            {Object.entries(porModalidad).map(
              ([modalidad, cantidad]) => (
                <li key={modalidad}>
                  {modalidad}: {cantidad}
                </li>
              )
            )}
          </ul>
        )}
      </div>

      <p>
        <strong>Protección:</strong> este importador guarda
        metadatos y rutas, no copia ni sube los videos
        originales. Los registros quedan en el almacenamiento
        local de este navegador.
      </p>

      <p>
        Los archivos auxiliares de IMU/INFO no se importan
        con este formato porque no siguen necesariamente
        el patrón de identificación de las muestras.
      </p>
    </section>
  );
}
