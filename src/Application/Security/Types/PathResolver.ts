/** Tests supply `fs.realpathSync` to exercise symlink escapes; in the app the native layer does this authoritatively. */
export type PathResolver = (candidate: string) => string;
