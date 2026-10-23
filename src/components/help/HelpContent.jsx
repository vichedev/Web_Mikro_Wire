// Explicaciones de cada concepto. Se usan en los modales "?" de los campos y
// en el manual de usuario, para que el texto sea el mismo en los dos sitios.
import { Globe, Laptop, Printer, Router, Server } from "lucide-react";

// Estilos de texto para el contenido de ayuda.
export const Prose = ({ children }) => (
  <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 space-y-3 [&_strong]:text-slate-900 dark:[&_strong]:text-white [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md [&_code]:bg-slate-100 dark:[&_code]:bg-white/10 [&_code]:text-cyan-800 dark:[&_code]:text-cyan-300 [&_h4]:font-bold [&_h4]:text-slate-900 dark:[&_h4]:text-white [&_h4]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1">
    {children}
  </div>
);

// Cuadro "Ejemplo" / "Ojo".
const Note = ({ tone = "cyan", title, children }) => (
  <div
    className={`rounded-2xl border px-4 py-3 text-xs leading-relaxed ${
      tone === "amber"
        ? "border-amber-300/60 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-900 dark:text-amber-100"
        : "border-cyan-500/30 bg-cyan-500/5 text-cyan-900 dark:text-cyan-100"
    }`}
  >
    {title && <p className="font-bold mb-1">{title}</p>}
    {children}
  </div>
);

const HL = "ring-2 ring-cyan-400 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-bold";

const DiagLan = ({ net, active }) => (
  <div
    className={`rounded-xl px-2 py-2 text-center ${
      active
        ? "ring-2 ring-cyan-400 bg-cyan-500/10 dark:bg-cyan-500/15"
        : "ring-1 ring-slate-200 dark:ring-white/10 bg-white dark:bg-slate-950/40"
    }`}
  >
    <div className="flex justify-center gap-1 text-slate-400 mb-1">
      <Laptop size={13} /> <Printer size={13} /> <Server size={13} />
    </div>
    <p className="text-[9px] uppercase tracking-wider text-slate-400">LAN</p>
    <p className={`font-mono text-[10px] ${active ? "text-cyan-700 dark:text-cyan-300 font-bold" : ""}`}>
      {net}
    </p>
  </div>
);

const DiagRouter = ({ name, ip, pub, pubActive, ipActive }) => (
  <div className="flex flex-col items-center gap-1 text-center">
    <span className={`text-[9px] font-mono px-1.5 rounded ${pub && pubActive ? HL : "text-slate-400"}`}>
      {pub || "detrás de NAT"}
    </span>
    <span className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-slate-800 text-cyan-400 flex items-center justify-center shadow">
      <Router size={18} />
    </span>
    <p className="text-[10px] font-bold text-slate-800 dark:text-slate-100">{name}</p>
    <p className={`font-mono text-[10px] px-1 rounded ${ipActive ? HL : "text-cyan-700 dark:text-cyan-400"}`}>
      {ip}
    </p>
  </div>
);

// Esquema de dos sedes unidas. `highlight` resalta la pieza que se explica:
// "lan", "transit", "tunnelIp" o "public".
export const ConceptDiagram = ({ highlight }) => {
  const transit = highlight === "transit";
  const router = { pubActive: highlight === "public", ipActive: highlight === "tunnelIp" };
  return (
    <div className="rounded-2xl bg-slate-50 dark:bg-black/30 ring-1 ring-slate-200 dark:ring-white/5 p-3 sm:p-4">
      <div className="grid grid-cols-[1fr_auto_1.3fr_auto_1fr] items-center gap-1.5 sm:gap-3 text-slate-600 dark:text-slate-300">
        <DiagLan net="192.168.10.0/24" active={highlight === "lan"} />
        <DiagRouter name="Quito" ip="10.250.0.1" pub="200.1.2.3" {...router} />
        <div className="flex flex-col items-center gap-1">
          <span className="flex items-center gap-1 text-[9px] text-slate-400">
            <Globe size={10} /> Internet
          </span>
          <div
            className={`w-full h-3 rounded-full ${
              transit ? "bg-cyan-500/30 ring-2 ring-cyan-400" : "bg-cyan-500/10 ring-1 ring-cyan-500/30"
            }`}
          />
          <p
            className={`font-mono text-[9px] text-center ${
              transit ? "text-cyan-700 dark:text-cyan-300 font-bold" : "text-slate-400"
            }`}
          >
            túnel 10.250.0.0/24
          </p>
        </div>
        <DiagRouter name="Guayaquil" ip="10.250.0.2" {...router} />
        <DiagLan net="192.168.20.0/24" active={highlight === "lan"} />
      </div>
    </div>
  );
};

// Contenido de cada tema (ver lib/helpTopics.js para los títulos).
export const HelpContent = ({ topic }) => {
  switch (topic) {
    case "topology":
      return (
        <Prose>
          <p>Define cómo se conectan las sedes entre sí.</p>
          <ul>
            <li>
              <strong>Punto a punto</strong>: dos routers unidos directamente. Ej.
              oficina ↔ bodega. Basta con que <strong>uno</strong> de los dos tenga IP
              pública.
            </li>
            <li>
              <strong>Central + sucursales</strong>: todas las sucursales se conectan a
              una sede central, que <strong>debe</strong> tener IP pública o dominio.
              Las sucursales pueden estar detrás de NAT/CGNAT. Opcionalmente, la
              central reenvía el tráfico entre sucursales.
            </li>
          </ul>
          <p>
            Puedes cambiar de topología en cualquier momento antes de instalar. Si
            ya está instalado, tendrás que volver a pegar los scripts.
          </p>
        </Prose>
      );

    case "lan":
      return (
        <Prose>
          <ConceptDiagram highlight="lan" />
          <p>
            Es la <strong>red donde están los equipos de esta sede</strong>: PCs,
            impresoras, cámaras, servidores… Son los equipos a los que quieres
            llegar desde las otras sedes.
          </p>
          <p>
            El script <strong>no la crea ni la modifica</strong>: ya existe en tu
            router. Solo la usa para que las otras sedes sepan que esa red está
            detrás de este router (rutas, firewall y <code>allowed-address</code>).
          </p>
          <h4>Cómo encontrarla</h4>
          <ol>
            <li>
              En Winbox abre <strong>IP → Addresses</strong> (o en la terminal:{" "}
              <code>/ip/address/print</code>).
            </li>
            <li>
              Busca la IP que está en <code>bridge</code> o en la interfaz de tu red
              interna. <strong>No</strong> la de <code>ether1</code>,{" "}
              <code>pppoe-out1</code> u otra WAN.
            </li>
            <li>
              Si ves <code>192.168.10.1/24</code>, la LAN es{" "}
              <code>192.168.10.0/24</code>. Puedes escribir cualquiera de las dos: la
              app la corrige sola.
            </li>
          </ol>
          <p>
            Más fácil: usa <strong>Leer este router</strong> y pulsa{" "}
            <strong>Usar como LAN</strong> en la red correcta.
          </p>
          <Note title="Ejemplos">
            <p>
              Una red: <code>192.168.10.0/24</code>
            </p>
            <p className="mt-1">
              Varias (oficina + VLAN de cámaras):{" "}
              <code>192.168.10.0/24, 192.168.50.0/24</code>
            </p>
          </Note>
          <Note tone="amber" title="Errores típicos">
            <ul>
              <li>Poner la red de la WAN o del módem del ISP.</li>
              <li>
                Dos sedes con la misma red, por ejemplo la de fábrica{" "}
                <code>192.168.88.0/24</code>. Cada sede debe tener una red distinta:
                renumera una antes de unirlas.
              </li>
              <li>Compartir la red de invitados (mejor no incluirla).</li>
            </ul>
          </Note>
        </Prose>
      );

    case "tunnelIp":
      return (
        <Prose>
          <ConceptDiagram highlight="tunnelIp" />
          <p>
            Es la IP que tendrá este router <strong>dentro del túnel</strong>. El
            script la pone en una <strong>interfaz WireGuard nueva</strong>: no
            cambia ninguna IP que ya tengas.
          </p>
          <p>
            Se asigna sola a partir de la <strong>red de tránsito</strong> (pestaña
            Túnel): la central o el Sitio A recibe la primera (<code>.1</code>) y las
            demás sedes las siguientes.
          </p>
          <p>
            Sirve para que los routers se hablen entre sí y para comprobar el
            enlace: desde un router puedes hacer <code>/ping 10.250.0.2</code> a la IP
            de túnel de la otra sede.
          </p>
        </Prose>
      );

    case "transit":
      return (
        <Prose>
          <ConceptDiagram highlight="transit" />
          <p>
            Es una <strong>red pequeña e interna que solo usan los routers</strong>{" "}
            para hablar entre sí por el túnel. No es la LAN de ninguna sede y ningún
            PC la usa.
          </p>
          <p>
            Debe ser una red que <strong>no exista en ningún router</strong>. Por eso
            la app propone una al azar en <code>10.200.x.x – 10.249.x.x</code>, un
            rango que casi nadie usa.
          </p>
          <p>
            El botón <strong>Buscar red libre</strong> elige una que no choque con las
            LAN de las sedes ni con lo leído de cada router (<em>Leer este router</em>).
          </p>
          <Note tone="amber" title="Ojo">
            Si cambias la red de tránsito con el enlace ya instalado, las IPs de
            túnel cambian: desinstala y vuelve a instalar en todas las sedes.
          </Note>
        </Prose>
      );

    case "publicHost":
      return (
        <Prose>
          <ConceptDiagram highlight="public" />
          <p>
            Es la dirección por la que las otras sedes pueden encontrar este router
            desde Internet: una <strong>IP pública</strong> fija o un{" "}
            <strong>dominio</strong> (DDNS).
          </p>
          <ul>
            <li>
              MikroTik trae DDNS gratis: <strong>IP → Cloud</strong> → activa{" "}
              <em>DDNS Enabled</em> y copia el <em>DNS Name</em> (
              <code>xxxx.sn.mynetname.net</code>).
            </li>
            <li>
              Si el router está detrás de un módem del ISP, pon la IP pública del
              módem y haz <strong>port-forward UDP</strong> del puerto de escucha
              hacia el MikroTik.
            </li>
          </ul>
          <h4>Déjalo vacío si…</h4>
          <p>
            …el router no tiene IP pública (detrás de NAT o CGNAT, típico en 4G/LTE o
            fibra con CGNAT). Esa sede <strong>iniciará</strong> la conexión hacia la
            otra; no necesita abrir puertos.
          </p>
          <Note title="¿Cómo sé si tengo IP pública?">
            Mira la IP de la WAN en <em>IP → Addresses</em>. Si empieza por{" "}
            <code>100.64</code>–<code>100.127</code>, <code>10.</code>,{" "}
            <code>172.16</code>–<code>172.31</code> o <code>192.168.</code>, estás
            detrás de NAT. Si es otra y coincide con la que muestra una web tipo
            “cuál es mi IP”, es pública.
          </Note>
          <Note tone="amber" title="Regla">
            En cada túnel, al menos una de las dos puntas debe ser alcanzable. Si las
            dos están detrás de CGNAT, no se pueden conectar directamente.
          </Note>
        </Prose>
      );

    case "port":
      return (
        <Prose>
          <p>
            Puerto UDP en el que este router espera la conexión WireGuard. La app
            genera uno alto y aleatorio, distinto del <code>51820</code> que escanean
            los bots.
          </p>
          <ul>
            <li>
              Si la sede tiene IP pública, el script abre ese puerto{" "}
              <strong>solo en la WAN</strong>.
            </li>
            <li>
              Si la sede está detrás de NAT, no se abre nada: solo inicia
              conexiones.
            </li>
            <li>
              Si hay un módem delante, configura en el módem un port-forward UDP de
              este puerto hacia el MikroTik.
            </li>
          </ul>
          <p>
            Si ya lo usa otra WireGuard del router, la comprobación lo detecta: pulsa
            el dado para generar otro.
          </p>
        </Prose>
      );

    case "wan":
      return (
        <Prose>
          <p>
            Indica por dónde llega Internet a este router. Solo se usa para la regla
            de firewall que acepta la conexión WireGuard entrante.
          </p>
          <ul>
            <li>
              <strong>Lista de interfaces</strong> (recomendado): la configuración por
              defecto de MikroTik ya trae la lista <code>WAN</code>. Compruébalo en{" "}
              <em>Interfaces → Interface List</em>.
            </li>
            <li>
              <strong>Interfaz</strong>: el nombre exacto, por ejemplo{" "}
              <code>ether1</code>, <code>pppoe-out1</code> o <code>lte1</code>.
            </li>
          </ul>
          <p>Si la lista o la interfaz no existe, el script se detiene sin cambiar nada.</p>
        </Prose>
      );

    case "mgmt":
      return (
        <Prose>
          <p>
            Permite entrar a <strong>este router</strong> (Winbox, SSH, WebFig, API)
            desde los equipos de las otras sedes.
          </p>
          <p>
            Desactivado (recomendado si no lo necesitas), desde el túnel solo se
            permite hacer <strong>ping</strong> al router. El tráfico entre las LAN
            funciona igual en los dos casos.
          </p>
        </Prose>
      );

    case "scan":
      return (
        <Prose>
          <p>
            Sirve para que la app conozca lo que <strong>ya está configurado</strong>{" "}
            en el router y no choque con nada en producción.
          </p>
          <ol>
            <li>
              Copia el comando y pégalo en <strong>Winbox → New Terminal</strong>.
              Solo lee: muestra el nombre del router, sus interfaces, IPs, rutas y
              WireGuard. <strong>No cambia nada.</strong>
            </li>
            <li>Copia toda la respuesta del router y pégala en el cuadro.</li>
          </ol>
          <h4>Qué detecta</h4>
          <ul>
            <li>Si ya existe una interfaz con el mismo nombre.</li>
            <li>Si el puerto ya lo usa otra WireGuard.</li>
            <li>Si la red de tránsito o la LAN de otra sede ya existe en este router.</li>
            <li>Si la LAN que escribiste realmente está en este router.</li>
          </ul>
          <p>
            También te muestra las IPs del router para elegir la LAN con un clic. Lo
            que pegas se queda en tu navegador.
          </p>
          <Note title="¿Es obligatorio?">
            No. Aunque no lo uses, el script de instalación hace las mismas
            comprobaciones en el router y se detiene si algo choca.
          </Note>
        </Prose>
      );

    case "iface":
      return (
        <Prose>
          <p>
            Nombre de la interfaz WireGuard que se crea en <strong>todas</strong> las
            sedes. Se rellena a partir del nombre del enlace (p. ej.{" "}
            <code>wg-Quito-GYE</code>).
          </p>
          <p>
            Todo lo que crea el script lleva el comentario{" "}
            <code>s2s:&lt;interfaz&gt;</code>; así el script de desinstalación borra
            solo lo de este enlace. Si ya existe una interfaz con ese nombre, el
            script se detiene sin cambiar nada.
          </p>
        </Prose>
      );

    case "mtu":
      return (
        <Prose>
          <p>
            Tamaño máximo de paquete dentro del túnel. <code>1420</code> funciona en
            casi todas las conexiones.
          </p>
          <p>
            Baja a <code>1380</code> si alguna sede usa PPPoE, LTE o tiene otro túnel
            delante, y notas que algunas webs o carpetas compartidas se quedan
            cargando. El script además aplica <strong>MSS clamp</strong>, que evita
            la mayoría de estos problemas.
          </p>
        </Prose>
      );

    case "keepalive":
      return (
        <Prose>
          <p>
            La sede que inicia la conexión envía un paquete cada 25 segundos. Así el
            NAT o el CGNAT de su proveedor no cierra la conexión cuando no hay
            tráfico.
          </p>
          <p>
            Déjalo activado salvo que las dos sedes tengan IP pública y quieras
            ahorrar ese tráfico mínimo.
          </p>
        </Prose>
      );

    case "psk":
      return (
        <Prose>
          <p>
            Una clave secreta adicional, distinta para cada par de sedes, que se
            suma a las llaves de WireGuard. Protege el enlace incluso frente a
            futuros ataques con computación cuántica.
          </p>
          <p>No tiene coste apreciable: déjalo activado.</p>
        </Prose>
      );

    case "spokeToSpoke":
      return (
        <Prose>
          <p>
            Solo en <strong>Central + sucursales</strong>. Si está activado, una
            sucursal puede llegar a la LAN de otra sucursal: el tráfico pasa por la
            central.
          </p>
          <p>
            Si lo desactivas, cada sucursal solo ve a la central (útil si las
            sucursales no deben verse entre sí).
          </p>
        </Prose>
      );

    default:
      return null;
  }
};
