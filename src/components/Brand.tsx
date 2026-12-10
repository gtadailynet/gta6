import { useApp } from "../state";

export function Brand() {
  const app = useApp();
  return (
    <div class="brand">
      <div>
        <p class="tagline" style={{ fontSize: "19px", fontWeight: 700, color: "#fff", lineHeight: 1.25 }}>
          Grand Theft Auto VI Interactive Map
        </p>
      </div>
      <button class="icon-btn" type="button" aria-label="Hide panel" onClick={() => app.setPanelOpen(false)}>
        ×
      </button>
    </div>
  );
}
