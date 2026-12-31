---
paths:
  - "desktop/**"
  - "packaging/**"
  - "launcher/**"
  - ".github/**"
---

# Escritorio, instaladores y publicación

**Electron.** `sandbox: true`, `contextIsolation: true` y `nodeIntegration: false`. El preload expone lo mínimo y nunca un secreto. Los secretos se guardan con `safeStorage` y, si el sistema no puede cifrar, no se guardan. La navegación, las ventanas nuevas y `shell.openExternal` pasan por una lista de orígenes permitidos.

**Motor.** R corre como proceso hijo, escucha solo en localhost y se cierra con la app. Los recursos se encuentran tanto desde el repo como dentro del instalador.

**Versión (ADR 0056).** `api/DESCRIPTION` manda. La repiten `desktop/package.json`, `frontend/src/features/home/releaseNotes.ts`, `docs/versiones-app.md` y `.github/RELEASE_NOTES.md`; `scripts/release-contract.mjs` comprueba que coincidan.

**Canales.** El de prueba se lanza a mano y nunca publica. El estable sale solo de un tag `vX.Y.Z` con el CI en verde en ese commit. Windows bloquea el corte; el DMG de macOS puede faltar y solo deja un aviso. La firma de los instaladores se retiró y no se exige.

**CI.** `scripts/preflight-rapido.mjs` repite los pasos cortos de `.github/workflows/quality.yml`: un paso nuevo entra en su lista o en la de excluidos con motivo.

**Límite.** Construir no autoriza a publicar, firmar ni crear un tag: eso se hace con `/publicar` y a pedido.
