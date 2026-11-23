/**
 * Tarjeta "Cloudflare" de Configuración, Conexiones, grupo Publicación (contrato de publicación en Cloudflare, 3.1
 * y 3.7): "Token de API", "Identificador de cuenta" y "Probar conexión". Conectada, muestra el token enmascarado y
 * el subdominio leído de la cuenta, tal como lo devuelve Cloudflare.
 *
 * El token viaja una sola vez al backend local al guardar y el campo se vacía en seguida: no se guarda en ningún
 * store ni en `localStorage`, y lo que vuelve es el estado enmascarado (`normalizarConexionCloudflare` descarta
 * cualquier otro campo). Guardar prueba la conexión a continuación. Cada cambio se avisa con
 * `avisarConexionCloudflare` para que Publicación vuelva a leer el estado.
 *
 * Copia la geometría de las demás tarjetas de Conexiones (`home-connection-*`, GlobalSettingsDialog.css).
 */

import { useEffect, useId, useState } from "react";

import {
  apiCloudflareConexion,
  apiCloudflareGuardar,
  apiCloudflareProbar,
  apiCloudflareQuitar,
  type EstadoConexionCloudflare,
} from "../../api/publicacionCloudflare";
import { EstadoChip } from "../../components/EstadoChip";
import { errorLegible } from "../../components/entregables/generacionModelo";
import { AlertTriangle, Check, Cloud, KeyRound, Loader2, RefreshCw, Trash2 } from "../../vendor/lucide-react";
import { avisarConexionCloudflare } from "./eventoConexionCloudflare";

type Prueba = "probada" | "rechazada" | "sin_probar";
type Ocupado = "cargar" | "guardar" | "probar" | "quitar" | null;
type Mensaje = { tipo: "ok" | "error"; texto: string } | null;

export const AYUDA_DEL_TOKEN = "En Cloudflare: Mi perfil, Tokens de API, Crear token. Permiso: Cuenta, Workers Scripts, Editar.";
export const AYUDA_DE_LA_CUENTA = "32 caracteres, en Workers y Pages, junto a Account ID.";

const VACIO: EstadoConexionCloudflare = { tieneToken: false, tokenEnmascarado: "", cuenta: null, subdominio: null };

function rotuloDelEstado(e: EstadoConexionCloudflare, prueba: Prueba): { texto: string; tono: "neutral" | "success" | "warn" | "danger" } {
  if (!e.tieneToken) return { texto: "Sin token", tono: "neutral" };
  if (!e.cuenta) return { texto: "Token guardado, falta la cuenta", tono: "warn" };
  if (prueba === "probada") return { texto: "Token guardado en este equipo, probado", tono: "success" };
  if (prueba === "rechazada") return { texto: "Token guardado en este equipo, no responde", tono: "danger" };
  return { texto: "Token guardado en este equipo, sin probar", tono: "warn" };
}

export function ConexionCloudflare({ estadoInicial = null }: { estadoInicial?: EstadoConexionCloudflare | null }) {
  const [estado, setEstado] = useState<EstadoConexionCloudflare>(estadoInicial ?? VACIO);
  const [token, setToken] = useState("");
  const [cuenta, setCuenta] = useState("");
  const [ocupado, setOcupado] = useState<Ocupado>(estadoInicial ? null : "cargar");
  const [prueba, setPrueba] = useState<Prueba>("sin_probar");
  const [mensaje, setMensaje] = useState<Mensaje>(null);
  const idToken = useId();
  const idCuenta = useId();

  useEffect(() => {
    if (estadoInicial) return;
    let vigente = true;
    apiCloudflareConexion()
      .then((e) => { if (vigente) setEstado(e); })
      .catch((e: unknown) => { if (vigente) setMensaje({ tipo: "error", texto: errorLegible(e).causa }); })
      .finally(() => { if (vigente) setOcupado(null); });
    return () => { vigente = false; };
  }, [estadoInicial]);

  const probar = async () => {
    setOcupado("probar");
    try {
      const r = await apiCloudflareProbar();
      if (r.ok) {
        setEstado((e) => ({ ...e, subdominio: r.subdominio }));
        setPrueba("probada");
        setMensaje({ tipo: "ok", texto: `Cloudflare responde. Los enlaces quedarán en ${r.subdominio}.workers.dev.` });
      } else {
        setPrueba("rechazada");
        setMensaje({ tipo: "error", texto: r.causa });
      }
    } catch (e) {
      setPrueba("rechazada");
      setMensaje({ tipo: "error", texto: errorLegible(e).causa });
    } finally {
      setOcupado(null);
      avisarConexionCloudflare();
    }
  };

  const guardar = async () => {
    setOcupado("guardar");
    setMensaje(null);
    try {
      const nuevo = await apiCloudflareGuardar({ token, cuenta });
      setEstado(nuevo);
      setPrueba("sin_probar");
      avisarConexionCloudflare();
    } catch (e) {
      setMensaje({ tipo: "error", texto: errorLegible(e).causa });
      setOcupado(null);
      return;
    } finally {
      // El token no se queda en la pantalla: viajó una vez al backend local.
      setToken("");
    }
    setCuenta("");
    await probar();
  };

  const quitar = async () => {
    setOcupado("quitar");
    try {
      setEstado(await apiCloudflareQuitar());
      setPrueba("sin_probar");
      setMensaje({ tipo: "ok", texto: "Token y cuenta quitados de este equipo." });
      avisarConexionCloudflare();
    } catch (e) {
      setMensaje({ tipo: "error", texto: errorLegible(e).causa });
    } finally {
      setOcupado(null);
    }
  };

  const rotulo = rotuloDelEstado(estado, prueba);
  const hayAlgo = token.trim().length > 0 || cuenta.trim().length > 0;
  const completa = estado.tieneToken && Boolean(estado.cuenta);
  const libre = ocupado === null;

  return (
    <article className="home-connection-card home-connection-card--cloudflare" aria-labelledby={`${idToken}-titulo`} tabIndex={-1} data-tarjeta-de-configuracion="cloudflare">
      <div className="home-connection-top">
        <span className="home-connection-icon" aria-hidden="true">
          <Cloud size={18} strokeWidth={2.1} />
        </span>
        <div className="home-connection-title">
          <h4 id={`${idToken}-titulo`}>Cloudflare</h4>
          <p>Enlaces públicos de los tableros del Dashboard.</p>
        </div>
        <EstadoChip tone={rotulo.tono} label={ocupado === "cargar" ? "Leyendo" : rotulo.texto} />
      </div>

      {estado.tieneToken ? (
        <div className="home-connection-current">
          <span>Credencial activa</span>
          <strong>{estado.tokenEnmascarado ? `Token ${estado.tokenEnmascarado}` : "Token guardado"}</strong>
          <small>
            {estado.subdominio
              ? `Enlaces en ${estado.subdominio}.workers.dev`
              : estado.cuenta
                ? "Falta probar la conexión para leer el subdominio de la cuenta."
                : "Falta el identificador de cuenta."}
          </small>
          {estado.cuenta ? <small>{`Cuenta ${estado.cuenta}`}</small> : null}
        </div>
      ) : (
        <div className="home-connection-empty">
          <span>Pendiente</span>
          <strong>Conecta un token de API para publicar tableros con enlace público.</strong>
        </div>
      )}

      <div className="home-connection-form">
        <label htmlFor={idToken}>
          <span>Token de API</span>
          <small>{AYUDA_DEL_TOKEN}</small>
          <input
            id={idToken}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={estado.tieneToken ? "Pegar para reemplazar el token" : "Pegar el token de Cloudflare"}
            disabled={!libre}
          />
        </label>
        <label htmlFor={idCuenta}>
          <span>Identificador de cuenta</span>
          <small>{AYUDA_DE_LA_CUENTA}</small>
          <input
            id={idCuenta}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={cuenta}
            onChange={(e) => setCuenta(e.target.value)}
            placeholder={estado.cuenta ?? "Pegar el identificador de cuenta"}
            disabled={!libre}
          />
        </label>
      </div>

      <div className="home-connection-actions">
        <button type="button" className="is-primary" onClick={() => void guardar()} disabled={!hayAlgo || !libre}>
          {ocupado === "guardar" ? <Loader2 size={13} className="pulso-spin" /> : <KeyRound size={13} />}
          Guardar
        </button>
        <button type="button" onClick={() => void probar()} disabled={!completa || !libre}>
          {ocupado === "probar" ? <Loader2 size={13} className="pulso-spin" /> : <RefreshCw size={13} />}
          Probar conexión
        </button>
        <button type="button" className="is-danger" onClick={() => void quitar()} disabled={!estado.tieneToken || !libre}>
          {ocupado === "quitar" ? <Loader2 size={13} className="pulso-spin" /> : <Trash2 size={13} />}
          Quitar
        </button>
      </div>

      {mensaje ? (
        <div className={`home-settings-alert ${mensaje.tipo === "error" ? "is-error" : "is-ok"}`} role={mensaje.tipo === "error" ? "alert" : "status"}>
          {mensaje.tipo === "error" ? <AlertTriangle size={14} /> : <Check size={14} />}
          <span>{mensaje.texto}</span>
        </div>
      ) : null}
    </article>
  );
}
