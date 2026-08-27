export type AppBindings = {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
}

export type AppVariables = {
  requestId: string
}

export type AppEnv = {
  Bindings: AppBindings
  Variables: AppVariables
}
