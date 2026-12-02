/** Textos en español para los valores de las enumeraciones. */

export const ROLE_LABEL: Record<string, string> = {
  RESPONSABLE: "Responsable de almacén",
  ADMINISTRACION: "Administración",
  AUDITORIA: "Auditoría (solo lectura)",
};

export const CATEGORY_LABEL: Record<string, string> = {
  MEDICO: "Médico",
  ODONTOLOGICO: "Odontológico",
};

export const MOVEMENT_LABEL: Record<string, string> = {
  ENTRADA: "Entrada por compra",
  SALIDA: "Salida por ficha",
  TRASLADO_SALIDA: "Traslado (sale)",
  TRASLADO_ENTRADA: "Traslado (entra)",
  AJUSTE: "Ajuste",
};

export const RECIPIENT_LABEL: Record<string, string> = {
  ESTUDIANTE: "Estudiante",
  PACIENTE: "Paciente",
};

export const REASON_LABEL: Record<string, string> = {
  CONTEO: "Conteo físico",
  VENCIDO: "Baja por vencimiento",
  MERMA: "Merma (rotura, pérdida, deterioro)",
  OTRO: "Otro",
};

/** Prefijo visible de cada operación: E-12, S-40, T-3, A-7. */
export const PREFIX = { ENTRADA: "E", SALIDA: "S", TRASLADO: "T", AJUSTE: "A" } as const;
