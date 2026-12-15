import { Suspense } from "react";
import { TelaNovoClube } from "../components/TelaNovoClube";

const NovoMotoclubePage = () => (
  <main>
    <Suspense fallback={null}>
      <TelaNovoClube />
    </Suspense>
  </main>
);

export default NovoMotoclubePage;
