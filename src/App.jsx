import { useCallback, useState } from "react";
import WelcomePage from "./components/WelcomePage";
import SiteLinkGenerator from "./components/SiteLinkGenerator";
import ManualPage from "./components/ManualPage";
import { ConfirmProvider } from "./components/ConfirmDialog";
import { ManualContext } from "./hooks/useManual";
import { usePersistentState } from "./hooks/useSessionState";
import { useTheme } from "./hooks/useTheme";

const VIEWS = ["welcome", "app", "manual"];

function App() {
  const [storedView, setView] = usePersistentState("view", "welcome");
  const view = VIEWS.includes(storedView) ? storedView : "welcome";
  // Desde dónde se abrió el manual (para volver) y en qué sección.
  const [manualFrom, setManualFrom] = useState("welcome");
  const [manualSection, setManualSection] = useState(null);
  const { theme, toggleTheme } = useTheme();

  const openManual = useCallback(
    (section = null) => {
      setManualFrom(view === "manual" ? manualFrom : view);
      setManualSection(section);
      setView("manual");
      window.scrollTo({ top: 0 });
    },
    [view, manualFrom, setView]
  );

  const go = (next) => {
    setView(next);
    window.scrollTo({ top: 0 });
  };

  const themeProps = { theme, toggleTheme };

  return (
    <ConfirmProvider>
      <ManualContext.Provider value={openManual}>
        {view === "welcome" && (
          <WelcomePage
            onGetStarted={() => go("app")}
            onOpenManual={() => openManual()}
            {...themeProps}
          />
        )}
        {view === "app" && <SiteLinkGenerator onBackToHome={() => go("welcome")} {...themeProps} />}
        {view === "manual" && (
          <ManualPage
            section={manualSection}
            onBack={() => go(manualFrom === "manual" ? "welcome" : manualFrom)}
            backLabel={manualFrom === "app" ? "Volver al enlace" : "Volver al inicio"}
            onStart={() => go("app")}
            {...themeProps}
          />
        )}
      </ManualContext.Provider>
    </ConfirmProvider>
  );
}

export default App;
