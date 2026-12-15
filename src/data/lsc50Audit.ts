
import { etiquetasLSC50 } from "./lsc50Labels";
import type { ModalidadArchivoLSC50, RegistroArchivoLSC50 } from "./lsc50Manifest";

export const modalidadesMuestra: {
  id: ModalidadArchivoLSC50;
  nombre: string;
  esperados: number;
}[] = [
  { id: "color_face", nombre: "Vídeo RGB del rostro", esperados: 1000 },
  { id: "color_body", nombre: "Vídeo RGB del cuerpo", esperados: 1000 },
  { id: "gray_depth", nombre: "Vídeo de profundidad", esperados: 1000 },
  { id: "gray_ir", nombre: "Vídeo infrarrojo", esperados: 1000 },
  { id: "face_landmarks", nombre: "Landmarks del rostro", esperados: 1000 },
  { id: "body_landmarks", nombre: "Landmarks del cuerpo", esperados: 1000 },
  { id: "hands_landmarks", nombre: "Landmarks de las manos", esperados: 1000 },
];

export type GrupoMuestraLSC50 = {
  codigoClase: string;
  modalidades: Set<ModalidadArchivoLSC50>;
};

export function obtenerClaveMuestraLSC50(
  registro: RegistroArchivoLSC50
): string {
  return [
    registro.codigoClase,
    registro.codigoParticipante,
    registro.codigoRepeticion,
  ].join("_");
}

export function calcularAuditoriaLSC50(
  registros: RegistroArchivoLSC50[]
) {
  const grupos = new Map<string, GrupoMuestraLSC50>();

  const porModalidad = modalidadesMuestra.map((modalidad) => {
    const archivos = registros.filter(
      (registro) => registro.modalidad === modalidad.id
    );

    const frecuencias = new Map<string, number>();

    for (const registro of archivos) {
      const clave = obtenerClaveMuestraLSC50(registro);

      frecuencias.set(
        clave,
        (frecuencias.get(clave) ?? 0) + 1
      );

      const grupo = grupos.get(clave) ?? {
        codigoClase: registro.codigoClase,
        modalidades: new Set<ModalidadArchivoLSC50>(),
      };

      grupo.modalidades.add(registro.modalidad);
      grupos.set(clave, grupo);
    }

    const muestrasUnicas = frecuencias.size;

    const duplicados = Array.from(frecuencias.values()).reduce(
      (total, cantidad) => total + Math.max(0, cantidad - 1),
      0
    );

    return {
      ...modalidad,
      registrados: archivos.length,
      muestrasUnicas,
      duplicados,
      porcentaje: Math.min(
        100,
        (muestrasUnicas / modalidad.esperados) * 100
      ),
    };
  });

  const gruposMuestra = Array.from(grupos.entries());

  const completas = gruposMuestra.filter(
    ([, grupo]) =>
      grupo.modalidades.size === modalidadesMuestra.length
  ).length;

  const incompletas = gruposMuestra.filter(
    ([, grupo]) =>
      grupo.modalidades.size < modalidadesMuestra.length
  );

  const porClase = etiquetasLSC50.map((etiqueta) => {
    const muestras = gruposMuestra.filter(
      ([, grupo]) => grupo.codigoClase === etiqueta.codigo
    );

    const completasClase = muestras.filter(
      ([, grupo]) =>
        grupo.modalidades.size === modalidadesMuestra.length
    ).length;

    return {
      codigo: etiqueta.codigo,
      concepto: etiqueta.concepto,
      muestras: muestras.length,
      completas: completasClase,
      incompletas: muestras.length - completasClase,
    };
  });

  return {
    porModalidad,
    totalRegistros: registros.filter((registro) =>
      modalidadesMuestra.some(
        (modalidad) => modalidad.id === registro.modalidad
      )
    ).length,
    totalMuestras: grupos.size,
    completas,
    incompletas,
    porClase,
  };
}
