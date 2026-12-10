import { useApp } from "../state";

export function Brand() {
  const app = useApp();
  return (
    <div class="brand">
      <div>
        <p class="tagline">Grand Theft Auto VI Interactive Map</p>
      </div>
      <button class="icon-btn" type="button" aria-label="Hide panel" onClick={() => app.setPanelOpen(false)}>
        ×
      </button>
    </div>
  );
}
