"use client"

import { useState, useEffect, useCallback, memo } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import {
  Download,
  Brain,
  FileText,
  Loader2,
  Search,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileDown,
  RefreshCw,
} from "lucide-react"
import Filtros from "@/src/app/(protected)/admin/components/filters"
import { metricService } from "@/src/api/services/metric/metric.service"
import type {
  DocenteGeneralMetrics,
  CommentsAnalysisResponse,
  AIAnalysis,
} from "@/src/api/services/metric/metric.service"
import type { FiltrosState } from "../types"
import { useFiltros } from "../context/FiltrosContext"

const FiltersMemo = memo(Filtros)

// ─── AI Analysis Panel ────────────────────────────────────────────────────────

function AiAnalysisPanel({
  analysis,
}: {
  analysis: AIAnalysis | null | undefined
}) {
  if (!analysis) return null

  return (
    <div className="space-y-4">
      {analysis.conclusion_general && (
        <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-4">
          <p className="text-xs font-semibold text-violet-700 uppercase tracking-wide mb-2">Conclusión General</p>
          <p className="text-sm text-slate-700 leading-relaxed">{analysis.conclusion_general}</p>
        </div>
      )}

      {analysis.fortalezas?.length > 0 && (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
          <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Fortalezas
          </p>
          <ul className="space-y-1.5">
            {analysis.fortalezas.map((f, i) => (
              <li key={i} className="text-sm text-slate-700 flex gap-2">
                <span className="text-emerald-500 mt-0.5 shrink-0">•</span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysis.debilidades?.length > 0 && (
        <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-4">
          <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5" />
            Áreas de Mejora
          </p>
          <ul className="space-y-1.5">
            {analysis.debilidades.map((d, i) => (
              <li key={i} className="text-sm text-slate-700 flex gap-2">
                <span className="text-amber-500 mt-0.5 shrink-0">•</span>
                {d}
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysis.aspectos?.length > 0 && (
        <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-3">Por Aspecto</p>
          <div className="space-y-3">
            {analysis.aspectos.map((a, i) => (
              <div key={i}>
                <p className="text-xs font-semibold text-slate-700 mb-1">{a.aspecto}</p>
                <p className="text-sm text-slate-600 leading-relaxed">{a.conclusion}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Docente Row ──────────────────────────────────────────────────────────────

function DocenteReporteRow({
  docente,
  filtros,
}: {
  docente: DocenteGeneralMetrics
  filtros: FiltrosState
}) {
  const { toast } = useToast()
  const [expanded, setExpanded] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [downloadingNoAi, setDownloadingNoAi] = useState(false)
  const [analysis, setAnalysis] = useState<CommentsAnalysisResponse | null>(null)

  const baseFilters = {
    cfg_t: filtros.configuracionSeleccionada!,
    sede: filtros.sedeSeleccionada || undefined,
    periodo: filtros.periodoSeleccionado || undefined,
    facultad: filtros.facultadSeleccionada || undefined,
    programa: filtros.programaSeleccionado || undefined,
    semestre: filtros.semestreSeleccionado || undefined,
    grupo: filtros.grupoSeleccionado || undefined,
  }

  const handleAnalyze = async () => {
    try {
      setAnalyzing(true)
      setExpanded(true)
      const result = await metricService.analyzeComments(docente.docente, baseFilters)
      setAnalysis(result)
    } catch (err: any) {
      toast({
        title: "Error en análisis IA",
        description: err?.message ?? "Verifica que Ollama esté activo o configura una clave de IA.",
        variant: "destructive",
      })
    } finally {
      setAnalyzing(false)
    }
  }

  const handleDownload = async (aiMode: "cached" | "none") => {
    const setter = aiMode === "cached" ? setDownloading : setDownloadingNoAi
    try {
      setter(true)
      await metricService.downloadDocenteReportToFile(
        docente.docente,
        { ...baseFilters, ai_mode: aiMode },
        `reporte_${docente.nombre_docente ?? docente.docente}_${Date.now()}.docx`
      )
      toast({ title: "Reporte descargado" })
    } catch (err: any) {
      toast({
        title: "Error generando reporte",
        description: err?.message,
        variant: "destructive",
      })
    } finally {
      setter(false)
    }
  }

  // analisis puede venir al nivel raíz (materia única) o en resultados[].analisis (multi-materia)
  const resultadosAnalizados = analysis?.resultados?.filter(
    (r: any) => r.estado === 'analizado' && r.analisis
  ) ?? []
  const hasAnalysis = !!(analysis?.analisis || resultadosAnalizados.length > 0)
  const materiasCount = analysis?.materias_analizadas ?? 0
  const promedio = docente.promedio_general ?? 0

  return (
    <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
            <span className="text-xs font-bold text-slate-600">
              {(docente.nombre_docente ?? docente.docente).charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {docente.nombre_docente ?? docente.docente}
            </p>
            <p className="text-[11px] text-slate-400">{docente.docente}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className={`text-xs rounded-full px-2.5 ${
              promedio >= 4.5
                ? "border-emerald-200 text-emerald-700 bg-emerald-50"
                : promedio >= 4
                  ? "border-blue-200 text-blue-700 bg-blue-50"
                  : promedio >= 3
                    ? "border-amber-200 text-amber-700 bg-amber-50"
                    : "border-red-200 text-red-700 bg-red-50"
            }`}
          >
            {promedio > 0 ? promedio.toFixed(2) : "—"}
          </Badge>

          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={handleAnalyze}
            disabled={analyzing}
          >
            {analyzing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Brain className="h-3 w-3" />
            )}
            {analyzing ? "Analizando..." : "Analizar IA"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={() => handleDownload("cached")}
            disabled={downloading}
          >
            {downloading ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileDown className="h-3 w-3" />}
            .docx
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-slate-100 p-4">
          {analyzing && (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4 justify-center">
              <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
              Procesando comentarios con IA...
            </div>
          )}

          {!analyzing && hasAnalysis && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-500" />
                  <span className="text-sm font-semibold text-slate-800">Análisis IA</span>
                  {materiasCount > 0 && (
                    <Badge variant="outline" className="text-[10px] rounded-full">
                      {materiasCount} materia(s)
                    </Badge>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={() => handleDownload("none")}
                  disabled={downloadingNoAi}
                >
                  {downloadingNoAi ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                  Sin IA
                </Button>
              </div>

              {/* Materia única: analisis al nivel raíz */}
              {analysis?.analisis && (
                <AiAnalysisPanel analysis={analysis.analisis as AIAnalysis} />
              )}

              {/* Múltiples materias: un panel por cada resultado analizado */}
              {!analysis?.analisis && resultadosAnalizados.map((r: any, i: number) => (
                <div key={i} className="space-y-1">
                  {resultadosAnalizados.length > 1 && (
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                      Materia {r.codigo_materia}
                    </p>
                  )}
                  <AiAnalysisPanel analysis={r.analisis as AIAnalysis} />
                </div>
              ))}
            </div>
          )}

          {!analyzing && !hasAnalysis && analysis && (
            <p className="text-sm text-slate-500 text-center py-4">
              Sin comentarios suficientes para analizar.
            </p>
          )}

          {!analyzing && !analysis && (
            <p className="text-sm text-slate-400 text-center py-4">
              Haz clic en <strong>Analizar IA</strong> para ver el análisis de comentarios o descarga el reporte .docx directamente.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Group Analysis Panel ─────────────────────────────────────────────────────

function GrupoAnalisisPanel({ filtros }: { filtros: FiltrosState }) {
  const { toast } = useToast()
  const [analyzing, setAnalyzing] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [analysis, setAnalysis] = useState<CommentsAnalysisResponse | null>(null)
  const [expanded, setExpanded] = useState(false)

  const baseFilters = {
    cfg_t: filtros.configuracionSeleccionada!,
    sede: filtros.sedeSeleccionada || undefined,
    periodo: filtros.periodoSeleccionado || undefined,
    facultad: filtros.facultadSeleccionada || undefined,
    programa: filtros.programaSeleccionado || undefined,
    semestre: filtros.semestreSeleccionado || undefined,
    grupo: filtros.grupoSeleccionado || undefined,
  }

  const scopeLabel = [
    filtros.grupoSeleccionado && `Grupo ${filtros.grupoSeleccionado}`,
    filtros.semestreSeleccionado && `Sem. ${filtros.semestreSeleccionado}`,
    filtros.programaSeleccionado,
    filtros.facultadSeleccionada,
    filtros.sedeSeleccionada,
    filtros.periodoSeleccionado,
  ].filter(Boolean).join(" · ") || "Todos los docentes"

  const handleAnalyzeGrupo = async () => {
    try {
      setAnalyzing(true)
      setExpanded(true)
      setAnalysis(null)
      const result = await metricService.analyzeComments(null, baseFilters)
      setAnalysis(result)
    } catch (err: any) {
      toast({
        title: "Error en análisis grupal IA",
        description: err?.message ?? "Verifica que el proveedor IA esté activo.",
        variant: "destructive",
      })
    } finally {
      setAnalyzing(false)
    }
  }

  const handleDownloadGrupo = async () => {
    try {
      setDownloading(true)
      const scopeTag = [
        filtros.grupoSeleccionado,
        filtros.semestreSeleccionado,
        filtros.programaSeleccionado,
        filtros.sedeSeleccionada,
        filtros.periodoSeleccionado,
      ].filter(Boolean).join("_") || "grupo"
      await metricService.downloadDocenteReportToFile(
        null,
        { ...baseFilters, ai_mode: "cached" },
        `reporte_grupo_${scopeTag}_${Date.now()}.docx`
      )
      toast({ title: "Reporte de grupo descargado" })
    } catch (err: any) {
      toast({
        title: "Error generando reporte de grupo",
        description: err?.message,
        variant: "destructive",
      })
    } finally {
      setDownloading(false)
    }
  }

  const resultadosAnalizados = analysis?.resultados?.filter(
    (r: any) => r.estado === "analizado" && r.analisis
  ) ?? []
  const hasAnalysis = !!(analysis?.analisis || resultadosAnalizados.length > 0)
  const materiasCount = analysis?.materias_analizadas ?? 0

  return (
    <Card className="rounded-2xl border-2 border-violet-100 shadow-sm bg-white">
      <CardHeader className="border-b border-violet-50 bg-violet-50/40 px-6 py-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-violet-100 flex items-center justify-center shrink-0">
              <Brain className="h-4 w-4 text-violet-600" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-slate-900">Análisis grupal IA</CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">{scopeLabel}</CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-violet-200 text-violet-700 hover:bg-violet-50"
              onClick={handleAnalyzeGrupo}
              disabled={analyzing || downloading}
            >
              {analyzing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {analyzing ? "Analizando grupo..." : "Analizar grupo IA"}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 border-slate-200"
              onClick={handleDownloadGrupo}
              disabled={downloading || analyzing}
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              {downloading ? "Generando..." : "Descargar .docx grupo"}
            </Button>

            {(hasAnalysis || analyzing) && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="p-6">
          {analyzing && (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-6 justify-center">
              <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
              Analizando comentarios de todos los docentes del grupo...
            </div>
          )}

          {!analyzing && hasAnalysis && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-500" />
                <span className="text-sm font-semibold text-slate-800">Resultado grupal</span>
                {materiasCount > 0 && (
                  <Badge variant="outline" className="text-[10px] rounded-full">
                    {materiasCount} materia(s)
                  </Badge>
                )}
              </div>

              {analysis?.analisis && <AiAnalysisPanel analysis={analysis.analisis as AIAnalysis} />}

              {!analysis?.analisis && resultadosAnalizados.map((r: any, i: number) => (
                <div key={i} className="space-y-1">
                  {resultadosAnalizados.length > 1 && (
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                      Materia {r.codigo_materia}
                    </p>
                  )}
                  <AiAnalysisPanel analysis={r.analisis as AIAnalysis} />
                </div>
              ))}
            </div>
          )}

          {!analyzing && !hasAnalysis && analysis && (
            <p className="text-sm text-slate-500 text-center py-4">
              Sin comentarios suficientes para analizar el grupo.
            </p>
          )}
        </CardContent>
      )}
    </Card>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ReportesPage() {
  const { toast } = useToast()
  const { filtros, setFiltros, limpiarFiltros } = useFiltros()
  const [docentes, setDocentes] = useState<DocenteGeneralMetrics[]>([])
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 })
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")

  const cargarDocentes = useCallback(async (page = 1, search = searchTerm) => {
    if (!filtros.configuracionSeleccionada) return
    try {
      setLoading(true)
      const response = await metricService.getDocentes({
        cfg_t: filtros.configuracionSeleccionada,
        sede: filtros.sedeSeleccionada || undefined,
        periodo: filtros.periodoSeleccionado || undefined,
        facultad: filtros.facultadSeleccionada || undefined,
        programa: filtros.programaSeleccionado || undefined,
        semestre: filtros.semestreSeleccionado || undefined,
        grupo: filtros.grupoSeleccionado || undefined,
        search: search || undefined,
        page,
        limit: 20,
        sortBy: "nombre_docente",
        sortOrder: "asc",
      })
      setDocentes(response.data)
      setPagination(response.pagination)
    } catch (err: any) {
      toast({ title: "Error cargando docentes", description: err?.message, variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [
    filtros.configuracionSeleccionada,
    filtros.sedeSeleccionada,
    filtros.periodoSeleccionado,
    filtros.facultadSeleccionada,
    filtros.programaSeleccionado,
    filtros.semestreSeleccionado,
    filtros.grupoSeleccionado,
    searchTerm,
    toast,
  ])

  useEffect(() => {
    if (!filtros.configuracionSeleccionada) return
    const id = window.setTimeout(() => cargarDocentes(1, searchTerm), searchTerm ? 400 : 0)
    return () => window.clearTimeout(id)
  }, [filtros.configuracionSeleccionada, cargarDocentes, searchTerm])

  const handleFiltrosChange = useCallback((f: FiltrosState) => {
    setFiltros(f)
    setSearchTerm("")
  }, [setFiltros])

  const handleLimpiarFiltros = useCallback(() => {
    limpiarFiltros()
    setSearchTerm("")
  }, [])

  return (
    <div className="min-h-screen bg-slate-50/50">
      <header className="sticky top-0 z-40 bg-white/80 border-b border-slate-100 shadow-sm backdrop-blur-xl">
        <div className="mx-auto h-20 w-full max-w-[1680px] px-6 lg:px-8 xl:px-10 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center border border-indigo-100/50">
              <FileText className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Reportes & Análisis IA</h1>
              <p className="text-xs font-medium text-muted-foreground">
                Genera reportes .docx e insights con inteligencia artificial
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="outline" className="px-3 py-1 bg-violet-50/50 border-violet-100 text-violet-700 font-medium text-xs gap-1.5 rounded-xl">
              <Brain className="h-3.5 w-3.5" />
              IA disponible
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1680px] px-6 py-10 lg:px-8 xl:px-10 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <FiltersMemo
          filtros={filtros}
          onFiltrosChange={handleFiltrosChange}
          onLimpiarFiltros={handleLimpiarFiltros}
          loading={loading}
        />

        {filtros.configuracionSeleccionada && (
          <GrupoAnalisisPanel filtros={filtros} />
        )}

        {!filtros.configuracionSeleccionada ? (
          <div className="bg-slate-50/50 border border-slate-100 rounded-3xl p-16 text-center max-w-2xl mx-auto">
            <div className="h-20 w-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 border border-slate-100 shadow-sm">
              <FileText className="h-10 w-10 text-slate-200" />
            </div>
            <h2 className="text-xl font-bold text-slate-800 mb-3">Selecciona una configuración</h2>
            <p className="text-slate-400 text-sm">
              Elige la evaluación en el panel de filtros para ver los docentes disponibles.
            </p>
          </div>
        ) : (
          <Card className="rounded-2xl border-2 border-slate-100 shadow-sm bg-white">
            <CardHeader className="border-b border-slate-50 bg-slate-50/50 px-6 py-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="text-lg font-bold text-slate-900">Docentes</CardTitle>
                  <CardDescription className="text-sm text-slate-500 mt-0.5">
                    {pagination.total > 0 ? `${pagination.total} docente(s) encontrado(s)` : "Sin resultados"}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      placeholder="Buscar docente..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8 h-8 text-xs w-48 border-slate-200"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8"
                    onClick={() => cargarDocentes(1)}
                    disabled={loading}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6">
              {loading && docentes.length === 0 ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 rounded-2xl" />
                  ))}
                </div>
              ) : docentes.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-slate-400 text-sm">Sin docentes para los filtros seleccionados.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {docentes.map((d) => (
                    <DocenteReporteRow key={d.docente} docente={d} filtros={filtros} />
                  ))}

                  {pagination.pages > 1 && (
                    <div className="flex items-center justify-center gap-2 pt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={pagination.page <= 1 || loading}
                        onClick={() => cargarDocentes(pagination.page - 1)}
                      >
                        Anterior
                      </Button>
                      <span className="text-xs text-slate-500">
                        Página {pagination.page} de {pagination.pages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={pagination.page >= pagination.pages || loading}
                        onClick={() => cargarDocentes(pagination.page + 1)}
                      >
                        Siguiente
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
