// ─── Navigation type map ─────────────────────────────────────────────────────
// Source of truth for screen names and route params. Used by the navigators
// and by every screen.

export type RootStackParamList = {
  Tabs: undefined;
  TemplateDetail: { readonly templateId: string };
  SessionActive: { readonly templateId: string };
  RecoverSession: { readonly sessionId: string };
  CreateTemplate: undefined;
  EditTemplate: { readonly templateId: string };
  ExercisePicker: undefined;
  SessionDetail: { readonly sessionId: string };
  ExerciseProgress: { readonly exerciseId: string };
};

export type TabParamList = {
  Templates: undefined;
  History: undefined;
  Stats: undefined;
  Settings: undefined;
};

