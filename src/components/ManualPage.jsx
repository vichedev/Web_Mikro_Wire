// Manual de usuario: guía completa, del concepto a la verificación. Los
// conceptos reutilizan el mismo contenido que los modales "?" de los campos.
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Network,
  ShieldCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import { Card, Eyebrow } from "./ui";
import { ConceptDiagram, HelpContent, Prose } from "./help/HelpContent";
import { HELP_TOPICS } from "../lib/helpTopics";

const CONCEPTS = [
  "topology",
  "lan",
  "publicHost",
  "port",
  "wan",
  "tunnelIp",
  "transit",
  "scan",
  "mgmt",
  "iface",
  "mtu",
  "keepalive",
  "psk",
  "spokeToSpoke",
];

const TOC = [
  { id: "intro", title: "Qué hace esta herramienta" },
  { id: "antes", title: "Antes de empezar" },
  { id: "pasos", title: "Paso a paso" },
  { id: "conceptos", title: "Conceptos", children: CONCEPTS },
  { id: "seguridad", title: "Seguridad en producción" },
  { id: "problemas", title: "Solución de problemas" },
  { id: "desinstalar", title: "Desinstalar un enlace" },
  { id: "faq", title: "Preguntas frecuentes" },
];

const ALL_IDS = TOC.flatMap((t) => [t.id, ...(t.children || [])]);

const STEPS = [
  {
    title: "Pon nombre al enlace",
    body: "Por ejemplo “Quito-Guayaquil”. Con él se nombra la interfaz WireGuard en todos los routers.",
  },
  {
    title: "Elige la topología",
    body: "Punto a punto para dos sedes; Central + sucursales para tres o más (la central necesita IP pública).",
  },
  {
    title: "Lee cada router (recomendado)",
    body: "En cada sede pulsa “Leer este router”, pega el comando de solo lectura en el MikroTik y pega la respuesta en la app. Detecta choques y te deja elegir la LAN con un clic.",
  },
  {
    title: "Completa cada sede",
    body: "LAN, IP pública o dominio (vacío si está detrás de NAT) y la WAN. El mapa te muestra al momento quién se conecta a quién.",
  },
  {
    title: "Revisa el túnel",
    body: "Normalmente no hay que tocar nada. Si una lectura avisa de choque con la red de tránsito, pulsa “Buscar red libre”.",
  },
  {
    title: "Comprueba en cada router",
    body: "Pestaña Scripts → 1. Comprobar. Pégalo en cada MikroTik: solo lee y debe terminar con “OK: sin conflictos”.",
  },
  {
    title: "Instala en orden",
    body: "Primero en las sedes que escuchan (con IP pública), después en las que inician. Pega el script en New Terminal o súbelo como .rsc y ejecuta /import.",
  },
  {
    title: "Verifica",
    body: "Script 3. Verificar: el peer debe tener un last-handshake reciente y el ping a la IP de túnel de la otra sede debe responder. Luego prueba desde un PC a un equipo de la otra LAN.",
  },
];

const TROUBLES = [
  {
    q: "No hay handshake (last-handshake vacío)",
    a: [
      "Comprueba que la IP pública o dominio de la sede que escucha es correcto y que el puerto UDP es el mismo en los dos scripts.",
      "Si hay un módem delante, revisa el port-forward UDP hacia el MikroTik.",
      "Confirma que no hay otra regla de firewall que bloquee el puerto antes que la nuestra.",
      "Si las dos sedes están detrás de CGNAT, no pueden conectarse directamente.",
    ],
  },
  {
    q: "Hay handshake y ping entre routers, pero los PCs no se ven",
    a: [
      "Revisa que la LAN de cada sede es la correcta (la del bridge, no la WAN).",
      "El firewall de Windows bloquea el ping desde otras redes por defecto: prueba con otro equipo o con un puerto concreto.",
      "Los equipos deben usar el MikroTik como puerta de enlace; si usan otro router, no sabrán volver.",
    ],
  },
  {
    q: "Algunas webs o carpetas compartidas se quedan cargando",
    a: [
      "Es un problema de MTU. Baja el MTU a 1380 en la pestaña Túnel, desinstala y vuelve a instalar.",
    ],
  },
  {
    q: "El script dice CONFLICTO y ABORTADO",
    a: [
      "No se ha cambiado nada en el router. Lee el motivo: interfaz con el mismo nombre, puerto ocupado o una red que ya existe.",
      "Corrígelo en la app (cambia el nombre, pulsa el dado del puerto o “Buscar red libre”) y vuelve a generar el script.",
    ],
  },
  {
    q: "Aparece un AVISO de que la LAN no está en el router",
    a: [
      "La LAN que escribiste no coincide con ninguna IP del router. Revísala: probablemente es otra red o tiene un error de tipeo.",
    ],
  },
];

const FAQ = [
  {
    q: "¿Mis llaves salen de mi navegador?",
    a: "No. Se generan y se guardan en este navegador. Al pulsar “Terminar sesión” se borran.",
  },
  {
    q: "¿Necesito IP pública en todas las sedes?",
    a: "No. En cada túnel basta con que una de las dos puntas sea alcanzable. En Central + sucursales, solo la central.",
  },
  {
    q: "¿Puedo añadir una sucursal más adelante?",
    a: "Sí. Añádela, vuelve a generar los scripts y aplica el de la central y el de la sucursal nueva (en la central, desinstala primero el enlace y vuelve a instalarlo).",
  },
  {
    q: "¿Funciona con RouterOS v6?",
    a: "No. WireGuard llegó en RouterOS v7. Actualiza el router antes.",
  },
  {
    q: "¿Puedo tener otras VPN en el mismo router?",
    a: "Sí. El enlace usa su propia interfaz, puerto y red. Las comprobaciones evitan que choque con lo que ya existe.",
  },
];

const ManualPage = ({ section, onBack, backLabel, onStart, theme, toggleTheme }) => {
  const [active, setActive] = useState(section || "intro");

  // Ir a la sección pedida al abrir.
  useEffect(() => {
    if (!section) return;
    requestAnimationFrame(() =>
      document.getElementById(`manual-${section}`)?.scrollIntoView({ block: "start" })
    );
  }, [section]);

  // Marca en el índice la sección visible.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) setActive(visible[0].target.id.replace("manual-", ""));
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    ALL_IDS.forEach((id) => {
      const el = document.getElementById(`manual-${id}`);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const goTo = (id) =>
    document.getElementById(`manual-${id}`)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="min-h-screen relative bg-white dark:bg-[#020617] text-slate-700 dark:text-slate-200 transition-colors">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-160 text-slate-200 dark:text-white/6 mask-[radial-gradient(ellipse_at_top,black_20%,transparent_70%)] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      <header className="sticky top-0 z-20 backdrop-blur-xl bg-white/70 dark:bg-[#020617]/70 border-b border-slate-200/70 dark:border-white/5">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="flex items-center gap-2.5" title={backLabel}>
              <span className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white flex items-center justify-center">
                <Network size={18} className="text-cyan-400 dark:text-cyan-600" />
              </span>
              <span className="font-black tracking-tight text-slate-900 dark:text-white">
                Mikro<span className="text-cyan-500">Wire</span>
              </span>
            </button>
            <span className="hidden sm:flex items-center gap-1.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
              <BookOpen size={15} /> Manual de usuario
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              <ArrowLeft size={16} /> {backLabel}
            </button>
            <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
          </div>
        </div>
      </header>

      <div className="relative max-w-6xl mx-auto px-6 py-10 lg:grid lg:grid-cols-[230px_1fr] gap-12">
        {/* Índice */}
        <nav className="hidden lg:block">
          <ol className="sticky top-24 space-y-1 text-sm">
            {TOC.map((item, i) => (
              <li key={item.id}>
                <TocLink id={item.id} active={active} onClick={goTo}>
                  <span className="font-mono text-xs text-cyan-600 dark:text-cyan-400 w-5">
                    0{i + 1}
                  </span>
                  {item.title}
                </TocLink>
                {item.children && (
                  <ol className="ml-7 mt-1 mb-2 space-y-0.5 border-l border-slate-200 dark:border-white/10">
                    {item.children.map((c) => (
                      <li key={c}>
                        <TocLink id={c} active={active} onClick={goTo} small>
                          {HELP_TOPICS[c].title}
                        </TocLink>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <main className="min-w-0 space-y-16">
          {/* Índice móvil */}
          <div className="lg:hidden flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
            {TOC.map((item) => (
              <button
                key={item.id}
                onClick={() => goTo(item.id)}
                className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full ring-1 ring-slate-200 dark:ring-white/10 bg-white dark:bg-slate-900"
              >
                {item.title}
              </button>
            ))}
          </div>

          <Section id="intro">
            <Eyebrow className="mb-4">Manual de usuario</Eyebrow>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white mb-6">
              Une tus sedes MikroTik, paso a paso.
            </h1>
            <Prose>
              <p className="text-base">
                Esta herramienta crea una <strong>VPN WireGuard sitio a sitio</strong>:
                los equipos de una sede llegan a los de otra como si estuvieran en la
                misma oficina. Tú describes las sedes y la app genera{" "}
                <strong>un script para cada router</strong>.
              </p>
            </Prose>
            <div className="mt-6">
              <ConceptDiagram />
            </div>
            <Prose>
              <ul className="mt-6">
                <li>
                  <strong>LAN</strong>: la red de los equipos de cada sede (ya existe).
                </li>
                <li>
                  <strong>Túnel</strong>: la conexión cifrada por Internet entre los
                  routers, con su propia red interna (red de tránsito).
                </li>
                <li>
                  <strong>IP pública</strong>: al menos una punta de cada túnel debe ser
                  alcanzable desde Internet.
                </li>
              </ul>
            </Prose>
          </Section>

          <Section id="antes" title="Antes de empezar" index="02">
            <ul className="grid sm:grid-cols-2 gap-3">
              {[
                ["RouterOS v7", "WireGuard no existe en v6. Mira la versión en System → Resources."],
                ["Acceso a cada router", "Winbox, WebFig o SSH con un usuario administrador."],
                ["Al menos una IP pública", "O un dominio DDNS (IP → Cloud). Si hay módem delante, poder hacer port-forward."],
                ["LAN distintas", "Cada sede con su propia red. Si dos usan 192.168.88.0/24, renumera una primero."],
              ].map(([t, d]) => (
                <li
                  key={t}
                  className="flex gap-3 rounded-2xl ring-1 ring-slate-200 dark:ring-white/10 bg-white/70 dark:bg-slate-900/50 p-4"
                >
                  <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    <span className="block font-bold text-slate-900 dark:text-white text-sm">{t}</span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="pasos" title="Paso a paso" index="03">
            <ol className="relative space-y-6 before:absolute before:left-[1.05rem] before:top-2 before:bottom-2 before:w-px before:bg-cyan-500/30">
              {STEPS.map((step, i) => (
                <li key={step.title} className="relative flex gap-4">
                  <span className="relative z-10 w-9 h-9 shrink-0 rounded-xl bg-slate-900 dark:bg-slate-800 text-cyan-400 font-mono text-sm font-bold flex items-center justify-center shadow">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="pt-1">
                    <p className="font-bold text-slate-900 dark:text-white">{step.title}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="conceptos" title="Conceptos" index="04">
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Cada campo de la app tiene un botón <strong>¿Qué es?</strong> que abre esta
              misma explicación.
            </p>
            <div className="space-y-6">
              {CONCEPTS.map((topic) => (
                <Card key={topic} id={`manual-${topic}`} className="p-6 sm:p-8 scroll-mt-24">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300 mb-1">
                    {HELP_TOPICS[topic].eyebrow}
                  </p>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white mb-4">
                    {HELP_TOPICS[topic].title}
                  </h3>
                  <HelpContent topic={topic} />
                </Card>
              ))}
            </div>
          </Section>

          <Section id="seguridad" title="Seguridad en producción" index="05">
            <div className="grid md:grid-cols-2 gap-4">
              <Card className="p-6">
                <p className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-400 mb-3">
                  <ShieldCheck size={18} /> Lo que hace el script
                </p>
                <Prose>
                  <ul>
                    <li>
                      <strong>Comprueba antes de tocar nada</strong>: nombre de interfaz,
                      puerto, redes que choquen con rutas existentes y la WAN.
                    </li>
                    <li>Si algo choca, termina con “ABORTADO” sin hacer ningún cambio.</li>
                    <li>
                      Solo <strong>añade</strong>: una interfaz nueva, sus peers, rutas
                      hacia las LAN remotas y reglas nuevas, todas con el comentario{" "}
                      <code>s2s:&lt;interfaz&gt;</code>.
                    </li>
                    <li>Abre el puerto UDP solo en la WAN y solo en las sedes que escuchan.</li>
                  </ul>
                </Prose>
              </Card>
              <Card className="p-6">
                <p className="flex items-center gap-2 font-bold text-rose-600 dark:text-rose-400 mb-3">
                  <XCircle size={18} /> Lo que nunca hace
                </p>
                <Prose>
                  <ul>
                    <li>No modifica ni borra tus IPs, rutas, reglas ni otras VPN.</li>
                    <li>No cambia tu LAN, DHCP, DNS ni la salida a Internet.</li>
                    <li>No enmascara (NAT) el tráfico entre sedes: viaja con su IP real.</li>
                    <li>No envía tus llaves a ningún servidor.</li>
                  </ul>
                </Prose>
              </Card>
            </div>
            <div className="mt-4">
              <Prose>
                <p>
                  Recomendación: haz un <strong>backup</strong> antes (
                  <code>/system/backup/save</code>) y ejecuta primero{" "}
                  <strong>Comprobar</strong> en cada router.
                </p>
              </Prose>
            </div>
          </Section>

          <Section id="problemas" title="Solución de problemas" index="06">
            <div className="space-y-3">
              {TROUBLES.map((t) => (
                <details
                  key={t.q}
                  className="group rounded-2xl ring-1 ring-slate-200 dark:ring-white/10 bg-white/70 dark:bg-slate-900/50"
                >
                  <summary className="cursor-pointer select-none list-none flex items-center gap-3 px-5 py-4 font-semibold text-slate-900 dark:text-white">
                    <Wrench size={16} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                    {t.q}
                    <ArrowRight
                      size={16}
                      className="ml-auto text-slate-400 transition-transform group-open:rotate-90"
                    />
                  </summary>
                  <div className="px-5 pb-5">
                    <Prose>
                      <ul>
                        {t.a.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </Prose>
                  </div>
                </details>
              ))}
            </div>
          </Section>

          <Section id="desinstalar" title="Desinstalar un enlace" index="07">
            <Prose>
              <p>
                En <strong>Scripts → Desinstalar</strong> tienes un script que borra la
                interfaz del enlace, sus peers y todo lo que lleva el comentario{" "}
                <code>s2s:&lt;interfaz&gt;</code> (reglas, rutas, listas, IP). No toca
                nada más. Es el mismo para todas las sedes: ejecútalo en cada router.
              </p>
            </Prose>
          </Section>

          <Section id="faq" title="Preguntas frecuentes" index="08">
            <dl className="grid md:grid-cols-2 gap-4">
              {FAQ.map((f) => (
                <Card key={f.q} className="p-5">
                  <dt className="font-bold text-slate-900 dark:text-white mb-1">{f.q}</dt>
                  <dd className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{f.a}</dd>
                </Card>
              ))}
            </dl>
          </Section>

          <div className="rounded-3xl bg-slate-900 dark:bg-slate-900/80 ring-1 ring-white/10 p-8 flex items-center justify-between gap-6 flex-wrap">
            <div>
              <p className="text-xl font-black text-white">¿Listo para unir tus sedes?</p>
              <p className="text-sm text-slate-400">Puedes volver a este manual desde el botón Manual.</p>
            </div>
            <button
              onClick={onStart}
              className="group inline-flex items-center gap-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-cyan-500/25"
            >
              Ir al enlace
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </main>
      </div>
    </div>
  );
};

const Section = ({ id, title, index, children }) => (
  <section id={`manual-${id}`} className="scroll-mt-24">
    {title && (
      <h2 className="flex items-baseline gap-3 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white mb-6">
        <span className="font-mono text-base text-cyan-600 dark:text-cyan-400">{index}</span>
        {title}
      </h2>
    )}
    {children}
  </section>
);

const TocLink = ({ id, active, onClick, small, children }) => (
  <button
    type="button"
    onClick={() => onClick(id)}
    className={`w-full text-left flex items-center gap-2 rounded-lg transition-colors ${
      small ? "pl-3 py-1 text-xs -ml-px border-l-2" : "px-2 py-1.5"
    } ${
      active === id
        ? small
          ? "border-cyan-500 text-cyan-700 dark:text-cyan-300 font-semibold"
          : "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-semibold"
        : small
          ? "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
    }`}
  >
    {children}
  </button>
);

export default ManualPage;
