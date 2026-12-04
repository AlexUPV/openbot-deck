# Seguridad y privacidad

[English](SECURITY.md)

Es software experimental, sin garantía de respuesta a fallos de seguridad ni política de versiones con soporte. No lo uses donde un control fallido o el envío accidental por voz resulte inaceptable. Accesibilidad permite controlar otras aplicaciones: instala solo código de confianza.

El paquete compartible contiene código y pruebas ficticias. Los metadatos de agentes/canales, complementos compilados, copias de perfiles y registros de instalación deben permanecer fuera, en `local_dont_share/`. El diagnóstico de ejecución incluye nombres y estados locales y permanece en Application Support. No publiques estos archivos, claves, ajustes de proveedores, contraseñas, bases de datos, conversaciones ni capturas privadas.

El dictado deja un borrador; la voz en directo puede enviar turnos hablados mediante OpenBot y sus servicios configurados. Revisa sus ajustes y costes antes de activarla. El complemento no envía credenciales al servidor de versiones.

El comprobador consulta la API pública de GitHub para un repositorio fijo, como máximo una vez al día mientras el seguimiento está ON y sin token. Solo compara versiones y abre la página de versiones de ese repositorio al pulsar el botón. No descarga, ejecuta ni instala actualizaciones. Un fork debe cambiar explícitamente esa fuente; no se confía automáticamente en otra continuación.

No publiques secretos en incidencias, forks ni pull requests. La semilla de origen no garantiza un servicio privado para gestionar vulnerabilidades. Acuerda las correcciones y el soporte de seguridad con quien mantenga el fork que utilices.
