/**
 * What the user's hands are doing to the companion. `free`: nothing; `noticed`: the pointer is over it; `pressed`: the
 * button is down on it; `carried`: it is dragged; `shaken`: dragged back and forth hard; `landing`: just let go of.
 */
export type CompanionHandlingState = "free" | "noticed" | "pressed" | "carried" | "shaken" | "landing";
