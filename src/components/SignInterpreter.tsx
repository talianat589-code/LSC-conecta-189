
import { useCallback, useRef, useState } from "react";
import HandCamera from "./HandCamera";

import {
  agregarRegistroGesto,
  crearRegistroGesto,
  formatearFechaGesto,
  type RegistroGestoLSC,
} from "../data/lscGestureHistory";
import {
  agregarMuestra,
  crearSecuencia,
  crearIdSesion,
  guardarSecuencia,
  cargarSecuencias,
  persistirSecuencias,
  borrarSecuenciasGuardadas,
  MAX_PASOS_SECUENCIA,
  type MuestraGesto,
  type SecuenciaDetectada,
} from "../data/lscSequenceEngine";
import {
  extraerCaracteristicasMano,
  calcularCambioMovimiento,
  agregarFotogramaMovimiento,
  calcularDesplazamientoMuneca,
  resumirMovimiento,
  type FotogramaMovimientoLSC,
} from "../data/lscMotionFeatures";

import {
  cargarSegmentosMovimiento,
  guardarSegmentosMovimiento,
  agregarSegmentoMovimiento,
  eliminarSegmentoMovimiento,
  exportarBibliotecaMovimiento,
  analizarCalidadCaptura,
  type SegmentoMovimientoGuardado,
} from "../data/lscMotionDataset";

type Landmark = {
  x: number;
  y: number;
  z: number;
};

type Gesto = {
  nombre: string;
  descripcion: string;
};

type FotogramaSegmentoLSC = {
  tiempoMs: number;
  cambioPostura: number;
  desplazamientoMuneca: number;
  caracteristicas: number[];

  posicionMuneca: {
    x: number;
    y: number;
    z: number;
  };
};

type SegmentoMovimientoLSC = {
  id: string;
  inicio: number;
  fin: number;
  fotogramas: number;
  movimientoMaximo: number;
  trayectoria: FotogramaSegmentoLSC[];
  lado: "Left" | "Right" | "No identificado";
  estado: "experimental";
  estadoValidacion: "no_validado_linguisticamente";
  calidadCaptura?: "alta" | "media" | "baja";
  intervaloPromedioMs?: number;
  intervaloMaximoMs?: number;
  frecuenciaPromedioFps?: number;
  porcentajeCaracteristicasValidas?: number;
  observacionesCalidad?: string[];
};

const UMBRAL_INICIO_MOVIMIENTO = 0.018;
const UMBRAL_FIN_MOVIMIENTO = 0.008;
const FOTOGRAMAS_QUIETUD_PARA_CERRAR = 3;

function clasificarGesto(mano: Landmark[]): Gesto {
  if (mano.length < 21) {
    return {
      nombre: "Analizando",
      descripcion: "No hay suficientes puntos de referencia.",
    };
  }

  const puntas = [8, 12, 16, 20];
  const articulaciones = [6, 10, 14, 18];

  const dedosArriba = puntas.map(
    (punta, indice) =>
      mano[punta].y < mano[articulaciones[indice]].y
  );

  const cantidadArriba = dedosArriba.filter(Boolean).length;

  if (cantidadArriba === 4) {
    return {
      nombre: "Mano abierta",
      descripcion: "Se observan cuatro dedos extendidos.",
    };
  }

  if (cantidadArriba === 0) {
    return {
      nombre: "Puño",
      descripcion: "No se observan los cuatro dedos extendidos.",
    };
  }

  if (
    dedosArriba[0] &&
    !dedosArriba[1] &&
    !dedosArriba[2] &&
    !dedosArriba[3]
  ) {
    return {
      nombre: "Índice extendido",
      descripcion: "El índice parece extendido.",
    };
  }

  return {
    nombre: "Gesto no identificado",
    descripcion: "La posición no coincide con los gestos básicos.",
  };
}

export default function SignInterpreter() {
  const [camara, setCamara] = useState<
    "user" | "environment"
  >("environment");

  const [cantidadManos, setCantidadManos] = useState(0);
  const [resumenMovimiento, setResumenMovimiento] = useState({
    cantidadFotogramas: 0,
    duracionMs: 0,
    movimientoPromedio: 0,
    movimientoMaximo: 0,
    desplazamientoPromedio: 0,
    desplazamientoMaximo: 0,
  });

const fotogramasMovimientoRef =
  useRef<FotogramaMovimientoLSC[]>([]);
  
  const [segmentosMovimiento, setSegmentosMovimiento] =
  useState<SegmentoMovimientoGuardado[]>(() =>
    cargarSegmentosMovimiento()
  );

  const segmentoActivoRef = useRef<{
    inicio: number;
    ultimoMovimiento: number;
    fotogramas: number;
    movimientoMaximo: number;
    fotogramasQuietud: number;
    trayectoria: FotogramaSegmentoLSC[];
    lado: "Left" | "Right" | "No identificado";
  } | null>(null);

const caracteristicasAnterioresRef =
  useRef<number[] | null>(null);
  const posicionMunecaAnteriorRef =
  useRef<Landmark | null>(null);

const ultimoFotogramaRef = useRef(0);

const [secuencias, setSecuencias] =
  useState<SecuenciaDetectada[]>(() => cargarSecuencias());

const secuenciasRef = useRef<SecuenciaDetectada[]>(secuencias);

const muestrasRef = useRef<MuestraGesto[]>([]);

const idSesionActivaRef = useRef("");

const capturaSecuenciaActivaRef = useRef(false);

const [capturaSecuenciaActiva, setCapturaSecuenciaActiva] =
  useState(false);

const [cantidadMuestrasSesion, setCantidadMuestrasSesion] =
  useState(0);

  const [historial, setHistorial] = useState<RegistroGestoLSC[]>([]);
const ultimoGestoGuardado = useRef("");
  const [resultado, setResultado] = useState<Gesto>({
    nombre: "Esperando las manos",
    descripcion: "Coloca una mano dentro de la imagen.",
  });

  const [estado, setEstado] = useState(
    "Esperando detección..."
  );

  const candidatoRef = useRef("");
  const repeticionesRef = useRef(0);

  const manejarDeteccion = useCallback(
    (
      manos: Landmark[][],
      lados: (
        | "Left"
        | "Right"
        | "No identificado"
      )[] = []
    ) => {
      const manoPrincipal = manos[0];
      const ahora = Date.now();
      
      if (!manoPrincipal) {
        const segmentoActual = segmentoActivoRef.current;
      
        if (segmentoActual) {
          const segmentoCerrado: SegmentoMovimientoLSC = {
            id: `${segmentoActual.inicio}-${ahora}`,
            inicio: segmentoActual.inicio,
            fin: segmentoActual.ultimoMovimiento,
            fotogramas: segmentoActual.fotogramas,
            movimientoMaximo: segmentoActual.movimientoMaximo,
            trayectoria: segmentoActual.trayectoria,
            ...analizarCalidadCaptura(
              segmentoActual.trayectoria
            ),
lado: segmentoActual.lado,
estado: "experimental",
estadoValidacion: "no_validado_linguisticamente",
          };

          setSegmentosMovimiento((actuales) => {
            const actualizados = agregarSegmentoMovimiento(
              actuales,
              segmentoCerrado
            );
          
            guardarSegmentosMovimiento(actualizados);
          
            return actualizados;
          });
      
          segmentoActivoRef.current = null;
        }
      
        caracteristicasAnterioresRef.current = null;
        posicionMunecaAnteriorRef.current = null;
        ultimoFotogramaRef.current = 0;
      }

      else if (ahora - ultimoFotogramaRef.current >= 120) {
        const caracteristicas =
          extraerCaracteristicasMano(manoPrincipal);
      
        if (caracteristicas) {
          const movimiento = calcularCambioMovimiento(
            caracteristicasAnterioresRef.current,
            caracteristicas
          );
          
          const desplazamiento = calcularDesplazamientoMuneca(
            posicionMunecaAnteriorRef.current,
            manoPrincipal[0]
          );
          
          const nuevosFotogramas = agregarFotogramaMovimiento(
            fotogramasMovimientoRef.current,
            caracteristicas,
            movimiento,
            ahora,
            desplazamiento
          );
          
          posicionMunecaAnteriorRef.current = {
            x: manoPrincipal[0].x,
            y: manoPrincipal[0].y,
            z: manoPrincipal[0].z,
          };
      
          fotogramasMovimientoRef.current = nuevosFotogramas;
          caracteristicasAnterioresRef.current = caracteristicas;
          ultimoFotogramaRef.current = ahora;
      
          setResumenMovimiento(
            resumirMovimiento(nuevosFotogramas)
          );
          
const actividad = Math.max(movimiento, desplazamiento);
const segmentoActual = segmentoActivoRef.current;

const crearFotogramaSegmento = (
  inicio: number
): FotogramaSegmentoLSC => ({
  tiempoMs: ahora - inicio,
  cambioPostura: movimiento,
  desplazamientoMuneca: desplazamiento,
  caracteristicas: [...caracteristicas],

  posicionMuneca: {
    x: manoPrincipal[0].x,
    y: manoPrincipal[0].y,
    z: manoPrincipal[0].z,
  },
});

if (actividad >= UMBRAL_INICIO_MOVIMIENTO) {
  if (!segmentoActual) {
    segmentoActivoRef.current = {
      inicio: ahora,
      ultimoMovimiento: ahora,
      fotogramas: 1,
      lado:
      lados[0] === "Left" || lados[0] === "Right"
        ? lados[0]
        : "No identificado",
      movimientoMaximo: actividad,
      fotogramasQuietud: 0,
      trayectoria: [crearFotogramaSegmento(ahora)],
    };
  } else {
    segmentoActual.ultimoMovimiento = ahora;
    segmentoActual.fotogramas += 1;
    segmentoActual.movimientoMaximo = Math.max(
      segmentoActual.movimientoMaximo,
      actividad
    );
    segmentoActual.fotogramasQuietud = 0;
    segmentoActual.trayectoria.push(
      crearFotogramaSegmento(segmentoActual.inicio)
    );
  }
} else if (segmentoActual) {
  segmentoActual.fotogramasQuietud += 1;
  segmentoActual.trayectoria.push(
    crearFotogramaSegmento(segmentoActual.inicio)
  );

  if (
    actividad < UMBRAL_FIN_MOVIMIENTO &&
    segmentoActual.fotogramasQuietud >=
      FOTOGRAMAS_QUIETUD_PARA_CERRAR
  ) {
    const segmentoCerrado: SegmentoMovimientoLSC = {
      id: `${segmentoActual.inicio}-${ahora}`,
      inicio: segmentoActual.inicio,
      fin: segmentoActual.ultimoMovimiento,
      fotogramas: segmentoActual.fotogramas,
      movimientoMaximo: segmentoActual.movimientoMaximo,
      trayectoria: segmentoActual.trayectoria,
      ...analizarCalidadCaptura(
        segmentoActual.trayectoria
      ),
lado: segmentoActual.lado,
estado: "experimental",
estadoValidacion: "no_validado_linguisticamente",
    };

    setSegmentosMovimiento((actuales) => {
      const actualizados = agregarSegmentoMovimiento(
        actuales,
        segmentoCerrado
      );
    
      guardarSegmentosMovimiento(actualizados);
    
      return actualizados;
    });

    segmentoActivoRef.current = null;
  }
}

        }
      }
      
      setCantidadManos(manos.length);

      if (manos.length === 0) {
        candidatoRef.current = "";
        repeticionesRef.current = 0;
        setEstado("No se detectan manos.");
        return;
      }

      const gesto = clasificarGesto(manos[0]);

      if (gesto.nombre === candidatoRef.current) {
        repeticionesRef.current += 1;
      } else {
        candidatoRef.current = gesto.nombre;
        repeticionesRef.current = 1;
      }

      setEstado(
        manos.length > 1
          ? "Se detectaron varias manos; se analiza la primera."
          : "Mano detectada."
      );

      
if (repeticionesRef.current >= 4) {
  setResultado(gesto);

  if (ultimoGestoGuardado.current !== gesto.nombre) {
    ultimoGestoGuardado.current = gesto.nombre;

    const registro = crearRegistroGesto(gesto.nombre);

    setHistorial((actual) =>
      agregarRegistroGesto(actual, registro)
    );

    
    if (capturaSecuenciaActivaRef.current) {
      if (
        muestrasRef.current.length >= MAX_PASOS_SECUENCIA
      ) {
        setEstado(
          `Se alcanzó el máximo de ${MAX_PASOS_SECUENCIA} posturas. Finaliza y guarda esta sesión.`
        );
      } else {
        const muestrasActualizadas = agregarMuestra(
          muestrasRef.current,
          gesto.nombre
        );

        muestrasRef.current = muestrasActualizadas;

        setCantidadMuestrasSesion(
          muestrasActualizadas.length
        );

        if (
          muestrasActualizadas.length === MAX_PASOS_SECUENCIA
        ) {
          setEstado(
            `Se alcanzó el máximo de ${MAX_PASOS_SECUENCIA} posturas. Finaliza y guarda esta sesión.`
          );
        }
      }
    }

  }
}
    },
    []
  );


  const segmentosEvaluados = segmentosMovimiento.filter(
    (segmento) =>
      typeof segmento.calidadCaptura === "string" &&
      typeof segmento.frecuenciaPromedioFps === "number" &&
      typeof segmento.porcentajeCaracteristicasValidas === "number"
  );

  const resumenCalidadCaptura = {
    alta: segmentosEvaluados.filter(
      (segmento) => segmento.calidadCaptura === "alta"
    ).length,

    media: segmentosEvaluados.filter(
      (segmento) => segmento.calidadCaptura === "media"
    ).length,

    baja: segmentosEvaluados.filter(
      (segmento) => segmento.calidadCaptura === "baja"
    ).length,

    fpsPromedio:
      segmentosEvaluados.length > 0
        ? segmentosEvaluados.reduce(
            (suma, segmento) =>
              suma + segmento.frecuenciaPromedioFps!,
            0
          ) / segmentosEvaluados.length
        : 0,

    caracteristicasPromedio:
      segmentosEvaluados.length > 0
        ? segmentosEvaluados.reduce(
            (suma, segmento) =>
              suma + segmento.porcentajeCaracteristicasValidas!,
            0
          ) / segmentosEvaluados.length
        : 0,
  };

  return (
    <section className="sign-interpreter">
      <h2>Entender señas</h2>

      <p>
        Coloca la mano frente a la cámara con buena iluminación.
      </p>

      <button
        type="button"
        onClick={() => {
          setCamara((actual) =>
            actual === "environment" ? "user" : "environment"
          );
          candidatoRef.current = "";
          repeticionesRef.current = 0;
          setEstado("Cambiando cámara...");
        }}
      >
        🔄 Cambiar a cámara{" "}
        {camara === "environment" ? "frontal" : "posterior"}
      </button>

      <HandCamera
        key={camara}
        facingMode={camara}
        onDetection={manejarDeteccion}
      />

      <div role="status" aria-live="polite">
        <p><strong>Manos detectadas:</strong> {cantidadManos}</p>
        <p><strong>Gesto estimado:</strong> {resultado.nombre}</p>
        <p>{resultado.descripcion}</p>
        <p>{estado}</p>
      </div>

      <section className="sign-basic-gesture-note">
  <h3>Alcance del reconocimiento</h3>

  <p>
    La cámara está identificando posturas básicas
    de la mano mediante puntos de referencia.
  </p>

  <p>
    Esta detección es experimental y no representa
    el reconocimiento de una seña completa de LSC.
  </p>

  <p>
    Para identificar una seña necesitamos analizar
    su configuración manual, orientación, ubicación,
    movimiento, expresión y contexto comunicativo,
    además de contar con referencias lingüísticas
    revisadas.
  </p>

  <p>
    No se asignará una traducción cuando esos
    elementos todavía no estén validados.
  </p>
</section>

      <section>
  <h3>Historial de gestos detectados</h3>

  {historial.length === 0 ? (
    <p>Los gestos detectados aparecerán aquí.</p>
  ) : (
    <>
      <button
        type="button"
        onClick={() =>
          setHistorial([])
        }
      >
        Borrar historial
      </button>

      <ul>
        {historial.map((registro) => (
          <li key={registro.id}>
            <strong>{registro.gesto}</strong>
            <p>{formatearFechaGesto(registro.fecha)}</p>
            <small>Resultado experimental</small>
          </li>
        ))}
      </ul>
    </>
  )}
</section>

<section className="sign-sequence-session">
  <h3>Captura de secuencias por sesión</h3>

  <p>
    Cada sesión registra una secuencia independiente.
    Las muestras son experimentales y no representan
    todavía señas lingüísticamente identificadas.
  </p>

  <p>
    Cada sesión admite hasta {MAX_PASOS_SECUENCIA} posturas
    diferentes. Al alcanzar el límite, debes finalizar y
    guardar antes de comenzar otra sesión.
  </p>

  {!capturaSecuenciaActiva ? (
    <button
      type="button"
      onClick={() => {
        muestrasRef.current = [];
        ultimoGestoGuardado.current = "";
        setCantidadMuestrasSesion(0);

        idSesionActivaRef.current = crearIdSesion();

        capturaSecuenciaActivaRef.current = true;
        setCapturaSecuenciaActiva(true);

        setEstado("Captura de secuencia iniciada.");
      }}
    >
      Iniciar captura
    </button>
  ) : (
    <>
      <p>
        <strong>Captura activa.</strong>
      </p>

      <p>
      Posturas registradas: {cantidadMuestrasSesion} / {MAX_PASOS_SECUENCIA}
      </p>

      <button
        type="button"
        
        onClick={() => {
          const nuevaSecuencia = crearSecuencia(
            muestrasRef.current,
            idSesionActivaRef.current
          );

          if (!nuevaSecuencia) {
            capturaSecuenciaActivaRef.current = false;
            setCapturaSecuenciaActiva(false);

            muestrasRef.current = [];
            setCantidadMuestrasSesion(0);
            ultimoGestoGuardado.current = "";

            idSesionActivaRef.current = "";

            setEstado(
              "La captura terminó, pero se necesitan al menos dos posturas diferentes para crear una secuencia."
            );

            return;
          }

          const secuenciasActualizadas = guardarSecuencia(
            secuenciasRef.current,
            nuevaSecuencia
          );

          const guardado = persistirSecuencias(
            secuenciasActualizadas
          );

          if (!guardado) {
            setEstado(
              "No se pudo guardar la secuencia. La captura permanece activa para que puedas intentarlo nuevamente."
            );

            return;
          }

          secuenciasRef.current = secuenciasActualizadas;
          setSecuencias(secuenciasActualizadas);

          capturaSecuenciaActivaRef.current = false;
          setCapturaSecuenciaActiva(false);

          muestrasRef.current = [];
          setCantidadMuestrasSesion(0);
          ultimoGestoGuardado.current = "";

          idSesionActivaRef.current = "";

          setEstado(
            "Secuencia guardada correctamente en el almacenamiento local."
          );
        }}

      >
        Finalizar y guardar sesión
      </button>
    </>
  )}
</section>

<section className="sign-sequence-history">
  <h3>Secuencias de gestos</h3>

  <p>
    Se registran cambios de postura detectados por la cámara.
    Los resultados todavía son experimentales.
  </p>

  {secuencias.length === 0 ? (
    <p>Aún no hay secuencias completas.</p>
  ) : (
    <>
      <button
        type="button"
        
      onClick={() => {
        const borrado = borrarSecuenciasGuardadas();

        if (!borrado) {
          setEstado(
            "No se pudo borrar el historial guardado. Los datos siguen disponibles."
          );
          return;
        }

        secuenciasRef.current = [];
        setSecuencias([]);

        if (capturaSecuenciaActivaRef.current) {
          setEstado(
            "Historial borrado. La sesión de captura actual permanece intacta."
          );
        } else {
          setEstado("Historial de secuencias borrado.");
        }
      }}

      >
        Borrar secuencias guardadas
      </button>

      <ul>
        {secuencias.map((secuencia) => (
          <li key={secuencia.id}>
            <strong>
              {secuencia.pasos.join(" → ")}
            </strong>

            <p>
              Posturas registradas: {secuencia.pasos.length}
            </p>

            <p>
              Duración:{" "}
              {(
                (
                  Date.parse(secuencia.fin) -
                  Date.parse(secuencia.inicio)
                ) / 1000
              ).toFixed(1)}{" "}
              segundos
            </p>

            <p>
              Sesión:{" "}
              {secuencia.idSesion ?? "Registro anterior"}
            </p>

            <p>
              Inicio:{" "}
              {new Date(secuencia.inicio).toLocaleString("es-CO")}
            </p>

            <p>
              Finalización:{" "}
              {new Date(secuencia.fin).toLocaleString("es-CO")}
            </p>

            <small>
              Registro experimental. Sin validación lingüística.
            </small>
          </li>
        ))}
      </ul>
    </>
  )}
</section>

<section className="sign-motion-analysis">
  <h3>Análisis del movimiento</h3>

  <p>
    Fotogramas analizados: {resumenMovimiento.cantidadFotogramas}
  </p>

  <p>
    Duración: {(resumenMovimiento.duracionMs / 1000).toFixed(1)} s
  </p>

  <p>
  Cambio promedio de postura:{" "}
  {resumenMovimiento.movimientoPromedio.toFixed(4)}
</p>

  <p>
    Movimiento máximo: {resumenMovimiento.movimientoMaximo.toFixed(4)}
  </p>
  <p>
  Desplazamiento promedio de la muñeca:{" "}
  {resumenMovimiento.desplazamientoPromedio.toFixed(4)}
</p>

<p>
  Desplazamiento máximo de la muñeca:{" "}
  {resumenMovimiento.desplazamientoMaximo.toFixed(4)}
</p>

  <small>
    Métricas experimentales; no representan una traducción confirmada.
  </small>

  <button
    type="button"
    onClick={() => {
      fotogramasMovimientoRef.current = [];
      caracteristicasAnterioresRef.current = null;
      ultimoFotogramaRef.current = 0;

      setResumenMovimiento({
        cantidadFotogramas: 0,
        duracionMs: 0,
        movimientoPromedio: 0,
        movimientoMaximo: 0,
        desplazamientoPromedio: 0,
        desplazamientoMaximo: 0,
      });
      
      posicionMunecaAnteriorRef.current = null;
    }}
  >
    Reiniciar análisis
  </button>
</section>
<section className="sign-motion-segments">
  <h3>Segmentos de movimiento detectados</h3>

  <p>
    Segmentos completos: {segmentosMovimiento.length}
  </p>

  <div className="capture-quality-summary">
  <h4>Rendimiento general de captura</h4>

  <p>
    Muestras evaluadas: {segmentosEvaluados.length}
  </p>

  <p>
    Calidad alta: {resumenCalidadCaptura.alta}
  </p>

  <p>
    Calidad media: {resumenCalidadCaptura.media}
  </p>

  <p>
    Calidad baja: {resumenCalidadCaptura.baja}
  </p>

  <p>
    Frecuencia promedio:{" "}
    {resumenCalidadCaptura.fpsPromedio.toFixed(2)} FPS
  </p>

  <p>
    Características válidas promedio:{" "}
    {resumenCalidadCaptura.caracteristicasPromedio.toFixed(1)}%
  </p>

  <small>
    Indicadores técnicos experimentales del conjunto de muestras.
    No representan precisión de traducción LSC.
  </small>
</div>

  {segmentosMovimiento.length === 0 ? (
    <p>
      Aún no hay segmentos completos. Mueve la mano y haz
      una pausa breve para probar la detección.
    </p>
  ) : (
    

<>
  <button
    type="button"
    onClick={() => {
      const segmentosValidos = segmentosMovimiento.every(
        (segmento) =>
          Array.isArray(segmento.trayectoria) &&
          segmento.trayectoria.every(
            (fotograma) =>
              Number.isFinite(fotograma.tiempoMs) &&
              Number.isFinite(fotograma.cambioPostura) &&
              Number.isFinite(fotograma.desplazamientoMuneca) &&
              Array.isArray(fotograma.caracteristicas) &&
              fotograma.caracteristicas.every(Number.isFinite)
          )
      );

      if (!segmentosValidos) {
        window.alert(
          "No se pudo exportar: hay segmentos con datos incompletos."
        );
        return;
      }

      const contenido = exportarBibliotecaMovimiento(
        segmentosMovimiento
      );

      const archivo = new Blob(
        [contenido],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(archivo);
      const enlace = document.createElement("a");

      enlace.href = url;
      enlace.download =
        `lsc-conecta-trayectorias-${Date.now()}.json`;

      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}
  >
    Descargar trayectorias JSON
  </button>

  <button
    type="button"
    onClick={() => {
      setSegmentosMovimiento([]);
      guardarSegmentosMovimiento([]);
    }}
  >
    Borrar segmentos
  </button>

      <ul>
        {segmentosMovimiento.map((segmento) => (
          <li key={segmento.id}>
            <strong>
              Segmento {new Date(segmento.inicio).toLocaleTimeString("es-CO")}
            </strong>

            <p>
              Duración:{" "}
              {(
                (segmento.fin - segmento.inicio) /
                1000
              ).toFixed(2)}{" "}
              s
            </p>

            <p>
              Fotogramas activos: {segmento.fotogramas}
            </p>
            <p>
  Mano registrada:{" "}
  {segmento.lado === "Left"
    ? "Izquierda"
    : segmento.lado === "Right"
      ? "Derecha"
      : "No identificada"}
</p>
            <p>
  Fotogramas en la trayectoria: {segmento.trayectoria.length}
</p>
            <p>
              Actividad máxima:{" "}
              {segmento.movimientoMaximo.toFixed(4)}
            </p>

            <div className="segment-quality">
  <p>
    <strong>Calidad de captura:</strong>{" "}
    {segmento.calidadCaptura
      ? segmento.calidadCaptura.toUpperCase()
      : "No evaluada (muestra anterior)"}
  </p>

  <p>
    Intervalo promedio:{" "}
    {segmento.intervaloPromedioMs !== undefined
      ? `${segmento.intervaloPromedioMs.toFixed(0)} ms`
      : "Sin datos"}
  </p>

  <p>
    Frecuencia promedio:{" "}
    {segmento.frecuenciaPromedioFps !== undefined
      ? `${segmento.frecuenciaPromedioFps.toFixed(1)} FPS`
      : "Sin datos"}
  </p>

  <p>
    Características válidas:{" "}
    {segmento.porcentajeCaracteristicasValidas !== undefined
      ? `${segmento.porcentajeCaracteristicasValidas.toFixed(1)}%`
      : "Sin datos"}
  </p>

  {segmento.observacionesCalidad?.map(
    (observacion, indice) => (
      <p key={indice}>• {observacion}</p>
    )
  )}

  <small>
    Métricas experimentales; no representan validación lingüística LSC.
  </small>
</div>
            <button
  type="button"
  onClick={() => {
    setSegmentosMovimiento((actuales) => {
      const actualizados = eliminarSegmentoMovimiento(
        actuales,
        segmento.id
      );

      guardarSegmentosMovimiento(actualizados);

      return actualizados;
    });
  }}
>
  Eliminar esta muestra
</button>
          </li>
        ))}
      </ul>
    </>
  )}
</section>

<div className="sign-interpreter-notice">
        <strong>Alcance experimental del sistema</strong>
        <p>
          Este módulo registra posturas y movimientos de la mano
          mediante puntos de referencia de MediaPipe.
        </p>

        <p>
          Los registros obtenidos son muestras técnicas
          experimentales y todavía no representan señas
          identificadas ni traducciones confirmadas de LSC.
        </p>

        <p>
          Para avanzar hacia un reconocimiento lingüístico
          necesitamos muestras autorizadas, etiquetadas y
          revisadas por personas competentes en Lengua de
          Señas Colombiana.
        </p>
      </div>
    </section>
  );
}
