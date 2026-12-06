import { api } from "@/lib/api";
import type { MetricasApp, PeriodoMetricas } from "@/types/metricas-app";

export const metricasService = {
  carregar: (dias: PeriodoMetricas) => api<MetricasApp>(`/admin/metricas?dias=${dias}`),
};
