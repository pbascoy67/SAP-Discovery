# FDE Autonomous Product Builder — Antigravity

## Instalación
1. Crear o abrir un workspace independiente para FDE SAP Discovery Intelligence.
2. Extraer el ZIP directamente en su raíz, preservando la carpeta oculta `.agents`. No sobrescribir archivos de un proyecto existente sin revisar diferencias.
3. Abrir/reabrir el workspace y una nueva conversación en Antigravity. Seleccionar `fde-autonomous-builder` como agente principal si la versión lo admite. Si no aparece, abrir una conversación estándar y pegar el contenido de `PROMPT_DE_ARRANQUE.md`.
4. Comprobar que REA Motion MCP esté disponible en el workspace local. No copiar ni reemplazar su configuración global. El agente descubre las herramientas que realmente recibe. Si no se hereda MCP, revisar la configuración con el usuario; utilizar navegación autorizada si es posible.
5. Pegar el contenido de `PROMPT_DE_ARRANQUE.md` en una conversación de Antigravity e iniciar. No utilizar modo de permisos irrestricto.

## Reutilizar
El archivo `.agents/agents/fde-autonomous-builder.md` es el agente general. En otro workspace, copiar ese archivo (o instalarlo en `~/.gemini/config/agents/` para versiones compatibles) y proporcionar un contrato de producto específico. La regla incluida y el contrato SAP están destinados únicamente al proyecto Discovery; no copiarlos globalmente.

## Continuidad
Si se interrumpe por cuota, cierre de sesión o permisos, reabrir el proyecto y enviar: “Reanuda el encargo desde fde-delivery/state/STATE.md; verifica el árbol actual, continúa los pendientes y no finalices hasta cumplir el contrato o registrar un bloqueo real.” No hay garantía de ejecución indefinida ni de ausencia de confirmaciones del entorno.

## Referencias oficiales consultadas
- https://antigravity.google/docs/subagents/
- https://antigravity.google/blog/introducing-custom-agents/
- https://antigravity.google/docs/rules/
- https://antigravity.google/docs/build-plugins/

Paquete preparado para la estructura documentada de agentes personalizados. No se ha ejecutado en tu instalación de Antigravity ni probado la conexión REA local.
