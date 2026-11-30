// El Allowed Address de los peers de un router, ya completo y bloqueado: la red
// del túnel (siempre) más las IP permitidas del otro lado. Se rellena solo; lo
// que cambia es lo que se escribe en la ficha del router al que pertenecen.
import { ArrowRight, Lock } from "lucide-react";
import { lansOf, peersOf, receiversOf } from "../lib/site";

const PeerAllowed = ({ link, site, onJump }) => {
  const peers = peersOf(link, site);
  const mine = lansOf(site);
  const receivers = receiversOf(link, site);
  const ownerOf = (net) => link.sites.find((s) => lansOf(s).includes(net));

  return (
    <div className="rounded-xl border border-dashed border-line px-4 py-3.5">
      <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-mute">
        <Lock size={11} /> Allowed Address de este router · se completa solo
      </p>

      <ul className="space-y-3.5">
        {peers.map((p) => (
          <li key={p.remote.id}>
            <p className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-ink">
              <ArrowRight size={13} className="text-accent-text" />
              Peer {p.remote.name}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {p.allowed.map((a) => {
                const owner = ownerOf(a);
                return owner ? (
                  <button
                    key={a}
                    type="button"
                    onClick={() => onJump?.(owner.id)}
                    title={`IP permitida de ${owner.name}. Se edita en su ficha.`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-accent/15 px-2 py-1 font-mono text-[11.5px] font-bold text-accent-text ring-1 ring-accent/30 transition hover:bg-accent/25"
                  >
                    <Lock size={10} />
                    {a}
                    <span className="font-sans text-[10px] font-semibold opacity-70">{owner.name}</span>
                  </button>
                ) : (
                  <span
                    key={a}
                    title={
                      a.endsWith("/32")
                        ? "Red del túnel (en el servidor, cada cliente lleva solo su IP: WireGuard no admite la misma red en dos peers)."
                        : "Red del túnel: siempre va en el Allowed Address."
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-raised px-2 py-1 font-mono text-[11.5px] text-mute"
                  >
                    <Lock size={10} />
                    {a}
                    <span className="font-sans text-[10px] font-semibold opacity-70">túnel</span>
                  </span>
                );
              })}
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-3.5 border-t border-line pt-3 text-xs text-mute">
        {mine.length ? (
          <>
            Las IP permitidas de este router aparecen solas en el Allowed Address de{" "}
            {receivers.map((r, i) => (
              <span key={r.router.id}>
                {i > 0 && ", "}
                <b className="text-ink">{r.router.name}</b>
              </span>
            ))}
            , con su ruta y su Address List.
          </>
        ) : (
          "Sin IP permitidas: solo se verán los routers entre sí por la IP del túnel."
        )}
      </p>
    </div>
  );
};

export default PeerAllowed;
