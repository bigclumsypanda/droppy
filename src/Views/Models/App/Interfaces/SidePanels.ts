/** The window's two side panels, each opened and closed by its button in the title bar. */
export interface SidePanels
{
  readonly chatList: {
    readonly open: boolean;
    readonly toggle: () => void;
  };
  readonly inspector: {
    /** Shown in the window now, beside the chat or over it. */
    readonly open: boolean;
    /** The user keeps it open beside the chat wherever there is room. */
    readonly wanted: boolean;
    /** Over the chat: the window is too narrow for both and the user opened it anyway. */
    readonly over: boolean;
    readonly toggle: () => void;
    /** The conversation tells whether the chat and the panel both fit. */
    readonly setRoomy: (roomy: boolean) => void;
  };
}
