# Materiales de terceros y límites

[English](THIRD_PARTY_NOTICES.md)

El código original del proyecto se ofrece con licencia MIT. Esto no cambia las licencias de terceros ni concede derechos sobre los nombres y marcas OpenBot/Elgato. Es una integración independiente, no un producto avalado por ellos.

## Material incluido en el paquete fuente

- Aviso de licencia de Bloub: [LICENSE-Bloub.txt](LICENSE-Bloub.txt), MIT. Es una biblioteca de avatares distribuida por separado. Su licencia debe conservarse al redistribuir su código o gráficos.
- La ilustración de controles se genera con nuestro dibujador SVG y canales ficticios. No incluye perfiles de usuario, capturas de aplicaciones ni avatares personales.
- El adaptador de avatares es una implementación propia compatible con las semillas, basada en FNV-1a y en las formas, expresiones y colores publicados por Bloub. Reimplementa el comportamiento necesario para interoperabilidad sin redistribuir la implementación de la aplicación OpenBot. Nuevos formatos de semilla pueden requerir adaptación.

## Dependencias instaladas con npm, fuera del archivo fuente

Dependencias/herramientas directas: `ws` (MIT), `@norbert_bodziony/bloub` (MIT), `solid-js` y `@solidjs/web` (MIT), `esbuild` (MIT), `@elgato/cli` (MIT) y `sharp` (Apache-2.0). Las dependencias transitivas conservan sus licencias; consulta los paquetes y el lockfile antes de distribuir binarios. La pila nativa de sharp incluye componentes con licencias propias, como libvips. El ZIP fuente excluye `node_modules` y los complementos compilados.

El complemento generado localmente incluye los avisos de Bloub y ws y permanece en la carpeta privada hermana. Quien distribuya binarios debe revisar todas las bibliotecas y recursos nativos incluidos en esa compilación; este paquete semilla no acredita por sí solo su redistribución.

## OpenBot y Stream Deck

No se redistribuye ninguna de las aplicaciones. El paquete instalado de OpenBot declara PolyForm-Noncommercial-1.0.0; aquí no se copia su implementación al paquete compartible ni se conceden derechos sobre ella. Cada persona obtiene y usa ambas aplicaciones bajo sus propios términos. Las etiquetas públicas de interfaz, identificadores y consultas de integración se utilizan para interoperabilidad.
