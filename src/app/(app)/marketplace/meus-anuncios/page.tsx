import { Suspense } from "react";
import { TelaMeusAnuncios } from "../components/TelaMeusAnuncios";

const MeusAnunciosPage = () => (
  <main>
    <Suspense>
      <TelaMeusAnuncios />
    </Suspense>
  </main>
);

export default MeusAnunciosPage;
