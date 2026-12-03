import "../shell";
import "../floating";
import "../styles/download.css";

import { detectSystem } from "../shell";

// The visitor's system comes first and says so.
const system = detectSystem();
const card = document.querySelector<HTMLElement>(`[data-system="${system}"]`);

if (card !== null) {
  card.dataset["yours"] = "true";
  card.parentElement?.prepend(card);
  const requirement = card.querySelector(".system-req");

  if (requirement !== null) {
    requirement.textContent = `${requirement.textContent}. That’s the system you’re on.`;
  }
}
