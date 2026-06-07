"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import {
  Key,
  Plus,
  Trash2,
  Star,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Edit2,
  Zap,
  AlertCircle,
  Eye,
  EyeOff,
  Link2,
  Cpu,
  Clock,
  Shield,
  XCircle,
} from "lucide-react"
import { aiService } from "@/src/api/services/ai/ai.service"
import type { AiKey, AiProvider, AiModel, CreateAiKeyPayload, UpdateAiKeyPayload } from "@/src/api/services/ai/ai.service"

// ─── Provider color/icon mapping ─────────────────────────────────────────────

const PROVIDER_META: Record<string, { color: string; bg: string; border: string; dot: string }> = {
  'OpenAI':           { color: 'text-emerald-700', bg: 'bg-emerald-50',  border: 'border-emerald-200', dot: 'bg-emerald-500' },
  'Anthropic Claude': { color: 'text-amber-700',   bg: 'bg-amber-50',    border: 'border-amber-200',   dot: 'bg-amber-500'   },
  'Google Gemini':    { color: 'text-blue-700',     bg: 'bg-blue-50',     border: 'border-blue-200',    dot: 'bg-blue-500'    },
  'Ollama (Local)':   { color: 'text-violet-700',   bg: 'bg-violet-50',   border: 'border-violet-200',  dot: 'bg-violet-500'  },
}
const DEFAULT_META = { color: 'text-slate-700', bg: 'bg-slate-50', border: 'border-slate-200', dot: 'bg-slate-400' }

function getProviderMeta(nombre: string) {
  return PROVIDER_META[nombre] ?? DEFAULT_META
}

// ─── Validate result badge ────────────────────────────────────────────────────

interface ValidateState {
  keyId: number
  success: boolean
  latency_ms?: number
}

// ─── Create/Edit Modal ────────────────────────────────────────────────────────

function KeyModal({
  open,
  editKey,
  onClose,
  onSaved,
}: {
  open: boolean
  editKey: AiKey | null
  onClose: () => void
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [loadingProviders, setLoadingProviders] = useState(false)
  const [providers, setProviders] = useState<AiProvider[]>([])

  const [providerId, setProviderId] = useState<number | null>(null)
  const [modelId, setModelId] = useState<number | null>(null)
  const [apiKey, setApiKey] = useState("")
  const [baseUrl, setBaseUrl] = useState("")

  const isEdit = !!editKey
  const selectedProvider = providers.find(p => p.id === providerId)
  const activeModels = selectedProvider?.modelos.filter(m => m.es_activo) ?? []

  // Load providers when modal opens
  useEffect(() => {
    if (!open) return
    setLoadingProviders(true)
    aiService.listProviders()
      .then(data => setProviders(data))
      .catch(() => toast({ title: "Error cargando proveedores", variant: "destructive" }))
      .finally(() => setLoadingProviders(false))
  }, [open])

  // Populate form when editing
  useEffect(() => {
    if (!open) return
    if (editKey) {
      setProviderId(editKey.provider_id)
      setModelId(editKey.model_id)
      setBaseUrl(editKey.base_url ?? "")
      setApiKey("")
    } else {
      setProviderId(null)
      setModelId(null)
      setApiKey("")
      setBaseUrl("")
    }
    setShowKey(false)
  }, [editKey, open])

  const handleProviderChange = (val: string) => {
    setProviderId(Number(val))
    setModelId(null)
    setBaseUrl("")
  }

  const handleSave = async () => {
    if (!isEdit && !providerId) {
      toast({ title: "Selecciona un proveedor", variant: "destructive" }); return
    }
    if (!isEdit && !apiKey.trim()) {
      toast({ title: "La API Key es requerida", variant: "destructive" }); return
    }
    if (selectedProvider?.requiere_url && !baseUrl.trim()) {
      toast({ title: "Este proveedor requiere una URL base", variant: "destructive" }); return
    }

    try {
      setSaving(true)
      if (isEdit) {
        const payload: UpdateAiKeyPayload = { model_id: modelId }
        if (apiKey.trim()) payload.api_key = apiKey.trim()
        if (baseUrl.trim()) payload.base_url = baseUrl.trim()
        await aiService.updateKey(editKey!.id, payload)
        toast({ title: "Clave actualizada" })
      } else {
        const payload: CreateAiKeyPayload = {
          provider_id: providerId!,
          model_id: modelId,
          api_key: apiKey.trim(),
        }
        if (baseUrl.trim()) payload.base_url = baseUrl.trim()
        await aiService.createKey(payload)
        toast({ title: "Clave registrada" })
      }
      onSaved()
      onClose()
    } catch (err: any) {
      toast({ title: "Error al guardar", description: err?.message, variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const editProvider = isEdit ? providers.find(p => p.id === editKey!.provider_id) : null
  const meta = getProviderMeta(editProvider?.nombre ?? selectedProvider?.nombre ?? "")

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className={`h-7 w-7 rounded-lg ${meta.bg} ${meta.border} border flex items-center justify-center`}>
              <Key className={`h-3.5 w-3.5 ${meta.color}`} />
            </div>
            {isEdit ? "Editar clave de IA" : "Nueva clave de IA"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Modifica el modelo o la API Key de tu clave de ${editProvider?.nombre ?? "IA"}.`
              : "Registra una nueva API Key para un proveedor de IA."}
          </DialogDescription>
        </DialogHeader>

        {loadingProviders ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            <span className="ml-3 text-sm text-slate-400">Cargando proveedores...</span>
          </div>
        ) : (
        <div className="space-y-4 py-2">
          {/* Proveedor (solo en creación) */}
          {!isEdit && (
            <div className="space-y-1.5">
              <Label>Proveedor <span className="text-red-500">*</span></Label>
              <Select value={providerId != null ? providerId.toString() : undefined} onValueChange={handleProviderChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un proveedor" />
                </SelectTrigger>
                <SelectContent>
                  {providers.filter(p => p.es_activo).map(p => {
                    const m = getProviderMeta(p.nombre)
                    return (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${m.dot}`} />
                          {p.nombre}
                          {p.requiere_url && (
                            <span className="text-[10px] text-slate-400 font-medium">(self-hosted)</span>
                          )}
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Modelo — aparece solo si hay proveedor seleccionado */}
          {(providerId != null || isEdit) && (
            <div className="space-y-1.5">
              <Label>Modelo</Label>
              {activeModels.length > 0 || (isEdit && (editProvider?.modelos?.filter(m => m.es_activo).length ?? 0) > 0) ? (
                <Select
                  value={modelId != null ? modelId.toString() : "__none__"}
                  onValueChange={v => setModelId(v === "__none__" ? null : Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un modelo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sin modelo preferido</SelectItem>
                    {(isEdit ? (editProvider?.modelos ?? []) : activeModels).filter(m => m.es_activo).map(m => (
                      <SelectItem key={m.id} value={m.id.toString()}>
                        <span className="font-mono text-sm">{m.model_id}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-xs text-slate-400 py-2 px-3 bg-slate-50 rounded-lg border border-slate-100">
                  No hay modelos activos para este proveedor
                </p>
              )}
            </div>
          )}

          {/* API Key */}
          <div className="space-y-1.5">
            <Label>
              API Key
              {!isEdit && <span className="text-red-500 ml-1">*</span>}
              {isEdit && <span className="text-xs text-slate-400 font-normal ml-1">(dejar vacío para no cambiar)</span>}
            </Label>
            <div className="relative">
              <Input
                type={showKey ? "text" : "password"}
                placeholder="sk-..."
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                className="pr-10 font-mono text-sm"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowKey(v => !v)}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Base URL — solo si requiere_url */}
          {(selectedProvider?.requiere_url || (isEdit && editProvider?.requiere_url)) && (
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-slate-400" />
                URL Base <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="http://localhost:11434"
                value={baseUrl}
                onChange={e => setBaseUrl(e.target.value)}
                className="font-mono text-sm"
              />
              <p className="text-xs text-slate-400">Endpoint del servidor Ollama u otro self-hosted</p>
            </div>
          )}
        </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || loadingProviders}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEdit ? "Actualizar" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Key Card ─────────────────────────────────────────────────────────────────

function KeyCard({
  aiKey,
  providers,
  onEdit,
  onDelete,
  onSetDefault,
  onValidate,
  validating,
  settingDefault,
  lastValidation,
}: {
  aiKey: AiKey
  providers: AiProvider[]
  onEdit: () => void
  onDelete: () => void
  onSetDefault: () => void
  onValidate: () => void
  validating: boolean
  settingDefault: boolean
  lastValidation?: ValidateState
}) {
  const provider = providers.find(p => p.id === aiKey.provider_id)
  const model = provider?.modelos.find(m => m.id === aiKey.model_id)
  const meta = getProviderMeta(provider?.nombre ?? "")

  return (
    <div className={`group relative bg-white rounded-[2rem] border-2 p-7 flex flex-col gap-5 transition-all duration-300 hover:shadow-xl hover:shadow-slate-200/60 ${
      aiKey.es_default
        ? `${meta.border} shadow-md`
        : 'border-slate-100 shadow-sm'
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`h-10 w-10 rounded-xl ${meta.bg} border ${meta.border} flex items-center justify-center shrink-0`}>
            <Key className={`h-4.5 w-4.5 ${meta.color}`} />
          </div>
          <div className="min-w-0">
            <p className={`text-xs font-semibold ${meta.color} mb-0.5`}>{provider?.nombre ?? `Proveedor #${aiKey.provider_id}`}</p>
            <p className="text-sm font-mono text-slate-700 truncate">
              {model?.model_id ?? (aiKey.model_id ? `model #${aiKey.model_id}` : 'Sin modelo preferido')}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {aiKey.es_default && (
            <Badge className={`text-[10px] ${meta.bg} ${meta.color} border ${meta.border} rounded-full px-2.5 py-0.5 font-semibold`}>
              <Star className="h-2.5 w-2.5 mr-1 fill-current" />
              Predeterminada
            </Badge>
          )}
          <Badge className={`text-[10px] rounded-full px-2.5 py-0.5 font-medium ${
            aiKey.es_activa
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-slate-50 text-slate-500 border border-slate-200'
          }`}>
            {aiKey.es_activa
              ? <><CheckCircle2 className="h-2.5 w-2.5 mr-1" />Activa</>
              : <><AlertCircle className="h-2.5 w-2.5 mr-1" />Inactiva</>}
          </Badge>
        </div>
      </div>

      {/* Base URL (Ollama) */}
      {aiKey.base_url && (
        <div className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
          <Link2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span className="text-xs font-mono text-slate-600 truncate">{aiKey.base_url}</span>
        </div>
      )}

      {/* Last validation result */}
      {lastValidation && (
        <div className={`flex items-center gap-2 rounded-xl px-3 py-2 border text-xs font-medium ${
          lastValidation.success
            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}>
          {lastValidation.success
            ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            : <XCircle className="h-3.5 w-3.5 shrink-0" />}
          <span>{lastValidation.success ? 'Conexión exitosa' : 'Conexión fallida'}</span>
          {lastValidation.latency_ms != null && (
            <span className="ml-auto flex items-center gap-1 text-emerald-600">
              <Clock className="h-3 w-3" />
              {lastValidation.latency_ms}ms
            </span>
          )}
        </div>
      )}

      {/* Footer actions */}
      <div className="flex items-center gap-2 pt-1 border-t border-slate-50 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs rounded-xl gap-1.5"
          onClick={onValidate}
          disabled={validating}
        >
          {validating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
          Probar
        </Button>

        {!aiKey.es_default && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs rounded-xl gap-1.5"
            onClick={onSetDefault}
            disabled={settingDefault}
          >
            {settingDefault ? <Loader2 className="h-3 w-3 animate-spin" /> : <Star className="h-3 w-3" />}
            Predeterminar
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs rounded-xl gap-1.5 ml-auto"
          onClick={onEdit}
        >
          <Edit2 className="h-3 w-3" />
          Editar
        </Button>

        <Button
          variant="outline"
          size="sm"
          className="h-8 text-xs rounded-xl gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 hover:border-red-200"
          onClick={onDelete}
        >
          <Trash2 className="h-3 w-3" />
          Eliminar
        </Button>
      </div>
    </div>
  )
}

// ─── Provider Section ─────────────────────────────────────────────────────────

function ProviderSection({
  provider,
  keys,
  onEdit,
  onDelete,
  onSetDefault,
  onValidate,
  validating,
  settingDefault,
  validations,
  providers,
}: {
  provider: AiProvider
  keys: AiKey[]
  onEdit: (k: AiKey) => void
  onDelete: (k: AiKey) => void
  onSetDefault: (k: AiKey) => void
  onValidate: (k: AiKey) => void
  validating: number | null
  settingDefault: number | null
  validations: Map<number, ValidateState>
  providers: AiProvider[]
}) {
  const meta = getProviderMeta(provider.nombre)

  if (keys.length === 0) return null

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className={`h-8 w-8 rounded-xl ${meta.bg} border ${meta.border} flex items-center justify-center`}>
          <Cpu className={`h-4 w-4 ${meta.color}`} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-800">{provider.nombre}</h3>
          <p className="text-xs text-slate-400">{keys.length} clave{keys.length !== 1 ? 's' : ''} registrada{keys.length !== 1 ? 's' : ''}</p>
        </div>
        <div className={`h-px flex-1 ${meta.bg} rounded-full`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {keys.map(k => (
          <KeyCard
            key={k.id}
            aiKey={k}
            providers={providers}
            onEdit={() => onEdit(k)}
            onDelete={() => onDelete(k)}
            onSetDefault={() => onSetDefault(k)}
            onValidate={() => onValidate(k)}
            validating={validating === k.id}
            settingDefault={settingDefault === k.id}
            lastValidation={validations.get(k.id)}
          />
        ))}
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ApiKeysPage() {
  const { toast } = useToast()
  const [keys, setKeys] = useState<AiKey[]>([])
  const [providers, setProviders] = useState<AiProvider[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editKey, setEditKey] = useState<AiKey | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AiKey | null>(null)
  const [validating, setValidating] = useState<number | null>(null)
  const [settingDefault, setSettingDefault] = useState<number | null>(null)
  const [validations, setValidations] = useState<Map<number, ValidateState>>(new Map())

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const [keysData, providersData] = await Promise.all([
        aiService.listKeys(),
        aiService.listProviders(),
      ])
      setKeys(keysData)
      setProviders(providersData)
    } catch (err: any) {
      toast({ title: "Error cargando datos", description: err?.message, variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await aiService.deleteKey(deleteTarget.id)
      toast({ title: "Clave eliminada" })
      setDeleteTarget(null)
      load()
    } catch (err: any) {
      toast({ title: "Error al eliminar", description: err?.message, variant: "destructive" })
    }
  }

  const handleSetDefault = async (key: AiKey) => {
    try {
      setSettingDefault(key.id)
      await aiService.setDefault(key.id)
      toast({ title: "Clave predeterminada actualizada" })
      load()
    } catch (err: any) {
      toast({ title: "Error", description: err?.message, variant: "destructive" })
    } finally {
      setSettingDefault(null)
    }
  }

  const handleValidate = async (key: AiKey) => {
    try {
      setValidating(key.id)
      const result = await aiService.validateKey(key.id)
      setValidations(prev => new Map(prev).set(key.id, { keyId: key.id, success: result.success, latency_ms: result.latency_ms }))
      if (result.success) {
        toast({ title: "Conexión exitosa", description: result.message })
      } else {
        toast({ title: "Conexión fallida", description: result.message, variant: "destructive" })
      }
    } catch (err: any) {
      toast({ title: "Error de validación", description: err?.message, variant: "destructive" })
    } finally {
      setValidating(null)
    }
  }

  const openCreate = () => { setEditKey(null); setModalOpen(true) }
  const openEdit = (k: AiKey) => { setEditKey(k); setModalOpen(true) }

  // group keys by provider
  const keysByProvider = useMemo(() => {
    const map = new Map<number, AiKey[]>()
    for (const k of keys) {
      if (!map.has(k.provider_id)) map.set(k.provider_id, [])
      map.get(k.provider_id)!.push(k)
    }
    return map
  }, [keys])

  // stats
  const totalActive = keys.filter(k => k.es_activa).length
  const providerCount = keysByProvider.size

  return (
    <div className="min-h-screen bg-slate-50/50">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 border-b border-slate-100 shadow-sm backdrop-blur-xl">
        <div className="mx-auto h-20 w-full max-w-[1680px] px-6 lg:px-8 xl:px-10 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-violet-50 flex items-center justify-center border border-violet-100">
              <Shield className="h-5 w-5 text-violet-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Claves de IA</h1>
              <p className="text-xs font-medium text-slate-400">Proveedores y API Keys configuradas</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={load} disabled={loading} className="rounded-xl">
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </Button>
            <Button size="sm" onClick={openCreate} className="rounded-xl bg-slate-900 hover:bg-slate-800">
              <Plus className="h-4 w-4 mr-2" />
              Nueva clave
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1680px] px-6 py-10 lg:px-8 xl:px-10 space-y-10">
        {/* Stats row */}
        {!loading && keys.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2.5 bg-white border border-slate-100 rounded-2xl px-5 py-3 shadow-sm">
              <Key className="h-4 w-4 text-slate-400" />
              <span className="text-sm font-semibold text-slate-700">{keys.length} clave{keys.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white border border-slate-100 rounded-2xl px-5 py-3 shadow-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span className="text-sm font-semibold text-slate-700">{totalActive} activa{totalActive !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white border border-slate-100 rounded-2xl px-5 py-3 shadow-sm">
              <Cpu className="h-4 w-4 text-violet-500" />
              <span className="text-sm font-semibold text-slate-700">{providerCount} proveedor{providerCount !== 1 ? 'es' : ''}</span>
            </div>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
          </div>
        ) : keys.length === 0 ? (
          <div className="text-center py-24 bg-white rounded-[3rem] border-2 border-dashed border-slate-100">
            <div className="h-16 w-16 bg-violet-50 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-violet-100">
              <Key className="h-8 w-8 text-violet-300" />
            </div>
            <h2 className="text-xl font-bold text-slate-800 mb-2">Sin claves registradas</h2>
            <p className="text-slate-400 text-sm mb-6 max-w-sm mx-auto">
              Agrega una clave de IA para habilitar el análisis automático de comentarios de evaluación.
            </p>
            <Button onClick={openCreate} className="rounded-xl">
              <Plus className="h-4 w-4 mr-2" />
              Registrar primera clave
            </Button>
          </div>
        ) : (
          <div className="space-y-10">
            {providers
              .filter(p => keysByProvider.has(p.id))
              .map(provider => (
                <ProviderSection
                  key={provider.id}
                  provider={provider}
                  keys={keysByProvider.get(provider.id)!}
                  providers={providers}
                  onEdit={openEdit}
                  onDelete={setDeleteTarget}
                  onSetDefault={handleSetDefault}
                  onValidate={handleValidate}
                  validating={validating}
                  settingDefault={settingDefault}
                  validations={validations}
                />
              ))}
          </div>
        )}
      </main>

      <KeyModal
        open={modalOpen}
        editKey={editKey}
        onClose={() => setModalOpen(false)}
        onSaved={load}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={v => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar clave?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. La clave quedará permanentemente eliminada y no podrá ser recuperada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Eliminar clave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
