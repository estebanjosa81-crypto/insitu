import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { GraduationCap, Edit3, Plus, AlertCircle, User, Loader2, MapPin, BookOpen, Users, Building2, Calendar } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { filterService } from "@/src/api/services/filter/filter.service"
import {
  userRolService,
  userProgService,
  type UserProg,
  type UserRolWithDatalogin,
} from "@/src/api/services/app/rol.service"

// ─── Types ────────────────────────────────────────────────────────────────────

type EditableUserProg = Partial<UserProg> & Pick<UserProg, "user_rol_id" | "periodo">

interface ModalUserProgProps {
  isOpen: boolean
  onClose: () => void
  userProg?: EditableUserProg
  onSuccess: () => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TODOS = "__todos__"

const normalizeStrings = (response: unknown): string[] => {
  if (Array.isArray(response)) {
    if (response.every((v) => typeof v === "string")) return response
  }
  const data = (response as any)?.data
  if (Array.isArray(data)) return data.filter((v) => typeof v === "string")
  return []
}

// ─── Sub-component: Cascade Select ───────────────────────────────────────────

function CascadeSelect({
  icon: Icon,
  label,
  value,
  placeholder,
  options,
  disabled,
  required,
  error,
  onChange,
}: {
  icon: React.ElementType
  label: string
  value: string
  placeholder: string
  options: string[]
  disabled?: boolean
  required?: boolean
  error?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium flex items-center gap-1.5">
        <Icon className="h-4 w-4 text-primary" />
        {label}
        {required && <span className="text-destructive">*</span>}
      </Label>
      <Select
        value={value || TODOS}
        onValueChange={(v) => onChange(v === TODOS ? "" : v)}
        disabled={disabled}
      >
        <SelectTrigger className={error ? "border-destructive" : ""}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {!required && (
            <SelectItem value={TODOS} className="italic text-muted-foreground">
              {placeholder}
            </SelectItem>
          )}
          {required && !value && (
            <SelectItem value={TODOS} className="italic text-muted-foreground" disabled>
              {placeholder}
            </SelectItem>
          )}
          {options.map((opt) => (
            <SelectItem key={opt} value={opt}>
              {opt}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <div className="flex items-center gap-1 text-sm text-destructive">
          <AlertCircle className="h-3 w-3" />
          {error}
        </div>
      )}
    </div>
  )
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function ModalUserProg({ isOpen, onClose, userProg, onSuccess }: ModalUserProgProps) {
  const { toast } = useToast()

  const [userRolId, setUserRolId] = useState(0)
  const [scope, setScope] = useState({
    periodo: "",
    sede: "",
    facultad: "",
    programa: "",
    semestre: "",
    grupo: "",
  })

  const [userRoles, setUserRoles] = useState<UserRolWithDatalogin[]>([])
  const [isLoadingUserRoles, setIsLoadingUserRoles] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Filter options
  const [periodos, setPeriodos] = useState<string[]>([])
  const [sedes, setSedes] = useState<string[]>([])
  const [facultades, setFacultades] = useState<string[]>([])
  const [programas, setProgramas] = useState<string[]>([])
  const [semestres, setSemestres] = useState<string[]>([])
  const [grupos, setGrupos] = useState<string[]>([])

  // ─── Load user roles ────────────────────────────────────────────────────

  const loadUserRoles = useCallback(async () => {
    setIsLoadingUserRoles(true)
    try {
      const response = await userRolService.getUserRoles()
      setUserRoles(response.data || [])
    } catch {
      toast({ title: "Error", description: "No se pudieron cargar los usuarios", variant: "destructive" })
      setUserRoles([])
    } finally {
      setIsLoadingUserRoles(false)
    }
  }, [toast])

  // ─── Init effect ────────────────────────────────────────────────────────

  useEffect(() => {
    if (!isOpen) return
    loadUserRoles()
    filterService.getPeriodos().then((r) => setPeriodos(normalizeStrings(r))).catch(() => setPeriodos([]))

    if (userProg) {
      setUserRolId(userProg.user_rol_id)
      setScope({
        periodo: userProg.periodo ?? "",
        sede: userProg.sede ?? "",
        facultad: userProg.facultad ?? "",
        programa: userProg.programa ?? "",
        semestre: userProg.semestre ?? "",
        grupo: userProg.grupo ?? "",
      })
    } else {
      setUserRolId(0)
      setScope({ periodo: "", sede: "", facultad: "", programa: "", semestre: "", grupo: "" })
    }
    setErrors({})
  }, [isOpen, userProg, loadUserRoles])

  // ─── Cascade effects ────────────────────────────────────────────────────

  // 1: periodo → sedes
  useEffect(() => {
    if (!isOpen || !scope.periodo) { setSedes([]); return }
    filterService.getSedes(scope.periodo).then((r) => setSedes(normalizeStrings(r))).catch(() => setSedes([]))
  }, [isOpen, scope.periodo])

  // 2: sede → facultades
  useEffect(() => {
    if (!isOpen || !scope.sede) { setFacultades([]); return }
    filterService.getFacultades(scope.sede, scope.periodo || undefined)
      .then((r) => setFacultades(normalizeStrings(r))).catch(() => setFacultades([]))
  }, [isOpen, scope.periodo, scope.sede])

  // 3: facultad → programas
  useEffect(() => {
    if (!isOpen || !scope.facultad) { setProgramas([]); return }
    filterService.getProgramas(scope.periodo || undefined, scope.sede || undefined, scope.facultad)
      .then((r) => setProgramas(normalizeStrings(r))).catch(() => setProgramas([]))
  }, [isOpen, scope.periodo, scope.sede, scope.facultad])

  // 4: programa → semestres
  useEffect(() => {
    if (!isOpen || !scope.programa) { setSemestres([]); return }
    filterService.getSemestres(scope.periodo || undefined, scope.sede || undefined, scope.facultad || undefined, scope.programa)
      .then((r) => setSemestres(normalizeStrings(r))).catch(() => setSemestres([]))
  }, [isOpen, scope.periodo, scope.sede, scope.facultad, scope.programa])

  // 5: semestre → grupos
  useEffect(() => {
    if (!isOpen || !scope.semestre) { setGrupos([]); return }
    filterService.getGrupos(scope.periodo || undefined, scope.sede || undefined, scope.facultad || undefined, scope.programa || undefined, scope.semestre)
      .then((r) => setGrupos(normalizeStrings(r))).catch(() => setGrupos([]))
  }, [isOpen, scope.periodo, scope.sede, scope.facultad, scope.programa, scope.semestre])

  // ─── Scope field change with cascade reset ──────────────────────────────

  const setScopeField = (field: keyof typeof scope, value: string) => {
    setScope((prev) => {
      const next = { ...prev, [field]: value }
      if (field === "periodo") { next.sede = ""; next.facultad = ""; next.programa = ""; next.semestre = ""; next.grupo = "" }
      else if (field === "sede") { next.facultad = ""; next.programa = ""; next.semestre = ""; next.grupo = "" }
      else if (field === "facultad") { next.programa = ""; next.semestre = ""; next.grupo = "" }
      else if (field === "programa") { next.semestre = ""; next.grupo = "" }
      else if (field === "semestre") { next.grupo = "" }
      return next
    })
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }))
  }

  // ─── Validate ───────────────────────────────────────────────────────────

  const validate = () => {
    const e: Record<string, string> = {}
    if (!userRolId) e.userRolId = "Selecciona un usuario"
    if (!scope.periodo) e.periodo = "El período es obligatorio"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // ─── Submit ─────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setIsLoading(true)
    try {
      const payload = {
        user_rol_id: userRolId,
        periodo: scope.periodo,
        sede: scope.sede || null,
        facultad: scope.facultad || null,
        programa: scope.programa || null,
        semestre: scope.semestre || null,
        grupo: scope.grupo || null,
      }

      if (userProg?.id) {
        const res = await userProgService.update(userProg.id, payload)
        if (!res.success) throw new Error("No se pudo actualizar")
        toast({ title: "Actualizado", description: "Asignación actualizada correctamente" })
      } else {
        const res = await userProgService.create(payload)
        if (!res.success) throw new Error("No se pudo crear")
        toast({ title: "Creado", description: "Scope asignado correctamente" })
      }
      onSuccess()
      onClose()
    } catch (err: any) {
      toast({
        title: "Error al guardar",
        description: err?.response?.data?.message || err?.message || "Error desconocido",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const selectedUserRol = userRoles.find((ur) => ur.id === userRolId)

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              {userProg?.id ? <Edit3 className="h-5 w-5 text-primary" /> : <Plus className="h-5 w-5 text-primary" />}
            </div>
            <div>
              <DialogTitle className="text-xl font-semibold">
                {userProg?.id ? "Editar Scope de Usuario" : "Nuevo Scope de Usuario"}
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Define el alcance académico del usuario en el sistema
              </p>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <Card className="border-0 shadow-none bg-muted/20">
            <CardContent className="p-5 space-y-5">

              {/* Usuario con Rol */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  <User className="h-4 w-4 text-primary" />
                  Usuario con Rol <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={userRolId > 0 ? userRolId.toString() : undefined}
                  onValueChange={(v) => { setUserRolId(parseInt(v)); setErrors((p) => ({ ...p, userRolId: "" })) }}
                  disabled={isLoadingUserRoles || !!userProg?.id}
                >
                  <SelectTrigger className={errors.userRolId ? "border-destructive" : ""}>
                    <SelectValue placeholder={isLoadingUserRoles ? "Cargando..." : "Selecciona un usuario"} />
                  </SelectTrigger>
                  <SelectContent>
                    {userRoles.map((ur) => (
                      <SelectItem
                        key={ur.id}
                        value={ur.id.toString()}
                        textValue={`${ur.datalogin?.user_name ?? ur.id} (${ur.rol_nombre ?? ""})`}
                      >
                        <div className="flex flex-col items-start py-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{ur.datalogin?.user_name ?? `ID ${ur.id}`}</span>
                            <Badge variant="outline" className="text-xs">{ur.rol_nombre ?? "—"}</Badge>
                          </div>
                          {ur.datalogin?.user_username && (
                            <span className="text-xs text-muted-foreground">@{ur.datalogin.user_username}</span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.userRolId && (
                  <p className="flex items-center gap-1 text-sm text-destructive">
                    <AlertCircle className="h-3 w-3" />{errors.userRolId}
                  </p>
                )}
              </div>

              {/* Preview usuario */}
              {selectedUserRol && (
                <div className="flex items-center gap-3 p-3 rounded-lg border bg-primary/5">
                  <User className="h-4 w-4 text-primary shrink-0" />
                  <div>
                    <p className="font-medium text-sm">{selectedUserRol.datalogin?.user_name ?? `ID ${selectedUserRol.id}`}</p>
                    {selectedUserRol.datalogin?.user_email && (
                      <p className="text-xs text-muted-foreground">{selectedUserRol.datalogin.user_email}</p>
                    )}
                  </div>
                  <Badge variant="outline" className="ml-auto text-xs">{selectedUserRol.rol_nombre ?? "—"}</Badge>
                </div>
              )}

              {/* Scope académico — cascada */}
              <div className="space-y-3 pt-1 border-t">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                  Scope académico — Período → Sede → Facultad → Programa → Semestre → Grupo
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <CascadeSelect
                    icon={Calendar}
                    label="Período"
                    value={scope.periodo}
                    placeholder="Selecciona período"
                    options={periodos}
                    required
                    error={errors.periodo}
                    onChange={(v) => setScopeField("periodo", v)}
                  />

                  <CascadeSelect
                    icon={MapPin}
                    label="Sede"
                    value={scope.sede}
                    placeholder="Todas las sedes"
                    options={sedes}
                    disabled={!scope.periodo}
                    onChange={(v) => setScopeField("sede", v)}
                  />

                  <CascadeSelect
                    icon={Building2}
                    label="Facultad"
                    value={scope.facultad}
                    placeholder="Todas las facultades"
                    options={facultades}
                    disabled={!scope.sede}
                    onChange={(v) => setScopeField("facultad", v)}
                  />

                  <CascadeSelect
                    icon={GraduationCap}
                    label="Programa"
                    value={scope.programa}
                    placeholder="Todos los programas"
                    options={programas}
                    disabled={!scope.facultad}
                    onChange={(v) => setScopeField("programa", v)}
                  />

                  <CascadeSelect
                    icon={BookOpen}
                    label="Semestre"
                    value={scope.semestre}
                    placeholder="Todos"
                    options={semestres}
                    disabled={!scope.programa}
                    onChange={(v) => setScopeField("semestre", v)}
                  />

                  <CascadeSelect
                    icon={Users}
                    label="Grupo"
                    value={scope.grupo}
                    placeholder="Todos"
                    options={grupos}
                    disabled={!scope.semestre}
                    onChange={(v) => setScopeField("grupo", v)}
                  />
                </div>

                {/* Resumen del scope */}
                {scope.periodo && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: "Período", value: scope.periodo },
                      { label: "Sede", value: scope.sede },
                      { label: "Facultad", value: scope.facultad },
                      { label: "Programa", value: scope.programa },
                      { label: "Semestre", value: scope.semestre },
                      { label: "Grupo", value: scope.grupo },
                    ]
                      .filter((f) => f.value)
                      .map((f) => (
                        <Badge key={f.label} variant="outline" className="h-5 gap-1 rounded-full text-[10px]">
                          <span className="text-muted-foreground">{f.label}:</span>
                          <span>{f.value}</span>
                        </Badge>
                      ))}
                  </div>
                )}
              </div>

              {/* ID del registro en modo edición */}
              {userProg?.id && (
                <div className="flex items-center gap-2 pt-1 border-t">
                  <Badge variant="outline" className="text-xs">ID: {userProg.id}</Badge>
                </div>
              )}

            </CardContent>
          </Card>

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-0 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
              {isLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Guardando...</>
              ) : userProg?.id ? "Actualizar" : "Crear"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
