export type Role = 'leitor' | 'operador' | 'administrador'
export type Unit = 'un' | 'kg' | 'L'
export type Capability =
  | 'produtos.visualizar'
  | 'produtos.gravar'
  | 'produtos.excluir'
  | 'produtos.restaurar'
  | 'usuarios.criar'
  | 'usuarios.gerenciar'

export interface Session {
  id: string
  nome: string
  email_corporativo: string
  perfil: Role
  capacidades: Capability[]
}
export interface Product {
  id: string
  nome: string
  categoria: string | null
  unidade: Unit
  custo: string
  preco: string
  estoque: string
  codigo_barras: string | null
  created_at?: string | null
  updated_at?: string | null
}
export interface Pagination {
  pagina_atual: number
  por_pagina: number
  total: number
  ultima_pagina: number
}
export interface ProductPage { produtos: Product[]; paginacao: Pagination }
export interface ProductFilters {
  page: number; per_page: number; q: string; unidade: string; categoria: string;
  sort: string; order: 'asc' | 'desc'
}
export interface UnitSummary { unidade: Unit; total: number; zerados: number }
export interface CategorySummary { categoria: string; unidade: Unit; total: number; zerados: number }
export interface DashboardData {
  resumo: { produtos_ativos: number; produtos_zerados: number; atualizado_em: string; fonte: string }
  por_unidade: UnitSummary[]
  por_categoria: CategorySummary[]
}
export interface Staff {
  id: string; nome: string; sobrenome: string | null; email_corporativo: string
  perfil: Role; criado_em: string | null; situacao_funcional: 'ativo' | 'inativo' | 'desligado'
  bloqueado: boolean
}
export interface StaffPage { usuarios: Staff[]; paginacao: Pagination }
export interface ProductInput {
  nome: string; categoria: string; unidade: Unit; custo: string; preco: string;
  estoque: string; codigo_barras: string
}
export interface StaffInput {
  nome: string; sobrenome: string; email_corporativo: string;
  telefone?: string; cpf_cnpj?: string; senha: string; perfil: 'operador' | 'leitor'
}
