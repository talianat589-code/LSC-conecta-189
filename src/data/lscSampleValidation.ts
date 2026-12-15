
const PERMISOS_CONSENTIMIENTO = [
  "almacenamiento",
  "investigacion",
  "entrenamientoIA",
  "publicacion",
] as const;

const PERMISOS_RECONOCIDOS = [
  ...PERMISOS_CONSENTIMIENTO,
];

function esObjeto(
  valor: unknown
): valor is Record<string, unknown> {
  return (
    typeof valor === "object" &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

function esFechaValida(valor: unknown): boolean {
  return (
    typeof valor === "string" &&
    Number.isFinite(Date.parse(valor))
  );
}

export function esConsentimientoMuestraValido(
  valor: unknown
): boolean {
  if (!esObjeto(valor)) return false;

  if (
    valor.estado !== "otorgado" &&
    valor.estado !== "revocado"
  ) {
    return false;
  }

  if (
    !esFechaValida(valor.fecha) ||
    valor.version !== "1.0" ||
    !esObjeto(valor.permisos)
  ) {
    return false;
  }

  const permisosValidos =
    PERMISOS_CONSENTIMIENTO.every(
      (permiso) =>
        typeof valor.permisos[permiso] === "boolean"
    );

  if (!permisosValidos) return false;

  if (valor.historialRetiros !== undefined) {
    if (!Array.isArray(valor.historialRetiros)) {
      return false;
    }

    const historialValido =
      valor.historialRetiros.every((retiro) => {
        if (!esObjeto(retiro)) return false;

        return (
          PERMISOS_RECONOCIDOS.includes(
            retiro.permiso as
              typeof PERMISOS_RECONOCIDOS[number]
          ) &&
          esFechaValida(retiro.fecha)
        );
      });

    if (!historialValido) return false;
  }

  return true;
}
