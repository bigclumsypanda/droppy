/**
 * Identical failing calls (same tool, arguments and error) tolerated in one run: small models can repeat a broken call
 * over and over.
 */
export const PI_REPEATED_FAILURE_STOP_AT = 3;

/** From this repeat on, the failing result tells the model to change course. */
export const PI_REPEATED_FAILURE_HINT_AT = 2;
