import { createRoot } from "react-dom/client";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/martian-mono/400.css";
import "@fontsource/martian-mono/600.css";
import "@fontsource/silkscreen/400.css";
import "./estilos.css";
import { ANCORA } from "./ambiente.js";
import { App } from "./site.jsx";

createRoot(document.getElementById("root")).render(<App />);
if (ANCORA) setTimeout(() => {
  const el = document.getElementById(ANCORA);
  if (!el) return;
  try { el.scrollIntoView({ behavior: "instant", block: "start" }); } catch (e) { el.scrollIntoView(); }
}, 60);
