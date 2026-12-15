import { Suspense } from "react";
import { TelaMotoclubes } from "./components/TelaMotoclubes";

const MotoclubesPage = () => (
  <main>
    <Suspense fallback={null}>
      <TelaMotoclubes />
    </Suspense>
  </main>
);

export default MotoclubesPage;
