# FDE SAP Discovery Intelligence 1.0

Aplicación web independiente y completa para consultores SAP que transforma un requerimiento inicial en un diagnóstico de negocio validado, análisis XY, entrevista adaptativa por capas, evaluación Fit-to-Standard, comparador de alternativas, motor de impacto (nómina, EC–ECP, retroactividad), readiness determinístico, revisión humana auditable y especificación funcional con escenarios UAT trazables.

## Requisitos del entorno
- Node.js 22+ (probado en Node.js 24.11.1 con `node:sqlite` integrado)
- npm 10+
- Python 3.9+ (para el verificador formal `fde-delivery/verify_delivery.py`)
- Google Chrome / Chromium local (para pruebas E2E de navegador)

## Instalación desde cero y arranque local
```bash
npm install
npm run build
npm start
```
La aplicación quedará disponible en: `http://127.0.0.1:3000`

Para desarrollo con recarga automática:
```bash
npm run dev
# y en otra terminal:
npm run dev:client
```

## Configuración (.env)
Copiar `.env.example` a `.env` si se desea personalizar puerto, ruta SQLite o proveedor IA opcional:
- Sin credenciales (`LLM_PROVIDER=demo` o vacío), la aplicación opera en **MODO DEMO** con motor determinístico completo y 5 casos sintéticos de ejemplo (`REQ-001` a `REQ-005`).
- Opcionalmente puede configurarse `LLM_PROVIDER=openai_compatible` o `gemini` junto con `LLM_API_KEY` y `LLM_MODEL`. Si el proveedor falla o excede el timeout, el adaptador realiza fallback automático y visible al motor determinístico.

## Scripts de calidad y pruebas
```bash
npm run lint              # Análisis estático ESLint
npm run typecheck         # Verificación estricta TypeScript (cliente + servidor)
npm run test:unit         # Pruebas unitarias (motor determinístico y adaptador IA)
npm run test:integration  # Pruebas de integración HTTP + SQLite
npm run test:e2e          # Pruebas E2E en navegador real con Playwright
npm run build             # Build de distribución (Vite + tsc servidor)
```

## Verificación formal de entrega
```bash
python fde-delivery/verify_delivery.py
```
