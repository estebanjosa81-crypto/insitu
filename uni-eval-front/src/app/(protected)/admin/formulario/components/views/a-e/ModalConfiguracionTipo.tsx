import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { FormModal } from "@/components/modals";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  categoriaTipoService,
  categoriaTipoMapService,
  cfgTRolService,
  filterService,
  tipoFormService,
  type CategoriaTipo,
  type TipoForm,
  type TipoMapItem,
} from "@/src/api";
import {
  configuracionEvaluacionService,
  type ConfiguracionTipo,
  type CreateCfgTFullInput,
  type CreateConfiguracionTipoInput,
} from "@/src/api/services/app/cfg-t.service";

// ─── Scope strings (new inline schema) ────────────────────────────────────────

interface ScopeStrings {
  periodo: string;
  sede: string;
  facultad: string;
  programa: string;
  semestre: string;
  grupo: string;
}

const EMPTY_SCOPE: ScopeStrings = {
  periodo: "",
  sede: "",
  facultad: "",
  programa: "",
  semestre: "",
  grupo: "",
};

// ─── Props ─────────────────────────────────────────────────────────────────────

interface ModalConfiguracionTipoProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (config: ConfiguracionTipo) => void | Promise<void>;
  configuracion?: ConfiguracionTipo;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const normalizeStrings = (response: unknown): string[] => {
  if (Array.isArray(response)) {
    // Flat string[]
    if (response.every((v) => typeof v === "string")) return response;
    // {data: string[]} or similar
    const first = (response as any)[0];
    if (first && typeof first === "object" && "nombre" in first) {
      return response.map((v: any) => v.nombre ?? v);
    }
  }
  const data = (response as any)?.data;
  if (Array.isArray(data)) return normalizeStrings(data);
  return [];
};

// ─── Component ─────────────────────────────────────────────────────────────────

export function ModalConfiguracionTipo({
  isOpen,
  onClose,
  onSuccess,
  configuracion,
}: ModalConfiguracionTipoProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Categorías y tipos
  const [categorias, setCategorias] = useState<CategoriaTipo[]>([]);
  const [selectedCategoria, setSelectedCategoria] = useState<string>("");
  const [tipos, setTipos] = useState<TipoMapItem[]>([]);
  const [tipoForms, setTipoForms] = useState<TipoForm[]>([]);

  // Roles
  const [availableRoles, setAvailableRoles] = useState<
    Array<{ id: number; nombre: string; origen: string }>
  >([]);
  const [selectedRoles, setSelectedRoles] = useState<number[]>([]);
  const [selectedAutoevalRoles, setSelectedAutoevalRoles] = useState<number[]>([]);
  const [existingRoleAssignments, setExistingRoleAssignments] = useState<
    Array<{ id: number; rol_mix_id: number }>
  >([]);
  const [generaAutoeval, setGeneraAutoeval] = useState(false);
  const [autoevalTipoFormId, setAutoevalTipoFormId] = useState<number>(3);

  // Scope strings (inline — new schema)
  const [scope, setScope] = useState<ScopeStrings>(EMPTY_SCOPE);

  // Filter options (strings from vista_academica_insitus)
  const [periodos, setPeriodos] = useState<string[]>([]);
  const [sedes, setSedes] = useState<string[]>([]);
  const [facultades, setFacultades] = useState<string[]>([]);
  const [programas, setProgramas] = useState<string[]>([]);
  const [semestres, setSemestres] = useState<string[]>([]);
  const [grupos, setGrupos] = useState<string[]>([]);

  // Formulario
  const [formData, setFormData] = useState<CreateConfiguracionTipoInput>({
    tipo_id: 0,
    tipo_form_id: 1,
    fecha_inicio: "",
    fecha_fin: "",
    es_cmt_gen: true,
    es_cmt_gen_oblig: true,
    es_activo: true,
  });

  // ─── Effects ──────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!isOpen) return;

    setSelectedCategoria("");
    setSelectedRoles([]);
    setSelectedAutoevalRoles([]);
    setExistingRoleAssignments([]);
    setGeneraAutoeval(false);
    setAutoevalTipoFormId(3);
    setError(null);

    if (configuracion) {
      setFormData({
        tipo_id: configuracion.tipo_id ?? 0,
        tipo_form_id: configuracion.tipo_form_id ?? 1,
        fecha_inicio: configuracion.fecha_inicio?.split("T")[0] || "",
        fecha_fin: configuracion.fecha_fin?.split("T")[0] || "",
        es_cmt_gen: configuracion.es_cmt_gen ?? true,
        es_cmt_gen_oblig: configuracion.es_cmt_gen_oblig ?? true,
        es_activo: configuracion.es_activo ?? true,
      });
      setScope({
        periodo: configuracion.periodo ?? "",
        sede: configuracion.sede ?? "",
        facultad: configuracion.facultad ?? "",
        programa: configuracion.programa ?? "",
        semestre: configuracion.semestre ?? "",
        grupo: configuracion.grupo ?? "",
      });
    } else {
      setFormData({
        tipo_id: 0,
        tipo_form_id: 1,
        fecha_inicio: "",
        fecha_fin: "",
        es_cmt_gen: true,
        es_cmt_gen_oblig: true,
        es_activo: true,
      });
      setScope(EMPTY_SCOPE);
      setGeneraAutoeval(true);
      setAutoevalTipoFormId(3);
    }

    loadCategorias();
    loadTipoForms();
    loadFilterOptions();

    if (configuracion?.id) {
      loadExistingRoles(configuracion.id);
    }
  }, [isOpen, configuracion]);

  useEffect(() => {
    if (selectedCategoria) {
      loadTiposByCategoria(parseInt(selectedCategoria));
    } else {
      setTipos([]);
    }
  }, [selectedCategoria]);

  useEffect(() => {
    if (formData.tipo_form_id !== 1 && generaAutoeval) {
      setGeneraAutoeval(false);
    }
  }, [formData.tipo_form_id, generaAutoeval]);

  // Cascade 1: periodo → reload sedes
  useEffect(() => {
    if (!isOpen) return;
    filterService.getSedes(scope.periodo || undefined)
      .then((r) => setSedes(normalizeStrings(r)))
      .catch(() => setSedes([]));
  }, [isOpen, scope.periodo]);

  // Cascade 2: sede seleccionada → reload facultades
  useEffect(() => {
    if (!isOpen || !scope.sede) { setFacultades([]); return; }
    filterService.getFacultades(scope.sede, scope.periodo || undefined)
      .then((r) => setFacultades(normalizeStrings(r)))
      .catch(() => setFacultades([]));
  }, [isOpen, scope.periodo, scope.sede]);

  // Cascade 3: facultad seleccionada → reload programas
  useEffect(() => {
    if (!isOpen || !scope.facultad) { setProgramas([]); return; }
    filterService.getProgramas(scope.periodo || undefined, scope.sede || undefined, scope.facultad)
      .then((r) => setProgramas(normalizeStrings(r)))
      .catch(() => setProgramas([]));
  }, [isOpen, scope.periodo, scope.sede, scope.facultad]);

  // Cascade 4: periodo + sede + facultad + programa → reload semestres
  useEffect(() => {
    if (!isOpen) return;
    if (!scope.programa) { setSemestres([]); return; }
    filterService.getSemestres(scope.periodo || undefined, scope.sede || undefined, scope.facultad || undefined, scope.programa)
      .then((r) => setSemestres(normalizeStrings(r)))
      .catch(() => setSemestres([]));
  }, [isOpen, scope.periodo, scope.sede, scope.facultad, scope.programa]);

  // Cascade 5: all + semestre → reload grupos
  useEffect(() => {
    if (!isOpen) return;
    if (!scope.semestre) { setGrupos([]); return; }
    filterService.getGrupos(scope.periodo || undefined, scope.sede || undefined, scope.facultad || undefined, scope.programa || undefined, scope.semestre)
      .then((r) => setGrupos(normalizeStrings(r)))
      .catch(() => setGrupos([]));
  }, [isOpen, scope.periodo, scope.sede, scope.facultad, scope.programa, scope.semestre]);

  // ─── Loaders ──────────────────────────────────────────────────────────────

  const loadCategorias = async () => {
    try {
      const response = await categoriaTipoService.getAll({ page: 1, limit: 100 });
      if (response.success && response.data) {
        const items = Array.isArray(response.data?.data)
          ? response.data.data
          : Array.isArray(response.data)
          ? response.data
          : [];
        setCategorias(items);

        if (configuracion && configuracion.tipo_id) {
          await findAndSetCategoriaForTipo(items, configuracion.tipo_id);
        }
      }
    } catch (err) {
      console.error("Error loading categorias:", err);
    }
  };

  const loadTipoForms = async () => {
    try {
      const response = await tipoFormService.getAll({ page: 1, limit: 100 });
      if (response.success && response.data) {
        const items = Array.isArray(response.data?.data)
          ? response.data.data
          : Array.isArray(response.data)
          ? response.data
          : [];
        setTipoForms(items);
      } else {
        setTipoForms([]);
      }
    } catch (err) {
      console.error("Error loading tipo_form:", err);
      setTipoForms([]);
    }
  };

  const loadFilterOptions = async () => {
    try {
      const periodosRes = await filterService.getPeriodos().catch(() => []);
      setPeriodos(normalizeStrings(periodosRes));
      // Sedes are loaded by Cascade 1 effect once periodo is set
    } catch (err) {
      console.error("Error loading periodos:", err);
    }
  };


  const loadExistingRoles = async (cfgTId: number) => {
    try {
      const rolesResponse = await cfgTRolService.getRolesByConfiguracion(cfgTId);
      const roles = Array.isArray(rolesResponse.data) ? rolesResponse.data : [];
      setExistingRoleAssignments(roles.map((r) => ({ id: r.id, rol_mix_id: r.rol_mix_id })));
      setSelectedRoles(roles.map((r) => r.rol_mix_id));

      // Load available roles list via filter if not already loaded
      const allFilters = await filterService.getAllFiltersLocal().catch(() => null);
      if (allFilters?.roles) {
        setAvailableRoles(allFilters.roles);
      }
    } catch (err) {
      console.error("Error loading existing roles:", err);
    }
  };

  const loadTiposByCategoria = async (categoriaId: number) => {
    try {
      const response = await categoriaTipoMapService.listTiposByCategoria(categoriaId);
      if (response.success && response.data?.items) {
        setTipos(response.data.items);
      }
    } catch (err) {
      console.error("Error loading tipos:", err);
      setTipos([]);
    }
  };

  const findAndSetCategoriaForTipo = async (cats: CategoriaTipo[], mapId: number) => {
    try {
      for (const cat of cats) {
        const response = await categoriaTipoMapService.listTiposByCategoria(cat.id);
        if (response.success && response.data?.items) {
          const tipoExiste = response.data.items.some((t) => t.map_id === mapId);
          if (tipoExiste) {
            setSelectedCategoria(cat.id.toString());
            return;
          }
        }
      }
    } catch (err) {
      console.error("Error finding categoria for tipo:", err);
    }
  };

  // Load available roles on open (for new config)
  useEffect(() => {
    if (!isOpen || configuracion) return;
    filterService.getAllFiltersLocal().then((data) => {
      if (data?.roles) setAvailableRoles(data.roles);
    }).catch(() => {});
  }, [isOpen, configuracion]);

  // ─── Roles ────────────────────────────────────────────────────────────────

  const toggleRoleSelection = (roleId: number, checked: boolean) => {
    setSelectedRoles((prev) =>
      checked ? (prev.includes(roleId) ? prev : [...prev, roleId]) : prev.filter((id) => id !== roleId)
    );
  };

  const toggleAutoevalRoleSelection = (roleId: number, checked: boolean) => {
    setSelectedAutoevalRoles((prev) =>
      checked ? (prev.includes(roleId) ? prev : [...prev, roleId]) : prev.filter((id) => id !== roleId)
    );
  };

  // ─── Scope helpers ────────────────────────────────────────────────────────

  const setScopeField = (field: keyof ScopeStrings, value: string) => {
    setScope((prev) => {
      const next = { ...prev, [field]: value };
      // Cascade resets
      if (field === "sede" || field === "periodo") {
        next.facultad = "";
        next.programa = "";
        next.semestre = "";
        next.grupo = "";
      } else if (field === "facultad") {
        next.programa = "";
        next.semestre = "";
        next.grupo = "";
      } else if (field === "programa") {
        next.semestre = "";
        next.grupo = "";
      } else if (field === "semestre") {
        next.grupo = "";
      }
      return next;
    });
  };

  // ─── Validation ───────────────────────────────────────────────────────────

  const validate = () => {
    if (!formData.tipo_id || formData.tipo_id === 0) {
      setError("Debes seleccionar un tipo de evaluación");
      return false;
    }
    if (!formData.fecha_inicio) {
      setError("Debes ingresar una fecha de inicio");
      return false;
    }
    if (!formData.fecha_fin) {
      setError("Debes ingresar una fecha de fin");
      return false;
    }
    if (new Date(formData.fecha_fin) < new Date(formData.fecha_inicio)) {
      setError("La fecha de fin debe ser posterior a la fecha de inicio");
      return false;
    }
    if (!scope.periodo.trim()) {
      setError("Debes seleccionar un periodo para el scope");
      return false;
    }
    if (selectedRoles.length === 0) {
      setError("Debes seleccionar al menos un rol autorizado");
      return false;
    }
    if (!configuracion) {
      if (generaAutoeval && formData.tipo_form_id !== 1) {
        setError("Solo tipo de formulario 1 permite generar autoevaluación");
        return false;
      }
      if (generaAutoeval && ![3, 4].includes(autoevalTipoFormId)) {
        setError("La autoevaluación solo permite tipo de formulario 3 o 4");
        return false;
      }
      if (generaAutoeval && selectedAutoevalRoles.length === 0) {
        setError("Debes seleccionar al menos un rol para la autoevaluación");
        return false;
      }
    }
    setError(null);
    return true;
  };

  // ─── Submit ───────────────────────────────────────────────────────────────

  const syncRolesForEdit = async (cfgTId: number) => {
    const currentSet = new Set(existingRoleAssignments.map((item) => item.rol_mix_id));
    const selectedSet = new Set(selectedRoles);
    const toAdd = selectedRoles.filter((roleId) => !currentSet.has(roleId));
    const toRemove = existingRoleAssignments.filter((item) => !selectedSet.has(item.rol_mix_id));
    await Promise.all([
      ...toAdd.map((rolMixId) => cfgTRolService.create({ cfg_t_id: cfgTId, rol_mix_id: rolMixId })),
      ...toRemove.map((item) => cfgTRolService.deleteByConfigAndRole(item.id)),
    ]);
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setIsLoading(true);
    try {
      let response;

      if (configuracion) {
        // Update basic fields + scope inline fields
        response = await configuracionEvaluacionService.update(configuracion.id, {
          ...formData,
          periodo: scope.periodo,
          sede: scope.sede || null,
          facultad: scope.facultad || null,
          programa: scope.programa || null,
          semestre: scope.semestre || null,
          grupo: scope.grupo || null,
        } as any);
        if (response.success) {
          await syncRolesForEdit(configuracion.id);
        }
      } else {
        const payload: CreateCfgTFullInput = {
          ...formData,
          periodo: scope.periodo,
          sede: scope.sede || null,
          facultad: scope.facultad || null,
          programa: scope.programa || null,
          semestre: scope.semestre || null,
          grupo: scope.grupo || null,
          genera_autoeval: generaAutoeval,
          autoeval_tipo_form_id: generaAutoeval ? autoevalTipoFormId : null,
          autoeval_rol_mix_ids:
            generaAutoeval && selectedAutoevalRoles.length > 0 ? selectedAutoevalRoles : null,
          roles: selectedRoles.map((rolMixId) => ({ rol_mix_id: rolMixId })),
        };
        response = await configuracionEvaluacionService.createFull(payload);
      }

      if (response.success && response.data) {
        toast({
          title: configuracion ? "Configuración actualizada" : "Configuración creada",
          description: `La configuración fue ${configuracion ? "actualizada" : "creada"} correctamente`,
        });

        if (configuracion) {
          await Promise.resolve(onSuccess(response.data as ConfiguracionTipo));
        } else {
          const cfgEvalId = (response.data as any)?.cfg_eval?.id;
          if (cfgEvalId) {
            const listResponse = await configuracionEvaluacionService.getAllByRole();
            const listItems = Array.isArray(listResponse.data) ? listResponse.data : [];
            const created = listItems.find((item) => item.id === cfgEvalId);
            await Promise.resolve(onSuccess(created || ({ id: cfgEvalId } as ConfiguracionTipo)));
          } else {
            await Promise.resolve(onSuccess({ id: 0 } as ConfiguracionTipo));
          }
        }
        onClose();
      } else {
        throw new Error("No se pudo guardar la configuración");
      }
    } catch (err) {
      toast({
        title: "Error al guardar",
        description: "No se pudo completar la operación. Intenta nuevamente.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      onSubmit={async (e) => {
        e.preventDefault();
        await handleSubmit();
      }}
      mode={configuracion ? "edit" : "create"}
      title={`${configuracion ? "Editar" : "Nueva"} Configuración de Evaluación`}
      icon={Settings}
      size="xl"
      isLoading={isLoading}
      loadingText="Guardando..."
      submitText={configuracion ? "Actualizar" : "Crear"}
    >
      <Card className="border shadow-none bg-muted/20">
        <CardContent className="p-4 space-y-4">
          {/* Categoría */}
          <div className="space-y-2">
            <Label>Categoría de Tipo</Label>
            <Select
              value={selectedCategoria}
              onValueChange={(value) => {
                setSelectedCategoria(value);
                setFormData((prev) => ({ ...prev, tipo_id: 0 }));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona una categoría" />
              </SelectTrigger>
              <SelectContent>
                {categorias.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id.toString()}>
                    {cat.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Tipo */}
          <div className="space-y-2">
            <Label>Tipo de Evaluación/Encuesta *</Label>
            <Select
              value={formData.tipo_id ? formData.tipo_id.toString() : ""}
              onValueChange={(value) => setFormData({ ...formData, tipo_id: parseInt(value) })}
              disabled={!selectedCategoria || tipos.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona un tipo" />
              </SelectTrigger>
              <SelectContent>
                {tipos.map((tipo) => (
                  <SelectItem key={tipo.map_id} value={tipo.map_id.toString()}>
                    {tipo.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Fechas */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fecha de Inicio *</Label>
              <Input
                type="date"
                value={formData.fecha_inicio}
                onChange={(e) => setFormData({ ...formData, fecha_inicio: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Fecha de Fin *</Label>
              <Input
                type="date"
                value={formData.fecha_fin}
                onChange={(e) => setFormData({ ...formData, fecha_fin: e.target.value })}
              />
            </div>
          </div>

          {/* Tipo de formulario */}
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium">Tipo de formulario</h4>
            <Select
              value={formData.tipo_form_id ? formData.tipo_form_id.toString() : ""}
              onValueChange={(value) => setFormData({ ...formData, tipo_form_id: parseInt(value) })}
              disabled={tipoForms.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecciona el tipo" />
              </SelectTrigger>
              <SelectContent>
                {tipoForms.map((tipoForm) => (
                  <SelectItem key={tipoForm.id} value={tipoForm.id.toString()}>
                    {tipoForm.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Autoevaluación (solo en crear) */}
          {!configuracion && (
            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <Label htmlFor="genera_autoeval" className="cursor-pointer">
                  Generar autoevaluación
                </Label>
                <Switch
                  id="genera_autoeval"
                  checked={generaAutoeval}
                  disabled={formData.tipo_form_id !== 1}
                  onCheckedChange={(value) => setGeneraAutoeval(value)}
                />
              </div>

              {generaAutoeval && (
                <>
                  <div className="space-y-2">
                    <Label>Tipo de formulario de autoevaluación</Label>
                    <Select
                      value={autoevalTipoFormId.toString()}
                      onValueChange={(value) => setAutoevalTipoFormId(parseInt(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {tipoForms
                          .filter((item) => item.id === 3 || item.id === 4)
                          .map((item) => (
                            <SelectItem key={item.id} value={item.id.toString()}>
                              {item.nombre}
                            </SelectItem>
                          ))}
                        {!tipoForms.some((item) => item.id === 3) && (
                          <SelectItem value="3">Autoevaluación (3)</SelectItem>
                        )}
                        {!tipoForms.some((item) => item.id === 4) && (
                          <SelectItem value="4">Autoencuesta (4)</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3 pt-2 border-t">
                    <h4 className="text-sm font-medium">Roles para autoevaluación</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {availableRoles.map((rol) => (
                        <div key={rol.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`autoeval-rol-${rol.id}`}
                            checked={selectedAutoevalRoles.includes(rol.id)}
                            onCheckedChange={(checked) =>
                              toggleAutoevalRoleSelection(rol.id, Boolean(checked))
                            }
                          />
                          <Label htmlFor={`autoeval-rol-${rol.id}`} className="text-sm font-normal cursor-pointer">
                            {rol.nombre} ({rol.origen})
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Scope académico — inline strings (nuevo schema) */}
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium">Scope académico</h4>
            <div className="grid grid-cols-2 gap-4">
              {/* Periodo (obligatorio) */}
              <div className="space-y-2">
                <Label>Periodo *</Label>
                <Select
                  value={scope.periodo || undefined}
                  onValueChange={(v) => setScopeField("periodo", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona periodo" />
                  </SelectTrigger>
                  <SelectContent>
                    {periodos.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sede */}
              <div className="space-y-2">
                <Label>Sede</Label>
                <Select
                  value={scope.sede || "__all__"}
                  onValueChange={(v) => setScopeField("sede", v === "__all__" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Todas</SelectItem>
                    {sedes.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Facultad */}
              <div className="space-y-2">
                <Label>Facultad</Label>
                <Select
                  value={scope.facultad || "__all__"}
                  onValueChange={(v) => setScopeField("facultad", v === "__all__" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Todas</SelectItem>
                    {facultades.map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Programa */}
              <div className="space-y-2">
                <Label>Programa</Label>
                <Select
                  value={scope.programa || "__all__"}
                  onValueChange={(v) => setScopeField("programa", v === "__all__" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Todos</SelectItem>
                    {programas.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Semestre */}
              <div className="space-y-2">
                <Label>Semestre</Label>
                <Select
                  value={scope.semestre || "__all__"}
                  onValueChange={(v) => setScopeField("semestre", v === "__all__" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Todos</SelectItem>
                    {semestres.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Grupo */}
              <div className="space-y-2">
                <Label>Grupo</Label>
                <Select
                  value={scope.grupo || "__all__"}
                  onValueChange={(v) => setScopeField("grupo", v === "__all__" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Todos</SelectItem>
                    {grupos.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Roles autorizados */}
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium">Roles autorizados</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableRoles.map((rol) => (
                <div key={rol.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`rol-${rol.id}`}
                    checked={selectedRoles.includes(rol.id)}
                    onCheckedChange={(checked) => toggleRoleSelection(rol.id, Boolean(checked))}
                  />
                  <Label htmlFor={`rol-${rol.id}`} className="text-sm font-normal cursor-pointer">
                    {rol.nombre} ({rol.origen})
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Comentarios */}
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium">Opciones de comentarios</h4>
            <div className="flex items-center justify-between">
              <Label htmlFor="es_cmt_gen" className="cursor-pointer">
                Permitir comentario general
              </Label>
              <Switch
                id="es_cmt_gen"
                checked={formData.es_cmt_gen}
                onCheckedChange={(value) =>
                  setFormData({
                    ...formData,
                    es_cmt_gen: value,
                    es_cmt_gen_oblig: value ? formData.es_cmt_gen_oblig : false,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="es_cmt_gen_oblig" className="cursor-pointer">
                Comentario general obligatorio
              </Label>
              <Switch
                id="es_cmt_gen_oblig"
                checked={formData.es_cmt_gen_oblig}
                disabled={!formData.es_cmt_gen}
                onCheckedChange={(value) =>
                  setFormData({
                    ...formData,
                    es_cmt_gen_oblig: value,
                    es_cmt_gen: value ? true : formData.es_cmt_gen,
                  })
                }
              />
            </div>
          </div>

          {/* Activo */}
          <div className="space-y-3 pt-2 border-t">
            <div className="flex items-center justify-between">
              <Label htmlFor="es_activo" className="cursor-pointer">
                Configuración activa
              </Label>
              <Switch
                id="es_activo"
                checked={formData.es_activo}
                onCheckedChange={(value) => setFormData({ ...formData, es_activo: value })}
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-md">
              <AlertCircle className="h-4 w-4" />
              <p className="text-sm">{error}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </FormModal>
  );
}
