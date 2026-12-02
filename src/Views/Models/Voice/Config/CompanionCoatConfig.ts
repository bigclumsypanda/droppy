import type { CompanionCoat } from "@/Application/Preferences/Types/CompanionCoat";

import type { CompanionCoatColors } from "../Interfaces/CompanionCoatColors";

const PINK = [0.94, 0.58, 0.6] as const;
const SOOT = [0.1, 0.09, 0.09] as const;

/** sRGB, from photographs of the real animals; `pattern` as each animal's coat reads it in `CompanionCoatShaders`. */
export const COMPANION_COAT_COLORS: Readonly<Record<CompanionCoat, CompanionCoatColors>> = {
  ginger: { fur: [0.93, 0.56, 0.24], mark: [0.74, 0.35, 0.13], pale: [0.99, 0.9, 0.74], patch: [0.93, 0.56, 0.24], skin: PINK, iris: [0.58, 0.78, 0.26], pattern: [1, 0.75, 0, 0] },
  tabby: { fur: [0.6, 0.62, 0.66], mark: [0.27, 0.28, 0.31], pale: [0.88, 0.88, 0.89], patch: [0.6, 0.62, 0.66], skin: [0.84, 0.55, 0.56], iris: [0.88, 0.66, 0.22], pattern: [1, 0.7, 0, 0] },
  tuxedo: { fur: [0.11, 0.11, 0.12], mark: [0.11, 0.11, 0.12], pale: [0.96, 0.96, 0.95], patch: [0.11, 0.11, 0.12], skin: [0.92, 0.58, 0.64], iris: [0.62, 0.8, 0.3], pattern: [0, 1, 0, 0] },
  siamese: { fur: [0.95, 0.89, 0.79], mark: [0.3, 0.21, 0.15], pale: [0.95, 0.89, 0.79], patch: [0.95, 0.89, 0.79], skin: [0.36, 0.26, 0.22], iris: [0.3, 0.62, 0.95], pattern: [0, 0, 1, 0] },
  calico: { fur: [0.97, 0.96, 0.93], mark: [0.16, 0.15, 0.15], pale: [0.97, 0.96, 0.93], patch: [0.92, 0.55, 0.24], skin: PINK, iris: [0.84, 0.62, 0.22], pattern: [0, 1, 0, 1] },
  grumpy: { fur: [0.93, 0.89, 0.82], mark: [0.47, 0.39, 0.33], pale: [0.98, 0.97, 0.95], patch: [0.93, 0.89, 0.82], skin: [0.45, 0.35, 0.33], iris: [0.42, 0.66, 0.9], pattern: [0.25, 0.6, 1, 0] },
  lynx: { fur: [0.8, 0.64, 0.45], mark: [0.24, 0.19, 0.15], pale: [0.96, 0.92, 0.84], patch: [0.8, 0.64, 0.45], skin: [0.66, 0.42, 0.38], iris: [0.82, 0.7, 0.3], pattern: [0.45, 1, 0, 0] },
  agouti: { fur: [0.6, 0.47, 0.35], mark: [0.37, 0.28, 0.2], pale: [0.92, 0.87, 0.78], patch: [0.6, 0.47, 0.35], skin: PINK, iris: SOOT, pattern: [0, 1, 0, 0] },
  hooded: { fur: [0.97, 0.96, 0.93], mark: [0.15, 0.14, 0.15], pale: [0.97, 0.96, 0.93], patch: [0.97, 0.96, 0.93], skin: PINK, iris: SOOT, pattern: [1, 0, 0, 0] },
  albino: { fur: [0.98, 0.97, 0.95], mark: [0.98, 0.97, 0.95], pale: [0.98, 0.97, 0.95], patch: [0.98, 0.97, 0.95], skin: [0.96, 0.66, 0.68], iris: [0.82, 0.18, 0.28], pattern: [0, 0, 0, 0] },
  berkshire: { fur: [0.15, 0.14, 0.15], mark: [0.15, 0.14, 0.15], pale: [0.95, 0.94, 0.91], patch: [0.15, 0.14, 0.15], skin: PINK, iris: SOOT, pattern: [0, 1, 0, 0] },
  shiba: { fur: [0.86, 0.48, 0.2], mark: [0.86, 0.48, 0.2], pale: [0.98, 0.92, 0.82], patch: [0.86, 0.48, 0.2], skin: SOOT, iris: [0.36, 0.22, 0.12], pattern: [0, 1, 0, 0] },
  golden: { fur: [0.9, 0.68, 0.37], mark: [0.9, 0.68, 0.37], pale: [0.97, 0.86, 0.66], patch: [0.9, 0.68, 0.37], skin: SOOT, iris: [0.4, 0.25, 0.12], pattern: [0, 0.6, 0, 0] },
  beagle: { fur: [0.76, 0.48, 0.24], mark: [0.13, 0.11, 0.1], pale: [0.98, 0.97, 0.95], patch: [0.76, 0.48, 0.24], skin: SOOT, iris: [0.4, 0.24, 0.12], pattern: [1, 1.2, 0, 0] },
  dalmatian: { fur: [0.97, 0.97, 0.95], mark: [0.1, 0.1, 0.1], pale: [0.97, 0.97, 0.95], patch: [0.97, 0.97, 0.95], skin: SOOT, iris: [0.5, 0.32, 0.14], pattern: [0, 0, 0, 1] },
  husky: { fur: [0.46, 0.48, 0.52], mark: [0.2, 0.21, 0.23], pale: [0.97, 0.97, 0.97], patch: [0.46, 0.48, 0.52], skin: SOOT, iris: [0.42, 0.72, 0.96], pattern: [0, 1.6, 0, 0] },
  fawn: { fur: [0.88, 0.74, 0.54], mark: [0.13, 0.11, 0.1], pale: [0.88, 0.74, 0.54], patch: [0.88, 0.74, 0.54], skin: SOOT, iris: [0.3, 0.2, 0.12], pattern: [0, 0, 1, 0] },
  syrian: { fur: [0.88, 0.62, 0.36], mark: [0.6, 0.4, 0.22], pale: [0.98, 0.94, 0.87], patch: [0.88, 0.62, 0.36], skin: PINK, iris: SOOT, pattern: [0, 1, 0, 0] },
  winter: { fur: [0.66, 0.64, 0.62], mark: [0.3, 0.28, 0.27], pale: [0.97, 0.96, 0.94], patch: [0.66, 0.64, 0.62], skin: PINK, iris: SOOT, pattern: [1, 1, 0, 0] },
  robo: { fur: [0.88, 0.73, 0.52], mark: [0.62, 0.48, 0.32], pale: [0.99, 0.97, 0.93], patch: [0.88, 0.73, 0.52], skin: PINK, iris: SOOT, pattern: [0, 1, 1, 0] },
  piebald: { fur: [0.97, 0.96, 0.94], mark: [0.15, 0.14, 0.15], pale: [0.97, 0.96, 0.94], patch: [0.97, 0.96, 0.94], skin: PINK, iris: SOOT, pattern: [0, 1, 0, 1] },
  giant: { fur: [0.97, 0.96, 0.93], mark: [0.12, 0.12, 0.13], pale: [0.97, 0.96, 0.93], patch: [0.97, 0.96, 0.93], skin: [0.12, 0.12, 0.13], iris: SOOT, pattern: [0, 0, 0, 0] },
  qinling: { fur: [0.96, 0.93, 0.87], mark: [0.47, 0.33, 0.24], pale: [0.96, 0.93, 0.87], patch: [0.96, 0.93, 0.87], skin: [0.3, 0.2, 0.16], iris: SOOT, pattern: [0, 0, 0, 0] },
  barn: { fur: [0.86, 0.66, 0.4], mark: [0.52, 0.47, 0.42], pale: [0.98, 0.96, 0.92], patch: [0.86, 0.66, 0.4], skin: [0.93, 0.86, 0.76], iris: [0.1, 0.07, 0.06], pattern: [0.35, 1, 1, 0] },
  snowy: { fur: [0.97, 0.97, 0.96], mark: [0.2, 0.2, 0.21], pale: [0.98, 0.98, 0.97], patch: [0.97, 0.97, 0.96], skin: [0.22, 0.22, 0.23], iris: [0.98, 0.8, 0.2], pattern: [0.8, 0.4, 0, 0] },
  eagle: { fur: [0.54, 0.41, 0.29], mark: [0.27, 0.2, 0.14], pale: [0.82, 0.53, 0.3], patch: [0.95, 0.92, 0.84], skin: [0.3, 0.29, 0.3], iris: [0.99, 0.72, 0.18], pattern: [0.9, 1, 0, 1] },
  little: { fur: [0.5, 0.4, 0.3], mark: [0.94, 0.91, 0.84], pale: [0.86, 0.8, 0.7], patch: [0.94, 0.91, 0.84], skin: [0.82, 0.82, 0.62], iris: [0.98, 0.82, 0.24], pattern: [0.9, 0.5, 0, 0] },
};
