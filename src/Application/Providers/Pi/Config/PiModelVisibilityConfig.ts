/**
 * JSON `{ [providerId]: modelId[] }`. Only enabled ids are kept, so a new provider's models, and every model a later
 * refresh discovers, stay off until the user turns them on.
 */
export const PI_ENABLED_MODELS_PREFERENCE_KEY = "providers.enabledModels";
