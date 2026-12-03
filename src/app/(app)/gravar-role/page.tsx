import { Suspense } from "react";
import { TelaGravarRole } from "./components/TelaGravarRole";

const GravarRolePage = () => (
  <main>
    <Suspense fallback={null}>
      <TelaGravarRole />
    </Suspense>
  </main>
);

export default GravarRolePage;
