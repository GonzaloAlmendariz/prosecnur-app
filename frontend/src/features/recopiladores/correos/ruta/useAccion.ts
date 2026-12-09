// Una acción de un paso (guardar, crear, conectar): ocupada mientras corre y con su error dicho en una línea.
import { useCallback, useState } from "react";

/** El mensaje de un error sin el código del final (` · E_CODIGO`, que es para el log). */
export function textoDeError(e: unknown, porDefecto: string): string {
  return e instanceof Error && e.message ? e.message.replace(/\s·\s[A-Z0-9_]+$/, "") : porDefecto;
}

export function useAccion() {
  const [corriendo, setCorriendo] = useState(false);
  const [error, setError] = useState("");
  const correr = useCallback(async <T,>(fn: () => Promise<T>, porDefecto: string): Promise<T | null> => {
    setCorriendo(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(textoDeError(e, porDefecto));
      return null;
    } finally {
      setCorriendo(false);
    }
  }, []);
  return { corriendo, error, setError, correr };
}
