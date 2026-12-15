# Informe de Remediación de Codificación UTF-8 — FDE SAP Discovery Intelligence 2.0

## 1. Causa Raíz Identificada
- Durante la creación de casos vía PowerShell 5.1 (`Invoke-RestMethod -Body (ConvertTo-Json)`), el cliente PowerShell serializaba strings con acentos y eñes usando la página de códigos Windows-1252 por defecto, provocando bytes inválidos que al decodificarse en Node/JSON generaban el carácter de reemplazo `U+FFFD` (``).

## 2. Remediación Aplicada en Toda la Cadena
1. **Middleware de Protección UTF-8 (`src/server/app.ts`)**: Rechazo explícito con HTTP `400` de cualquier payload entrante que contenga `\uFFFD`, evitando la persistencia silenciosa de texto corrupto.
2. **Cabeceras HTTP**: `Content-Type: application/json; charset=utf-8` en API y cliente (`src/client/api.ts`), más `Content-Language: es`.
3. **Exportaciones (`src/server/services/exportService.ts`)**: Markdown y JSON en UTF-8 estricto; CSV UAT con BOM UTF-8 (`\uFEFF`) para compatibilidad directa con Excel en Windows.
4. **Scripts y Datos Demo**: Re-creación limpia de la base de datos `./data/fde-discovery.db` vía Node.js UTF-8 nativo, garantizando `0` registros con `U+FFFD`.

## 3. Verificación Automatizada Multiidioma
- Suite `tests/integration/utf8.test.ts`: **PASS (2/2)**.
- Caracteres verificados: `á é í ó ú ü ñ Á É Í Ó Ú Ü Ñ ¿ ¡ € °` y textos en **Español, Inglés y Portugués** a través de creación, edición, reinicio SQLite, exportación MD/JSON/CSV y backup/restauración.
