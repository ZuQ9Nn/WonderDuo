export const SceneKey = {
  Boot: 'Boot',
  Title: 'Title',
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];
