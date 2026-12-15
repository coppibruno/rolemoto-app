import { Suspense } from "react";
import { TelaOrganizador } from "./components/TelaOrganizador";

const OrganizadorPage = () => (
  <Suspense fallback={null}>
    <TelaOrganizador />
  </Suspense>
);

export default OrganizadorPage;
