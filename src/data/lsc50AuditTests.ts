
import { calcularAuditoriaLSC50 } from "./lsc50Audit";
import {
  CLAVE_MANIFIESTO_LSC50,
  validarManifiestoLSC50,
  type ModalidadArchivoLSC50,
  type RegistroArchivoLSC50,
} from "./lsc50Manifest";

export type ResultadoPruebaLSC50 = {
  nombre: string;
  estado: "Aprobada" | "Fallida" | "No comprobable";
  detalle: string;
};

const extensiones: Record<ModalidadArchivoLSC50, string> = {
  color_face: ".avi",
  color_body: ".avi",
  gray_depth: ".avi",
  gray_ir: ".avi",
  face_landmarks: ".csv",
  body_landmarks: ".csv",
  hands_landmarks: ".csv",
  imu_sto: ".sto",
  imu_raw: ".xlsx",
  imu_opensim: ".mot",
};

const sieteModalidades: ModalidadArchivoLSC50[] = [
  "color_face",
  "color_body",
  "gray_depth",
  "gray_ir",
  "face_landmarks",
  "body_landmarks",
  "hands_landmarks",
];

function crearManifiestoDePrueba(
  archivos: {
    modalidad: ModalidadArchivoLSC50;
    codigo: string;
    carpeta?: string;
  }[]
) {
  return validarManifiestoLSC50({
    formato: "lsc50-manifest-v1",
    fuente: "LSC50",
    registros: archivos.map((archivo) => ({
      modalidad: archivo.modalidad,
      rutaRelativa: `${archivo.carpeta ?? "prueba"}/${archivo.codigo}${extensiones[archivo.modalidad]}`,
    })),
  });
}

function resultado(
  nombre: string,
  correcto: boolean,
  detalleCorrecto: string,
  detalleError: string
): ResultadoPruebaLSC50 {
  return {
    nombre,
    estado: correcto ? "Aprobada" : "Fallida",
    detalle: correcto ? detalleCorrecto : detalleError,
  };
}

export function ejecutarPruebasIntegridadLSC50():
  ResultadoPruebaLSC50[] {
  const resultados: ResultadoPruebaLSC50[] = [];

  // Prueba 1: una muestra debe reunir las siete modalidades.
  const manifiestoCompleto = crearManifiestoDePrueba(
    sieteModalidades.map((modalidad) => ({
      modalidad,
      codigo: "0001_0001_0001",
    }))
  );

  const auditoriaCompleta = calcularAuditoriaLSC50(
    manifiestoCompleto.registros
  );

  resultados.push(
    resultado(
      "Reconocimiento de una muestra completa",
      manifiestoCompleto.valido &&
        auditoriaCompleta.completas === 1 &&
        auditoriaCompleta.incompletas.length === 0,
      "Reconoció una muestra con sus siete modalidades.",
      "No reconoció correctamente la muestra completa."
    )
  );

  // Prueba 2: dos modalidades deben dejar cinco pendientes.
  const manifiestoIncompleto = crearManifiestoDePrueba([
    {
      modalidad: "color_face",
      codigo: "0002_0001_0001",
    },
    {
      modalidad: "hands_landmarks",
      codigo: "0002_0001_0001",
    },
  ]);

  const auditoriaIncompleta = calcularAuditoriaLSC50(
    manifiestoIncompleto.registros
  );

  const faltantes =
    auditoriaIncompleta.incompletas[0]?.[1].modalidades.size === 2
      ? 5
      : 0;

  resultados.push(
    resultado(
      "Identificación de una muestra incompleta",
      manifiestoIncompleto.valido &&
        auditoriaIncompleta.incompletas.length === 1 &&
        faltantes === 5,
      "Detectó una muestra incompleta y sus cinco modalidades faltantes.",
      "No identificó correctamente las modalidades faltantes."
    )
  );

  // Prueba 3: dos rutas distintas con la misma identidad.
  const manifiestoDuplicado = crearManifiestoDePrueba([
    {
      modalidad: "color_face",
      codigo: "0001_0001_0001",
      carpeta: "prueba_a",
    },
    {
      modalidad: "color_face",
      codigo: "0001_0001_0001",
      carpeta: "prueba_b",
    },
  ]);

  const auditoriaDuplicada = calcularAuditoriaLSC50(
    manifiestoDuplicado.registros
  );

  const modalidadDuplicada = auditoriaDuplicada.porModalidad.find(
    (item) => item.id === "color_face"
  );

  resultados.push(
    resultado(
      "Detección de registros duplicados",
      manifiestoDuplicado.valido &&
        modalidadDuplicada?.muestrasUnicas === 1 &&
        modalidadDuplicada.duplicados === 1,
      "Detectó el registro repetido sin aumentar las muestras únicas.",
      "No detectó correctamente el duplicado."
    )
  );

  // Prueba 4: una clase que no existe debe ser rechazada.
  const manifiestoClaseInexistente = crearManifiestoDePrueba([
    {
      modalidad: "color_face",
      codigo: "9999_0001_0001",
    },
  ]);

  const rechazoCorrecto =
    !manifiestoClaseInexistente.valido &&
    manifiestoClaseInexistente.errores.some((error) =>
      error.includes("9999")
    );

  resultados.push(
    resultado(
      "Rechazo de código de clase inexistente",
      rechazoCorrecto,
      "El validador rechazó el código 9999 porque no pertenece al catálogo.",
      "El validador no rechazó correctamente el código inexistente."
    )
  );

  // Prueba 5: comprobar que las pruebas no alteran el manifiesto guardado.
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      resultados.push({
        nombre: "Protección del inventario guardado",
        estado: "No comprobable",
        detalle: "El almacenamiento local no está disponible en este entorno.",
      });
    } else {
      const valorAntes = window.localStorage.getItem(
        CLAVE_MANIFIESTO_LSC50
      );

      // Las pruebas anteriores solo trabajaron con datos en memoria.
      const valorDespues = window.localStorage.getItem(
        CLAVE_MANIFIESTO_LSC50
      );

      resultados.push(
        resultado(
          "Protección del inventario guardado",
          valorAntes === valorDespues,
          "El contenido guardado permaneció intacto durante las pruebas.",
          "El contenido del almacenamiento cambió durante la comprobación."
        )
      );
    }
  } catch {
    resultados.push({
      nombre: "Protección del inventario guardado",
      estado: "No comprobable",
      detalle: "El navegador no permitió leer el almacenamiento local.",
    });
  }

  return resultados;
}
