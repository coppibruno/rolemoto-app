import { redirect } from "next/navigation";

/** Virou parte de Organizadores. Fica o desvio para os avisos antigos que apontam para cá. */
const AdminPedidosDonoPage = () => redirect("/admin/organizadores");

export default AdminPedidosDonoPage;
