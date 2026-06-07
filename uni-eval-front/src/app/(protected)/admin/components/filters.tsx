"use client"
import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import type { ComponentType } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SlidersHorizontal,
  X,
  ChevronDown,
  Calendar,
  MapPin,
  GraduationCap,
  BookOpen,
  Users,
  Settings2,
  Info,
  RotateCcw,
  Building2,
} from "lucide-react"
import { configuracionEvaluacionService } from "@/src/api"
import { filterService } from "@/src/api/services/filter/filter.service"
import type { ConfiguracionTipo, CfgTScopeItem } from "@/src/api/services/app/cfg-t.service"
import type { ApiResponse, FiltrosState } from "../types"

// ============================================================================
// Types
// ============================================================================

interface FiltrosProps {
  filtros: FiltrosState
  onFiltrosChange: (filtros: FiltrosState) => void
  onLimpiarFiltros: () => void
  loading?: boolean
}

// ============================================================================
// Logger
// ============================================================================

const logger = {
  debug: (module: string, message: string, data?: unknown) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[${module}] ${message}`, data ?? '')
    }
  },
  error: (module: string, message: string, error?: unknown) => {
    console.error(`[${module}] ${message}`, error ?? '')
  },
}

// ============================================================================
// Utility Functions
// ============================================================================

const normalizeApiResponse = <T,>(response: unknown): T[] => {
  if (Array.isArray(response)) return response
  if (response && typeof response === 'object') {
    const apiResponse = response as ApiResponse<T>
    if (Array.isArray(apiResponse.data)) return apiResponse.data
    if (
      apiResponse.data &&
      typeof apiResponse.data === 'object' &&
      Array.isArray((apiResponse.data as Record<string, unknown>).data)
    ) {
      return (apiResponse.data as Record<string, unknown>).data as T[]
    }
  }
  return []
}

/**
 * Cuenta filtros activos en el estado
 */
const contarFiltrosActivos = (filtros: FiltrosState): number => {
  return [
    filtros.sedeSeleccionada,
    filtros.facultadSeleccionada,
    filtros.programaSeleccionado,
    filtros.semestreSeleccionado,
    filtros.grupoSeleccionado,
  ].filter(Boolean).length
}

/**
 * Formatea una fecha en formato YYYY-MM-DD sin problemas de zona horaria
 */
const formatearFecha = (fechaString: string): string => {
  try {
    const match = fechaString.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (!match) return fechaString

    const [, year, month, day] = match
    const fecha = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    return fecha.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return fechaString
  }
}

/**
 * Obtiene el período más reciente de una lista
 */
const obtenerPeriodoMasReciente = (periodos: string[]): string | null => {
  if (!periodos?.length) return null

  return [...periodos].sort((a, b) => {
    const [anoA, semestreA] = a.split('-').map(Number)
    const [anoB, semestreB] = b.split('-').map(Number)

    if (anoA !== anoB) return anoB - anoA
    return semestreB - semestreA
  })[0] ?? null
}


// ============================================================================
// Sub-components
// ============================================================================

function ActiveFilterChip({
  label,
  value,
  removable = true,
  onRemove,
}: {
  label: string
  value: string
  removable?: boolean
  onRemove?: () => void
}) {
  return (
    <Badge
      variant="outline"
      className="h-7 gap-1.5 rounded-full border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
    >
      <span className="text-slate-500">{label}:</span>
      <span className="max-w-[150px] truncate text-slate-800">{value}</span>
      {removable && onRemove && (
        <button
          onClick={onRemove}
          className="rounded-full p-0.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label={`Remover filtro ${label}`}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </Badge>
  )
}

const TODOS = "__todos__"

function FilterField({
  icon: Icon,
  label,
  value,
  placeholder,
  options,
  disabled,
  onChange,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: string
  placeholder: string
  options: string[]
  disabled?: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-1">
      <label className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
        <Icon className="h-3 w-3" />
        {label}
      </label>
      <Select
        value={value || TODOS}
        onValueChange={(v) => onChange(v === TODOS ? '' : v)}
        disabled={disabled}
      >
        <SelectTrigger className="h-8 border-slate-200 bg-white text-xs transition-colors hover:border-slate-300 focus-visible:ring-slate-300">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="border-slate-200">
          <SelectItem value={TODOS} className="text-xs italic text-slate-400">
            {placeholder}
          </SelectItem>
          {options.map((option) => (
            <SelectItem key={option} value={option} className="text-xs">
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

// Badge de rol dentro del par EVAL/AUTOEVAL
function RolBadge({ rol }: { rol: "EVAL" | "AUTOEVAL" }) {
  return (
    <span className={`inline-flex items-center rounded px-1 py-0 text-[9px] font-bold leading-4 ${
      rol === "EVAL"
        ? "bg-blue-100 text-blue-700"
        : "bg-violet-100 text-violet-700"
    }`}>
      {rol}
    </span>
  )
}

// Item enriquecido de config: muestra scope y badge de rol
function ConfigItemContent({ config }: { config: ConfiguracionTipo }) {
  const scopeParts = [
    config.periodo,
    config.sede,
    config.facultad,
    config.programa,
    config.semestre,
    config.grupo,
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-0.5 py-0.5 min-w-0">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs font-medium text-slate-800 truncate">
          {config.tipo_evaluacion?.tipo?.nombre}
          {!config.cfg_t_rel && config.tipo_form?.nombre ? ` · ${config.tipo_form.nombre}` : ""}
        </span>
        {config.es_activo && (
          <span className="h-1.5 w-1.5 rounded-full bg-green-500 shrink-0" />
        )}
        {config.cfg_t_rel && (
          <RolBadge rol={config.cfg_t_rel.rol_en_rel} />
        )}
      </div>
      {scopeParts.length > 0 && (
        <span className="text-[10px] text-slate-400 truncate">
          {scopeParts.join(" · ")}
        </span>
      )}
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export default function Filtros({
  filtros,
  onFiltrosChange,
  onLimpiarFiltros,
  loading = false,
}: FiltrosProps) {
  const lastAppliedScopeKeyRef = useRef<string>('')
  const filtrosRef = useRef(filtros)
  filtrosRef.current = filtros
  const [configuraciones, setConfiguraciones] = useState<ConfiguracionTipo[]>([])
  const [periodos, setPeriodos] = useState<string[]>([])
  const [sedes, setSedes] = useState<string[]>([])
  const [facultades, setFacultades] = useState<string[]>([])
  const [programas, setProgramas] = useState<string[]>([])
  const [semestres, setSemestres] = useState<string[]>([])
  const [grupos, setGrupos] = useState<string[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [configOpen, setConfigOpen] = useState(false)

  // Agrupar configs: pares juntos, individuales al final
  const configGroups = useMemo(() => {
    const seen = new Set<number>()
    const pairs: ConfiguracionTipo[][] = []
    const singles: ConfiguracionTipo[] = []

    for (const config of configuraciones) {
      if (seen.has(config.id)) continue
      seen.add(config.id)

      if (config.cfg_t_rel) {
        const pairId = config.cfg_t_rel.pareja_cfg_t_id
        const pareja = configuraciones.find((c) => c.id === pairId)
        if (pareja && !seen.has(pareja.id)) {
          seen.add(pareja.id)
          // EVAL primero, AUTOEVAL segundo
          pairs.push(
            config.cfg_t_rel.rol_en_rel === "EVAL"
              ? [config, pareja]
              : [pareja, config]
          )
        } else {
          singles.push(config)
        }
      } else {
        singles.push(config)
      }
    }
    return { pairs, singles }
  }, [configuraciones])

  const aplicarScopeEnFiltros = useCallback(
    (baseFiltros: FiltrosState, config?: ConfiguracionTipo): FiltrosState => {
      const scope = config?.scopes?.[0]
      const periodo   = config?.periodo  ?? scope?.periodo_nombre  ?? ''
      const sede      = config?.sede     ?? scope?.sede_nombre     ?? ''
      const facultad  = config?.facultad ?? ''
      // Respetar cascada: programa solo si hay sede o facultad, semestre solo si hay programa, etc.
      const programa  = (sede || facultad) ? (config?.programa ?? scope?.programa_nombre ?? '') : ''
      const semestre  = programa ? (config?.semestre ?? scope?.semestre_nombre ?? '') : ''
      const grupo     = semestre ? (config?.grupo    ?? scope?.grupo_nombre    ?? '') : ''
      return {
        ...baseFiltros,
        periodoSeleccionado:  periodo,
        sedeSeleccionada:     sede,
        facultadSeleccionada: facultad,
        programaSeleccionado: programa,
        semestreSeleccionado: semestre,
        grupoSeleccionado:    grupo,
      }
    },
    []
  )

  // Cargar datos iniciales — solo corre cuando cambia configuracionSeleccionada,
  // NO cuando el usuario cambia el periodo (filtros.periodoSeleccionado intencional fuera de deps).
  useEffect(() => {
    let mounted = true

    const cargarDatosIniciales = async () => {
      try {
        setLoadingData(true)

        const [configsResponse, periodosResponse] = await Promise.all([
          configuracionEvaluacionService.getAllByRole().catch((err) => {
            logger.error('Filtros', 'Error cargando configuraciones', err)
            return { data: [] }
          }),
          filterService.getPeriodos().catch((err) => {
            logger.error('Filtros', 'Error cargando periodos', err)
            return []
          }),
        ])

        if (!mounted) return

        const configuracionesData = normalizeApiResponse<ConfiguracionTipo>(configsResponse)
        const periodosData = normalizeApiResponse<string>(periodosResponse)

        setConfiguraciones(configuracionesData)
        setPeriodos(periodosData)

        // Leer filtros actuales desde ref para no añadir al dep array
        const currentFiltros = filtrosRef.current
        const nuevosFiltros = { ...currentFiltros }
        let hasChanges = false

        if (!currentFiltros.configuracionSeleccionada && configuracionesData.length > 0) {
          const configuracionActiva = configuracionesData.find((c) => c.es_activo)
          nuevosFiltros.configuracionSeleccionada = (configuracionActiva || configuracionesData[0]).id
          hasChanges = true
        }

        const configInicial = configuracionesData.find(
          (config) => config.id === nuevosFiltros.configuracionSeleccionada
        )

        // Auto-aplicar scope del config (periodo/sede/etc. inline) solo si no hay valores ya elegidos
        const filtrosConScope = aplicarScopeEnFiltros(nuevosFiltros, configInicial)

        const scopePeriodo = filtrosConScope.periodoSeleccionado
        // Si el scope no define periodo, auto-seleccionar el más reciente
        const periodoFinal = scopePeriodo || obtenerPeriodoMasReciente(periodosData) || ''

        if (!currentFiltros.periodoSeleccionado && periodoFinal) {
          nuevosFiltros.periodoSeleccionado = periodoFinal
          hasChanges = true
        }

        if (
          filtrosConScope.sedeSeleccionada !== currentFiltros.sedeSeleccionada ||
          filtrosConScope.facultadSeleccionada !== currentFiltros.facultadSeleccionada ||
          filtrosConScope.programaSeleccionado !== currentFiltros.programaSeleccionado ||
          filtrosConScope.semestreSeleccionado !== currentFiltros.semestreSeleccionado ||
          filtrosConScope.grupoSeleccionado !== currentFiltros.grupoSeleccionado
        ) {
          nuevosFiltros.sedeSeleccionada = filtrosConScope.sedeSeleccionada
          nuevosFiltros.facultadSeleccionada = filtrosConScope.facultadSeleccionada
          nuevosFiltros.programaSeleccionado = filtrosConScope.programaSeleccionado
          nuevosFiltros.semestreSeleccionado = filtrosConScope.semestreSeleccionado
          nuevosFiltros.grupoSeleccionado = filtrosConScope.grupoSeleccionado
          hasChanges = true
        }

        if (hasChanges && mounted) {
          onFiltrosChange(nuevosFiltros)
        }

        logger.debug('Filtros', 'Datos iniciales cargados', { configuracionesData, periodosData })
      } catch (error) {
        logger.error('Filtros', 'Error crítico cargando datos iniciales', error)
      } finally {
        if (mounted) setLoadingData(false)
      }
    }

    cargarDatosIniciales()

    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFiltrosChange, filtros.configuracionSeleccionada])

  // Cascade 1: periodo → reload sedes
  useEffect(() => {
    let mounted = true
    filterService.getSedes(filtros.periodoSeleccionado || undefined)
      .then((r) => { if (mounted) setSedes(normalizeApiResponse<string>(r)) })
      .catch((err) => logger.error('Filtros', 'Error cargando sedes', err))
    return () => { mounted = false }
  }, [filtros.periodoSeleccionado])

  // Cascade 2: sede seleccionada → reload facultades
  useEffect(() => {
    let mounted = true
    if (!filtros.sedeSeleccionada) { setFacultades([]); return }
    filterService.getFacultades(
      filtros.sedeSeleccionada,
      filtros.periodoSeleccionado || undefined,
    )
      .then((r) => { if (mounted) setFacultades(normalizeApiResponse<string>(r)) })
      .catch((err) => logger.error('Filtros', 'Error cargando facultades', err))
    return () => { mounted = false }
  }, [filtros.periodoSeleccionado, filtros.sedeSeleccionada])

  // Cascade 3: facultad seleccionada → reload programas
  useEffect(() => {
    let mounted = true
    if (!filtros.facultadSeleccionada) { setProgramas([]); return }
    filterService.getProgramas(
      filtros.periodoSeleccionado || undefined,
      filtros.sedeSeleccionada || undefined,
      filtros.facultadSeleccionada,
    )
      .then((r) => { if (mounted) setProgramas(normalizeApiResponse<string>(r)) })
      .catch((err) => logger.error('Filtros', 'Error cargando programas', err))
    return () => { mounted = false }
  }, [filtros.periodoSeleccionado, filtros.sedeSeleccionada, filtros.facultadSeleccionada])

  // Cascade 4: periodo + sede + facultad + programa → reload semestres
  useEffect(() => {
    let mounted = true
    if (!filtros.programaSeleccionado) {
      setSemestres([])
      return
    }
    filterService.getSemestres(
      filtros.periodoSeleccionado || undefined,
      filtros.sedeSeleccionada || undefined,
      filtros.facultadSeleccionada || undefined,
      filtros.programaSeleccionado,
    )
      .then((r) => { if (mounted) setSemestres(normalizeApiResponse<string>(r)) })
      .catch((err) => logger.error('Filtros', 'Error cargando semestres', err))
    return () => { mounted = false }
  }, [filtros.periodoSeleccionado, filtros.sedeSeleccionada, filtros.facultadSeleccionada, filtros.programaSeleccionado])

  // Cascade 5: periodo + sede + facultad + programa + semestre → reload grupos
  useEffect(() => {
    let mounted = true
    if (!filtros.semestreSeleccionado) {
      setGrupos([])
      return
    }
    filterService.getGrupos(
      filtros.periodoSeleccionado || undefined,
      filtros.sedeSeleccionada || undefined,
      filtros.facultadSeleccionada || undefined,
      filtros.programaSeleccionado || undefined,
      filtros.semestreSeleccionado,
    )
      .then((r) => { if (mounted) setGrupos(normalizeApiResponse<string>(r)) })
      .catch((err) => logger.error('Filtros', 'Error cargando grupos', err))
    return () => { mounted = false }
  }, [filtros.periodoSeleccionado, filtros.sedeSeleccionada, filtros.facultadSeleccionada, filtros.programaSeleccionado, filtros.semestreSeleccionado])

  // Aplicar scope apenas llegue de la configuración seleccionada
  useEffect(() => {
    if (!filtros.configuracionSeleccionada || !configuraciones.length) {
      lastAppliedScopeKeyRef.current = ''
      return
    }

    const configSeleccionada = configuraciones.find(
      (config) => config.id === filtros.configuracionSeleccionada
    )

    if (!configSeleccionada) {
      lastAppliedScopeKeyRef.current = 'no-config'
      return
    }

    // Derive scopeKey from both inline fields and legacy scopes[]
    const scope = configSeleccionada?.scopes?.[0]
    const scopeKey = [
      configSeleccionada.id,
      configSeleccionada.periodo ?? scope?.periodo_nombre ?? '',
      configSeleccionada.sede ?? scope?.sede_nombre ?? '',
      configSeleccionada.facultad ?? '',
      configSeleccionada.programa ?? scope?.programa_nombre ?? '',
      configSeleccionada.semestre ?? scope?.semestre_nombre ?? '',
      configSeleccionada.grupo ?? scope?.grupo_nombre ?? '',
    ].join('|')

    if (lastAppliedScopeKeyRef.current === scopeKey) return

    const nuevosFiltros = aplicarScopeEnFiltros(filtros, configSeleccionada)

    const huboCambios =
      nuevosFiltros.periodoSeleccionado !== filtros.periodoSeleccionado ||
      nuevosFiltros.sedeSeleccionada !== filtros.sedeSeleccionada ||
      nuevosFiltros.facultadSeleccionada !== filtros.facultadSeleccionada ||
      nuevosFiltros.programaSeleccionado !== filtros.programaSeleccionado ||
      nuevosFiltros.semestreSeleccionado !== filtros.semestreSeleccionado ||
      nuevosFiltros.grupoSeleccionado !== filtros.grupoSeleccionado

    if (huboCambios) {
      lastAppliedScopeKeyRef.current = scopeKey
      onFiltrosChange(nuevosFiltros)
    } else {
      lastAppliedScopeKeyRef.current = scopeKey
    }
  }, [filtros, configuraciones, onFiltrosChange, aplicarScopeEnFiltros])

  // Limpiar cascada manteniendo config y periodo
  const handleLimpiar = useCallback(() => {
    onFiltrosChange({
      ...filtrosRef.current,
      sedeSeleccionada: '',
      facultadSeleccionada: '',
      programaSeleccionado: '',
      semestreSeleccionado: '',
      grupoSeleccionado: '',
    })
  }, [onFiltrosChange])

  // Handlers
  const handleFiltroChange = useCallback(
    (campo: keyof FiltrosState, valor: string | number) => {
      const nuevosFiltros = { ...filtros, [campo]: valor }

      // Limpiar filtros dependientes según la cascada
      const cascadaLimpiezas: Record<keyof FiltrosState, (keyof FiltrosState)[]> = {
        periodoSeleccionado: ['sedeSeleccionada', 'facultadSeleccionada', 'programaSeleccionado', 'semestreSeleccionado', 'grupoSeleccionado'],
        sedeSeleccionada: ['facultadSeleccionada', 'programaSeleccionado', 'semestreSeleccionado', 'grupoSeleccionado'],
        facultadSeleccionada: ['programaSeleccionado', 'semestreSeleccionado', 'grupoSeleccionado'],
        programaSeleccionado: ['semestreSeleccionado', 'grupoSeleccionado'],
        semestreSeleccionado: ['grupoSeleccionado'],
        grupoSeleccionado: [],
        configuracionSeleccionada: [],
      }

      const camposALimpiar = cascadaLimpiezas[campo] || []
      camposALimpiar.forEach((campoALimpiar) => {
        ;(nuevosFiltros[campoALimpiar] as string | number | null) = ''
      })

      onFiltrosChange(nuevosFiltros)
    },
    [filtros, onFiltrosChange]
  )

  const getConfiguracionSeleccionada = (): ConfiguracionTipo | null => {
    if (!filtros.configuracionSeleccionada || !configuraciones.length) return null
    return (
      configuraciones.find((c) => c.id === filtros.configuracionSeleccionada) ??
      null
    )
  }

  const configuracionSeleccionada = getConfiguracionSeleccionada()
  const filtrosActivos = contarFiltrosActivos(filtros)

  // Loading skeleton
  if (loadingData) {
    return (
      <Card className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <CardContent className="p-3">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <Skeleton className="h-3 w-16 rounded" />
                <Skeleton className="h-8 w-full rounded-md" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <CardHeader className="space-y-0 border-b border-slate-100 px-4 py-2.5 md:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">Filtros</h2>
          </div>
          {filtrosActivos > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLimpiar}
              disabled={loading}
              className="h-7 px-2 text-xs text-slate-500 hover:text-slate-700"
              title="Limpiar filtros de cascada (mantiene Config y Período)"
            >
              <RotateCcw className="mr-1 h-3 w-3" />
              Limpiar
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5 p-4">
        {/* Configuración y Período */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Config.</label>
              <Select
                value={
                  filtros.configuracionSeleccionada
                    ? String(filtros.configuracionSeleccionada)
                    : undefined
                }
                onValueChange={(v) =>
                  handleFiltroChange('configuracionSeleccionada', parseInt(v))
                }
                disabled={loading}
              >
                <SelectTrigger className="h-8 border-slate-200 bg-white text-xs transition-colors hover:border-slate-300">
                  <SelectValue placeholder="Selecciona" />
                </SelectTrigger>
                <SelectContent className="border-slate-200 w-80">
                  {/* Pares EVAL + AUTOEVAL */}
                  {configGroups.pairs.map((par, i) => (
                    <SelectGroup key={`par-${i}`}>
                      <SelectLabel className="flex items-center gap-1 px-2 py-1 text-[10px] text-slate-400">
                        Par vinculado
                      </SelectLabel>
                      {par.map((config) => (
                        <SelectItem
                          key={config.id}
                          value={String(config.id)}
                          className="py-1"
                          textValue={`${config.tipo_evaluacion?.tipo?.nombre ?? ''}${config.tipo_form?.nombre ? ` · ${config.tipo_form.nombre}` : ''}${config.cfg_t_rel ? ` (${config.cfg_t_rel.rol_en_rel})` : ''}`}
                        >
                          <ConfigItemContent config={config} />
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                  {/* Individuales */}
                  {configGroups.singles.length > 0 && (
                    <SelectGroup>
                      {configGroups.pairs.length > 0 && (
                        <SelectLabel className="px-2 py-1 text-[10px] text-slate-400">
                          Individuales
                        </SelectLabel>
                      )}
                      {configGroups.singles.map((config) => (
                        <SelectItem
                          key={config.id}
                          value={String(config.id)}
                          className="py-1"
                          textValue={`${config.tipo_evaluacion?.tipo?.nombre ?? ''}${config.tipo_form?.nombre ? ` · ${config.tipo_form.nombre}` : ''}`}
                        >
                          <ConfigItemContent config={config} />
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Período</label>
              <Select
                value={filtros.periodoSeleccionado || undefined}
                onValueChange={(v) => handleFiltroChange('periodoSeleccionado', v)}
                disabled={loading}
              >
                <SelectTrigger className="h-8 border-slate-200 bg-white text-xs transition-colors hover:border-slate-300">
                  <SelectValue placeholder="Selecciona" />
                </SelectTrigger>
                <SelectContent className="border-slate-200">
                  {periodos.map((periodo) => (
                    <SelectItem key={periodo} value={periodo} className="text-xs">
                      {periodo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Segmentación Académica — cascada: periodo → sede → facultad → programa → semestre → grupo */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <FilterField
              icon={MapPin}
              label="Sede"
              value={filtros.sedeSeleccionada}
              placeholder="Todas"
              options={sedes}
              disabled={!filtros.periodoSeleccionado}
              onChange={(v) => handleFiltroChange('sedeSeleccionada', v)}
            />

            <FilterField
              icon={Building2}
              label="Facultad"
              value={filtros.facultadSeleccionada}
              placeholder="Todas"
              options={facultades}
              disabled={!filtros.sedeSeleccionada}
              onChange={(v) => handleFiltroChange('facultadSeleccionada', v)}
            />

            <FilterField
              icon={GraduationCap}
              label="Programa"
              value={filtros.programaSeleccionado}
              placeholder="Todos"
              options={programas}
              disabled={!filtros.facultadSeleccionada}
              onChange={(v) => handleFiltroChange('programaSeleccionado', v)}
            />

            <FilterField
              icon={BookOpen}
              label="Semestre"
              value={filtros.semestreSeleccionado}
              placeholder="Todos"
              options={semestres}
              disabled={!filtros.programaSeleccionado}
              onChange={(v) => handleFiltroChange('semestreSeleccionado', v)}
            />

            <FilterField
              icon={Users}
              label="Grupo"
              value={filtros.grupoSeleccionado}
              placeholder="Todos"
              options={grupos}
              disabled={!filtros.semestreSeleccionado}
              onChange={(v) => handleFiltroChange('grupoSeleccionado', v)}
            />
          </div>
        </div>

        {/* Filtros Activos */}
        {(filtros.sedeSeleccionada || filtros.facultadSeleccionada || filtros.programaSeleccionado || filtros.semestreSeleccionado || filtros.grupoSeleccionado) && (
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200/50 bg-slate-50 p-2">
            {filtros.sedeSeleccionada && (
              <Badge variant="outline" className="h-6 gap-1 rounded-full border-slate-300 bg-white px-2 text-[10px]">
                {filtros.sedeSeleccionada}
                <button
                  onClick={() => handleFiltroChange('sedeSeleccionada', '')}
                  className="ml-0.5"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )}
            {filtros.facultadSeleccionada && (
              <Badge variant="outline" className="h-6 gap-1 rounded-full border-slate-300 bg-white px-2 text-[10px]">
                {filtros.facultadSeleccionada}
                <button
                  onClick={() => handleFiltroChange('facultadSeleccionada', '')}
                  className="ml-0.5"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )}
            {filtros.programaSeleccionado && (
              <Badge variant="outline" className="h-6 gap-1 rounded-full border-slate-300 bg-white px-2 text-[10px]">
                {filtros.programaSeleccionado}
                <button
                  onClick={() => handleFiltroChange('programaSeleccionado', '')}
                  className="ml-0.5"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )}
            {filtros.semestreSeleccionado && (
              <Badge variant="outline" className="h-6 gap-1 rounded-full border-slate-300 bg-white px-2 text-[10px]">
                {filtros.semestreSeleccionado}
                <button
                  onClick={() => handleFiltroChange('semestreSeleccionado', '')}
                  className="ml-0.5"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )}
            {filtros.grupoSeleccionado && (
              <Badge variant="outline" className="h-6 gap-1 rounded-full border-slate-300 bg-white px-2 text-[10px]">
                {filtros.grupoSeleccionado}
                <button
                  onClick={() => handleFiltroChange('grupoSeleccionado', '')}
                  className="ml-0.5"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </Badge>
            )}
          </div>
        )}

        {/* Detalle de Configuración */}
        {configuracionSeleccionada && (
          <Collapsible open={configOpen} onOpenChange={setConfigOpen}>
            <CollapsibleTrigger asChild>
              <button className="group flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs transition-colors hover:bg-slate-50">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-700">Detalles</span>
                  {configuracionSeleccionada.cfg_t_rel && (
                    <RolBadge rol={configuracionSeleccionada.cfg_t_rel.rol_en_rel} />
                  )}
                  {configuracionSeleccionada.es_activo && (
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                  )}
                </div>
                <ChevronDown
                  className={`h-3 w-3 text-slate-500 transition-transform ${
                    configOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-2">
                {/* Tipo + fechas */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <p className="text-[10px] text-slate-500">Tipo</p>
                    <p className="font-medium text-slate-800">
                      {configuracionSeleccionada.tipo_evaluacion.tipo.nombre}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Inicio</p>
                    <p className="font-medium text-slate-800">
                      {formatearFecha(configuracionSeleccionada.fecha_inicio)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Fin</p>
                    <p className="font-medium text-slate-800">
                      {formatearFecha(configuracionSeleccionada.fecha_fin)}
                    </p>
                  </div>
                </div>
                {/* Scope inline */}
                {(configuracionSeleccionada.periodo || configuracionSeleccionada.sede ||
                  configuracionSeleccionada.facultad || configuracionSeleccionada.programa ||
                  configuracionSeleccionada.semestre || configuracionSeleccionada.grupo) && (
                  <div className="border-t border-slate-200 pt-2">
                    <p className="text-[10px] text-slate-500 mb-1">Scope</p>
                    <div className="flex flex-wrap gap-1">
                      {[
                        { label: "Período", value: configuracionSeleccionada.periodo },
                        { label: "Sede", value: configuracionSeleccionada.sede },
                        { label: "Facultad", value: configuracionSeleccionada.facultad },
                        { label: "Programa", value: configuracionSeleccionada.programa },
                        { label: "Semestre", value: configuracionSeleccionada.semestre },
                        { label: "Grupo", value: configuracionSeleccionada.grupo },
                      ]
                        .filter((f) => f.value)
                        .map((f) => (
                          <Badge
                            key={f.label}
                            variant="outline"
                            className="h-5 gap-1 rounded-full border-slate-300 bg-white px-2 text-[10px]"
                          >
                            <span className="text-slate-400">{f.label}:</span>
                            <span className="text-slate-700">{f.value}</span>
                          </Badge>
                        ))}
                    </div>
                  </div>
                )}
                {/* Pareja vinculada */}
                {configuracionSeleccionada.cfg_t_rel && (() => {
                  const pareja = configuraciones.find(
                    (c) => c.id === configuracionSeleccionada.cfg_t_rel!.pareja_cfg_t_id
                  )
                  if (!pareja) return null
                  return (
                    <div className="border-t border-slate-200 pt-2">
                      <p className="text-[10px] text-slate-500 mb-1">Par vinculado</p>
                      <div className="flex items-center gap-1.5">
                        <RolBadge rol={pareja.cfg_t_rel?.rol_en_rel ?? (configuracionSeleccionada.cfg_t_rel!.rol_en_rel === "EVAL" ? "AUTOEVAL" : "EVAL")} />
                        <span className="text-[11px] text-slate-700">
                          {pareja.tipo_evaluacion?.tipo?.nombre}
                          {pareja.tipo_form?.nombre ? ` · ${pareja.tipo_form.nombre}` : ""}
                        </span>
                        {pareja.es_activo && (
                          <span className="h-1.5 w-1.5 rounded-full bg-green-500 shrink-0" />
                        )}
                      </div>
                    </div>
                  )
                })()}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
    </Card>
  )
}