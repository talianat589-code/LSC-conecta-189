
import { useEffect, useRef, useState } from "react";

type VoiceRecognitionProps = {
  texto: string;
  onTextoReconocido?: (texto: string) => void;
};

export default function VoiceRecognition({
  texto,
  onTextoReconocido,
}: VoiceRecognitionProps) {
  const [resultadoParcial, setResultadoParcial] = useState("");
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState("");

  const reconocimientoRef = useRef<any>(null);
  const textoConfirmadoRef = useRef("");
  const temporizadorSilencioRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const temporizadorLimiteRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackRef = useRef(onTextoReconocido);

  callbackRef.current = onTextoReconocido;

  const limpiarEspacios = (valor: string) =>
    valor.replace(/\s+/g, " ").trim();

  const limpiarTemporizadores = () => {
    if (temporizadorSilencioRef.current) {
      clearTimeout(temporizadorSilencioRef.current);
      temporizadorSilencioRef.current = null;
    }

    if (temporizadorLimiteRef.current) {
      clearTimeout(temporizadorLimiteRef.current);
      temporizadorLimiteRef.current = null;
    }
  };

  const quitarDuplicaciones = (
    anterior: string,
    nuevo: string
  ) => {
    anterior = limpiarEspacios(anterior);
    nuevo = limpiarEspacios(nuevo);

    if (!anterior) return nuevo;
    if (!nuevo) return anterior;

    const anteriorMinusculas = anterior.toLowerCase();
    const nuevoMinusculas = nuevo.toLowerCase();

    if (nuevoMinusculas.startsWith(anteriorMinusculas)) {
      return nuevo;
    }

    if (anteriorMinusculas.includes(nuevoMinusculas)) {
      return anterior;
    }

    const palabrasAnteriores = anterior.split(" ");
    const palabrasNuevas = nuevo.split(" ");
    let mayorCoincidencia = 0;

    const maximo = Math.min(
      palabrasAnteriores.length,
      palabrasNuevas.length
    );

    for (let cantidad = 1; cantidad <= maximo; cantidad++) {
      const finalAnterior = palabrasAnteriores
        .slice(-cantidad)
        .join(" ")
        .toLowerCase();

      const inicioNuevo = palabrasNuevas
        .slice(0, cantidad)
        .join(" ")
        .toLowerCase();

      if (finalAnterior === inicioNuevo) {
        mayorCoincidencia = cantidad;
      }
    }

    if (mayorCoincidencia > 0) {
      return limpiarEspacios(
        anterior +
          " " +
          palabrasNuevas.slice(mayorCoincidencia).join(" ")
      );
    }

    return limpiarEspacios(anterior + " " + nuevo);
  };

  
const detenerReconocimiento = () => {
  limpiarTemporizadores();

  const reconocimiento = reconocimientoRef.current;

  // Liberar inmediatamente la referencia para permitir
  // iniciar una nueva sesión sin depender del evento onend.
  reconocimientoRef.current = null;

  setEscuchando(false);
  setResultadoParcial("");

  if (reconocimiento) {
    try {
      reconocimiento.abort();
    } catch (error) {
      console.warn(
        "El reconocimiento ya estaba detenido:",
        error
      );
    }
  }
};

  const iniciarReconocimiento = () => {
    const navegador = window as any;

    const SpeechRecognition =
      navegador.SpeechRecognition ||
      navegador.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Tu navegador no admite el reconocimiento de voz. Prueba con Google Chrome."
      );
      return;
    }

    // Evita iniciar otra sesión mientras la anterior sigue cerrándose.
    if (reconocimientoRef.current) {
      return;
    }

    limpiarTemporizadores();

    setError("");
    setResultadoParcial("");
    setEscuchando(false);

    textoConfirmadoRef.current = "";
    callbackRef.current?.("");

    const reconocimiento = new SpeechRecognition();

    reconocimiento.lang = "es-CO";
    reconocimiento.continuous = true;
    reconocimiento.interimResults = true;
    reconocimiento.maxAlternatives = 1;

    reconocimiento.onstart = () => {
      setEscuchando(true);

      // Límite máximo de seguridad para cada sesión.
      temporizadorLimiteRef.current = setTimeout(() => {
        detenerReconocimiento();
      }, 15000);
    };

    reconocimiento.onresult = (evento: any) => {
      let finalActual = "";
      let parcialActual = "";

      for (
        let i = evento.resultIndex;
        i < evento.results.length;
        i++
      ) {
        const resultado = evento.results[i];
        const transcripcion = resultado[0]?.transcript || "";

        if (resultado.isFinal) {
          finalActual += " " + transcripcion;
        } else {
          parcialActual += " " + transcripcion;
        }
      }

      finalActual = limpiarEspacios(finalActual);
      parcialActual = limpiarEspacios(parcialActual);

      if (finalActual) {
        const textoNuevo = quitarDuplicaciones(
          textoConfirmadoRef.current,
          finalActual
        );

        textoConfirmadoRef.current = textoNuevo;
callbackRef.current?.(textoNuevo);

        // Cada resultado final reinicia el temporizador de silencio.
        if (temporizadorSilencioRef.current) {
          clearTimeout(temporizadorSilencioRef.current);
        }

        temporizadorSilencioRef.current = setTimeout(() => {
          detenerReconocimiento();
        }, 1600);
      }

      setResultadoParcial(parcialActual);
    };

    
reconocimiento.onerror = (evento: any) => {
  // Ignorar eventos atrasados de una sesión anterior.
  if (reconocimientoRef.current !== reconocimiento) {
    return;
  }

  console.warn(
    "Error de reconocimiento de voz:",
    evento.error
  );

  limpiarTemporizadores();
  reconocimientoRef.current = null;

  if (
    evento.error === "not-allowed" ||
    evento.error === "service-not-allowed"
  ) {
    setError(
      "El navegador no tiene permiso para utilizar el micrófono."
    );
  } else if (evento.error === "no-speech") {
    setError(
      "No se detectó ninguna voz. Puedes iniciar nuevamente."
    );
  } else if (evento.error === "network") {
    setError(
      "Hubo un problema de conexión durante el reconocimiento."
    );
  } else if (evento.error !== "aborted") {
    setError(
      "Ocurrió un problema con el reconocimiento de voz."
    );
  }

  setEscuchando(false);
  setResultadoParcial("");
};

reconocimiento.onend = () => {
  // Una sesión antigua no debe modificar el estado de una nueva.
  if (reconocimientoRef.current !== reconocimiento) {
    return;
  }

  limpiarTemporizadores();
  reconocimientoRef.current = null;

  setEscuchando(false);
  setResultadoParcial("");
};

    reconocimientoRef.current = reconocimiento;

    try {
      reconocimiento.start();
    } catch (inicioError) {
      console.warn(
        "No se pudo iniciar el reconocimiento:",
        inicioError
      );

      limpiarTemporizadores();
      reconocimientoRef.current = null;
      setEscuchando(false);

      setError(
        "No se pudo iniciar el reconocimiento. Intenta nuevamente."
      );
    }
  };

  useEffect(() => {
    return () => {
      limpiarTemporizadores();

      const reconocimiento = reconocimientoRef.current;

      if (reconocimiento) {
        try {
          reconocimiento.abort();
        } catch {
          // No requiere acción adicional al desmontar.
        }

        reconocimientoRef.current = null;
      }
    };
  }, []);

  const copiarTexto = async () => {
    if (!texto.trim()) return;

    try {
      await navigator.clipboard.writeText(texto);
      alert("Texto copiado correctamente.");
    } catch {
      setError("No se pudo copiar el texto.");
    }
  };

  const borrarTexto = () => {
    setResultadoParcial("");
    setError("");
    textoConfirmadoRef.current = "";
    callbackRef.current?.("");
  };

  return (
    <section className="voice-recognition">
      <h2>Habla y convierte tu voz en texto</h2>

      <p>
        Habla con naturalidad. La aplicación mostrará tus palabras
        para facilitar la comunicación.
      </p>

      <div className="voice-controls">
        {!escuchando ? (
          <button
            type="button"
            onClick={iniciarReconocimiento}
            
          >
            🎙️ Iniciar reconocimiento
          </button>
        ) : (
          <button
            type="button"
            onClick={detenerReconocimiento}
          >
            ⏹️ Detener reconocimiento
          </button>
        )}
      </div>

      <div className="voice-status">
        {escuchando
          ? "🔴 Escuchando... Se detendrá después de una pausa."
          : "⚪ Micrófono detenido"}
      </div>

      <textarea
        className="voice-message"
        value={texto}
        
        onChange={(e) => {
          const nuevoTexto = e.target.value;
        
          textoConfirmadoRef.current = nuevoTexto;
          callbackRef.current?.(nuevoTexto);
        }}

        placeholder="Aquí aparecerá el texto de lo que dices..."
        rows={6}
      />

      {resultadoParcial && escuchando && (
        <p className="voice-partial">
          Escuchando: {resultadoParcial}
        </p>
      )}

      {error && (
        <p className="voice-error">
          {error}
        </p>
      )}

      <div className="voice-controls">
        <button
          type="button"
          onClick={copiarTexto}
          disabled={!texto.trim()}
        >
          📋 Copiar texto
        </button>

        <button
          type="button"
          onClick={borrarTexto}
          disabled={!texto}
        >
          🗑️ Borrar
        </button>
      </div>

      <p className="voice-note">
        Esta función convierte la voz en texto. La traducción
        automática a señas colombianas se desarrollará y validará
        progresivamente.
      </p>
    </section>
  );
}
