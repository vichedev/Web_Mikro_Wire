# MikroWire

Generador de VPN **WireGuard entre routers MikroTik** (RouterOS v7+). Dos routers
punto a punto o, si quieres, más equipos que dependen de uno solo. Describes cada
router, copias el script y lo pegas en *New Terminal*.

Todo corre en el navegador: las llaves se generan localmente y nunca salen de él.

## Cómo se usa

Un asistente de 4 pasos; cada paso se desbloquea cuando el anterior está completo.

1. **Túnel**: nombre de la interfaz y red interna (ya vienen rellenados).
2. **Routers**: por cada router, su IP pública o dominio (vacío si está detrás de NAT), el puerto y sus **IP permitidas** (las redes de sus equipos, su LAN). Se agregan y quitan como casillas: Enter, coma, espacio o pegando varias; una IP de host se convierte a su red, las que chocan se marcan en rojo y hay un botón para sugerir una red libre. Puedes **añadir y eliminar** los routers que quieras (mínimo 2); todos dependen del primero, que es el servidor. Si eliminas el servidor, pasa a serlo otro router con IP pública.
3. **Revisión y claves**: resumen de lo que se configurará, llaves públicas y la **Preshared Key** de cada enlace, generadas automáticamente (se pueden regenerar).
4. **Scripts**: un script por router, en el orden de instalación. *Copiar script* (o *Marcar* para seleccionarlo) y pégalo en Winbox → *New Terminal*.

### Mapa y topología

La **burbuja** de la esquina inferior derecha abre el mapa en vivo del enlace: quién inicia la conexión y quién la recibe, con paquetes animados. Desde ahí se añaden y eliminan routers y se **descarga la topología** como imagen (PNG a doble resolución o SVG), en tema oscuro o claro. La imagen incluye, por router, su rol, IP pública, IP de túnel, llave pública abreviada y sus LAN, con flechas hacia quien recibe la conexión. **Nunca** incluye llaves privadas ni PSK. También se puede descargar en el paso 3 (con vista previa) y en el paso 4.

### Allowed Address

No se escribe a mano: cada peer lleva **la red del túnel** (siempre) más las IP permitidas del router del otro lado. Lo que agregas o quitas en un router aparece solo en el Allowed Address de los demás, y en cada ficha se ve ya completo y bloqueado (clic en una IP para saltar a la ficha de su dueño). En el servidor, cada cliente lleva solo su IP de túnel (`/32`), porque WireGuard no admite la misma red en dos peers de una interfaz.

### Preshared Key

Se genera sola: 32 bytes aleatorios del navegador (`crypto.getRandomValues`) en base64, igual que `wg genpsk`. Hay **una por enlace** (servidor ⇄ cliente) y es la misma en el script de los dos routers; con varios clientes, cada uno tiene la suya. Regenerar las llaves de un router no cambia ninguna PSK: cada enlace se regenera por separado. Se puede desactivar en el paso 1.

## Qué genera

Un script por router con lo mismo que harías a mano:

- Interfaz WireGuard con su IP de túnel.
- Un **peer** por cada equipo remoto: `name`, `public-key` del otro lado, `allowed-address` (red del túnel + LAN remotas), `preshared-key`, `endpoint-address`/`endpoint-port` (solo en quien inicia) y `persistent-keepalive`.
- Rutas a las LAN remotas, listas de direcciones, reglas de firewall, excepción de NAT y MSS clamp.

El script **comprueba el router antes de tocar nada** (nombre de interfaz, puerto, redes que chocan con rutas existentes, WAN) y, si algo choca, termina sin hacer cambios. Todo lo que crea lleva el comentario `s2s:<interfaz>`, y la pestaña *Quitar* borra exactamente eso.

### Pestañas del panel de salida

| Pestaña | Para qué |
| --- | --- |
| **Script** | Instalación, lista para pegar o descargar como `.rsc`. |
| **Datos** | Cada campo de la interfaz y del peer (con su clave pública), para revisar o crearlo a mano. Incluye lo que rellena el router al conectar: `current-endpoint-address`, `current-endpoint-port` y `last-handshake`. |
| **Estado** | Un comando de solo lectura devuelve la llave pública de la interfaz y, por peer, el *current endpoint* y el *last handshake*. Pegas la respuesta y la app dice si el túnel está arriba. |
| **Quitar** | Desinstala el enlace. |

### Servidor y clientes

El equipo con IP pública es el **servidor** (escucha) y el otro el **cliente** (inicia); si los dos tienen IP pública, los dos se apuntan entre sí. Al añadir más equipos, todos dependen del primero, que puede reenviar el tráfico entre ellos. Si la red del túnel se queda pequeña (un `/30` solo admite 2 equipos), se agranda sola; hay que volver a pegar el script del servidor.

## Despliegue con Docker

```bash
docker compose up -d --build
```

La app queda en **<http://localhost:8391>**.

- Imagen multi-etapa: compila con Node 22 y sirve con nginx sin privilegios (usuario `mikrowire`, puerto interno `8080`).
- Contenedor endurecido: sistema de archivos de solo lectura, `cap_drop: ALL`, `no-new-privileges`.
- Cabeceras de seguridad estrictas (CSP, X-Frame-Options, etc.) en todas las respuestas.
- Health check en `/health`.

Para cambiar el puerto publicado, edita `ports` en [docker-compose.yml](docker-compose.yml) (`"<puerto>:8080"`).

> Si lo expones fuera de tu red, sírvelo detrás de HTTPS (proxy inverso) y activa la cabecera HSTS en [nginx/snippets/security-headers.conf](nginx/snippets/security-headers.conf).

## Desarrollo

Requiere Node 20.19+ o 22.12+.

```bash
npm install
npm run dev      # servidor de desarrollo
npm run build    # build de producción en dist/
npm run lint
```

## Estructura

| Ruta | Contenido |
| --- | --- |
| `src/App.jsx` | El asistente: menú de pasos, navegación y bloqueo si faltan datos |
| `src/components/steps/` | Los 4 pasos: túnel, routers, revisión y claves, scripts |
| `src/lib/site.js` | Modelo del enlace, peers, validación y detección de choques |
| `src/lib/output.js` | Scripts RouterOS: instalar y desinstalar |
| `src/lib/topology.js` | Diagrama de la topología como SVG (para exportar a PNG/SVG) |
| `src/lib/tunnel.js` | Roles servidor/cliente, campos del túnel y comprobación del estado |
| `src/lib/network.js` | Utilidades IPv4 |
| `src/lib/wireguard.js` | Llaves X25519, PSK y puertos aleatorios |
| `src/components/` | Burbuja y mapa (`MapBubble`, `Stage`), exportar topología, menú de pasos, datos y estado del túnel, piezas de interfaz |
| `nginx/` | Configuración de nginx para producción |

---

Desarrollado por **InigualitySof - MAAT**.
