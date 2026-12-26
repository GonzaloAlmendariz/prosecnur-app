/** El estudio abierto en esta ventana. Lo que se recuerda en el equipo se guarda con su identificador. */
export type EstudioActivo = { id: string; nombre: string };

let activo: EstudioActivo = { id: "", nombre: "" };

export function fijarEstudioActivo(estudio: EstudioActivo): void {
  activo = estudio;
}

export function estudioActivo(): EstudioActivo {
  return activo;
}
