/**
 * Reexporta `publicado/nombreDeLaBase.ts`, donde vive desde la revisión de contratos (K15): el tablero publicado lo
 * usa y solo `lector/publicado/` viaja en el visor. Quedan sobre esta ruta `bloques/Cifra.tsx` y `TableroModulo.tsx`,
 * que otro responsable debe apuntar a la nueva; `visorCierreSinApp.contract.test.ts` falla cuando `Cifra.tsx` deje de
 * pasar por aquí, para borrar este archivo.
 */
export * from "./publicado/nombreDeLaBase";
