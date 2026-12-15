# Limitaciones, Riesgos y Operación Local — v1.0

## Alcance Local vs Producción
- **Destino exclusivo**: Ejecución local/DEV para un consultor funcional y revisor. No incluye autenticación multiusuario ni exposición pública.
- **No conectar a SAP productivo**: La aplicación trabaja sobre conocimiento catalogado y datos sintéticos. No realiza llamadas RFC/OData a sistemas SAP productivos.
- **Integraciones FDE opcionales**: `FDE Knowledge Engine`, `Release Explorer`, `HR Intelligence`, `AgentFlow` y `UAT Factory` permanecen en estado `NOT CONNECTED` en v1.0.

## Riesgos y Salvaguardas
- **Certeza normativa**: El motor de impacto advierte explícitamente que no reemplaza el criterio legal/fiscal local ni de especialistas de Nómina (PY).
- **Disponibilidad de funciones SAP**: Sin evidencia del release/licencia del cliente, el sistema marca las capacidades como inferidas/no verificadas y no asume disponibilidad automática.
- **Privacidad en adaptador IA**: En modo DEMO no se envía ningún dato externo. Si se configura un proveedor LLM opcional, solo se envía un resumen técnico sin datos personales.

## Backup y Restauración
- **Backup completo**: Descargable desde el botón **Backup JSON** (`GET /api/backup`), incluye casos, respuestas, hallazgos, alternativas, revisiones, auditoría y UAT.
- **Restauración de datos demo**: El botón **Restaurar Demo** (`POST /api/demo/restore`) regenera exclusivamente los casos marcados `is_demo = 1` sin alterar los casos creados por el usuario.
