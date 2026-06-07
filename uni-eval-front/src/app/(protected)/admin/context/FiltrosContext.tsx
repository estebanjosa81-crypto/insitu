"use client"

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react"
import type { FiltrosState } from "../types"

const STORAGE_KEY = "admin_filtros_v1"

const DEFAULT_FILTROS: FiltrosState = {
  configuracionSeleccionada: null,
  semestreSeleccionado: "",
  periodoSeleccionado: "",
  facultadSeleccionada: "",
  programaSeleccionado: "",
  grupoSeleccionado: "",
  sedeSeleccionada: "",
}

interface FiltrosContextValue {
  filtros: FiltrosState
  setFiltros: (f: FiltrosState) => void
  limpiarFiltros: () => void
}

const FiltrosContext = createContext<FiltrosContextValue | null>(null)

function loadFromStorage(): FiltrosState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_FILTROS
    const parsed = JSON.parse(raw) as Partial<FiltrosState>
    return { ...DEFAULT_FILTROS, ...parsed }
  } catch {
    return DEFAULT_FILTROS
  }
}

function saveToStorage(filtros: FiltrosState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtros))
  } catch {
    // localStorage no disponible (SSR, modo privado, etc.)
  }
}

export function FiltrosProvider({ children }: { children: ReactNode }) {
  const [filtros, setFiltrosState] = useState<FiltrosState>(DEFAULT_FILTROS)
  const [hydrated, setHydrated] = useState(false)

  // Restaurar desde localStorage solo en el cliente
  useEffect(() => {
    setFiltrosState(loadFromStorage())
    setHydrated(true)
  }, [])

  const setFiltros = useCallback((f: FiltrosState) => {
    setFiltrosState(f)
    saveToStorage(f)
  }, [])

  const limpiarFiltros = useCallback(() => {
    const reset: FiltrosState = {
      ...DEFAULT_FILTROS,
      // Mantiene la configuración seleccionada al limpiar solo los filtros académicos
      configuracionSeleccionada: filtros.configuracionSeleccionada,
    }
    setFiltros(reset)
  }, [filtros.configuracionSeleccionada, setFiltros])

  // Evitar hydration mismatch: renderizar children solo una vez restaurado
  if (!hydrated) return null

  return (
    <FiltrosContext.Provider value={{ filtros, setFiltros, limpiarFiltros }}>
      {children}
    </FiltrosContext.Provider>
  )
}

export function useFiltros(): FiltrosContextValue {
  const ctx = useContext(FiltrosContext)
  if (!ctx) throw new Error("useFiltros debe usarse dentro de <FiltrosProvider>")
  return ctx
}
