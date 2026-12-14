import { Suspense } from "react";
import { TelaMapa } from "./components/TelaMapa";

const MapaPage = () => (
  <main>
    <Suspense fallback={null}>
      <TelaMapa />
    </Suspense>
  </main>
);

export default MapaPage;
